import { randomUUID } from 'node:crypto';
import { dashboardData, filters, listDemands } from './analytics.js';
import { changePassword, limitRate, login, logout, recover, requireUser, reset } from './auth.js';
import { database } from './db.js';
import { detail, download, rateDemand, recent, reference, saveDemand, sendMessage, treat, upload } from './demands.js';
import { appOrigin, checkOrigin, fixturesEnabled, HttpError, json, validId } from './http.js';
import { manage } from './organization.js';
import { report } from './report.js';

export async function handle(req: Request, ip = 'unknown') {
  const correlation = randomUUID();
  const url = new URL(req.url);
  const path = url.pathname.replace(/^\/(?:\.netlify\/functions\/api|api)(?:\/|$)/,'').split('/').filter(Boolean);
  const [resource = '', id, action, child, extra] = path;
  const method = req.method;
  const get = method === 'GET';
  const post = method === 'POST';
  const patch = method === 'PATCH';
  try {
    checkOrigin(req);
    if (extra || !['GET','POST','PATCH'].includes(method)) throw new HttpError(404,'Página não encontrada.');
    if (resource === 'health' && get && !id) {
      await database()`SELECT 1`;
      return json({ status:'ok' });
    }
    if (resource === 'config' && get && !id) return json({
      demo: fixturesEnabled(),
      recovery: !!(process.env.RESEND_API_KEY && process.env.RECOVERY_FROM_EMAIL),
      presentationShortcuts: process.env.UNI_PRESENTATION_SHORTCUTS === '1',
    });
    if (resource === 'auth' && !action) {
      if (id === 'login' && post) return await login(req,ip);
      if (id === 'logout' && post) return await logout(req);
      if (id === 'recover' && post) return await recover(req,ip);
      if (id === 'reset' && post) return await reset(req,ip);
    }
    const user = await requireUser(req);
    if (!get) await limitRate('write:'+user.id,180,60);
    if (resource === 'auth' && !action) {
      if (id === 'me' && get) return json(user);
      if (id === 'password' && post) return await changePassword(req,user);
    }
    if (resource === 'reference' && get && !id) return await reference(user);
    if (resource === 'dashboard' && get && !id) return json(await dashboardData(user,filters(url)));
    if (resource === 'demands') {
      if (!id) {
        if (get) return await listDemands(user,filters(url));
        if (post) return await saveDemand(req,user);
      } else if (id === 'recent' && get && !action) return json(await recent(user));
      else {
        const demand = validId(id);
        if (!action && get) return await detail(user,demand);
        if (!action && patch) return await saveDemand(req,user,demand);
        if (action === 'messages' && post && !child) return await sendMessage(req,user,demand);
        if (action === 'rating' && post && !child) return await rateDemand(req,user,demand);
        if (action === 'treatment' && patch && !child) return await treat(req,user,demand,correlation);
        if (action === 'attachments' && post && !child) return await upload(req,user,demand);
        if (action === 'attachments' && get && child) return await download(user,demand,validId(child));
      }
    }
    if (resource === 'notifications' && !action) {
      const sql = database();
      if (get && !id) return json(await sql`SELECT id::text,demand_id,title,read_at,created_at FROM notification
        WHERE account_id=${user.id} ORDER BY created_at DESC,id DESC LIMIT 100`);
      if (patch && id === 'read') {
        await sql`UPDATE notification SET read_at=now() WHERE account_id=${user.id} AND read_at IS NULL`;
        return json({ ok:true });
      }
    }
    if (resource === 'announcements' && get && !id) return json(await database()`
      SELECT id,title,body,created_at FROM announcement WHERE university_id=${user.university_id} ORDER BY created_at DESC LIMIT 100`);
    if (resource === 'reports' && id && get && !action) return await report(url,user,id,correlation);
    if (resource === 'admin' && id && !child) return await manage(req,user,id,action,correlation,url);
    throw new HttpError(404,'Página não encontrada.');
  } catch (error) {
    if (error instanceof HttpError) return json({ error:error.message, correlation },error.status);
    const code = typeof error === 'object' && error && 'code' in error ? String(error.code) : '';
    if (code === '23505') return json({ error:'Já existe um registro com esses dados.',correlation },409);
    if (code === '23503' || code === '23514') return json({ error:'Os dados informados têm um vínculo inválido.',correlation },422);
    console.error(JSON.stringify({ event:'request_failed',correlation,resource,method, code:code || 'internal' }));
    return json({ error: 'O serviço está temporariamente indisponível. Tente novamente.',correlation },resource==='health'?503:500);
  }
}

export function configuredOrigin() { return appOrigin(); }
