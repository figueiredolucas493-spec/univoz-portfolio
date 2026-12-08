import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { z } from 'zod';
import type { SessionUser } from '../src/domain.js';
import { database } from './db.js';
import { appOrigin, body, HttpError, json } from './http.js';

const cookieName = 'univoz_session';
const lifetime = 12 * 3600;
const passwordRule = z.string().min(12).max(128);
const derive = promisify((password: string, salt: string, length: number, callback: (error: Error | null, result: Buffer) => void) => {
  scrypt(password, salt, length, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, callback);
});
const digest = (token: string) => createHash('sha256').update(token).digest('hex');
const randomToken = () => randomBytes(32).toString('base64url');

export async function hashPassword(password: string) {
  const salt = randomBytes(18).toString('hex');
  return salt + ':' + (await derive(password, salt, 64)).toString('hex');
}

async function verifyPassword(password: string, hash: string | null) {
  const [salt, key] = hash?.split(':') ?? ['000000000000000000000000000000000000', '00'.repeat(64)];
  const derived = await derive(password, salt, 64);
  const expected = Buffer.from(key, 'hex');
  return !!hash && expected.length === derived.length && timingSafeEqual(expected, derived);
}

function cookie(token: string, maxAge: number) {
  return cookieName + '=' + token + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=' + maxAge +
    (appOrigin().startsWith('https:') ? '; Secure' : '');
}

function sessionToken(req: Request) {
  return req.headers.get('cookie')?.match(/(?:^|;\s*)univoz_session=([A-Za-z0-9_-]{43})(?:;|$)/)?.[1];
}

export async function requireUser(req: Request): Promise<SessionUser> {
  const token = sessionToken(req);
  if (!token) throw new HttpError(401, 'Entre na sua conta para continuar.');
  const sql = database();
  const [user] = await sql<SessionUser[]>`
    SELECT a.id,a.name,a.email,a.role,a.university_id,u.name university,u.slug institution,a.campus_id,c.name campus
    FROM session s JOIN account a ON s.account_id=a.id JOIN university u ON a.university_id=u.id
    LEFT JOIN campus c ON c.id=a.campus_id
    WHERE s.token_hash=${digest(token)} AND s.expires_at>now() AND a.active
  `;
  if (!user) throw new HttpError(401, 'Sua sessão expirou. Entre novamente.');
  return user;
}

export async function limitRate(rawKey: string, maximum: number, seconds = 900) {
  const sql = database();
  const [row] = await sql<{ attempts: number }[]>`
    INSERT INTO rate_limit (key,bucket,attempts)
    VALUES (${digest(rawKey)},to_timestamp(floor(extract(epoch from now())/${seconds})*${seconds}),1)
    ON CONFLICT (key,bucket) DO UPDATE SET attempts=rate_limit.attempts+1 RETURNING attempts
  `;
  if (row.attempts > maximum) throw new HttpError(429, 'Muitas tentativas. Aguarde alguns minutos e tente novamente.');
}

const identity = z.object({
  institution: z.string().trim().toLowerCase().regex(/^[a-z0-9-]{1,60}$/),
  identifier: z.string().trim().toLowerCase().min(1).max(200),
}).strict();

export async function login(req: Request, ip: string) {
  const input = await body(req, identity.extend({ password: z.string().min(1).max(128) }));
  const sql = database();
  await limitRate('login-ip:' + ip, 45);
  await limitRate('login-account:' + input.institution + ':' + input.identifier, 12);
  const [account] = await sql<{ id: string; password_hash: string }[]>`
    SELECT a.id,a.password_hash FROM account a JOIN university u ON u.id=a.university_id
    WHERE u.slug=${input.institution} AND a.active
      AND CASE WHEN strpos(${input.identifier}, '@') > 0 THEN a.email=${input.identifier} ELSE a.registration=${input.identifier} END
  `;
  if (!(await verifyPassword(input.password, account?.password_hash ?? null)) || !account) {
    throw new HttpError(401, 'Instituição, identificação ou senha incorretas.');
  }
  const token = randomToken();
  await sql`INSERT INTO session (token_hash,account_id,expires_at) VALUES (${digest(token)},${account.id},now()+interval '12 hours')`;
  return json({ ok: true }, 200, { 'set-cookie': cookie(token, lifetime) });
}

export async function logout(req: Request) {
  const token = sessionToken(req);
  if (token) await database()`DELETE FROM session WHERE token_hash=${digest(token)}`;
  return json({ ok: true }, 200, { 'set-cookie': cookie('', 0) });
}

export async function recover(req: Request, ip: string) {
  const input = await body(req, identity);
  await limitRate('recover-ip:' + ip, 15);
  await limitRate('recover-account:' + input.institution + ':' + input.identifier, 4);
  if (!process.env.RESEND_API_KEY || !process.env.RECOVERY_FROM_EMAIL) return json({ ok: true });
  const sql = database();
  const [account] = await sql<{ id: string; email: string }[]>`
    SELECT a.id,a.email FROM account a JOIN university u ON a.university_id=u.id
    WHERE u.slug=${input.institution} AND a.active
      AND CASE WHEN strpos(${input.identifier}, '@')>0 THEN a.email=${input.identifier} ELSE a.registration=${input.identifier} END
  `;
  await sql`INSERT INTO recovery_job (account_id) VALUES (${account?.id ?? null})`;
  return json({ ok: true });
}

