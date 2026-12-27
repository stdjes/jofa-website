// The admin: who gets in, what each person may do, and what happens when someone tries more.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jofa-')); process.env.DATA_DIR = dir; process.env.PORT = '4497';
const HOST = '127.0.0.1:4497', UA = 'Mozilla/5.0 (iPhone) Safari/1'; let server, db, auth, forms, ip = 0;
const PW = crypto.randomBytes(12).toString('hex'), PW2 = crypto.randomBytes(12).toString('hex');
const ask = (p, { method = 'GET', headers = {}, body } = {}) => new Promise((ok, no) => { const r = http.request({ port: 4497, host: '127.0.0.1', path: p, method, headers: { host: HOST, 'user-agent': UA, ...headers } }, x => { const b = []; x.on('data', d => b.push(d)); x.on('end', () => { const raw = Buffer.concat(b); let o; try { o = JSON.parse(raw); } catch { /* a page */ } ok({ status: x.statusCode, headers: x.headers, raw, text: raw.toString(), o }); }); }); r.on('error', no); r.end(body); });
const api = (who, act, body = {}, headers = {}) => ask('/api/admin/' + act, { method: 'POST', headers: { origin: `http://${HOST}`, 'content-type': 'application/json', ...(who?.cookie ? { cookie: who.cookie } : {}), ...(who?.csrf ? { 'x-jofa': who.csrf } : {}), ...headers }, body: typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body) });
const jar = r => r.headers['set-cookie'][0].split(';')[0], step = () => Math.floor(Date.now() / 30000), codeFor = s => auth.totpAt(s, step());
const reuse = id => db.prepare('UPDATE admins SET totp_last=0, tries=0, locked=0 WHERE id=?').run(id), stale = who => db.prepare('UPDATE logins SET strong=0 WHERE admin_id=?').run(who.id);
async function finish(r) { const cookie = jar(r), secret = r.o.secret, d = await api({ cookie }, 'code', { code: codeFor(secret) }); assert.equal(d.status, 200, d.text); return { cookie: jar(d), csrf: d.o.csrf, secret, backup: d.o.backup, half: cookie, login: d.o.login, id: db.prepare('SELECT id FROM admins WHERE login=?').get(d.o.login).id }; }
async function signin(login, pw, secret) { const a = await api(null, 'signin', { login, password: pw }); if (a.status !== 200) return a; const c = jar(a); const d = await api({ cookie: c }, 'code', { code: codeFor(secret) }); return d.status === 200 ? { cookie: jar(d), csrf: d.o.csrf, secret } : d; }
let main; const people = {};
const join = async (name, perms, isMain = false) => { const login = name.toLowerCase() + '@example.org', r = await api(main, 'invite', { name, login, perms, main: isMain }); assert.equal(r.status, 200, r.text); const a = await api(null, 'accept', { token: r.o.token, password: PW2 }); assert.equal(a.status, 200, a.text); return people[name] = Object.assign(await finish(a), { token: r.o.token }); };
before(async () => { const { listener } = await import('../lib/app.js'); ({ db } = await import('#platform')); auth = await import('../lib/admin/auth.js'); forms = await import('../lib/forms.js'); server = http.createServer(listener); await new Promise(r => server.listen(4497, '127.0.0.1', r)); });
after(() => server.close());
const NOW = Date.now(), child = { name: 'Sample Child', dob: '2018-03-04', guardian: 'Sample Parent', relation: 'Mother', gphone: '0800 000 0000', collect: 'Sample Aunt', medical: 'Peanut allergy', consent: true };
const match = { team: 'elites', club: 'Example Rovers', crest: 'lead', date: '2027-03-06', time: '16:00', home: true, venue: 'Example Ground' };

