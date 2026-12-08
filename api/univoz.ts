import { isIP } from 'node:net';
import { configuredOrigin, handle } from '../server/api.js';
import { json } from '../server/http.js';

const routeKey = '__univoz_route';

export default {
  fetch(request: Request) {
    const url = new URL(request.url);
    const routes = url.searchParams.getAll(routeKey);
    if (routes.length > 1) return json({ error: 'Caminho inválido.' }, 400);
    if (routes.length === 1) {
      const route = routes[0];
      if (!/^[a-z0-9-]+(?:\/[a-z0-9-]+)*$/i.test(route)) {
        return json({ error: 'Caminho inválido.' }, 400);
      }
      url.pathname = '/api/' + route;
      url.searchParams.delete(routeKey);
    }
    if (!url.pathname.startsWith('/api/') || url.pathname === '/api/univoz') {
      return json({ error: 'Página não encontrada.' }, 404);
    }

    const clientIp = request.headers.get('x-vercel-forwarded-for');
    const ip = process.env.VERCEL === '1' && clientIp && isIP(clientIp) ? clientIp : undefined;
    const original = new URL(url.pathname + url.search, configuredOrigin());
    return handle(new Request(original, request), ip);
  },
};
