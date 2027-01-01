// Runs the Cloudflare version on this computer, the way the public site runs, and compares it with the ordinary one.
// Run after "npm run build:cloudflare". Everything it makes is in a temporary folder.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import https from 'node:https';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn, execFile } from 'node:child_process';
const ROOT = path.resolve(import.meta.dirname, '..'), PORT = 8791, HOST = `localhost:${PORT}`, SITE = `https://${HOST}`, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jofa-cf-'));
const rnd = n => crypto.randomBytes(n).toString('hex'), S = { DATA_KEY: crypto.randomBytes(32).toString('base64'), ADMIN_PATH: '/' + rnd(12), PRIVATE_PATH: '/' + rnd(16), SETUP_CODE: rnd(10).toUpperCase() }, PW = rnd(12);
Object.assign(process.env, { DATA_DIR: dir, SITE_URL: SITE, ADMIN_PATH: S.ADMIN_PATH, PRIVATE_PATH: S.PRIVATE_PATH, DATA_KEY: S.DATA_KEY, TRUST_PROXY: '1' });
let run, plain, log = '', main; const got = [], rung = [], post = http.createServer((q, r) => { const b = []; q.on('data', d => b.push(d)); q.on('end', () => { if (q.url.startsWith('/push')) { rung.push({ to: new URL(q.url, 'http://x').searchParams.get('to'), head: q.headers, size: Buffer.concat(b).length }); return r.writeHead(201).end(); } got.push({ key: q.headers.authorization, ...JSON.parse(Buffer.concat(b)) }); r.setHeader('content-type', 'application/json'); r.end('{"id":"1"}'); }); }); // stands in for the email company and the push services
const ask = (p, { method = 'GET', headers = {}, body, local } = {}) => new Promise((ok, no) => { const r = (local ? http : https).request({ host: '127.0.0.1', port: local ? 4496 : PORT, servername: 'localhost', rejectUnauthorized: false, path: p, method, headers: { host: HOST, 'user-agent': 'Mozilla/5.0 (iPhone) Safari/1', ...(body ? { 'content-length': Buffer.byteLength(body) } : {}), ...headers } }, x => { const b = []; x.on('data', d => b.push(d)); x.on('end', () => { const raw = Buffer.concat(b); let o; try { o = JSON.parse(raw); } catch { /* a page */ } ok({ status: x.statusCode, headers: x.headers, text: raw.toString(), raw, o }); }); }); r.on('error', no); r.end(body); });
const api = (who, act, body = {}, headers = {}) => ask(`${S.ADMIN_PATH}/do/${act}`, { method: 'POST', headers: { origin: SITE, 'content-type': 'application/json', ...(who?.cookie ? { cookie: who.cookie } : {}), ...(who?.csrf ? { 'x-jofa': who.csrf } : {}), ...headers }, body: Buffer.isBuffer(body) ? body : JSON.stringify(body) });
const jar = r => r.headers['set-cookie'][0].split(';')[0];
const copy = code => new Promise(r => execFile(process.execPath, [path.join(ROOT, 'cloudflare/copy.js'), SITE], { env: { ...process.env, SETUP_CODE: code, NODE_TLS_REJECT_UNAUTHORIZED: '0', NODE_NO_WARNINGS: '1' } }, (e, out, err) => r({ ok: !e, text: out + err })));
before(async () => {
  await new Promise(r => post.listen(4495, '127.0.0.1', r));
  fs.writeFileSync(path.join(dir, 'vars'), Object.entries({ ...S, MAIL_KEY: 'test-key' }).map(([k, v]) => `${k}="${v}"`).join('\n'), { mode: 0o600 });
  run = spawn(path.join(ROOT, 'node_modules/.bin/wrangler'), ['dev', '--local', '--port', PORT, '--local-protocol', 'https', '--persist-to', path.join(dir, 'state'), '--env-file', path.join(dir, 'vars'), '--var', `SITE_URL:${SITE}`, 'MAIL_FROM:JOFA <hello@example.org>', 'MAIL_URL:http://127.0.0.1:4495/', 'PUSH_URL:http://127.0.0.1:4495/push?to=', '--show-interactive-dev-session=false'], { cwd: ROOT, detached: true, env: { ...process.env, WRANGLER_SEND_METRICS: 'false', WRANGLER_HIDE_BANNER: 'true', CI: '1' } });
  for (const s of [run.stdout, run.stderr]) s.on('data', d => { log += d; });
  let up; for (let i = 0; i < 90 && !up; i++) { await new Promise(r => setTimeout(r, 500)); up = await ask('/').then(r => r.status === 200, () => false); } assert.ok(up, log.slice(-3000));
  const { listener } = await import('../lib/app.js'); plain = http.createServer(listener); await new Promise(r => plain.listen(4496, '127.0.0.1', r));
});
after(() => { try { process.kill(-run.pid); } catch { /* already stopped */ } plain?.close(); post.close(); fs.rmSync(dir, { recursive: true, force: true }); });

