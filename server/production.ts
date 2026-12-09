import { readFileSync, readdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { configuredOrigin, handle } from './api';
import { webRequest, writeResponse } from './node-http';

const origin = configuredOrigin();
const port = Number(process.env.PORT ?? '3000');
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT inválida.');

const types: Record<string, string> = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/vnd.microsoft.icon',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
};
const headers = {
  'Content-Security-Policy': "default-src 'self'; img-src 'self' blob: data:; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; connect-src 'self'; base-uri 'self'; form-action 'self'; object-src 'none'; frame-ancestors 'none'",
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Referrer-Policy': 'same-origin',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
};

// Build-time asset names are the only filesystem paths used by this server.
const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const assets = new Map<string, Buffer>();
for (const file of readdirSync(dist, { recursive: true, withFileTypes: true })) {
  if (!file.isFile()) continue;
  const path = join(file.parentPath, file.name);
  const route = '/' + path.slice(dist.length).replaceAll('\\', '/');
  assets.set(route, readFileSync(path));
}
if (!assets.has('/index.html')) throw new Error('Execute npm run build antes de iniciar o servidor.');

const server = createServer({ requestTimeout: 30_000, headersTimeout: 10_000 }, async (request, response) => {
  for (const [name, value] of Object.entries(headers)) response.setHeader(name, value);
  try {
    const incoming = webRequest(request, origin);
    const pathname = new URL(incoming.url).pathname;
    if (pathname === '/api' || pathname.startsWith('/api/')) {
      return await writeResponse(await handle(incoming, request.socket.remoteAddress), response);
    }

    if (incoming.method !== 'GET' && incoming.method !== 'HEAD') {
      response.writeHead(405, { Allow: 'GET, HEAD' }).end();
      return;
    }

    const route = assets.has(pathname) ? pathname : '/index.html';
    if (route !== pathname && (pathname.startsWith('/assets/') || extname(pathname))) {
      response.writeHead(404).end();
      return;
    }
    const contents = assets.get(route)!;
    response.writeHead(200, {
      'Content-Type': types[extname(route)] ?? 'application/octet-stream',
      'Content-Length': contents.length,
      'Cache-Control': route.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
    });
    response.end(incoming.method === 'HEAD' ? undefined : contents);
  } catch (error) {
    console.error('Falha ao responder', error instanceof Error ? error.name : 'Erro desconhecido');
    if (!response.headersSent) response.writeHead(500);
    response.end();
  }
});
server.listen(port, '0.0.0.0', () => console.log('UniVoz escutando na porta', port));
