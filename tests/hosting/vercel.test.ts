import assert from 'node:assert/strict';
import { test } from 'node:test';
import handler from '../../api/univoz';

test('Vercel entrega a API, mantém a origem HTTPS e desativa as contas locais', async () => {
  const database = new URL(process.env.DATABASE_URL ?? '');
  assert.ok(['127.0.0.1', 'localhost'].includes(database.hostname) && database.pathname === '/univoz_test');
  const origin = 'https://univoz-test.vercel.app';
  process.env.APP_ORIGIN = '';
  process.env.VERCEL = '1';
  process.env.VERCEL_URL = 'univoz-test-commit.vercel.app';
  process.env.VERCEL_ENV = 'production';
  process.env.VERCEL_PROJECT_PRODUCTION_URL = 'univoz-test.vercel.app';
  process.env.ALLOW_LOCAL_FIXTURES = '1';
  const api = origin + '/api/univoz?__univoz_route=';
  const health = await handler.fetch(new Request(api + 'health'));
  assert.equal(health.status, 200);
  assert.deepEqual(await health.json(), { status: 'ok' });

  const config = await handler.fetch(new Request(api + 'config'));
  assert.equal((await config.json()).demo, false);

  function login(from: string) {
    return handler.fetch(new Request(api + 'auth%2Flogin', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: from },
      body: JSON.stringify({
        institution: 'uepb-demo', identifier: 'estudante@demo.univoz.test', password: 'UniVoz.Demo.2026',
      }),
    }));
  }
  assert.equal((await login('https://outro.example')).status, 403);
  assert.equal((await login('https://univoz-test-commit.vercel.app')).status, 403);
  const signedIn = await login(origin);
  assert.equal(signedIn.status, 200);
  const session = signedIn.headers.get('set-cookie') ?? '';
  assert.match(session, /\bHttpOnly\b/);
  assert.match(session, /\bSecure\b/);
  const me = await handler.fetch(new Request(origin + '/api/auth/me', {
    headers: { cookie: session.split(';')[0] },
  }));
  assert.equal(me.status, 200);
  assert.equal((await me.json()).role, 'student');
});
