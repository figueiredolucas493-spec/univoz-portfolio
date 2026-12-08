import { z } from 'zod';
import { questionSchema, roles, type SessionUser } from '../src/domain.js';
import { hashPassword } from './auth.js';
import { database } from './db.js';
import { audit } from './demands.js';
import { body, HttpError, json, validId } from './http.js';
import { requireAdmin } from './scope.js';

const name = z.string().trim().min(2).max(120);
const active = z.boolean().default(true);
const campusSchema = z.object({ name, active }).strict();
const unitSchema = z.object({
  name, active, campus_id: z.uuid(), parent_id: z.uuid().nullable(),
  kind: z.enum(['center','department','sector']),
}).strict();
const categorySchema = z.object({
  name, active, parent_id: z.uuid().nullable(), sla_hours: z.number().int().min(1).max(8760).nullable(),
  questions: z.array(questionSchema).max(20).refine(items => new Set(items.map(i=>i.id)).size === items.length),
}).strict();
const accountSchema = z.object({
  name, email: z.email().max(200).toLowerCase(), role: z.enum(roles), campus_id: z.uuid().nullable(), active,
  registration: z.string().trim().toLowerCase().regex(/^[a-z0-9.-]{1,40}$/).nullable(),
  password: z.string().min(12).max(128).optional(),
}).strict();
const announcementSchema = z.object({ title: name, body: z.string().trim().min(5).max(4000) }).strict();