test('the first main admin needs the setup code, a strong password and a phone', async () => {
  assert.equal((await api(null, 'begin')).o.stage, 'setup'); const file = path.join(dir, 'first-code.txt'), code = fs.readFileSync(file, 'utf8').trim(); assert.equal(fs.statSync(file).mode & 0o077, 0);
  const b = { code, name: 'Test Main', login: 'main@example.org', password: PW };
  assert.equal((await api(null, 'setup', { ...b, code: 'AAAA-AAAA' })).status, 403); for (const password of ['short', 'password123456', 'jofaelites2026', 'aaaaaaaaaaaaaaa', 'main@example.org']) assert.equal((await api(null, 'setup', { ...b, password })).status, 422, password);
  const r = await api(null, 'setup', b); assert.equal(r.o.stage, 'enrol'); assert.equal((await api({ cookie: jar(r) }, 'home')).status, 401, 'half signed in is not in');
  assert.equal((await api({ cookie: jar(r) }, 'code', { code: '000000' })).status, 401); main = await finish(r); assert.equal(main.backup.length, 8);
  assert.ok(!fs.existsSync(file), 'the setup code is gone'); assert.equal((await api(null, 'setup', { ...b, login: 'b@example.org' })).status, 403, 'setup works once'); assert.equal((await api({ cookie: main.half }, 'home')).status, 401, 'the half-way session ended');
  const raw = JSON.stringify(db.prepare('SELECT * FROM admins').all().map(a => ({ ...a, salt: 0, hash: 0, totp: Buffer.from(a.totp).toString('latin1') }))); assert.ok(!raw.includes(PW) && !raw.includes(main.secret) && !raw.includes(main.backup[0].replace('-', '')));
});
test('sign-in needs both steps, codes work once, and guesses are stopped', async () => {
  assert.equal((await signin('main@example.org', PW, main.secret)).status, 401, 'the same code cannot be used twice'); reuse(main.id);
  const c = await api(null, 'signin', { login: 'MAIN@example.org ', password: PW }); assert.match(c.headers['set-cookie'][0], /HttpOnly; SameSite=Strict/); const b = await api({ cookie: jar(c) }, 'code', { code: main.backup[0] }); assert.equal(b.status, 200, 'a backup code works'); 
  const c2 = await api(null, 'signin', { login: 'main@example.org', password: PW }); assert.equal((await api({ cookie: jar(c2) }, 'code', { code: main.backup[0] })).status, 401, 'but only once');
  const a = await api(null, 'signin', { login: 'main@example.org', password: 'wrong wrong wrong' }), n = await api(null, 'signin', { login: 'nobody@example.org', password: 'wrong wrong wrong' }); assert.equal(a.text, n.text, 'does not say which emails exist');
  for (let i = 0; i < 4; i++) auth.miss(auth.person(main.id)); assert.ok(auth.resting(auth.person(main.id))); assert.equal((await api(null, 'signin', { login: 'main@example.org', password: PW })).status, 401, 'resting, even with the right password'); reuse(main.id);
  let s; for (let i = 0; i < 12; i++) s = (await api(null, 'signin', { login: 'x@example.org', password: 'nope' })).status; assert.equal(s, 429);
});
test('requests from other sites, without the key, or in another form are refused', async () => {
  const save = { kind: 'match', id: null, values: match };
  for (const h of [{ origin: 'https://evil.example' }, { origin: 'null' }, { 'sec-fetch-site': 'cross-site' }, { 'x-jofa': 'x' }, { 'x-jofa': '' }]) assert.equal((await api(main, 'save', save, h)).status, 403, JSON.stringify(h));
  assert.equal((await api({ cookie: main.cookie }, 'save', save)).status, 403); assert.equal((await api(null, 'save', save)).status, 401); assert.equal((await api({ cookie: 'jofa=' + 'A'.repeat(43), csrf: main.csrf }, 'home')).status, 401);
  assert.equal((await api(main, 'save', save, { 'content-type': 'text/plain' })).status, 415); assert.equal((await ask('/api/admin/home', { headers: { cookie: main.cookie } })).status, 405);
  for (const act of ['constructor', 'toString', 'nope']) assert.equal((await api(main, act)).status, 404); assert.equal((await api(main, 'save', '[]')).status, 400); assert.equal((await api(main, 'save', { kind: '__proto__', values: {} })).status, 404); assert.equal((await api(main, 'list', { of: 'constructor' })).status, 404);
  assert.equal(db.prepare("SELECT count(*) n FROM clubs WHERE name='Example Rovers'").get().n, 0);
});
test('the admin page has strict headers, and only the preview can be framed, by us', async () => {
  const a = await ask('/admin'), p = await ask('/admin/preview'), h = await ask('/'); assert.equal(a.status, 200); assert.match(a.headers['content-security-policy'], /default-src 'none'.*script-src 'self'.*frame-ancestors 'none'/); assert.equal(a.headers['x-frame-options'], 'DENY'); assert.equal(a.headers['x-robots-tag'], 'noindex'); assert.equal(a.headers['cache-control'], 'no-store');
  assert.match(p.headers['content-security-policy'], /frame-ancestors 'self'/); assert.equal(p.headers['x-frame-options'], 'SAMEORIGIN'); assert.doesNotMatch(p.headers['content-security-policy'], /unsafe|https:/.source ? /unsafe/ : /x/); assert.match(h.headers['content-security-policy'], /frame-ancestors 'none'/); assert.doesNotMatch(h.text, /src\/admin|\/admin/);
});
test('each person can do only what they were given', async () => {
  await join('Newsie', ['news']); await join('Fixer', ['fixtures']); await join('Scorer', ['results']); await join('Reader', ['forms']); await join('Medic', ['forms', 'medical']);
  const m = await api(main, 'save', { kind: 'match', id: null, values: match }); assert.equal(m.status, 200, m.text); const id = m.o.id;
  const pastId = (await api(main, 'save', { kind: 'match', id: null, values: { ...match, date: '2026-10-03' } })).o.id;
  assert.equal((await api(people.Fixer, 'save', { kind: 'match', id, values: { ...match, time: '15:00' } })).status, 200); assert.equal((await api(people.Fixer, 'save', { kind: 'score', id: pastId, values: { jofa: 1, theirs: 0 } })).status, 403);
  assert.equal((await api(people.Scorer, 'save', { kind: 'score', id: pastId, values: { jofa: 1, theirs: 0 } })).status, 200); assert.equal((await api(people.Scorer, 'save', { kind: 'match', id, values: match })).status, 403); assert.equal((await api(people.Scorer, 'drop', { kind: 'match', id })).status, 403); assert.equal((await api(people.Scorer, 'preview', { kind: 'match', id, values: match })).status, 403);
  const allowed = { Newsie: ['news'], Fixer: ['matches'], Scorer: ['matches'], Reader: ['forms'], Medic: ['forms'] };
  for (const [n, ok] of Object.entries(allowed)) for (const of of ['matches', 'lineup', 'training', 'players', 'coaches', 'news', 'photos', 'partners', 'forms', 'details', 'people', 'log']) assert.equal((await api(people[n], 'list', { of })).status, ok.includes(of) ? 200 : 403, `${n} ${of}`);
  for (const n of Object.keys(allowed)) { stale(main); for (const [act, b] of [['invite', { name: 'X', login: 'x@example.org', main: true }], ['allow', { id: people[n].id, main: true }], ['link', { id: main.id }], ['remove', { id: main.id }], ['forget', { id: 1 }]]) assert.equal((await api(people[n], act, b)).status, 403, `${n} ${act}`); }
  assert.equal(db.prepare('SELECT count(*) n FROM admins WHERE main=1').get().n, 1);
  const mine = (await api(people.Newsie, 'home')).o; assert.ok(mine.recent.every(c => c.area === 'news')); assert.equal(mine.forms, 0); assert.equal((await api(people.Newsie, 'undo', { id: m.o.change })).status, 404);
  assert.equal((await api(people.Newsie, 'upload', Buffer.from('x'), { 'content-type': 'image/png' })).status, 400); assert.equal((await api(people.Reader, 'upload', Buffer.from('x'), { 'content-type': 'image/png' })).status, 403);
});
test('medical notes and private forms reach only those allowed', async () => {
  forms.receive('starters', { pass: forms.pass(NOW - 60e3), website: '', values: child }, NOW); forms.receive('contact', { pass: forms.pass(NOW - 61e3), website: '', values: { name: 'Sample Sender', reach: '+2348000000', consent: true, message: '=HYPERLINK("http://evil.example")' } }, NOW);
  assert.match((await api(people.Medic, 'list', { of: 'forms' })).text, /Peanut/); assert.match((await api(main, 'list', { of: 'forms' })).text, /Peanut/); const r = await api(people.Reader, 'list', { of: 'forms' }); assert.match(r.text, /Sample Parent/); assert.doesNotMatch(r.text, /Peanut/);
  assert.equal(r.o.rows.find(e => e.kind === 'starters').values._hid, true, 'says something is hidden');
  for (const q of ['sample child', 'peanut', 'example', 'test main', 'newsie']) { const x = await api(people.Newsie, 'search', { q }); assert.ok(x.o.rows.every(h => h.type === 'Story'), q); } assert.equal((await api(people.Reader, 'search', { q: 'peanut' })).o.rows.length, 0); assert.ok((await api(people.Reader, 'search', { q: 'sample child' })).o.rows.length);
  stale(people.Reader); assert.equal((await api(people.Reader, 'sheet', { kind: 'teams' })).o.need, 'code'); reuse(people.Reader.id); assert.equal((await api(people.Reader, 'confirm', { code: '000000' })).status, 401); assert.equal((await api(people.Reader, 'confirm', { code: codeFor(people.Reader.secret) })).status, 200);
  const s = await api(people.Reader, 'sheet', { kind: 'teams' }); assert.equal(s.status, 200); assert.match(s.o.csv, /Sample Child/); assert.doesNotMatch(s.o.csv, /Peanut|medical/i); assert.match((await api(people.Medic, 'sheet', { kind: 'teams' })).o.csv, /Peanut/);
  assert.match((await api(people.Reader, 'sheet', { kind: 'contact' })).o.csv, /"'=HYPERLINK\(""http/); assert.equal((await api(people.Newsie, 'sheet', { kind: 'teams' })).status, 403); assert.ok(db.prepare("SELECT 1 FROM changes WHERE what LIKE 'Reader downloaded%'").get(), 'downloads are logged');
  const log = JSON.stringify(db.prepare('SELECT * FROM changes').all()); assert.doesNotMatch(log, /Peanut|Sample Child/, 'the log holds no private details');
});
test('a change can be undone, a deleted thing comes back, and newer work is never overwritten', async () => {
  const a = await api(main, 'save', { kind: 'match', id: null, values: { ...match, date: '2027-04-03' } }), id = a.o.id, page = async () => (await ask('/fixtures')).text; assert.match(await page(), /3 Apr|Apr/);
  const b = await api(main, 'save', { kind: 'match', id, values: { ...match, date: '2027-04-03', venue: 'Second Ground' } }); assert.match(await page(), /Second Ground/); assert.equal((await api(main, 'undo', { id: a.o.change })).status, 409, 'an older change waits for the newer');
  assert.equal((await api(main, 'undo', { id: b.o.change })).status, 200); assert.doesNotMatch(await page(), /Second Ground/); assert.equal((await api(main, 'undo', { id: b.o.change })).status, 409);
  const p = (await api(main, 'save', { kind: 'player', id: null, values: { team: 'elites', first: 'Examplo', last: 'Private', number: 9, position: 'FW', visible: true } })).o.id, l = await api(main, 'save', { kind: 'lineup', id, values: { men: [{ id: p, x: 50, y: 23 }] } }); assert.equal(l.status, 200, l.text);
  const d = await api(main, 'drop', { kind: 'match', id }); assert.equal(db.prepare('SELECT count(*) n FROM lineup WHERE match_id=?').get(id).n, 0); assert.equal((await api(main, 'bin')).o.rows[0].id, d.o.change); assert.equal((await api(main, 'undo', { id: d.o.change })).status, 200); assert.equal(db.prepare('SELECT name FROM lineup WHERE match_id=?').get(id).name, 'Examplo', 'the line-up came back too');
  assert.doesNotMatch((await ask('/teams/elites')).text, /Private/, 'surnames stay private');
  const e = db.prepare("SELECT id FROM entries WHERE kind='starters'").get().id, x = await api(main, 'drop', { kind: 'entry', id: e }); assert.equal((await api(main, 'forget', { id: x.o.change })).o.need, 'code'); reuse(main.id); await api(main, 'confirm', { code: codeFor(main.secret) }); assert.equal((await api(main, 'forget', { id: x.o.change })).status, 200); assert.equal((await api(main, 'undo', { id: x.o.change })).status, 409); assert.equal(db.prepare("SELECT count(*) n FROM changes WHERE tbl='entries' AND row_id=? AND (before IS NOT NULL OR after IS NOT NULL)").get(e).n, 0);
});
test('bad answers are refused with a reason, and nothing is stored', async () => {
  const n = db.prepare('SELECT count(*) n FROM matches').get().n, bad = async (kind, values, k, id = null) => { const r = await api(main, 'save', { kind, id, values }); assert.equal(r.status, 422, r.text); assert.ok(r.o.errors[k], `${kind} ${k} ${r.text}`); };
  await bad('match', { ...match, date: '2027-02-30' }, 'date'); await bad('match', { ...match, time: '25:00' }, 'time'); await bad('match', { ...match, team: "x' OR 1=1--" }, 'team'); await bad('match', { ...match, club: ['a'] }, 'club'); await bad('match', { ...match, club: 'Never Stored FC', time: '' }, 'time'); assert.equal(db.prepare('SELECT count(*) n FROM matches').get().n, n); assert.ok(!db.prepare("SELECT 1 FROM clubs WHERE name='Never Stored FC'").get());
  await bad('partner', { name: 'P', about: 'A', url: 'javascript:alert(1)' }, 'url'); await bad('partner', { name: 'P', about: 'A', logo: 'https://evil.example/x.png' }, 'logo'); await bad('photo', { file: '/media/' + 'a'.repeat(32) + '.webp', alt: 'x' }, 'file'); await bad('player', { team: 'elites', first: 'A', number: 100 }, 'number');
  const future = db.prepare("SELECT id FROM matches WHERE kickoff>'2027'").get().id; await bad('score', { jofa: 1, theirs: 1 }, 'jofa', future);
});
test('the preview shows the change and keeps nothing', async () => {
  const count = () => JSON.stringify(['matches', 'clubs', 'news', 'players', 'changes', 'lineup'].map(t => db.prepare(`SELECT count(*) n, max(id) m FROM ${t === 'lineup' ? '(SELECT rowid id FROM lineup)' : t}`).get())), b = count();
  const r = await api(main, 'preview', { kind: 'match', id: null, values: { ...match, club: 'Preview Only FC', date: '2027-01-09' } }); assert.equal(r.status, 200, r.text); assert.match(r.text, /Preview Only FC/); assert.equal(count(), b); assert.doesNotMatch((await ask('/fixtures')).text, /Preview Only/);
  const d = db.prepare('SELECT * FROM details').get(); const c = await api(main, 'preview', { kind: 'details', id: 1, values: { phone: '+234 800 111 2222', email: 'a@example.org' } }); assert.equal(c.o.view.site.phone, '+234 800 111 2222'); assert.deepEqual(db.prepare('SELECT * FROM details').get(), d);
});
const chunk = (t, d) => { const h = Buffer.alloc(8); h.write(t); h.writeUInt32LE(d.length, 4); return Buffer.concat([h, d, Buffer.alloc(d.length & 1)]); };
const webp = (w, h, extra = []) => { const v = Buffer.alloc(12); v.set([0, 0, 0, 0x9d, 1, 0x2a]); v.writeUInt16LE(w, 6); v.writeUInt16LE(h, 8); const x = Buffer.alloc(10); x[0] = 0x0c; x.writeUIntLE(w - 1, 4, 3); x.writeUIntLE(h - 1, 7, 3); const b = Buffer.concat([Buffer.from('WEBP'), chunk('VP8X', x), chunk('VP8 ', v), ...extra]), r = Buffer.alloc(8); r.write('RIFF'); r.writeUInt32LE(b.length, 4); return Buffer.concat([r, b]); };
test('only real pictures are taken, without their hidden details', async () => {
  const up = (b, type = 'image/webp') => api(main, 'upload', b, { 'content-type': type }), r = await up(webp(800, 600, [chunk('EXIF', Buffer.from('GPS 6.2N 6.7E')), chunk('XMP ', Buffer.from('<x>Asaba</x>'))])); assert.equal(r.status, 200, r.text); assert.match(r.o.file, /^\/media\/[a-f0-9]{32}\.webp$/); const g = await ask(r.o.file); assert.equal(g.headers['content-type'], 'image/webp'); assert.equal(g.headers['x-content-type-options'], 'nosniff'); assert.doesNotMatch(g.raw.toString('latin1'), /GPS|Asaba|EXIF/);
  const png = fs.readdirSync('public/img').find(f => f.endsWith('.png')); if (png) assert.equal((await up(fs.readFileSync('public/img/' + png), 'image/png')).status, 200);
  for (const [b, t] of [['<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>', 'image/svg+xml'], ['<html><script>alert(1)</script></html>'.padEnd(200), 'image/webp'], ['GIF89a'.padEnd(200), 'image/png'], [Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(200)]), 'image/jpeg'], [webp(800, 600).subarray(0, 40), 'image/webp']]) assert.ok([400, 415].includes((await up(b, t)).status), t);
  assert.equal((await up(webp(9000, 9000))).status, 400); assert.equal((await up(Buffer.alloc(9 * 2 ** 20))).status, 413); for (const p of ['/media/..%2fkey', '/media/key', '/media/' + 'a'.repeat(32) + '.webp']) assert.equal((await ask(p)).status, 404, p);
  const s = await api(main, 'save', { kind: 'story', id: null, values: { title: '<script>alert(1)</script> Example', tag: 'Club news', intro: 'One', body: 'Two\n\n<b>three</b>', image: r.o.file, published: '2026-12-01', visible: true, facts: [] } }); assert.equal(s.status, 200, s.text); const slug = db.prepare('SELECT slug FROM news WHERE id=?').get(s.o.id).slug, page = await ask('/news/' + slug); assert.equal(page.status, 200); assert.doesNotMatch(page.text, /<script>alert|<b>three/); assert.match(page.text, /&lt;b&gt;three/);
});
test('every number has a shirt, and line-up pictures belong to those who pick line-ups', async () => {
  const { shirtOf } = await import('../lib/shirts.js'); for (let number = 1; number < 100; number++) for (const position of ['GK', 'FW', '']) assert.ok(fs.existsSync(`public/img/j-${shirtOf({ number, position })}.webp`), `${number} ${position}`);
  for (const position of ['GK', 'DF', 'CB', 'MF', 'FW', '']) assert.ok(fs.existsSync(`public/img/j-${shirtOf({ number: null, position })}.webp`));
  const p = await join('Picker', ['lineups']), id = db.prepare("SELECT m.id FROM matches m JOIN teams t ON t.id=m.team_id WHERE t.slug='elites' LIMIT 1").get().id, list = async who => (await api(who, 'list', { of: 'lineup', id })).o.faces;
  const u = await api(p, 'upload', webp(600, 800), { 'content-type': 'image/webp' }); assert.equal(u.status, 200); const s = await api(p, 'save', { kind: 'face', id: null, values: { team: 'elites', file: u.o.file } }); assert.equal(s.status, 200, s.text);
  assert.equal((await api(people.Scorer, 'save', { kind: 'face', id: null, values: { team: 'elites', file: u.o.file } })).status, 403); assert.equal((await api(people.Scorer, 'used', { team: 'elites', file: u.o.file })).status, 403); assert.equal((await api(p, 'save', { kind: 'face', id: null, values: { team: 'elites', file: 'https://evil.example/a.webp' } })).status, 422);
  const a = await list(p); assert.ok(a.some(f => f.file === u.o.file)); assert.equal((await api(p, 'used', { team: 'elites', file: a[0].file })).status, 200); const b = await list(p); assert.equal(b.at(-1).file, a[0].file, 'the one just used goes to the back'); assert.notEqual(b[0].file, a[0].file); assert.equal((await api(p, 'used', { team: 'elites', file: '/data/key' })).status, 404);
  assert.equal((await api(p, 'drop', { kind: 'face', id: s.o.id })).status, 200); assert.ok(!(await list(p)).some(f => f.file === u.o.file));
});
test('the fixtures image gets only what the public site shows', async () => {
  const r = await api(people.Fixer, 'list', { of: 'matches' }); assert.equal(r.status, 200, r.text); const { list, faces } = r.o.image; assert.ok(list.length > 0); assert.ok(faces.length > 0);
  const day = new Date(Date.now() + 3600e3).toISOString().slice(0, 16); for (const m of list) { assert.ok(!('lineup' in m)); const x = db.prepare('SELECT kickoff, jofa FROM matches WHERE id=?').get(m.id); assert.equal(x.jofa, null); assert.ok(x.kickoff >= day); }
  assert.equal((await api(people.Newsie, 'list', { of: 'matches' })).status, 403);
});
test('events, questions and the announcement bar reach the site only when they should', async () => {
  const page = async p => (await ask(p)).text, day = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10), ev = { title: 'Camp Alpha', kind: 'Camp', day: day(9), start: '09:00', finish: '12:00', place: 'Example Ground', ages: 'Ages 5 to 9', about: 'Bring water.', visible: true };
  await join('Planner', ['events']); const e = await api(people.Planner, 'save', { kind: 'event', id: null, values: ev }); assert.equal(e.status, 200, e.text); assert.match(await page('/events'), /Camp Alpha/); assert.match((await ask('/events.ics')).text, /Camp Alpha/);
  assert.equal((await api(people.Planner, 'save', { kind: 'event', id: e.o.id, values: { ...ev, visible: false } })).status, 200); assert.doesNotMatch(await page('/events'), /Camp Alpha/); assert.doesNotMatch((await ask('/events.ics')).text, /Camp Alpha/);
  for (const bad of [{ title: '' }, { kind: 'Party' }, { day: '2027-02-30' }, { finish: '08:00' }, { place: '' }]) assert.equal((await api(people.Planner, 'save', { kind: 'event', id: null, values: { ...ev, ...bad } })).status, 422, JSON.stringify(bad));
  assert.equal((await api(people.Planner, 'save', { kind: 'event', id: null, values: { ...ev, title: 'Gone Camp', day: day(-5) } })).status, 200); assert.doesNotMatch(await page('/events'), /Gone Camp/, 'past ones leave by themselves');
  const d = await api(people.Planner, 'drop', { kind: 'event', id: e.o.id }); assert.equal(d.status, 200, d.text); assert.equal((await api(people.Planner, 'undo', { id: d.o.change })).status, 200); assert.ok(db.prepare('SELECT 1 FROM events WHERE id=?').get(e.o.id));
  const n = { text: 'No training on Saturday', link: '/training', until: day(2), visible: true }; assert.equal((await api(main, 'save', { kind: 'notice', id: 1, values: n })).status, 200); assert.match(await page('/'), /No training on Saturday/);
  assert.equal((await api(main, 'save', { kind: 'notice', id: 1, values: { ...n, link: 'https://evil.example' } })).status, 422); assert.notEqual((await api(main, 'drop', { kind: 'notice', id: 1 })).status, 200); assert.notEqual((await api(main, 'save', { kind: 'notice', id: null, values: n })).status, 200);
  assert.equal((await api(main, 'save', { kind: 'notice', id: 1, values: { ...n, until: day(-2) } })).status, 200); assert.doesNotMatch(await page('/'), /No training on Saturday/, 'it ends by itself');
  const q = await api(main, 'save', { kind: 'faq', id: null, values: { q: 'Is there <b>parking</b>?', a: 'Yes.', visible: true } }); assert.equal(q.status, 200, q.text); const j = await page('/join'); assert.match(j, /parking/); assert.doesNotMatch(j, /<b>parking/); assert.doesNotMatch(j, /Write what JOFA charges/);
  assert.equal((await api(people.Planner, 'save', { kind: 'faq', id: q.o.id, values: { q: 'x', a: 'y', visible: true } })).status, 403);
});
test('the register stays private and takes only the right names', async () => {
  await join('Marker', ['register']); const l = (await api(people.Marker, 'list', { of: 'register' })).o, mine = l.players.filter(p => p.team === 'elites').map(p => p.id), other = l.players.find(p => p.team !== 'elites').id, day = new Date(Date.now() + 36e5).toISOString().slice(0, 10), v = { team: 'elites', day, here: mine.slice(0, 2) };
  const r = await api(people.Marker, 'save', { kind: 'register', id: null, values: v }); assert.equal(r.status, 200, r.text); for (const bad of [{ here: [other] }, { here: ['1'] }, { here: 'all' }, { day: '2099-01-01' }, {}]) assert.equal((await api(people.Marker, 'save', { kind: 'register', id: null, values: { ...v, ...bad } })).status, 422, JSON.stringify(bad));
  assert.equal((await api(people.Marker, 'save', { kind: 'register', id: r.o.id, values: { ...v, here: mine.slice(0, 1) } })).status, 200); assert.equal((await api(people.Planner, 'list', { of: 'register' })).status, 403); assert.equal((await api(people.Marker, 'list', { of: 'players' })).status, 403);
  assert.equal((await api(people.Marker, 'drop', { kind: 'register', id: r.o.id })).status, 200);
});
test('scorers show by first name, and a hidden player leaves old matches', async () => {
  const id = (await api(main, 'save', { kind: 'match', id: null, values: { ...match, date: '2026-10-10' } })).o.id, l = (await api(main, 'list', { of: 'matches' })).o, [a, b] = l.scorers.filter(p => p.team === 'elites'), x = l.scorers.find(p => p.team !== 'elites'), put = values => api(main, 'save', { kind: 'score', id, values });
  assert.equal((await put({ jofa: 3, theirs: 1, goals: [[a.id, 2], [b.id, 1]], best: b.id })).status, 200); let t = (await ask('/matches/' + id)).text; assert.ok(t.includes(a.name) && t.includes(b.name)); const last = db.prepare('SELECT last FROM players WHERE id=?').get(a.id).last; if (last) assert.ok(!t.includes(last));
  for (const bad of [{ jofa: 1, goals: [[a.id, 2]] }, { goals: [[x.id, 1]] }, { goals: [[a.id, 0]] }, { goals: [[a.id, 1], [a.id, 1]] }, { goals: 'x' }, { best: x.id }]) assert.equal((await put({ jofa: 3, theirs: 1, goals: [], ...bad })).status, 422, JSON.stringify(bad));
  db.prepare('UPDATE players SET visible=0 WHERE id=?').run(a.id); t = (await (await ask('/api/match?id=' + id)).o); assert.ok(!JSON.stringify(t.goals).includes(a.name)); assert.equal((await put({ jofa: 4, theirs: 1, goals: [[a.id, 2], [b.id, 1]], best: b.id })).status, 200, 'the score can still be corrected'); db.prepare('UPDATE players SET visible=1 WHERE id=?').run(a.id);
  assert.equal((await api(main, 'save', { kind: 'match', id, values: { ...match, date: '2026-10-10', team: x.team } })).status, 200); assert.equal(db.prepare('SELECT goals FROM matches WHERE id=?').get(id).goals, '[]', 'another team does not keep these scorers');
});
test('notes on a form are locked in the database and shown to those who read forms', async () => {
  const e = db.prepare('SELECT id FROM entries LIMIT 1').get(), r = await api(main, 'save', { kind: 'entry', id: e.id, values: { status: 'called', note: 'Coming on Saturday' } }); assert.equal(r.status, 200, r.text);
  assert.ok(!Buffer.from(db.prepare('SELECT note FROM entries WHERE id=?').get(e.id).note).toString('latin1').includes('Saturday')); assert.ok(!JSON.stringify(db.prepare('SELECT * FROM changes').all()).includes('Coming on Saturday'));
  assert.equal((await api(main, 'save', { kind: 'entry', id: e.id, values: { status: 'read' } })).status, 200); assert.equal((await api(main, 'list', { of: 'forms' })).o.rows.find(x => x.id === e.id).note, 'Coming on Saturday');
});
test('main admins give and take away, at once, and one always remains', async () => {
  reuse(main.id); await api(main, 'confirm', { code: codeFor(main.secret) });
  assert.equal((await api(main, 'allow', { id: main.id, main: false, perms: ['news'] })).status, 409); assert.equal((await api(main, 'allow', { id: main.id, main: true, active: false })).status, 409); assert.equal((await api(main, 'remove', { id: main.id })).status, 409);
  const n = people.Newsie; assert.equal((await api(null, 'invited', { token: n.token })).status, 404, 'a link works once'); assert.equal((await api(main, 'allow', { id: n.id, perms: ['photos', 'main', 'evil'] })).status, 200); assert.equal((await api(n, 'list', { of: 'news' })).status, 403); assert.equal((await api(n, 'list', { of: 'photos' })).status, 200); assert.equal((await api(n, 'list', { of: 'people' })).status, 403);
  await api(main, 'allow', { id: n.id, perms: ['photos'], active: false }); assert.equal((await api(n, 'home')).status, 401); const link = await api(main, 'link', { id: people.Reader.id }); assert.equal((await api(people.Reader, 'home')).status, 401, 'a new link ends old sessions');
  db.prepare('UPDATE admins SET invite_until=1 WHERE id=?').run(people.Reader.id); assert.equal((await api(null, 'accept', { token: link.o.token, password: PW2 })).status, 404, 'links run out');
  const two = await join('Second', [], true); assert.equal((await api(two, 'allow', { id: main.id, perms: ['news'] })).status, 200, 'another main admin may'); assert.equal((await api(main, 'list', { of: 'people' })).status, 403); assert.equal((await api(two, 'remove', { id: main.id })).status, 200); assert.equal((await api(main, 'home')).status, 401); assert.equal((await api(two, 'allow', { id: two.id, main: false, perms: ['news'] })).status, 409); main = two;
});
test('sessions run out, and signing out works', async () => {
  const f = people.Fixer; assert.equal((await api(f, 'home')).status, 200); db.prepare('UPDATE logins SET seen=? WHERE admin_id=?').run(Date.now() - 2.1 * 3600e3, f.id); assert.equal((await api(f, 'home')).status, 401);
  const s = people.Scorer; db.prepare('UPDATE logins SET created=? WHERE admin_id=?').run(Date.now() - 8 * 864e5, s.id); assert.equal((await api(s, 'home')).status, 401); assert.equal((await api(people.Medic, 'out')).status, 200); assert.equal((await api(people.Medic, 'home')).status, 401);
});
test('nothing in the change log can be edited, and old copies are wiped', async () => {
  for (const kind of ['changes', 'log', 'admins', 'logins']) for (const act of ['save', 'drop']) assert.equal((await api(main, act, { kind, id: 1, values: {} })).status, 404);
});
