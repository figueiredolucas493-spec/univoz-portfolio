import { z } from 'zod';
import { admin, kinds, priorities, roles, statuses, type DashboardData, type DemandRow, type Group, type SessionUser } from '../src/domain.js';
import { database, type Query } from './db.js';
import { HttpError, json } from './http.js';
import { demandSelect, scope } from './scope.js';

const filterSchema = z.object({
  q: z.string().trim().max(120).optional(),
  status: z.enum(statuses).optional(), priority: z.enum(priorities).optional(),
  kind: z.enum(kinds).optional(), role: z.enum(roles).optional(),
  campus: z.uuid().optional(), category: z.uuid().optional(), subcategory: z.uuid().optional(),
  unit: z.uuid().optional(), assignee: z.uuid().optional(), from: z.iso.date().optional(), to: z.iso.date().optional(),
  overdue: z.enum(['1']).optional(),
  page: z.coerce.number().int().min(1).max(100000).default(1),
  sort: z.enum(['recent','oldest','deadline']).default('recent'),
});
type Filters = z.infer<typeof filterSchema>;

export function filters(url: URL) {
  const parsed = filterSchema.safeParse(Object.fromEntries([...url.searchParams].filter(([,v]) => v !== '')));
  if (!parsed.success) throw new HttpError(422,'Confira os filtros da consulta.');
  const f = parsed.data;
  if ([f.from,f.to].some(date=>date?.startsWith('0000'))) throw new HttpError(422,'Informe uma data válida.');
  if (f.from && f.to && f.from > f.to) throw new HttpError(422,'O início do período deve vir antes do fim.');
  if (f.from && f.to && Date.parse(f.to)-Date.parse(f.from) > 367 * 86400e3) throw new HttpError(422,'Selecione um período de até 12 meses.');
  return f;
}

function baseFilters(sql: Query, f: Filters) {
  const pattern = f.q ? '%' + f.q.replace(/[\\%_]/g,'\\$&') + '%' : null;
  return sql`${f.q ? sql`AND (d.subject ILIKE ${pattern} OR d.protocol ILIKE ${pattern})` : sql``}
    ${f.priority ? sql`AND d.priority=${f.priority}` : sql``}
    ${f.kind ? sql`AND d.kind=${f.kind}` : sql``}
    ${f.role ? sql`AND d.requester_role=${f.role}` : sql``}
    ${f.campus ? sql`AND d.campus_id=${f.campus}` : sql``}
    ${f.category ? sql`AND d.category_id=${f.category}` : sql``}
    ${f.subcategory ? sql`AND d.subcategory_id=${f.subcategory}` : sql``}
    ${f.unit ? sql`AND d.unit_id IN (SELECT id FROM scoped_units)` : sql``}
    ${f.assignee ? sql`AND d.assignee_id=${f.assignee}` : sql``}
    ${f.from ? sql`AND d.registered_at>=(${f.from}::date::timestamp AT TIME ZONE 'America/Fortaleza')` : sql``}`;
}

function units(sql: Query, f: Filters, user: SessionUser) {
  return sql`WITH RECURSIVE scoped_units AS (
    SELECT id FROM unit WHERE university_id=${user.university_id} AND id=${f.unit ?? null}::uuid
    UNION ALL SELECT u.id FROM unit u JOIN scoped_units su ON u.parent_id=su.id
    WHERE u.university_id=${user.university_id}
  ), reference_clock AS (
    SELECT least(now(),coalesce(((${f.to ?? null}::date+1)::timestamp AT TIME ZONE 'America/Fortaleza'),now())) at
  )`;
}

function cohort(sql: Query,user: SessionUser,f: Filters) {
  return sql`${units(sql,f,user)}, candidates AS (
    SELECT d.id,d.registered_at,d.deadline,d.category_id,d.campus_id,d.unit_id,d.requester_role,
      e.to_status status,e.id cycle_id,e.occurred_at status_at,clock.at
    FROM demand d CROSS JOIN reference_clock clock
    JOIN LATERAL (SELECT id,to_status,occurred_at FROM demand_history
      WHERE demand_id=d.id AND occurred_at<clock.at ORDER BY occurred_at DESC,id DESC LIMIT 1) e ON true
    WHERE ${scope(sql,user,false)} AND d.registered_at<clock.at ${baseFilters(sql,f)}
  ), cohort AS MATERIALIZED (
    SELECT * FROM candidates c WHERE true
    ${f.status ? sql`AND c.status=${f.status}` : sql``}
    ${f.overdue ? sql`AND c.status NOT IN ('done','cancelled') AND c.deadline<c.at` : sql``}
  )`;
}

interface MetricCounts {
  total: number; open: number; in_progress: number; completed: number; overdue: number; cancelled: number;
  mean_response_hours: number | null; mean_resolution_hours: number | null; median_resolution_hours: number | null;
  satisfaction: number | null; satisfaction_count: number; sla_done: number; sla_compliant: number;
  was_completed: number; was_reopened: number;
}
export const percent = (n: number,d: number) => d ? (n/d)*100 : null;

