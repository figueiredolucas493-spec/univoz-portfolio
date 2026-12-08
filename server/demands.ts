import { createHash } from 'node:crypto';
import { z } from 'zod';
import { admin, formSchema, isTerminal, labels, legalTransition, priorities, statuses, submittedSchema,
  type DemandDetail, type DemandForm, type DemandRow, type Question, type SessionUser, type Status } from '../src/domain.js';
import { database, type Query } from './db.js';
import { body, fixturesEnabled, HttpError, json } from './http.js';
import { demandSelect, scope } from './scope.js';

interface LockedDemand { id: string; campus_id: string; requester_id: string; status: Status; version: number; protocol: string | null; priority: string; assignee_id: string | null; deadline: Date | null }

async function accessible(sql: Query, user: SessionUser, id: string, lock = false) {
  const [row] = await sql<LockedDemand[]>`
    SELECT d.id,d.campus_id,d.requester_id,d.status,d.version,d.protocol,d.priority,d.assignee_id,d.deadline
    FROM demand d WHERE d.id=${id} AND ${scope(sql,user)} ${lock ? sql`FOR UPDATE` : sql``}
  `;
  if (!row) throw new HttpError(404, 'Demanda não encontrada.');
  return row;
}

export async function audit(sql: Query, user: SessionUser, action: string, id: string, correlation: string,
  previous: Record<string, string | number | boolean | null> | null, next: Record<string, string | number | boolean | null> | null) {
  await sql`INSERT INTO audit_log (university_id,actor_id,action,entity_id,previous,next,correlation_id)
    VALUES (${user.university_id},${user.id},${action},${id},${previous && sql.json(previous)},${next && sql.json(next)},${correlation})`;
}

export async function reference(user: SessionUser) {
  const sql = database();
  const [campuses, units, categories, staff] = await Promise.all([
    sql`SELECT id,name,active FROM campus WHERE university_id=${user.university_id}
      ${user.role === 'central_admin' ? sql`` : sql`AND id=${user.campus_id}`} ORDER BY name`,
    sql`SELECT id,campus_id,parent_id,kind,name,active FROM unit WHERE university_id=${user.university_id}
      ${user.role === 'central_admin' ? sql`` : sql`AND campus_id=${user.campus_id}`} ORDER BY name`,
    sql`SELECT id,parent_id,name,sla_hours,questions,active FROM category WHERE university_id=${user.university_id} ORDER BY name`,
    admin(user.role) ? sql`SELECT id,name,campus_id,role FROM account WHERE active AND university_id=${user.university_id}
      AND role IN ('local_admin','central_admin') ${user.role === 'central_admin' ? sql`` : sql`AND (campus_id=${user.campus_id} OR role='central_admin')`} ORDER BY name` : [],
  ]);
  return json({ campuses, units, categories, staff });
}

async function inspectForm(sql: Query, user: SessionUser, input: DemandForm, submit: boolean) {
  if (input.campus_id !== user.campus_id) throw new HttpError(403, 'Selecione um campus vinculado à sua conta.');
  const [campus] = await sql`SELECT id FROM campus WHERE id=${input.campus_id} AND university_id=${user.university_id} AND active`;
  if (!campus) throw new HttpError(422, 'Campus indisponível.');
  if (input.unit_id) {
    const [unit] = await sql`SELECT id FROM unit WHERE id=${input.unit_id} AND university_id=${user.university_id}
      AND campus_id=${input.campus_id} AND active`;
    if (!unit) throw new HttpError(422, 'A unidade não pertence ao campus selecionado.');
  }
  const [category] = input.category_id ? await sql<{ questions: Question[]; sla_hours: number | null }[]>`
    SELECT questions,sla_hours FROM category WHERE id=${input.category_id} AND university_id=${user.university_id} AND parent_id IS NULL AND active
  ` : [];
  const [sub] = input.subcategory_id && input.category_id ? await sql<{ questions: Question[]; sla_hours: number | null }[]>`
    SELECT questions,sla_hours FROM category WHERE id=${input.subcategory_id} AND university_id=${user.university_id} AND parent_id=${input.category_id} AND active
  ` : [];
  if (input.category_id && !category || input.subcategory_id && !sub) throw new HttpError(422, 'Confira a categoria e a subcategoria.');
  const questions = new Map([...(category?.questions ?? []), ...(sub?.questions ?? [])].map(q => [q.id,q]));
  for (const key of Object.keys(input.answers)) if (!questions.has(key)) throw new HttpError(422, 'Atualize as respostas da categoria selecionada.');
  for (const q of questions.values()) {
    const answer = input.answers[q.id];
    if ((submit && q.required && !answer) || (answer && q.options && !q.options.includes(answer))) {
      throw new HttpError(422, 'Confira a resposta para “' + q.label + '”.');
    }
  }
  return sub?.sla_hours ?? category?.sla_hours ?? null;
}