export async function sendRecoveries() {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.RECOVERY_FROM_EMAIL;
  if (!key || !from) return;
  const sql = database();
  const jobs = await sql.begin(async tx => tx<{ account_id: string | null }[]>`
    DELETE FROM recovery_job WHERE id IN (
      SELECT id FROM recovery_job WHERE requested_at > now()-interval '30 minutes'
      ORDER BY requested_at,id LIMIT 8 FOR UPDATE SKIP LOCKED
    ) RETURNING account_id`);
  for (const {account_id} of jobs) {
    if (!account_id) continue;
    const token=randomToken();
    const account=await sql.begin(async tx=>{
      const [current]=await tx<{email:string}[]>`SELECT email FROM account WHERE id=${account_id} AND active FOR UPDATE`;
      if (!current) return null;
      const [already]=await tx`SELECT 1 FROM password_recovery WHERE account_id=${account_id} AND expires_at>now()`;
      if (already) return null;
      await tx`INSERT INTO password_recovery VALUES (${digest(token)},${account_id},now()+interval '30 minutes')`;
      return current;
    });
    if (!account) continue;
    const link = new URL('/redefinir-senha', appOrigin());
    link.hash = new URLSearchParams({ token }).toString();
    let success=false;
    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST', headers: { authorization: 'Bearer ' + key, 'content-type': 'application/json' },
        body: JSON.stringify({ from, to: [account.email], subject: 'Recuperação de senha do UniVoz', text: 'Redefina sua senha em ' + link.href }),
        signal: AbortSignal.timeout(4000),
      });
      success=response.ok;
      if (!success) console.error(JSON.stringify({event:'recovery_mail_failed',status:response.status}));
    } catch { console.error(JSON.stringify({event:'recovery_mail_unavailable'})); }
    if (!success) await sql`DELETE FROM password_recovery WHERE token_hash=${digest(token)}`;
  }
}

export async function expireAuthRecords() {
  const sql=database();
  await sql`DELETE FROM session WHERE expires_at<now()`;
  await sql`DELETE FROM password_recovery WHERE expires_at<now()`;
  await sql`DELETE FROM rate_limit WHERE bucket<now()-interval '1 day'`;
  await sql`DELETE FROM recovery_job WHERE requested_at<now()-interval '30 minutes'`;
}

export async function reset(req: Request, ip: string) {
  await limitRate('reset-ip:' + ip, 12);
  const input = await body(req, z.object({ token: z.string().regex(/^[\w-]{43}$/), password: passwordRule }).strict());
  const sql = database();
  const target = digest(input.token);
  const hash = await hashPassword(input.password);
  await sql.begin(async (tx) => {
    const [candidate] = await tx<{ account_id: string }[]>`
      SELECT account_id FROM password_recovery WHERE token_hash=${target} AND expires_at>now()
    `;
    if (!candidate) throw new HttpError(422, 'Este link é inválido ou expirou.');
    const [account] = await tx`SELECT id FROM account WHERE id=${candidate.account_id} AND active FOR UPDATE`;
    if (!account) throw new HttpError(422, 'Este link é inválido ou expirou.');
    const [claimed] = await tx`DELETE FROM password_recovery WHERE token_hash=${target} AND expires_at>now() RETURNING account_id`;
    if (!claimed) throw new HttpError(422, 'Este link é inválido ou expirou.');
    await tx`UPDATE account SET password_hash=${hash} WHERE id=${candidate.account_id}`;
    await tx`DELETE FROM session WHERE account_id=${candidate.account_id}`;
  });
  return json({ ok: true }, 200, { 'set-cookie': cookie('', 0) });
}

export async function changePassword(req: Request, user: SessionUser) {
  const input = await body(req, z.object({ current: z.string().min(1).max(128), password: passwordRule }).strict());
  await limitRate('password:' + user.id, 8);
  const sql = database();
  const [account] = await sql<{ password_hash: string }[]>`SELECT password_hash FROM account WHERE id=${user.id}`;
  if (!account || !(await verifyPassword(input.current, account.password_hash))) throw new HttpError(422, 'A senha atual está incorreta.');
  const hash = await hashPassword(input.password);
  await sql.begin(async (tx) => {
    const [changed] = await tx`UPDATE account SET password_hash=${hash} WHERE id=${user.id} AND password_hash=${account.password_hash} RETURNING id`;
    if (!changed) throw new HttpError(409, 'A senha foi alterada em outra sessão.');
    await tx`DELETE FROM session WHERE account_id=${user.id}`;
    await tx`DELETE FROM password_recovery WHERE account_id=${user.id}`;
  });
  return json({ ok: true }, 200, { 'set-cookie': cookie('', 0) });
}
