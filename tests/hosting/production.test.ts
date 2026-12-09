import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { test } from 'node:test';
import { setTimeout } from 'node:timers/promises';

test('servidor de publicação entrega navegação, arquivos e sessão HTTPS', { timeout: 15_000 }, async () => {
  const database = new URL(process.env.DATABASE_URL ?? '');
  assert.ok(['127.0.0.1','localhost'].includes(database.hostname) && database.pathname==='/univoz_test',
    'Os testes de hospedagem usam o banco descartável univoz_test.');
  const origin = 'https://univoz-demo.onrender.com';
  const local = 'http://127.0.0.1:4198';
  const child = spawn(process.execPath, ['--import','tsx','server/production.ts'], {
    env: { ...process.env, APP_ORIGIN:'', NODE_ENV:'production', PORT:'4198', RENDER:'true', RENDER_EXTERNAL_URL:origin },
    stdio:'inherit',
  });
  const exit = once(child,'exit');
  try {
    let health: Response | undefined;
    for (let tries=0; tries<60; tries++) {
      try { health=await fetch(local+'/api/health'); break; } catch { await setTimeout(100); }
    }
    assert.equal(health?.status,200);
    assert.deepEqual(await health!.json(),{status:'ok'});

    const page = await fetch(local+'/demandas');
    const html = await page.text();
    assert.match(html, /<title>UniVoz/);
    assert.ok(page.headers.has('content-security-policy'));
    const assetPath = html.match(/src="(\/assets\/[^"]+\.js)"/)?.[1];
    assert.ok(assetPath);
    const asset = await fetch(local+assetPath,{method:'HEAD'});
    assert.match(asset.headers.get('content-type') ?? '', /javascript/);
    assert.match(asset.headers.get('cache-control') ?? '', /immutable/);
    assert.equal((await fetch(local+'/assets/arquivo-inexistente.js')).status,404);

    assert.match(html, /<link rel="icon" href="\/favicon-32\.png" type="image\/png" sizes="32x32"/);
    assert.match(html, /property="og:image:type" content="image\/jpeg"/);
    const sharePage = await fetch(local+'/compartilhar.html',{
      headers:{'user-agent':'WhatsApp/2.24.1.74 A'},
      redirect:'error',
    });
    assert.equal(sharePage.status,200);
    assert.match(sharePage.headers.get('content-type') ?? '', /^text\/html\b/);
    assert.equal(sharePage.headers.has('set-cookie'),false);
    const shareHtml = await sharePage.text();
    assert.equal(shareHtml,html);
    assert.match(shareHtml,/property="og:url" content="(?:https:\/\/[^"/]+)?\/compartilhar\.html"/);
    assert.match(shareHtml.slice(0,512),/property="og:title" content="UniVoz/);
    assert.match(shareHtml.slice(0,512),/property="og:image" content="(?:https:\/\/[^"/]+)?\/univoz-compartilhar\.jpg"/);
    assert.match(shareHtml,/name="twitter:image" content="(?:https:\/\/[^"/]+)?\/univoz-compartilhar\.jpg"/);
    assert.match(shareHtml,/rel="image_src" href="(?:https:\/\/[^"/]+)?\/univoz-compartilhar\.jpg"/);
    const shareImage = await fetch(local+'/univoz-compartilhar.jpg',{redirect:'error'});
    assert.equal(shareImage.status,200);
    assert.equal(shareImage.headers.get('content-type'),'image/jpeg');
    const jpeg = Buffer.from(await shareImage.arrayBuffer());
    assert.equal(jpeg.readUInt16BE(0),0xffd8);
    assert.equal(jpeg.readUInt16BE(jpeg.length-2),0xffd9);
    assert.ok(jpeg.length < 65_536);

    const favicon = await fetch(local+'/favicon-32.png');
    assert.equal(favicon.status,200);
    assert.equal(favicon.headers.get('content-type'),'image/png');
    const png = Buffer.from(await favicon.arrayBuffer());
    assert.equal(png.readUInt32BE(16),32);
    assert.equal(png.readUInt32BE(20),32);

    const fallback = await fetch(local+'/favicon.ico');
    assert.equal(fallback.status,200);
    assert.equal(fallback.headers.get('content-type'),'image/vnd.microsoft.icon');
    assert.equal(Buffer.from(await fallback.arrayBuffer()).readUInt16LE(2),1);

    const login = await fetch(local+'/api/auth/login',{
      method:'POST',
      headers:{'content-type':'application/json',origin},
      body:JSON.stringify({institution:'uepb-demo',identifier:'estudante@demo.univoz.test',password:'UniVoz.Demo.2026'}),
    });
    assert.equal(login.status,200);
    const session=login.headers.get('set-cookie') ?? '';
    assert.match(session,/\bHttpOnly\b/);
    assert.match(session,/\bSecure\b/);
    const profile = await fetch(local+'/api/auth/me',{headers:{cookie:session.split(';')[0]}});
    assert.equal(profile.status,200);
    assert.equal((await profile.json()).role,'student');
  } finally {
    child.kill('SIGTERM');
    await exit;
  }
});
