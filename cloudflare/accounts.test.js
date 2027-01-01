// Moves accounts from a computer to the Cloudflare version, then signs in there. Run after "npm run build:cloudflare".
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import https from 'node:https';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn, execFile } from 'node:child_process';
const ROOT = path.resolve(import.meta.dirname, '..'), PORT = 8793, HOST = `localhost:${PORT}`, SITE = `https://${HOST}`, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jofa-acc-')), rnd = n => crypto.randomBytes(n).toString('hex');
const S = { DATA_KEY: crypto.randomBytes(32).toString('base64'), ADMIN_PATH: '/' + rnd(12), PRIVATE_PATH: '/' + rnd(16), SETUP_CODE: rnd(10).toUpperCase() }, PW = rnd(12), PW2 = rnd(12);
Object.assign(process.env, { DATA_DIR: dir }); delete process.env.DATA_KEY; // the computer has a key of its own
let run, log = '', A, db, secret, codes;
const ask = (p, body, cookie) => new Promise((ok, no) => { const r = https.request({ host: '127.0.0.1', port: PORT, servername: 'localhost', rejectUnauthorized: false, path: p, method: body ? 'POST' : 'GET', headers: { host: HOST, 'user-agent': 'Mozilla/5.0 (iPhone) Safari/1', ...(body ? { origin: SITE, 'content-type': 'application/json' } : {}), ...(cookie ? { cookie } : {}) } }, m => { let t = ''; m.on('data', d => { t += d; }); m.on('end', () => { let o; try { o = JSON.parse(t); } catch { /* a page */ } ok({ status: m.statusCode, text: t, o, cookie: m.headers['set-cookie']?.[0].split(';')[0] }); }); }); r.on('error', no); r.end(body && JSON.stringify(body)); });
const api = (act, body = {}, cookie) => ask(`${S.ADMIN_PATH}/do/${act}`, body, cookie);
const copy = () => new Promise(r => execFile(process.execPath, [path.join(ROOT, 'cloudflare/copy.js'), SITE], { env: { ...process.env, SETUP_CODE: S.SETUP_CODE, ADMIN_PATH: S.ADMIN_PATH, ACCOUNTS: '1', NODE_TLS_REJECT_UNAUTHORIZED: '0', NODE_NO_WARNINGS: '1' } }, (e, out, err) => r({ ok: !e, text: out + err })));
before(async () => {
  await import('../lib/db.js'); ({ db } = await import('../lib/platform.js')); A = await import('../lib/admin/auth.js'); const add = (id, name, main, joined) => db.prepare("INSERT INTO admins(id, name, login, main, perms, created, joined) VALUES(?,?,?,?,'[\"news\"]','2026-01-01',?)").run(id, name, `${name.toLowerCase()}@example.org`, main, joined);
  add(1, 'Ifeanyi', 2, 1); add(2, 'Ngozi', 0, 1); add(3, 'Bamidele', 0, 0); await A.setPassword(1, PW); await A.setPassword(2, PW2); secret = A.newTotp(); A.keep(1, secret, 0); codes = A.newBackup(1);
  fs.writeFileSync(path.join(dir, 'vars'), Object.entries(S).map(([k, v]) => `${k}="${v}"`).join('\n'), { mode: 0o600 });
  run = spawn(path.join(ROOT, 'node_modules/.bin/wrangler'), ['dev', '--local', '--port', PORT, '--local-protocol', 'https', '--persist-to', path.join(dir, 'state'), '--env-file', path.join(dir, 'vars'), '--var', `SITE_URL:${SITE}`, 'MAIL_FROM:', '--show-interactive-dev-session=false'], { cwd: ROOT, detached: true, env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } });
  for (const s of [run.stdout, run.stderr]) s.on('data', d => { log += d; });
  let up; for (let i = 0; i < 90 && !up; i++) { await new Promise(r => setTimeout(r, 500)); up = await ask('/').then(r => r.status === 200, () => false); } assert.ok(up, log.slice(-3000));
});
after(() => { try { process.kill(-run.pid); } catch { /* already stopped */ } fs.rmSync(dir, { recursive: true, force: true }); });
test('people sign in on the new site with what they already use', async () => {
  const c = await copy(); assert.ok(c.ok, c.text + log.slice(-2000)); assert.match(c.text, /2 accounts/); for (const s of [secret, PW]) assert.ok(!(c.text + log).includes(s));
  assert.notEqual((await api('begin')).o.stage, 'setup'); assert.match((await copy()).text, /Not allowed/);
  assert.equal((await api('signin', { login: 'ifeanyi@example.org', password: PW + 'x' })).status, 401);
  const r = await api('signin', { login: 'ifeanyi@example.org', password: PW }); assert.equal(r.o.stage, 'code', r.text); const d = await api('code', { code: A.totpAt(secret, Math.floor(Date.now() / 30000)) }, r.cookie); assert.equal(d.status, 200, d.text);
  const r2 = await api('signin', { login: 'ifeanyi@example.org', password: PW }), b = await api('code', { code: codes[0] }, r2.cookie); assert.equal(b.status, 200, b.text);
  assert.equal((await api('signin', { login: 'ngozi@example.org', password: PW2 })).status, 200); assert.equal((await api('signin', { login: 'bamidele@example.org', password: PW2 })).status, 401);
});
test('nothing went wrong behind the scenes', () => assert.doesNotMatch(log, /Uncaught|TypeError|SQLITE|SqliteError|ERROR/i, log.slice(-3000)));
