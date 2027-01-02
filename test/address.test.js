// The admin on an address of its own, apart from the public website.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jofa-own-')), OWN = 'quiet.localhost:4431', MAIN = 'localhost:4431', ROOT = path.resolve(import.meta.dirname, '..');
Object.assign(process.env, { DATA_DIR: dir, PORT: '4431', ADMIN_SITE: `http://${OWN}` }); let server, door, P, db;
const ask = (host, p, { method = 'GET', headers = {}, body } = {}) => new Promise((ok, no) => { const r = http.request({ port: 4431, host: '127.0.0.1', path: p, method, headers: { host, ...headers } }, x => { const b = []; x.on('data', d => b.push(d)); x.on('end', () => ok({ status: x.statusCode, headers: x.headers, text: Buffer.concat(b).toString() })); }); r.on('error', no); r.end(body); });
const act = (host, a, body = {}, origin = `http://${host}`) => ask(host, `${door}/do/${a}`, { method: 'POST', headers: { origin, 'content-type': 'application/json' }, body: JSON.stringify(body) });
before(async () => { const { listener } = await import('../lib/app.js'); P = await import('#platform'); db = P.db; door = P.adminPath(); server = http.createServer(listener); await new Promise(r => server.listen(4431, '127.0.0.1', r)); });
after(() => { server.close(); fs.rmSync(dir, { recursive: true, force: true }); });

test('the admin opens on its own address, as an app of its own', async () => {
  const r = await ask(OWN, door); assert.equal(r.status, 200); assert.match(r.text, /JOFA admin/); assert.match(r.headers['x-robots-tag'], /noindex/);
  const m = JSON.parse((await ask(OWN, door + '/app.webmanifest')).text); assert.equal(m.name, 'JOFA Admins'); assert.equal(m.scope, door); assert.equal((await act(OWN, 'begin')).status, 200); assert.equal((await act(OWN, 'begin', {}, `http://${MAIN}`)).status, 403, 'never from a page on the other address');
  for (const p of [r.text.match(/src="(\/assets\/[^"]+\.js)"/)[1], '/img/admins-192.png', '/push-admins.js', door + '/preview', door + '/attendance', door + '/survey']) assert.equal((await ask(OWN, p)).status, 200, p);
});
test('its own address shows nothing to anyone without the private part', async () => {
  for (const p of ['/', '/fixtures', '/admin', '/robots.txt', '/sitemap.xml', '/site.webmanifest', '/api/search?q=jofa', '/api/live?at=/', door.slice(0, -1), door + 'x', P.privatePath() + '/register', P.privatePath() + '/card']) { const r = await ask(OWN, p); assert.equal(r.status, 404, p); assert.ok(!r.text.includes(door.slice(1))); }
  assert.equal((await ask('other.localhost:4431', door)).status, 421); assert.equal((await ask(OWN, '/api/form/contact', { method: 'POST', headers: { origin: `http://${OWN}` }, body: '{}' })).status, 404);
});
test('the old link leads to the new one, and the public website never says where it is', async () => {
  for (const p of ['', '/preview', '?a=1']) { const r = await ask(MAIN, door + p); assert.equal(r.status, 302); assert.equal(r.headers.location, `http://${OWN}${door}${p}`); assert.equal(r.headers['cache-control'], 'no-store'); }
  const old = await act(MAIN, 'begin'); assert.equal(old.status, 410); assert.match(JSON.parse(old.text).error, /moved to its own address/); assert.notEqual((await act(MAIN, 'chatgot', { a: 'x' })).status, 410);
  for (const p of ['/', '/news', '/contact', '/robots.txt', '/sitemap.xml', '/llms.txt', '/site.webmanifest', '/no-such-page']) { const r = await ask(MAIN, p); assert.ok(r.status === 200 || p === '/no-such-page', p); assert.ok(!(r.text + JSON.stringify(r.headers)).includes('quiet'), p); }
  assert.equal((await ask(MAIN, P.privatePath() + '/register')).status, 200, 'the scanning page stays where it was'); assert.ok(db.prepare("SELECT value FROM switches WHERE name='moved'").get().value > 0);
});
test('biometrics made on the main address work on the new one, and a wrong address is refused', async () => {
  const { KEY_SITES } = await import('../lib/config.js'); assert.equal(KEY_SITES.get(`http://${OWN}`), 'localhost'); assert.equal(KEY_SITES.get(`http://${MAIN}`), 'localhost');
  await Promise.all(['http://evil.example:4431', `http://${OWN}/x`, `https://${OWN}`, `http://${MAIN}`, 'http://www.localhost:4431'].map(async v => { const r = spawnSync(process.execPath, ['-e', "import('./lib/config.js').then(()=>process.exit(0),()=>process.exit(3))"], { cwd: ROOT, env: { ...process.env, ADMIN_SITE: v } }); assert.equal(r.status, 3, v); }));
});