const saveSchema = z.object({ form: formSchema, key: z.uuid(), submit: z.boolean(), version: z.number().int().positive().optional() }).strict();

export async function saveDemand(req: Request, user: SessionUser, id?: string) {
  if (admin(user.role)) throw new HttpError(403, 'O seu perfil é de atendimento.');
  const input = await body(req, saveSchema);
  const sql = database();
  const result = await sql.begin(async (tx) => {
    const fingerprint = createHash('sha256').update(JSON.stringify({
      ...input, target: id ?? null, form: { ...input.form, answers: Object.fromEntries(Object.entries(input.form.answers).sort(([a],[b]) => a.localeCompare(b))) },
    })).digest('hex');
    await tx`SELECT pg_advisory_xact_lock(hashtextextended(${user.id+':'+input.key}, 0))`;
    const [replay] = await tx<{ id: string; protocol: string | null; version: number; fingerprint: string }[]>`
      SELECT s.demand_id id,s.protocol,s.version,s.fingerprint FROM demand_submission s JOIN demand d ON d.id=s.demand_id
      WHERE s.requester_id=${user.id} AND s.key=${input.key} AND ${scope(tx,user)}`;
    if (replay) {
      if (replay.fingerprint !== fingerprint) throw new HttpError(409, 'Este envio já foi registrado com dados diferentes.');
      return replay;
    }
    const existing = id ? await accessible(tx,user,id,true) : null;
    if (existing && (existing.status !== 'draft' || existing.version !== input.version)) throw new HttpError(409, 'A demanda mudou. Reabra o registro para continuar.');
    if (input.submit && !submittedSchema.safeParse(input.form).success) {
      throw new HttpError(422, 'Selecione uma categoria e preencha o assunto e a descrição.');
    }
    const hours = await inspectForm(tx,user,input.form,input.submit);
    const form = input.form;
    const status = input.submit ? 'received' : 'draft';
    const protocol = input.submit
      ? tx`'UV-' || to_char(now() AT TIME ZONE 'America/Fortaleza','YYYY') || '-' || nextval('demand_protocol_seq')::text` : tx`NULL`;
    const deadline = input.submit && hours !== null ? tx`now()+make_interval(hours=>${hours}::integer)` : tx`NULL`;
    const registered = input.submit ? tx`now()` : tx`NULL`;
    const [saved] = existing
      ? await tx<{ id: string; protocol: string | null; version: number }[]>`
        UPDATE demand SET ${tx({ ...form, answers: tx.json(form.answers), status })},
        protocol=${protocol},deadline=${deadline},registered_at=${registered},updated_at=now(),version=version+1
        WHERE id=${existing.id} RETURNING id,protocol,version`
      : await tx<{ id: string; protocol: string | null; version: number }[]>`
        INSERT INTO demand (university_id,campus_id,unit_id,requester_id,requester_role,category_id,subcategory_id,
          kind,subject,description,location,answers,status,idempotency_key,protocol,deadline,registered_at)
        VALUES (${user.university_id},${form.campus_id},${form.unit_id},${user.id},${user.role},${form.category_id},
          ${form.subcategory_id},${form.kind},${form.subject},${form.description},${form.location},${tx.json(form.answers)},
          ${status},${input.key},${protocol},${deadline},${registered}) RETURNING id,protocol,version`;
    if (input.submit) {
      await tx`INSERT INTO demand_history (demand_id,actor_id,from_status,to_status) VALUES (${saved.id},${user.id},${existing ? 'draft' : null},'received')`;
      await tx`INSERT INTO notification (account_id,demand_id,title) SELECT id,${saved.id},'Nova demanda recebida'
        FROM account WHERE university_id=${user.university_id} AND active AND
        (role='central_admin' OR (role='local_admin' AND campus_id=${form.campus_id}))`;
    }
    await tx`INSERT INTO demand_submission (requester_id,key,target,fingerprint,demand_id,protocol,version)
      VALUES (${user.id},${input.key},${id ?? null},${fingerprint},${saved.id},${saved.protocol},${saved.version})`;
    return saved;
  });
  return json({ id: result.id, protocol: result.protocol, version: result.version }, id ? 200 : 201);
}

