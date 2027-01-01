// Attempts to get things the site must not give. Run after "npm run build".
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jofa-')); process.env.DATA_DIR = dir; process.env.PORT = '4499';
let server, db;
const get = (p, o = {}) => new Promise((ok, no) => { const r = http.request({ port: 4499, host: '127.0.0.1', path: p, method: o.method || 'GET', headers: { host: '127.0.0.1:4499', ...o.headers } }, x => { const b = []; x.on('data', d => b.push(d)); x.on('end', () => ok({ status: x.statusCode, headers: x.headers, text: Buffer.concat(b).toString() })); }); r.on('error', no); r.end(); });
before(async () => { const { listener } = await import('../lib/app.js'); ({ db } = await import('#platform')); server = http.createServer(listener); await new Promise(r => server.listen(4499, '127.0.0.1', r)); });
after(() => server.close());
test('the homepage opens with its content ready and the protective headers on', async () => {
  const r = await get('/'); assert.equal(r.status, 200); assert.match(r.text, /We color football/); const c = r.headers['content-security-policy'];
  assert.match(c, /default-src 'none'/); assert.doesNotMatch(c, /unsafe/); assert.match(c, /frame-ancestors 'none'/); assert.match(c, /script-src 'self' https:\/\/static\.cloudflareinsights\.com\/beacon\.min\.js\/;/); assert.match((await get('/robots.txt')).headers['content-security-policy'], /script-src 'self';/); assert.equal(r.headers['x-content-type-options'], 'nosniff'); assert.equal(r.headers['x-powered-by'], undefined);
  assert.doesNotMatch(r.text, /<[^>]+\sstyle=/, 'no styles written in the page'); assert.doesNotMatch(r.text, /<[^>]+\son[a-z]+=/, 'no code written in the page');
});
test('surnames and hidden players never leave the server', async () => {
  const last = db.prepare("SELECT id FROM teams WHERE slug='talents'").get().id; db.prepare("INSERT INTO players(team_id,first,last,visible) VALUES(?,'Zubifirst','Zubilast',1),(?,'Hiddenboy','X',0)").run(last, last);
  assert.match((await get('/api/search?q=zubifirst')).text, /Zubifirst/);
  for (const q of ['zubilast', 'zubifirst+zubilast', 'hiddenboy']) assert.deepEqual(JSON.parse((await get('/api/search?q=' + q)).text).results, [], q);
  assert.doesNotMatch((await get('/')).text, /Zubilast|Hiddenboy/);
});
test('search treats attacks as ordinary text', async () => {
  for (const q of ["' OR 1=1 --", '%', '__proto__', '<script>alert(1)</script>', '\u0000\u0000', "'; DROP TABLE teams;--", 'a'.repeat(1500)]) { const r = await get('/api/search?q=' + encodeURIComponent(q)); assert.equal(r.status, 200, q); assert.deepEqual(JSON.parse(r.text).results, [], q); }
  assert.equal((await get('/')).status, 200);
});
test('a story title cannot break out of the page', async () => {
  db.prepare("UPDATE news SET title='</script><img src=x onerror=alert(1)>' WHERE id=1").run(); const t = (await get('/')).text;
  assert.doesNotMatch(t, /<img src=x/); assert.equal(t.match(/<\/script>/g).length, 4); // two page scripts, the content, and the facts for search engines
});
test('private files cannot be reached', async () => {
  for (const p of ['/../package.json', '/..%2fpackage.json', '/%2e%2e/data/site.db', '/data/site.db', '/lib/app.js', '/seed/local.json', '/.git/config', '/.env', '/.vite/manifest.json', '/people/../../seed/local.json', '//evil.example/', '/teams/__proto__', '/constructor']) { const r = await get(p); assert.ok([400, 404].includes(r.status), p + ' ' + r.status); assert.doesNotMatch(r.text, /SQLite format|"dependencies"|import .* from/); }
});
test('unknown addresses, methods and match numbers are refused', async () => {
  assert.equal((await get('/', { headers: { host: 'evil.example' } })).status, 421); for (const method of ['POST', 'PUT', 'DELETE', 'TRACE']) assert.equal((await get('/', { method })).status, 405, method);
  for (const id of ['', '-1', '1e99', 'x', '1 OR 1=1', '999999']) assert.equal((await get('/api/match?id=' + encodeURIComponent(id))).status, 404, id);
});
test('old addresses lead to new pages', async () => { const r = await get('/about-us/'); assert.equal(r.status, 301); assert.equal(r.headers.location, '/about'); for (const [from, to] of [['/home/', '/'], ['/starting-xi/', '/matches/leaders-fc-v-talents'], ['/the-light-that-may-never-reach-us/', '/news']]) { const x = await get(from); assert.equal(x.status, 301, from); assert.equal(x.headers.location, to); } });
test('a flood of searches is slowed down', async () => { let last; for (let i = 0; i < 95; i++) last = await get('/api/search?q=elites'); assert.equal(last.status, 429); });
test('made-up entries never show on a public address', async () => {
  const { execFileSync } = await import('node:child_process'); const d = fs.mkdtempSync(path.join(os.tmpdir(), 'jofa-live-'));
  const n = execFileSync(process.execPath, ['-e', "import('./lib/content.js').then(async c=>{const {db}=await import('#platform');db.exec('UPDATE matches SET sample=1;UPDATE sessions SET sample=1');const h=c.home();console.log(h.fixtures.length+h.results.length+h.week.flatMap(d=>d.sessions).length)})"], { cwd: path.join(import.meta.dirname, '..'), env: { ...process.env, DATA_DIR: d, SITE_URL: 'https://jofa.example' } }).toString().trim(); assert.equal(n, '0');
});
test('the next training day is the soonest one still to finish, in Lagos time', async () => {
  const { nextTraining } = await import('../lib/content.js'); db.exec("DELETE FROM sessions; INSERT INTO sessions(title,weekday,start,minutes) VALUES('A',6,'08:00',60),('B',6,'08:00',90),('C',2,'16:00',120)");
  const n = t => nextTraining(new Date(t))[0], sat = n('2026-12-26T06:00:00Z');
  assert.deepEqual(sat.titles, ['A', 'B']); assert.equal(sat.date, 'Saturday 26 December'); assert.equal(sat.at, Date.parse('2026-12-26T07:00:00Z'));
  assert.equal(n('2026-12-26T08:15:00Z').date, 'Saturday 26 December', 'still on'); assert.equal(n('2026-12-26T08:31:00Z').date, 'Tuesday 29 December');
  assert.equal(n('2026-12-29T23:30:00Z').date, 'Saturday 2 January', 'after midnight in Lagos'); db.exec('DELETE FROM sessions'); assert.deepEqual(nextTraining(new Date()), []);
});

