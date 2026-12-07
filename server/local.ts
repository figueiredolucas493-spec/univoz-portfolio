import { createServer } from 'node:http';
import { configuredOrigin, handle } from './api';
import { webRequest, writeResponse } from './node-http';

const origin = configuredOrigin();
createServer((request, response) => {
  Promise.resolve()
    .then(() => handle(webRequest(request, origin), request.socket.remoteAddress))
    .then(result => writeResponse(result, response))
    .catch(() => {
      if (!response.headersSent) response.writeHead(500);
      response.end();
    });
}).listen(Number(process.env.API_PORT ?? 8788), '127.0.0.1', () => console.log('API UniVoz iniciada.'));