export async function detail(user: SessionUser, id: string) {
  const sql = database();
  const record = await sql.begin('isolation level repeatable read read only', async (tx) => {
    const [d] = await tx<Omit<DemandDetail,'history'|'messages'|'attachments'|'rating'>[]>`
      SELECT d.id,d.protocol,d.subject,d.description,d.location,d.status,d.kind,d.priority,d.updated_at,d.registered_at,
        d.deadline,d.campus_id,d.category_id,d.subcategory_id,d.unit_id,d.answers,d.version,d.assignee_id,d.requester_role,
        c.name campus,k.name category,s.name subcategory,u.name unit,a.name requester,
        (d.status NOT IN ('draft','done','cancelled') AND coalesce(d.deadline<now(),false)) overdue
      FROM demand d JOIN campus c ON c.id=d.campus_id JOIN account a ON d.requester_id=a.id
      LEFT JOIN category k ON k.id=d.category_id LEFT JOIN category s ON s.id=d.subcategory_id
      LEFT JOIN unit u ON u.id=d.unit_id WHERE d.id=${id} AND ${scope(tx,user)}
    `;
    if (!d) throw new HttpError(404, 'Demanda não encontrada.');
    const [history,messages,attachments,ratings] = await Promise.all([
      tx`SELECT id::text,from_status,to_status,occurred_at,reason FROM demand_history WHERE demand_id=${id} ORDER BY occurred_at,id`,
      tx`SELECT m.id::text,m.body,m.staff,m.internal,m.created_at,a.name author FROM message m JOIN account a ON a.id=m.author_id
        WHERE m.demand_id=${id} ${admin(user.role) ? tx`` : tx`AND NOT internal`} ORDER BY m.created_at,m.id`,
      tx`SELECT id,name,mime,octet_length(bytes) size FROM attachment WHERE demand_id=${id} ORDER BY created_at,id`,
      tx`SELECT score,comment FROM rating WHERE demand_id=${id} AND cycle_id=(SELECT e.id FROM demand_history e WHERE e.demand_id=${id} ORDER BY e.occurred_at DESC,e.id DESC LIMIT 1)`,
    ]);
    return { ...d, history,messages,attachments,rating: ratings[0] ?? null };
  });
  return json(record);
}

export async function recent(user: SessionUser): Promise<DemandRow[]> {
  const sql = database();
  return sql<DemandRow[]>`${demandSelect(sql)} WHERE ${scope(sql,user)} ORDER BY d.updated_at DESC,d.id DESC LIMIT 5`;
}

const treatmentSchema = z.object({
  version: z.number().int().positive(), status: z.enum(statuses).optional(),
  priority: z.enum(priorities).optional(), assignee_id: z.uuid().nullable().optional(),
  reason: z.string().trim().max(500).optional(), response: z.string().trim().max(3000).optional(),
  note: z.string().trim().max(3000).optional(),
}).strict();