test('search engines are kept out of the test site, and shared links have a picture', async () => {
  const r = await get('/robots.txt'); assert.equal(r.status, 200); assert.match(r.text, /Disallow: \//); const m = await get('/sitemap.xml'); assert.equal(m.status, 200); assert.match(m.headers['content-type'], /xml/); assert.match(m.text, /\/events<\/loc>/); assert.doesNotMatch(m.text, /admin/);
  const w = await get('/site.webmanifest'); assert.match(w.headers['content-type'], /manifest\+json/); for (const i of JSON.parse(w.text).icons) assert.equal((await get(i.src)).status, 200); const t = (await get('/')).text; assert.match(t, /og:image" content="[^"]+share\.png/); assert.equal((await get('/img/share.png')).status, 200);
});
test('every match has its own page, and the wrong number gets none', async () => {
  const id = db.prepare('SELECT id FROM matches LIMIT 1').get().id, old = await get('/matches/' + id); assert.equal(old.status, 302, 'a number leads to the names'); assert.match(old.headers.location, /^\/matches\/[a-z][a-z0-9-]*-v-[a-z0-9-]+$/); assert.equal((await get(old.headers.location)).status, 200);
  const slugs = db.prepare('SELECT id FROM matches').all(); assert.equal(new Set(await Promise.all(slugs.map(async m => (await get('/matches/' + m.id)).headers.location))).size, slugs.length, 'no two matches share an address'); for (const x of ['999999', '0', 'x', '-1', '1%27', '9999999999']) assert.equal((await get('/matches/' + x)).status, 404, x);
  const c = (await get('/matches.ics?match=' + db.prepare('SELECT id FROM matches WHERE jofa IS NULL LIMIT 1').get().id)).text; assert.equal(c.match(/BEGIN:VEVENT/g).length, 1);
});

test('the pages may start the notification file and no other script from text', async () => {
  const r = await get('/'), csp = r.headers['content-security-policy']; assert.match(csp, /require-trusted-types-for 'script'; trusted-types jofa-sw(;|$)/); assert.ok(!/unsafe|worker-src/.test(csp)); const f = await get('/push.js'); assert.equal(f.status, 200); assert.match(f.headers['content-type'], /javascript/);
  const body = fs.readFileSync(new URL('../public/push.js', import.meta.url), 'utf8'); assert.ok(!/addEventListener\('fetch'|caches|importScripts/.test(body), 'it never sits between the phone and the website'); assert.match((await get('/site.webmanifest')).text, /"id": "\/"/);
});
