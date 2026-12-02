import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { configuredOrigin, handle } from './api';

const origin = configuredOrigin();
async function run(incoming: IncomingMessage,outgoing: ServerResponse) {
  const method = incoming.method ?? 'GET';
  const stream = !['GET','HEAD'].includes(method) ? Readable.toWeb(incoming) as ReadableStream<Uint8Array> : undefined;
  const req = new Request(new URL(incoming.url ?? '/',origin), {
    method, headers: new Headers(Object.entries(incoming.headers).flatMap(([key,value]) =>
      value === undefined ? [] : (Array.isArray(value) ? value : [value]).map(v => [key,v] as [string,string]))),
    ...stream && { body:stream,duplex:'half' },
  });
  const response = await handle(req,incoming.socket.remoteAddress);
  outgoing.writeHead(response.status,Object.fromEntries(response.headers.entries()));
  if (response.body) await pipeline(Readable.fromWeb(response.body as Parameters<typeof Readable.fromWeb>[0]),outgoing);
  else outgoing.end();
}
createServer((req,res) => {
  run(req,res).catch(() => {
    if (!res.headersSent) res.writeHead(500);
    res.end();
  });
}).listen(Number(process.env.API_PORT ?? 8788),'127.0.0.1',() => console.log('API UniVoz iniciada.'));