export async function dashboardData(user: SessionUser,f: Filters,existing?: Query) {
  const calculate = async (tx: Query): Promise<DashboardData> => {
    type GroupRow=Group & { group: 'categories'|'campuses'|'units'|'status_groups'|'roles' };
    const cte = cohort(tx,user,f);
    const daily = !!(f.from && f.to);
    const [snapshot] = await tx<{ at: Date; counts: MetricCounts; by_group: GroupRow[]; series: DashboardData['series']; recent: DemandRow[] }[]>`
      ${cte}, metrics AS (
      SELECT count(*)::int total,
        count(*) FILTER (WHERE c.status NOT IN ('done','cancelled'))::int open,
        count(*) FILTER (WHERE c.status='handling')::int in_progress,
        count(*) FILTER (WHERE c.status='done')::int completed,
        count(*) FILTER (WHERE c.status='cancelled')::int cancelled,
        count(*) FILTER (WHERE c.status NOT IN ('done','cancelled') AND c.deadline<c.at)::int overdue,
        avg(extract(epoch FROM (m.first-c.registered_at))/3600)::float8 mean_response_hours,
        avg(extract(epoch FROM (c.status_at-c.registered_at))/3600) FILTER (WHERE c.status='done' AND c.status_at>=c.registered_at)::float8 mean_resolution_hours,
        percentile_cont(0.5) WITHIN GROUP (ORDER BY extract(epoch FROM (c.status_at-c.registered_at))/3600)
          FILTER (WHERE c.status='done' AND c.status_at>=c.registered_at)::float8 median_resolution_hours,
        count(*) FILTER (WHERE c.status='done' AND c.deadline IS NOT NULL)::int sla_done,
        count(*) FILTER (WHERE c.status='done' AND c.status_at<=c.deadline)::int sla_compliant,
        avg(r.score)::float8 satisfaction,count(r.score)::int satisfaction_count,
        count(*) FILTER (WHERE h.completed)::int was_completed,
        count(*) FILTER (WHERE h.reopened AND h.completed)::int was_reopened
      FROM cohort c
      LEFT JOIN LATERAL (SELECT created_at first FROM message WHERE demand_id=c.id AND staff AND NOT internal
        AND created_at>=c.registered_at AND created_at<c.at ORDER BY created_at,id LIMIT 1) m ON true
      LEFT JOIN rating r ON r.demand_id=c.id AND r.cycle_id=c.cycle_id AND r.created_at<c.at
      LEFT JOIN LATERAL (SELECT bool_or(to_status='done') completed,bool_or(to_status='reopened') reopened
        FROM demand_history WHERE demand_id=c.id AND occurred_at<c.at AND to_status IN ('done','reopened')) h ON true

      ), groups AS (
        SELECT 'categories' "group", c.category_id::text id, k.name,count(*)::int total FROM cohort c JOIN category k ON k.id=c.category_id GROUP BY c.category_id,k.name
        UNION ALL SELECT 'campuses',c.campus_id::text,k.name,count(*)::int FROM cohort c JOIN campus k ON k.id=c.campus_id GROUP BY c.campus_id,k.name
        UNION ALL SELECT 'units',c.unit_id::text,k.name,count(*)::int FROM cohort c JOIN unit k ON k.id=c.unit_id GROUP BY c.unit_id,k.name
        UNION ALL SELECT 'status_groups',status::text,status::text,count(*)::int FROM cohort GROUP BY status
        UNION ALL SELECT 'roles',requester_role::text,requester_role::text,count(*)::int FROM cohort GROUP BY requester_role

      ), movement AS (
        SELECT (registered_at AT TIME ZONE 'America/Fortaleza')::date AS event_date,1 received,0 completed FROM cohort
        UNION ALL SELECT (h.occurred_at AT TIME ZONE 'America/Fortaleza')::date,0,1 FROM cohort c
        JOIN demand_history h ON h.demand_id=c.id AND h.to_status='done' AND h.occurred_at<c.at AND h.occurred_at>=c.registered_at
      ), chart AS (
        ${daily ? tx`
          SELECT to_char(grid.d,'YYYY-MM-DD') AS day,coalesce(sum(m.received),0)::int received,coalesce(sum(m.completed),0)::int completed
          FROM reference_clock clock CROSS JOIN LATERAL generate_series(
            ${f.from!}::date::timestamp,least(${f.to!}::date,(clock.at AT TIME ZONE 'America/Fortaleza')::date)::timestamp,
            interval '1 day') grid(d)
          LEFT JOIN movement m ON m.event_date=grid.d::date GROUP BY grid.d
        ` : tx`
          SELECT to_char(event_date,'YYYY-MM') AS day,sum(received)::int received,sum(completed)::int completed FROM movement GROUP BY 1
        `}
      ), last_demands AS (
        SELECT d.id,d.protocol,d.subject,cohort.status,d.kind,d.priority,d.updated_at,d.registered_at,d.deadline,d.requester_role,
        c.name campus,k.name category,a.name requester FROM cohort JOIN demand d ON d.id=cohort.id
        JOIN campus c ON c.id=d.campus_id JOIN account a ON a.id=d.requester_id LEFT JOIN category k ON k.id=d.category_id
        ORDER BY d.updated_at DESC,d.id DESC LIMIT 5
      )
      SELECT clock.at,to_jsonb(metrics) counts,
        coalesce((SELECT jsonb_agg(g ORDER BY g.total DESC,g.name) FROM groups g),'[]') by_group,
        coalesce((SELECT jsonb_agg(c ORDER BY c.day) FROM chart c),'[]') series,
        coalesce((SELECT jsonb_agg(d ORDER BY d.updated_at DESC,d.id DESC) FROM last_demands d),'[]') recent
      FROM reference_clock clock CROSS JOIN metrics`;
    const { counts,series,recent,by_group:byGroup,at }=snapshot;
    const groups = { categories: [] as Group[], campuses: [] as Group[], units: [] as Group[], status_groups: [] as Group[], roles: [] as Group[] };
    for (const { group,...row } of byGroup) groups[group].push(row);
    const { sla_done, sla_compliant, was_completed, was_reopened, ...display } = counts;
    return { ...display, ...groups, series, recent, generated_at: at.toISOString(),
      period: { from: f.from ?? null, to: f.to ?? null },
      resolution_rate: percent(counts.completed,counts.total-counts.cancelled),
      sla_rate: percent(sla_compliant,sla_done), reopen_rate: percent(was_reopened,was_completed),
      overdue_total_rate: percent(counts.overdue,counts.total), overdue_open_rate: percent(counts.overdue,counts.open),
    };
  };
  if (existing) return calculate(existing);
  return database().begin('isolation level repeatable read read only',calculate);
}

