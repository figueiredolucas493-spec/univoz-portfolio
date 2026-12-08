import { z } from 'zod';

export class HttpError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

export function json(body: unknown, status = 200, headers: HeadersInit = {}) {
  const responseHeaders = new Headers(headers);
  responseHeaders.set('cache-control', 'no-store');
  responseHeaders.set('x-content-type-options', 'nosniff');
  responseHeaders.set('referrer-policy', 'same-origin');
  return Response.json(body, { status, headers: responseHeaders });
}

export async function body<T>(req: Request, schema: z.ZodType<T>, limit = 32768): Promise<T> {
  if (!req.headers.get('content-type')?.toLowerCase().startsWith('application/json')) throw new HttpError(415, 'Use JSON para enviar os dados.');
  if (Number(req.headers.get('content-length')) > limit) throw new HttpError(413, 'O envio excede o limite permitido.');
  const reader = req.body?.getReader();
  if (!reader) throw new HttpError(400, 'Dados ausentes.');
  const chunks: Uint8Array[] = [];
  let length = 0;
  while (true) {
    const chunk = await reader.read();
    if (chunk.done) break;
    length += chunk.value.length;
    if (length > limit) {
      await reader.cancel();
      throw new HttpError(413, 'O envio excede o limite permitido.');
    }
    chunks.push(chunk.value);
  }
  let value: unknown;
  try { value = JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { throw new HttpError(400, 'O conteúdo enviado não é um JSON válido.'); }
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new HttpError(422, 'Confira o campo ' + (issue?.path.join('.') || 'informado') + '.');
  }
  return parsed.data;
}

export function validId(value: string | undefined): string {
  const parsed = z.uuid().safeParse(value);
  if (!parsed.success) throw new HttpError(404, 'Registro não encontrado.');
  return parsed.data;
}

export function appOrigin() {
  const renderOrigin = process.env.RENDER === 'true' ? process.env.RENDER_EXTERNAL_URL : undefined;
  const onVercel = process.env.VERCEL === '1';
  const productionHost = process.env.VERCEL_ENV === 'production' ? process.env.VERCEL_PROJECT_PRODUCTION_URL : undefined;
  const vercelHost = onVercel && (productionHost || process.env.VERCEL_URL);
  const configured = process.env.APP_ORIGIN || renderOrigin || (vercelHost ? 'https://' + vercelHost : undefined);
  const requiresHttps = process.env.NETLIFY || onVercel || process.env.NODE_ENV === 'production';
  if (!configured) {
    if (requiresHttps) throw new Error('APP_ORIGIN ausente');
    return 'http://localhost:3000';
  }
  const url = new URL(configured);
  if (url.origin !== configured || (requiresHttps && url.protocol !== 'https:')) throw new Error('APP_ORIGIN inválida');
  return url.origin;
}

export function checkOrigin(req: Request) {
  if (!['GET','HEAD','OPTIONS'].includes(req.method) && req.headers.get('origin') !== appOrigin()) {
    throw new HttpError(403, 'A origem da solicitação não foi autorizada.');
  }
}

export function fixturesEnabled() {
  const origin = appOrigin();
  return !process.env.NETLIFY && process.env.VERCEL !== '1' && process.env.NODE_ENV !== 'production' &&
    process.env.ALLOW_LOCAL_FIXTURES === '1' && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
}