test('content comes over only with the setup code', async () => {
  assert.match((await copy('WRONG-WRONG-WRONG-WRONG')).text, /Not allowed/); const r = await copy(S.SETUP_CODE); assert.ok(r.ok, r.text + log.slice(-2000)); assert.match(r.text, /teams: 5/);
});
test('every public page is the same as on an ordinary server', async () => {
  const same = t => t.replace(/[a-z0-9]{8}\.[\w-]{16}\.[\w-]{43}/g, 'PASS'), list = [...(await ask('/sitemap.xml')).text.matchAll(/<loc>https:\/\/[^/]+([^<]*)</g)].map(m => m[1]); assert.ok(list.length > 25, `${list.length} pages`);
  for (const p of [...list, '/robots.txt', '/llms.txt', '/matches.ics', '/no-such-page', '/api/search?q=jofa']) { const a = await ask(p), b = await ask(p, { local: true }); assert.equal(a.status, b.status, p); const cut = t => same(t).replace(/DTSTAMP:\w+/g, '').replace(/"now":\d{13}/g, '').replace(/(\.\d{6})\d+/g, '$1'); if (cut(a.text) !== cut(b.text)) { const x = cut(a.text), y = cut(b.text); let i = 0; while (x[i] === y[i]) i++; assert.fail(`${p} differs at ${i}: ${x.slice(i - 60, i + 80)} <> ${y.slice(i - 60, i + 80)}`); } for (const h of ['content-security-policy', 'x-frame-options', 'strict-transport-security', 'x-content-type-options', 'referrer-policy', 'cache-control']) assert.equal(a.headers[h], b.headers[h], `${p} ${h}`); }
});
test('files are served with the protective headers, and nothing private is among them', async () => {
  const js = (await ask('/')).text.match(/src="(\/assets\/[^"]+\.js)"/)[1], r = await ask(js); assert.equal(r.status, 200); assert.match(r.headers['cache-control'], /immutable/); assert.match(r.headers['content-security-policy'], /default-src 'none'/); assert.equal(r.headers['x-content-type-options'], 'nosniff');
  for (const p of ['/.vite/manifest.json', '/_headers', '/wrangler.jsonc', '/data/key', '/worker.js', '/admin', '/load']) assert.equal((await ask(p)).status, 404, p); const ph = await ask('/people/nobody-here.webp'); assert.match(ph.headers['content-type'], /svg/);
  assert.equal((await ask('/', { headers: { host: 'evil.example' } })).status, 421); for (const p of ['/', '/sitemap.xml', '/no-such-page']) for (const s of [S.ADMIN_PATH, S.PRIVATE_PATH]) assert.ok(!(await ask(p)).text.includes(s.slice(1)));
});
test('the first owner signs up, and content can no longer be loaded', async () => {
  const { totpAt } = await import('../lib/admin/auth.js'); assert.equal((await api(null, 'begin')).o.stage, 'setup'); const b = { code: S.SETUP_CODE, name: 'Adaeze Okonkwo', login: 'adaeze@example.org', password: PW };
  assert.equal((await api(null, 'setup', { ...b, code: 'WRONG' })).status, 403); const r = await api(null, 'setup', b); assert.equal(r.o.stage, 'enrol', r.text + log.slice(-1500)); assert.match(r.headers['set-cookie'][0], /Secure/);
  const d = await api({ cookie: jar(r) }, 'code', { code: totpAt(r.o.secret, Math.floor(Date.now() / 30000)) }); assert.equal(d.status, 200, d.text); main = { cookie: jar(d), csrf: d.o.csrf }; assert.equal((await api(main, 'home')).status, 200);
  assert.equal((await api(null, 'signin', { login: b.login, password: 'wrong wrong wrong' })).status, 401); assert.equal((await api(null, 'signin', { login: b.login, password: PW })).o.stage, 'code'); assert.match((await copy(S.SETUP_CODE)).text, /Not allowed/);
});
test('fingerprint sign-in works', async () => {
  const k = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' }), id = crypto.randomBytes(20), sha = b => crypto.createHash('sha256').update(b).digest(), u = b => Buffer.from(b).toString('base64url');
  const make = (type, challenge, flags, n) => { const count = Buffer.alloc(4); count.writeUInt32BE(n); const len = Buffer.alloc(2); len.writeUInt16BE(id.length); return { client: Buffer.from(JSON.stringify({ type, challenge, origin: SITE, crossOrigin: false })), auth: Buffer.concat([sha('localhost'), Buffer.from([flags]), count, ...(flags & 64 ? [Buffer.alloc(16), len, id, Buffer.alloc(8)] : [])]) }; };
  const q = (await api(main, 'keynew')).o, m = make('webauthn.create', q.challenge, 69, 1), a = await api(main, 'keyadd', { id: u(id), client: u(m.client), auth: u(m.auth), key: u(k.publicKey.export({ format: 'der', type: 'spki' })) }); assert.equal(a.status, 200, a.text);
  const s = make('webauthn.get', (await api(null, 'keyask')).o.challenge, 5, 2), sig = crypto.sign('sha256', Buffer.concat([s.auth, sha(s.client)]), k.privateKey), b = { id: u(id), client: u(s.client), auth: u(s.auth), sig: u(sig) }; const bad = await api(null, 'keyin', { ...b, sig: u(Buffer.from(sig).fill(1, 10, 20)) }); assert.ok(bad.status >= 400);
  const s2 = make('webauthn.get', (await api(null, 'keyask')).o.challenge, 5, 3), ok = await api(null, 'keyin', { id: u(id), client: u(s2.client), auth: u(s2.auth), sig: u(crypto.sign('sha256', Buffer.concat([s2.auth, sha(s2.client)]), k.privateKey)) }); assert.equal(ok.status, 200, ok.text);
});
test('pictures can be added, and forms arrive locked', async () => {
  const png = fs.readFileSync(path.join(ROOT, 'public/img/icon-180.png')), r = await api(main, 'upload', png, { 'content-type': 'image/png' }); assert.equal(r.status, 200, r.text); const g = await ask(r.o.file); assert.equal(g.status, 200); assert.equal(g.headers['content-type'], 'image/png'); assert.ok(g.raw.length > 500);
  const pass = (await ask('/contact')).text.match(/"pass":"([^"]+)"/)[1]; await new Promise(r => setTimeout(r, 3000)); const f = await ask('/api/form/contact', { method: 'POST', headers: { origin: SITE, 'content-type': 'application/json' }, body: JSON.stringify({ pass, website: '', values: { name: 'Chinedu Balogun', email: 'chinedu@example.org', phone: '0800 000 0000', message: 'When does training start?' } }) }); assert.ok(f.status < 300, f.text);
  const l = await api(main, 'list', { of: 'forms' }); assert.equal(l.status, 200); assert.match(l.text, /Chinedu/);
  assert.equal((await ask('/api/form/contact', { method: 'POST', headers: { origin: 'https://evil.example', 'content-type': 'application/json' }, body: '{}' })).status, 403);
});
test('emails go out by themselves', async () => {
  for (let i = 0; i < 40 && !got.length; i++) await new Promise(r => setTimeout(r, 250)); assert.equal(got.length, 1, log.slice(-1500)); assert.deepEqual(got[0].to, ['chinedu@example.org']); assert.equal(got[0].from, 'JOFA <hello@example.org>'); assert.equal(got[0].key, 'Bearer test-key'); assert.match(got[0].text, /^Dear Chinedu,/);
  await new Promise(r => setTimeout(r, 500)); const l = (await api(main, 'list', { of: 'forms' })).o; assert.equal(l.sending, true); assert.equal(l.rows[0].mails[0].status, 'sent');
});
test('notifications share the alarm with the emails, and go out by themselves', async () => {
  const k = (await ask('/api/push/key', { method: 'POST', headers: { origin: SITE, 'content-type': 'application/json' }, body: '{}' })); assert.equal(k.status, 200, k.text); assert.equal(Buffer.from(JSON.parse(k.text).key, 'base64url').length, 65); const ec = crypto.createECDH('prime256v1'), sub = { endpoint: 'https://web.push.apple.com/' + rnd(20), keys: { p256dh: ec.generateKeys().toString('base64url'), auth: crypto.randomBytes(16).toString('base64url') } };
  const save = o => ask('/api/push/save', { method: 'POST', headers: { origin: o, 'content-type': 'application/json' }, body: JSON.stringify({ sub, topics: ['news'], teams: [] }) }); assert.equal((await save('https://evil.example')).status, 403); assert.equal((await save(SITE)).status, 200); const s = await api(main, 'pushsend', { title: 'Kit day', body: 'Bring your boots.', url: '/join' }); assert.equal(s.status, 200, s.text);
  const night = s.o.due > Date.now() + 1000; for (let i = 0; i < (night ? 12 : 40) && !rung.length; i++) await new Promise(r => setTimeout(r, 250)); if (night) { assert.equal(rung.length, 0, 'it waits for the morning'); assert.equal((await api(main, 'pushstop', { id: s.o.id })).status, 200); return; }
  assert.equal(rung.length, 1, log.slice(-1500)); assert.equal(rung[0].to, sub.endpoint); assert.match(rung[0].head.authorization, /^vapid t=/); assert.equal(rung[0].head['content-encoding'], 'aes128gcm'); assert.ok(rung[0].size > 100); await new Promise(r => setTimeout(r, 700)); assert.equal((await api(main, 'list', { of: 'push' })).o.last[0].sent, 1);
});
test('nothing went wrong behind the scenes', () => assert.doesNotMatch(log, /Uncaught|TypeError|SQLITE|SqliteError|ERROR/i, log.slice(-3000)));