export async function listDemands(user: SessionUser,f: Filters) {
  const sql = database();
  return sql.begin('isolation level repeatable read read only', async (tx) => {
    const pageSize = 15;
    const order = f.sort === 'oldest' ? tx`d.updated_at ASC,d.id ASC` :
      f.sort === 'deadline' ? tx`d.deadline ASC NULLS LAST,d.id ASC` : tx`d.updated_at DESC,d.id DESC`;
    if (admin(user.role) && (f.from || f.to)) {
      const cte = cohort(tx,user,f);
      const [rows,[count]] = await Promise.all([
        tx<DemandRow[]>`${cte} SELECT d.id,d.protocol,d.subject,cohort.status,d.kind,d.priority,d.updated_at,d.registered_at,d.deadline,
          d.requester_role,c.name campus,k.name category,a.name requester
          FROM cohort JOIN demand d ON d.id=cohort.id JOIN campus c ON c.id=d.campus_id JOIN account a ON a.id=d.requester_id
          LEFT JOIN category k ON k.id=d.category_id ORDER BY ${order} LIMIT ${pageSize} OFFSET ${(f.page-1)*pageSize}`,
        tx<{ total: number }[]>`${cte} SELECT count(*)::int total FROM cohort`,
      ]);
      return json({ rows, total: count.total, page: f.page, pageSize });
    }
    const where = tx`WHERE ${scope(tx,user)} ${baseFilters(tx,f)}
      ${f.to ? tx`AND d.registered_at<((${f.to}::date+1)::timestamp AT TIME ZONE 'America/Fortaleza')` : tx``}
      ${f.status ? tx`AND d.status=${f.status}` : tx``}
      ${f.overdue ? tx`AND d.status NOT IN ('draft','done','cancelled') AND d.deadline<now()` : tx``}`;
    const [rows,[count]] = await Promise.all([
      tx<DemandRow[]>`${units(tx,f,user)} ${demandSelect(tx)} ${where} ORDER BY ${order} LIMIT ${pageSize} OFFSET ${(f.page-1)*pageSize}`,
      tx<{ total: number }[]>`${units(tx,f,user)} SELECT count(*)::int total FROM demand d ${where}`,
    ]);
    return json({ rows,total: count.total,page: f.page,pageSize });
  });
}

export async function exportRows(user: SessionUser,f: Filters,tx: Query) {
    const cte = cohort(tx,user,f);
    const [[{ total }], rows] = await Promise.all([
      tx<{ total: number }[]>`${cte} SELECT count(*)::int total FROM cohort`,
      tx<(Omit<DemandRow,'requester'|'subject'>)[]>`${cte}
        SELECT d.id,d.protocol,cohort.status,d.kind,d.priority,d.updated_at,d.registered_at,d.deadline,
          d.requester_role,c.name campus,k.name category FROM cohort JOIN demand d ON d.id=cohort.id
          JOIN campus c ON c.id=d.campus_id LEFT JOIN category k ON k.id=d.category_id
          ORDER BY d.registered_at DESC,d.id DESC LIMIT 10000`,
    ]);
    if (total > rows.length) throw new HttpError(422,'Reduza o período ou filtre a consulta para exportar até 10.000 demandas.');
    return { total,rows };
}