export async function treat(req: Request, user: SessionUser, id: string, correlation: string) {
  const staff = admin(user.role);
  const input = await body(req,treatmentSchema);
  if (!staff && (input.status !== 'reopened' || input.priority !== undefined || input.assignee_id !== undefined || input.response || input.note)) {
    throw new HttpError(403, 'Apenas a equipe pode alterar os dados de atendimento.');
  }
  const sql = database();
  await sql.begin(async (tx) => {
    const row = await accessible(tx,user,id,true);
    if (row.version !== input.version) throw new HttpError(409, 'O atendimento mudou. Atualize a página antes de salvar.');
    const next = input.status ?? row.status;
    const changed = next !== row.status;
    if (changed && !legalTransition(user.role,row.status,next)) throw new HttpError(422, 'A transição de status não está disponível.');
    if (!staff && !changed) throw new HttpError(422, 'A demanda precisa estar concluída para ser reaberta.');
    if (changed && next === 'done' && !input.response) throw new HttpError(422, 'Informe a resposta final ao solicitante.');
    if (changed && ['cancelled','reopened','forwarded'].includes(next) && !input.reason) throw new HttpError(422, 'Informe a justificativa da alteração.');
    if (input.assignee_id) {
      const [assignee] = await tx`SELECT id FROM account WHERE id=${input.assignee_id} AND university_id=${user.university_id}
        AND active AND (role='central_admin' OR (role='local_admin' AND campus_id=${row.campus_id}))`;
      if (!assignee) throw new HttpError(422, 'O responsável não está habilitado para atender este campus.');
    }
    const priority = input.priority ?? row.priority;
    const assignee = input.assignee_id === undefined ? row.assignee_id : input.assignee_id;
    await tx`UPDATE demand SET status=${next},priority=${priority},assignee_id=${assignee},updated_at=now(),version=version+1 WHERE id=${id}`;
    if (changed) await tx`INSERT INTO demand_history (demand_id,actor_id,from_status,to_status,reason)
      VALUES (${id},${user.id},${row.status},${next},${input.reason || null})`;
    if (input.response) await tx`INSERT INTO message (demand_id,author_id,body,staff) VALUES (${id},${user.id},${input.response},true)`;
    if (input.note) await tx`INSERT INTO message (demand_id,author_id,body,staff,internal) VALUES (${id},${user.id},${input.note},true,true)`;
    if (staff && (changed || input.response)) await tx`INSERT INTO notification (account_id,demand_id,title)
      VALUES (${row.requester_id},${id},${changed ? 'Novo status: ' + labels.status[next] : 'A equipe respondeu à sua demanda'})`;
    if (!staff && changed) await notifyStaff(tx,user,id,row.campus_id,'Uma demanda foi reaberta');
    if (staff) await audit(tx,user,'demand.treatment',id,correlation,
      { status: row.status, priority: row.priority, assignee: row.assignee_id }, { status: next, priority, assignee, note: !!input.note, response: !!input.response });
  });
  return json({ ok: true });
}

async function notifyStaff(sql: Query, user: SessionUser, id: string, campus: string, title: string) {
  await sql`INSERT INTO notification (account_id,demand_id,title) SELECT id,${id},${title} FROM account
    WHERE university_id=${user.university_id} AND active AND
    (role='central_admin' OR (role='local_admin' AND campus_id=${campus}))`;
}
export async function sendMessage(req: Request,user: SessionUser,id: string) {
  const input = await body(req,z.object({ message: z.string().trim().min(1).max(3000) }).strict());
  const sql = database();
  await sql.begin(async (tx) => {
    const row = await accessible(tx,user,id,true);
    if (row.status === 'draft' || isTerminal(row.status)) throw new HttpError(422, 'Esta demanda não está disponível para novas mensagens.');
    const staff = admin(user.role);
    await tx`INSERT INTO message (demand_id,author_id,body,staff) VALUES (${id},${user.id},${input.message},${staff})`;
    await tx`UPDATE demand SET updated_at=now() WHERE id=${id}`;
    if (staff) await tx`INSERT INTO notification (account_id,demand_id,title) VALUES (${row.requester_id},${id},'A equipe respondeu à sua demanda')`;
    else await notifyStaff(tx,user,id,row.campus_id,'Nova mensagem do solicitante');
  });
  return json({ ok: true },201);
}

export async function rateDemand(req: Request,user: SessionUser,id: string) {
  if (admin(user.role)) throw new HttpError(403,'A avaliação é feita pelo solicitante.');
  const input = await body(req,z.object({ score: z.number().int().min(1).max(5), comment: z.string().trim().max(500) }).strict());
  const sql = database();
  await sql.begin(async (tx) => {
    const row = await accessible(tx,user,id,true);
    if (row.status !== 'done') throw new HttpError(422,'A avaliação fica disponível após a conclusão.');
    const [applied] = await tx`INSERT INTO rating (demand_id,cycle_id,score,comment) SELECT ${id},id,${input.score},${input.comment} FROM demand_history WHERE demand_id=${id} AND to_status='done' ORDER BY occurred_at DESC,id DESC LIMIT 1 ON CONFLICT DO NOTHING RETURNING demand_id`;
    if (!applied) throw new HttpError(409,'Este atendimento já foi avaliado.');
  });
  return json({ ok: true },201);
}

