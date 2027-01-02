// Every inside page, every link on it, and every way someone might misuse the forms.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jofa-')); process.env.DATA_DIR = dir; process.env.PORT = '4498';
const HOST = '127.0.0.1:4498', NOW = Date.parse('2026-12-26T12:00:00Z');
let server, db, forms, fields;
const ask = (p, { method = 'GET', headers = {}, body } = {}) => new Promise((ok, no) => { const r = http.request({ port: 4498, host: '127.0.0.1', path: p, method, headers: { host: HOST, ...headers } }, x => { const b = []; x.on('data', d => b.push(d)); x.on('end', () => ok({ status: x.statusCode, headers: x.headers, text: Buffer.concat(b).toString() })); }); r.on('error', no); r.end(body); });
const post = (kind, body, headers = {}) => ask('/api/form/' + kind, { method: 'POST', headers: { origin: `http://${HOST}`, 'content-type': 'application/json', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) });
before(async () => { const { listener } = await import('../lib/app.js'); ({ db } = await import('#platform')); forms = await import('../lib/forms.js'); fields = await import('../lib/fields.js'); server = http.createServer(listener); await new Promise(r => server.listen(4498, '127.0.0.1', r)); });
after(() => server.close());
const child = { name: 'Sample Child', dob: '2018-03-04', guardian: 'Sample Parent', relation: 'Mother', gphone: '0800 000 0000', gemail: 'parent@example.org', collect: 'Sample Aunt, 0800 000 0001', medical: 'Peanut allergy', consent: true };
const send = (kind, values, x = {}) => forms.receive(kind, { pass: forms.pass(NOW - 60e3), website: '', values, ...x }, NOW);
const count = () => db.prepare('SELECT count(*) n FROM entries').get().n;

