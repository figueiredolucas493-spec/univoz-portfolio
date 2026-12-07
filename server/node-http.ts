import type { IncomingMessage, ServerResponse } from 'node:http';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

export function webRequest(incoming: IncomingMessage, origin: string) {
  const url = new URL(incoming.url ?? '/', origin);
  if (url.origin !== origin) throw new Error('Origem inválida na URL da requisição.');
  const method = incoming.method ?? 'GET';
  const input = method === 'GET' || method === 'HEAD' ? undefined : incoming;
  const headers = new Headers();
  for (const [key, value] of Object.entries(incoming.headers)) {
    if (value === undefined) continue;
    for (const part of Array.isArray(value) ? value : [value]) headers.append(key, part);
  }
  return new Request(url, {
    method,
    headers,
    ...input && { body: Readable.toWeb(input) as ReadableStream<Uint8Array>, duplex: 'half' },
  });
}

export async function writeResponse(response: Response, outgoing: ServerResponse) {
  outgoing.writeHead(response.status, Object.fromEntries(response.headers.entries()));
  if (response.body) {
    await pipeline(Readable.fromWeb(response.body as Parameters<typeof Readable.fromWeb>[0]), outgoing);
  } else {
    outgoing.end();
  }
}