export async function manage(req: Request,user: SessionUser,resource: string,id: string | undefined,correlation: string,url: URL) {
  requireAdmin(user,true);
  const sql = database();
  if (req.method === 'GET') {
    if (resource === 'accounts') return json(await sql`SELECT a.id,a.name,a.email,a.registration,a.active,a.role,a.campus_id,c.name campus
      FROM account a LEFT JOIN campus c ON c.id=a.campus_id WHERE a.university_id=${user.university_id} ORDER BY a.name,a.id LIMIT 200
      OFFSET ${pageOffset(url)}`);
    if (resource === 'audit') return json(await sql`SELECT l.id::text,l.action,l.entity_id,l.previous,l.next,l.correlation_id,l.created_at,a.name actor
      FROM audit_log l JOIN account a ON a.id=l.actor_id WHERE l.university_id=${user.university_id}
      ORDER BY l.created_at DESC,l.id DESC LIMIT 200 OFFSET ${pageOffset(url)}`);
    throw new HttpError(404,'Área não encontrada.');
  }
  if ((!id && req.method !== 'POST') || (id && req.method !== 'PATCH')) {
    throw new HttpError(405,'Método indisponível.');
  }
  if (id) validId(id);
  if (resource === 'campuses') {
    const input = await body(req,campusSchema);
    return json(await sql.begin(async (tx) => {
      const [record] = id ? await tx`UPDATE campus SET ${tx(input)} WHERE id=${id} AND university_id=${user.university_id} RETURNING id`
        : await tx`INSERT INTO campus ${tx({ ...input,university_id:user.university_id })} RETURNING id`;
      if (!record) throw new HttpError(404,'Campus não encontrado.');
      await audit(tx,user,id?'campus.update':'campus.create',record.id,correlation,null,{ active: input.active });
      return record;
    }),id?200:201);
  }
  if (resource === 'units') {
    const input = await body(req,unitSchema);
    return json(await sql.begin(async (tx) => {
      const [campus] = await tx`SELECT id FROM campus WHERE id=${input.campus_id} AND university_id=${user.university_id}`;
      if (!campus) throw new HttpError(422,'Selecione um campus da universidade.');
      const expected = { center: null, department: 'center', sector: 'department' }[input.kind];
      const [parent] = input.parent_id ? await tx`SELECT kind FROM unit WHERE id=${input.parent_id}
        AND university_id=${user.university_id} AND campus_id=${input.campus_id}` : [];
      if ((parent?.kind ?? null) !== expected || (expected === null && input.parent_id)) throw new HttpError(422,'Confira o vínculo com a unidade superior.');
      const [record] = id ? await tx`UPDATE unit SET name=${input.name},active=${input.active} WHERE id=${id} AND university_id=${user.university_id}
        AND kind=${input.kind} AND campus_id=${input.campus_id} AND parent_id IS NOT DISTINCT FROM ${input.parent_id}::uuid RETURNING id`
        : await tx`INSERT INTO unit ${tx({ ...input,university_id:user.university_id })} RETURNING id`;
      if (!record) throw new HttpError(404,'Unidade não encontrada ou vínculo alterado.');
      await audit(tx,user,id?'unit.update':'unit.create',record.id,correlation,null,{ active: input.active });
      return record;
    }),id?200:201);
  }
  if (resource === 'categories') {
    const input = await body(req,categorySchema);
    return json(await sql.begin(async (tx) => {
      const [parent] = input.parent_id ? await tx`SELECT id FROM category WHERE id=${input.parent_id} AND university_id=${user.university_id}
        AND parent_id IS NULL` : [];
      if (input.parent_id && (!parent || input.parent_id === id)) throw new HttpError(422,'Selecione uma categoria principal.');
      const fields = { name: input.name, active: input.active, sla_hours: input.sla_hours, questions: tx.json(input.questions) };
      const [record] = id ? await tx`UPDATE category SET ${tx(fields)} WHERE id=${id} AND university_id=${user.university_id}
        AND parent_id IS NOT DISTINCT FROM ${input.parent_id}::uuid RETURNING id` :
        await tx`INSERT INTO category ${tx({ ...fields,parent_id:input.parent_id,university_id:user.university_id })} RETURNING id`;
      if (!record) throw new HttpError(404,'Categoria não encontrada ou vínculo alterado.');
      await audit(tx,user,id?'category.update':'category.create',record.id,correlation,null,{ active: input.active,sla_hours: input.sla_hours });
      return record;
    }),id?200:201);
  }
  if (resource === 'accounts') {
    const input = await body(req,accountSchema);
    if ((!id && !input.password) || (input.role !== 'central_admin' && !input.campus_id)) throw new HttpError(422,'Confira a senha inicial e o campus.');
    if (id === user.id && (!input.active || input.role !== user.role || input.campus_id !== user.campus_id)) {
      throw new HttpError(422,'Outra pessoa da administração deve alterar o seu vínculo ou acesso.');
    }
    const password = input.password ? await hashPassword(input.password) : null;
    return json(await sql.begin(async (tx) => {
      if (input.campus_id) {
        const [campus] = await tx`SELECT 1 FROM campus WHERE id=${input.campus_id} AND university_id=${user.university_id}`;
        if (!campus) throw new HttpError(422,'Selecione um campus da universidade.');
      }
      const [old] = id ? await tx`SELECT role,active,campus_id FROM account WHERE university_id=${user.university_id} AND id=${id} FOR UPDATE` : [];
      if (id && !old) throw new HttpError(404,'Usuário não encontrado.');
      const { name, active, email, role, campus_id, registration } = input;
      const changes = { name, active, email, role, campus_id, registration };
      const [record] = id ? await tx`UPDATE account SET ${tx(changes)} ${password?tx`,password_hash=${password}`:tx``}
        WHERE id=${id} AND university_id=${user.university_id} RETURNING id` :
        await tx`INSERT INTO account ${tx({ ...changes,university_id:user.university_id,password_hash:password! })} RETURNING id`;
      if (old) {
        await tx`DELETE FROM session WHERE account_id=${record.id}`;
        await tx`DELETE FROM password_recovery WHERE account_id=${record.id}`;
      }
      await audit(tx,user,id?'account.update':'account.create',record.id,correlation,
        old ? { role: old.role, active: old.active, campus: old.campus_id } : null, { role, active, campus: campus_id });
      return record;
    }),id?200:201);
  }
  if (resource === 'announcements' && !id) {
    const input = await body(req,announcementSchema);
    return json(await sql.begin(async (tx) => {
      const [record] = await tx`INSERT INTO announcement ${tx({ ...input,university_id:user.university_id })} RETURNING id`;
      await audit(tx,user,'announcement.create',record.id,correlation,null,null);
      return record;
    }),201);
  }
  throw new HttpError(404,'Área não encontrada.');
}

function pageOffset(url: URL) {
  const page = Number(url.searchParams.get('page') ?? 1);
  if (!Number.isInteger(page) || page < 1 || page > 10000) throw new HttpError(422,'Página inválida.');
  return (page-1)*200;
}