const attachmentTypes = {
  'image/jpeg': { extension: /\.jpe?g$/i, signature: Buffer.from([255,216,255]) },
  'image/png': { extension: /\.png$/i, signature: Buffer.from([137,80,78,71,13,10,26,10]) },
  'application/pdf': { extension: /\.pdf$/i, signature: Buffer.from('%PDF-') },
};
const attachmentSchema = z.object({
  name: z.string().trim().min(1).max(120).refine(value => !/[/\\\p{Cc}]/u.test(value)),
  mime: z.enum(['image/jpeg','image/png','application/pdf']),
  base64: z.string().min(4).max(4194304).regex(/^[A-Za-z0-9+/]+={0,2}$/),
}).strict();

export async function upload(req: Request,user: SessionUser,id: string) {
  const sql = database();
  const row = await accessible(sql,user,id);
  if (isTerminal(row.status)) throw new HttpError(422,'A demanda já está encerrada.');
  const input = await body(req,attachmentSchema,4198400);
  const bytes = Buffer.from(input.base64,'base64');
  const expectation = attachmentTypes[input.mime];
  if (bytes.toString('base64') !== input.base64 || !expectation.extension.test(input.name) ||
      !bytes.subarray(0,expectation.signature.length).equals(expectation.signature)) {
    throw new HttpError(422,'A extensão e o conteúdo do arquivo não correspondem.');
  }
  const scanner = process.env.ATTACHMENT_SCANNER_URL;
  if (scanner) {
    const endpoint = URL.canParse(scanner) ? new URL(scanner) : null;
    if (!endpoint || (!fixturesEnabled() && endpoint.protocol !== 'https:')) {
      throw new HttpError(503,'A análise de arquivos está indisponível. Tente novamente.');
    }
    let result: Response;
    try {
      result = await fetch(endpoint, { method: 'POST', redirect: 'error', body: new Uint8Array(bytes),
        headers: { 'content-type': 'application/octet-stream', authorization: 'Bearer ' + (process.env.ATTACHMENT_SCANNER_TOKEN ?? '') },
        signal: AbortSignal.timeout(5000) });
    } catch { throw new HttpError(503,'A análise de arquivos está indisponível. Tente novamente.'); }
    if (!result.ok) throw new HttpError(503,'A análise de arquivos está indisponível. Tente novamente.');
    const verdict = await result.json().catch(() => null);
    if (verdict?.clean !== true) throw new HttpError(422,'O arquivo não foi aprovado pela análise de segurança.');
  } else if (!fixturesEnabled()) {
    throw new HttpError(503,'O envio de anexos ainda não foi habilitado pela instituição.');
  }
  const saved = await sql.begin(async (tx) => {
    const current = await accessible(tx,user,id,true);
    if (isTerminal(current.status)) throw new HttpError(422,'A demanda já está encerrada.');
    const [same] = await tx`SELECT id FROM attachment WHERE demand_id=${id} AND author_id=${user.id} AND name=${input.name} AND bytes=${bytes}`;
    if (same) return same;
    const [count] = await tx<{ total: number }[]>`SELECT count(*)::int total FROM attachment WHERE demand_id=${id}`;
    if (count.total >= 3) throw new HttpError(422,'Cada demanda aceita até três arquivos.');
    const [item] = await tx`INSERT INTO attachment (demand_id,author_id,name,mime,bytes)
      VALUES (${id},${user.id},${input.name},${input.mime},${bytes}) RETURNING id`;
    return item;
  });
  return json(saved,201);
}

export async function download(user: SessionUser,id: string,attachment: string) {
  const sql = database();
  const [file] = await sql<{ bytes: Buffer; mime: string; name: string }[]>`
    SELECT f.bytes,f.mime,f.name FROM attachment f JOIN demand d ON f.demand_id=d.id
    WHERE f.id=${attachment} AND d.id=${id} AND ${scope(sql,user)}`;
  if (!file) throw new HttpError(404,'Anexo não encontrado.');
  return new Response(new Uint8Array(file.bytes), { headers: {
    'content-type': file.mime, 'content-disposition': "attachment; filename*=UTF-8''" + encodeURIComponent(file.name),
    'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; sandbox",
  } });
}