test('an open page can ask whether anything is new, and is told only what has changed', async () => {
  const live = async (at, v = '') => { const r = await ask(`/api/live?at=${encodeURIComponent(at)}&v=${v}`); return { status: r.status, headers: r.headers, o: JSON.parse(r.text) }; }, shown = async p => JSON.parse((await ask(p)).text.match(/id="view">([\s\S]*?)<\/script>/)[1]);
  for (const p of ['/', '/training', '/fixtures', '/news', '/events', '/contact', '/photos', '/teams/promise']) { const v = await shown(p), r = await live(p, v.v); assert.equal(r.status, 200, p); assert.deepEqual(r.o, { v: v.v, b: v.b }, `${p} has not changed, so nothing else is sent`); assert.equal(r.headers['cache-control'], 'no-store'); }
  const was = await shown('/training'); db.prepare("INSERT INTO push_notes(kind, title, body, url, tag, topic, teams, who, by, made, due, ends, state) VALUES('hand','Kit day moved','Now on Friday','/news','kit1',4,0,'','',?,?,?,'done')").run(Date.now(), Date.now(), Date.now() + 864e5);
  const r = (await live('/training', was.v)).o; assert.notEqual(r.v, was.v); assert.equal(r.bell[0].title, 'Kit day moved'); assert.equal(r.view.name, 'training'); assert.deepEqual(r.view, { ...await shown('/training'), ...(r.view.data.now && { data: r.view.data }) }, 'the same as a fresh page'); db.prepare("DELETE FROM push_notes WHERE tag='kit1'").run(); assert.equal((await live('/training', was.v)).o.view, undefined);
  const gone = (await live('/news/never-written', 'x')).o; assert.ok(gone.v && gone.bell && !gone.view, 'a page that has gone is not replaced'); const { adminPath, privatePath } = await import('#platform'), { surveyPath } = await import('../lib/survey.js');
  for (const p of ['', 'x', '//evil.example', '/a?b', '/<b>', '/' + 'a'.repeat(200), adminPath(), privatePath() + '/card', privatePath() + '/register', surveyPath()]) assert.notEqual((await ask(`/api/live?at=${encodeURIComponent(p)}`)).status, 200, p);
});
test('every page opens, and every link and picture on it leads somewhere', async () => {
  const seen = new Set(), todo = ['/'], files = new Set(), survey = (await import('../lib/survey.js')).surveyPath();
  while (todo.length) {
    const p = todo.pop(); if (seen.has(p)) continue; seen.add(p); const r = await ask(p); assert.equal(r.status, 200, p); if (!/html/.test(r.headers['content-type'])) continue; if (p === survey) { assert.match(r.headers['x-robots-tag'], /noindex/); continue; } // it draws itself once it is open
    assert.doesNotMatch(r.text, /<[^>]+\s(?:style|on[a-z]+)=/, p); assert.match(r.text, /<h1/, p); assert.equal(r.text.match(/<h1/g).length, 1, p + ' has one main heading'); assert.match(r.text, /<title>[^<]+<\/title>/);
    for (const [, h] of r.text.matchAll(/href="(\/[^"#]*)(?:#[^"]*)?"/g)) if (!/^\/(assets|img|fonts)/.test(h)) todo.push(h.replaceAll('&amp;', '&'));
    for (const [, s] of r.text.matchAll(/src="(\/img\/[^"]+)"/g)) files.add(s);
  }
  assert.ok(seen.has(survey), 'the menu leads to the surveys'); assert.ok(seen.size > 20, [...seen].join(' ')); for (const f of files) assert.equal((await ask(f)).status, 200, f);
});
test('unknown and awkward addresses are turned away', async () => { for (const p of ['/teams/nobody', '/teams/__proto__', '/news/none', '/news/..%2f..%2fdata%2fkey', '/data/key', '/constructor', '/api/form/contact']) assert.equal((await ask(p)).status, 404, p); });
test('a child\'s form is stored locked, once, and can be opened only with the key', () => {
  const p = forms.pass(NOW - 60e3), n = count(); assert.equal(send('starters', child, { pass: p }).status, 200); assert.equal(send('starters', child, { pass: p }).status, 200); assert.equal(count(), n + 1, 'sent twice, stored once');
  const e = db.prepare('SELECT * FROM entries ORDER BY id DESC').get(), raw = Buffer.from(e.box).toString('latin1'); assert.doesNotMatch(raw, /Sample|Peanut|0800/); assert.equal(e.kind, 'starters');
  const o = forms.unlock(e.box, `starters ${e.once}`); assert.equal(o.medical, 'Peanut allergy'); assert.equal(o.photos, false, 'no photo permission unless ticked');
  assert.throws(() => forms.unlock(e.box, `elites ${e.once}`)); const bad = Buffer.from(e.box); bad[40] ^= 1; assert.throws(() => forms.unlock(bad, `starters ${e.once}`));
  db.exec('PRAGMA wal_checkpoint'); for (const f of fs.readdirSync(dir)) assert.ok(!fs.readFileSync(path.join(dir, f)).includes('Peanut'), f); assert.equal(fs.statSync(path.join(dir, 'key')).mode & 0o077, 0, 'only the server may read the key');
});
test('under-18s need a parent, and consent is never assumed', () => {
  const grown = { name: 'Sample Player', dob: '2000-01-01', position: 'Forward', phone: '08000000000', email: 'player@example.org', emergency: 'Sample, 0800', consent: true };
  assert.equal(send('elites', grown).status, 200); assert.deepEqual(Object.keys(send('elites', { ...grown, dob: '2010-01-01' }).body.errors).sort(), ['gemail', 'gphone', 'guardian', 'relation']);
  assert.ok(send('elites', { ...grown, dob: '2008-12-27' }).body.errors.guardian, '18 tomorrow'); assert.equal(send('elites', { ...grown, dob: '2008-12-26' }).status, 200, '18 today');
  for (const c of [undefined, false, 'true', 1]) assert.ok(send('starters', { ...child, consent: c }).body.errors.consent, String(c));
});
test('wrong answers are refused and extra ones dropped', () => {
  const n = count(); for (const [k, v] of [['name', '<script>alert(1)</script>'], ['name', { a: 1 }], ['dob', '2018-02-30'], ['dob', '2027-01-01'], ['dob', '2024-01-01'], ['dob', 'x'], ['relation', 'Boss'], ['gphone', '12'], ['gphone', 'call me'], ['gemail', 'no'], ['gemail', ''], ['medical', 'a'.repeat(601)], ['guardian', '']]) assert.ok(send('starters', { ...child, [k]: v }).body.errors[k], `${k}: ${JSON.stringify(v)}`);
  assert.equal(count(), n); send('starters', { ...child, admin: true, team_id: 5, __proto__: { x: 1 } }); const e = db.prepare('SELECT * FROM entries ORDER BY id DESC').get(), o = forms.unlock(e.box, `starters ${e.once}`); assert.ok(!('admin' in o) && !('team_id' in o));
  assert.ok(fields.check('elites', { video: 'javascript:alert(1)' }, '2026-12-26').errors.video); assert.equal(fields.check('contact', { name: 'Ada\u202e Eze', phone: '0800 000 0000', email: 'ada@example.org', message: 'a\u0000b\nc' }, '2026-12-26').clean.message, 'a b\nc');
});
test('every form asks for an email, and the reply holds nothing private about a child', async () => {
  const { mailsFor } = await import('../lib/mail.js'), last = () => db.prepare('SELECT max(id) n FROM entries').get().n;
  assert.equal(send('starters', { ...child, name: 'Zubi Hidden' }).status, 200); const [m, ...more] = mailsFor(last()); assert.equal(more.length, 0); assert.equal(m.to, 'parent@example.org'); assert.match(m.text, /^Dear Sample,/); assert.match(m.subject, /received your JOFA Starters registration/); assert.doesNotMatch(m.subject + m.text, /Zubi|Hidden|Peanut|2018|Aunt/);
  assert.equal(m.status, 'waiting'); const raw = Buffer.from(db.prepare('SELECT box FROM mails WHERE id=?').get(m.id).box).toString('latin1'); assert.doesNotMatch(raw, /parent@example|Dear/, 'locked in the database');
  const base = { name: 'Sample Person', phone: '0800 000 0000', email: 'person@example.org', company: 'Sample Ltd', business: 'Sample Ltd', message: 'Hello', about: 'Hello' };
  for (const k of ['contact', 'partner', 'volunteer']) { const need = fields.check(k, {}, '2026-12-26').errors; assert.ok(need.email && need.phone, k + ' needs a phone and an email'); assert.equal(fields.check(k, base, '2026-12-26').errors.email, undefined); }
  db.prepare('DELETE FROM entries WHERE id=?').run(last()); assert.equal(db.prepare('SELECT count(*) n FROM mails WHERE id=?').get(m.id).n, 0, 'its email goes with the form');
});
test('robots, forged passes and other websites store nothing', async () => {
  const n = count(), v = { name: 'Sample Person', phone: '0800 000 0000', email: 'person@example.org', message: 'Hello' }; assert.equal(send('contact', v, { website: 'spam.example' }).status, 200, 'told all is well');
  for (const p of ['', null, {}, 'a.b.c', forms.pass(NOW), forms.pass(NOW - 2 * 864e5), forms.pass(NOW - 60e3).slice(0, -2) + 'AA']) assert.equal(send('contact', v, { pass: p }).status, 409, String(p));
  const b = { pass: forms.pass(Date.now() - 60e3), values: v };
  for (const h of [{ origin: 'https://evil.example' }, { origin: 'null' }, { origin: '' }, { 'sec-fetch-site': 'cross-site' }]) assert.equal((await post('contact', b, h)).status, 403, JSON.stringify(h));
  assert.equal((await post('contact', b, { 'content-type': 'text/plain' })).status, 415); assert.equal((await post('contact', '{')).status, 400); assert.equal((await post('contact', '[]')).status, 400); assert.equal((await post('contact', 'a'.repeat(20000))).status, 413); assert.equal((await post('nothing', b)).status, 404); assert.equal((await post('constructor', b)).status, 404);
  assert.equal(count(), n); assert.equal((await post('contact', b)).status, 200); assert.equal(count(), n + 1);
  let last; for (let i = 0; i < 12; i++) last = await post('contact', '{'); assert.equal(last.status, 429, 'a flood is stopped');
});
test('calendar files are well formed and cannot be broken by a name', async () => {
  db.exec("UPDATE matches SET venue='Field' || char(13) || char(10) || 'X-BAD:1; a, b', kickoff='2099-01-01T16:00' WHERE id=(SELECT min(id) FROM matches WHERE jofa IS NULL)"); const r = await ask('/matches.ics');
  assert.match(r.headers['content-type'], /text\/calendar/); assert.match(r.text, /DTSTART:20990101T150000Z\r\n/); assert.doesNotMatch(r.text, /\r\nX-BAD/); assert.match(r.text, /a\\, b/); for (const l of r.text.split('\r\n')) assert.ok(Buffer.byteLength(l) <= 75, l);
  assert.match((await ask('/training.ics')).text, /RRULE:FREQ=WEEKLY/);
});

test('the theme follows the device unless the visitor chose the other one', async () => {
  const vm = await import('node:vm'), r = await ask('/theme.js'), html = (await ask('/')).text; assert.equal(r.status, 200); assert.match(r.headers['content-type'], /javascript/);
  assert.ok(html.indexOf('name="theme-color"') < html.indexOf('src="/theme.js"') && html.indexOf('src="/theme.js"') < html.indexOf('rel="stylesheet"'), 'it runs before the page is drawn');
  const run = (cookie, matches) => { let dark, change; const device = { matches, addEventListener: (_, f) => { change = f; } }, meta = {}; vm.runInNewContext(r.text, { document: { cookie, documentElement: { classList: { toggle: (_, on) => { dark = on; } } }, querySelector: () => meta }, matchMedia: () => device, dispatchEvent() {}, Event: class {} }); const first = dark; device.matches = !matches; change(); return [first, dark]; };
  assert.deepEqual(run('', true), [true, false]); assert.deepEqual(run('', false), [false, true]);
  assert.deepEqual(run('a=1; jofa-theme=light', true), [false, false]); assert.deepEqual(run('jofa-theme=dark', false), [true, true]);
});
test('search engines get a clear title, description and facts for every page', async () => {
  const map = (await ask('/sitemap.xml')).text, list = [...map.matchAll(/<loc>https?:\/\/[^/]+([^<]*)</g)].map(m => m[1] || '/'), seen = new Map(); assert.ok(list.length > 20); assert.match(map, /\/news\/[^<]+<\/loc><lastmod>\d{4}-\d\d-\d\d<\/lastmod>/);
  for (const p of list) {
    const t = (await ask(p)).text, title = t.match(/<title>([^<]+)</)[1], about = t.match(/name="description" content="([^"]*)"/)[1].replace(/&#\d+;/g, "'");
    assert.ok(!seen.has(title), `${p} and ${seen.get(title)} share a title`); seen.set(title, p); if (!p.startsWith('/news/') && p !== '/privacy') assert.ok(about.length >= 70 && about.length <= 230, `${p}: ${about.length}`);
    const ld = t.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1], o = ld && JSON.parse(ld); if (/^\/(news|teams|matches)\/./.test(p)) assert.ok(o['@graph'].some(x => x['@type'] === 'BreadcrumbList' && x.itemListElement.length === 3), p);
    if (!p.startsWith('/news/') && /Okpanam/.test(title + about)) assert.match(title + about, /Asaba[\s\S]*Okpanam/, p);
  }
  const ai = await ask('/llms.txt'), box = '/' + 'admin'; assert.equal(ai.status, 200); assert.match(ai.headers['content-type'], /text\/plain/); assert.match(ai.text, /^# Johnny Football Academy \(JOFA\)\n\n> [^\n]*Asaba and Okpanam, Delta State, Nigeria/); assert.equal((ai.text.match(/\/teams\//g) || []).length, 5); assert.doesNotMatch(ai.text, /undefined|null|\[object|<\w/); assert.ok(!ai.text.includes(box));
  for (const [, p] of ai.text.matchAll(/\]\(https?:\/\/[^/)]+([^)]*)\)/g)) assert.equal((await ask(p)).status, 200, p);
  const org = JSON.parse((await ask('/')).text.match(/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'][0]; assert.equal(org.subOrganization.length, 5); assert.match(org.description, /Asaba/);
  const home = (await ask('/')).text; assert.match(home, /<title>Football Academy in Asaba, Delta State, Nigeria \| JOFA</); assert.match((await ask('/teams/promise')).text, /<title>JOFA Promise: Under 13 Football in Asaba \| JOFA</);
});
