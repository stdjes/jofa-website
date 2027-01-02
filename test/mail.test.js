// The emails on their way out: each goes once, to the right person, and trouble at the email company loses nothing.
import test, { before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
Object.assign(process.env, { DATA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'jofa-')), PORT: '4494', MAIL_KEY: 'test-key', MAIL_FROM: 'JOFA <hello@example.org>', MAIL_URL: 'http://127.0.0.1:4493/' });
const NOW = Date.now(), got = []; let answer, server, db, forms, mail, send, n = 0;
before(async () => {
  server = http.createServer((q, r) => { const b = []; q.on('data', d => b.push(d)); q.on('end', async () => { const m = { auth: q.headers.authorization, once: q.headers['idempotency-key'], ...JSON.parse(Buffer.concat(b)) }; got.push(m); const [status, name] = await answer(m); r.writeHead(status, { 'content-type': 'application/json' }); r.end(JSON.stringify({ name })); }); });
  await new Promise(r => server.listen(4493, '127.0.0.1', r)); await import('../lib/app.js'); ({ db } = await import('#platform')); forms = await import('../lib/forms.js'); mail = await import('../lib/mail.js'); send = await import('../lib/send.js');
});
after(() => server.close());
beforeEach(() => { got.length = 0; answer = () => [200]; db.exec("DELETE FROM entries; DELETE FROM post; DELETE FROM admins"); });
const child = { name: 'Zubi Hidden', dob: '2018-03-04', guardian: 'Ngozi Bello', relation: 'Mother', gphone: '0800 000 0000', gemail: 'ngozi@example.org', collect: 'Ada Bello', medical: 'Peanut allergy', consent: true };
const form = (kind = 'starters', values = child, now = Date.now()) => { assert.equal(forms.receive(kind, { pass: forms.pass(now - 60e3 - ++n), website: '', values }, now).status, 200); return db.prepare('SELECT * FROM entries ORDER BY id DESC').get(); };
const contact = () => form('contact', { name: 'Tunde Afolabi', phone: '0800 000 0001', email: 'tunde@example.org', message: 'When is training?' });
const states = () => db.prepare('SELECT kind, status FROM mails ORDER BY id').all().map(m => `${m.kind} ${m.status}`);
const admin = () => Number(db.prepare("INSERT INTO admins(name, login, main, perms, active, created) VALUES('Efe Okoro','efe@example.org',0,'[]',1,?)").run(new Date().toISOString()).lastInsertRowid);

test('a form gets its email by itself, once, with nothing private about the child', async () => {
  form(); for (let i = 0; i < 40 && states()[0] !== 'received sent'; i++) await new Promise(r => setTimeout(r, 50)); assert.deepEqual(states(), ['received sent']);
  await send.deliver(); assert.equal(got.length, 1); const m = got[0]; assert.deepEqual(m.to, ['ngozi@example.org']); assert.equal(m.from, 'JOFA <hello@example.org>'); assert.equal(m.auth, 'Bearer test-key'); assert.ok(m.reply_to.includes('@')); assert.match(m.text, /^Dear Ngozi,/); assert.doesNotMatch(JSON.stringify(m), /Zubi|Peanut|2018/);
});
test('accepted emails and replies go out; one that is no longer true does not', async () => {
  const e = form(); db.prepare("UPDATE entries SET status='accepted' WHERE id=?").run(e.id); mail.queue(e, 'accepted'); mail.reply(e, child, 'Saturday\nBcc: x@example.org', 'Bring boots.', 'Efe'); await send.deliver();
  assert.deepEqual(states(), ['received sent', 'accepted sent', 'reply sent']); assert.equal(got[2].subject, 'Saturday Bcc: x@example.org', 'one line'); assert.equal(new Set(got.map(m => m.once)).size, 3);
  const f = form(); mail.queue(f, 'accepted'); got.length = 0; await send.deliver(); assert.deepEqual(states().slice(3), ['received sent', 'accepted skipped']); assert.equal(got.length, 1);
});
test('partner, volunteer and contact forms are answered too', async () => {
  contact(); for (const kind of ['partner', 'volunteer']) for (const what of ['received', 'accepted']) { const m = mail.write(kind, what, { name: 'Amaka Eze', email: 'amaka@example.org' }); assert.equal(m.to, 'amaka@example.org'); assert.match(m.text, /^Dear Amaka,/); } await send.deliver(); assert.deepEqual(got.map(m => m.to[0]), ['tunde@example.org']);
});
test('admin links go first, once, and no copy is kept', async () => {
  const id = admin(), a = { login: 'efe@example.org', name: 'Efe Okoro', main: 0, title: '' }; contact(); mail.post(id, 'welcome', Date.now() + 1e6, mail.welcomeMail(a, 'Bola', ['news'], 'https://example.org/x#welcome/abc')); mail.post(id, 'reset', Date.now() + 1e6, mail.resetMail(a, 'https://example.org/x#reset/abc'));
  await send.deliver(); assert.deepEqual(got.map(m => m.to[0]), ['efe@example.org', 'efe@example.org', 'tunde@example.org']); assert.match(got[0].text, /#welcome\/abc/); assert.match(got[1].text, /#reset\/abc/); assert.equal(db.prepare('SELECT count(*) n FROM post').get().n, 0);
  mail.post(id, 'reset', Date.now() - 1, mail.resetMail(a, 'https://example.org/old')); got.length = 0; await send.deliver(); assert.equal(got.length, 0, 'a link that has run out is not sent');
});
test('trouble at the email company loses nothing, and the same email is recognised on the next try', async () => {
  for (const bad of [[500], [429, 'daily_quota_exceeded'], [401, 'validation_error'], [403, 'validation_error'], [409, 'concurrent_idempotent_requests']]) { db.exec('DELETE FROM entries'); got.length = 0; contact(); contact(); answer = () => bad; await send.deliver(); assert.deepEqual(states(), ['received waiting', 'received waiting'], String(bad)); assert.equal(got.length, 1, 'it stops asking'); answer = () => [200]; await send.deliver(); assert.deepEqual(states(), ['received sent', 'received sent']); assert.equal(got[0].once, got[1].once); }
  contact(); answer = () => [409, 'invalid_idempotent_request']; await send.deliver(); assert.equal(states().at(-1), 'received sent', 'it had gone before');
});
test('a refused address is marked and does not hold up the rest', async () => { contact(); form(); answer = m => m.to[0].startsWith('tunde') ? [422, 'invalid_parameter'] : [200]; await send.deliver(); assert.deepEqual(states(), ['received failed', 'received sent']); });
test('old emails stay home, and one cut off halfway is tried again', async () => {
  form('starters', child, NOW - 3 * 864e5); form(); db.prepare("UPDATE mails SET status='sending' WHERE id=(SELECT max(id) FROM mails)").run(); await send.deliver(); assert.deepEqual(states(), ['received late', 'received sent']); assert.equal(got.length, 1);
});
test('two goes at once send nothing twice, and a long queue empties', async () => {
  for (let i = 0; i < 25; i++) contact(); answer = async () => { await new Promise(r => setTimeout(r, 5)); return [200]; }; await Promise.all([send.deliver(), send.deliver()]); for (let i = 0; i < 60 && states().some(s => s !== 'received sent'); i++) await new Promise(r => setTimeout(r, 50));
  assert.equal(got.length, 25); assert.equal(new Set(got.map(m => m.once)).size, 25);
});

test('a new version goes to every active owner once, with the main changes in the email and the changelog and PDF guide attached', async () => {
  const { announce, versions } = await import('../lib/release.js'), md = '# Changelog\n\n## Version 9.2\n\nNot out yet\n\n## Version 9.1\n\nReleased 5 May 2030\n\n<!-- Official release: email the owners -->\n\n### What\'s new\n\n**1. Teams**\n\n- Added a page.\n\n## Version 9.0.3\n\nReleased 4 May 2030\n\n### Bug fixes\n\n- Fixed a form.\n\n## Version 2.0.2\n\nReleased 1 January 2027\n\n- Old.\n';
  assert.ok(versions().length > 3); assert.equal(versions()[0].n >= versions()[1].n, true);
  db.exec("INSERT INTO switches(name, value) VALUES('version', 2000002) ON CONFLICT(name) DO UPDATE SET value=2000002");
  const add = (name, login, main, active) => db.prepare("INSERT INTO admins(name, login, main, perms, active, created) VALUES(?,?,?,'[]',?,'2030-01-01')").run(name, login, main, active);
  add('Bola Adeyemi', 'bola@example.org', 2, 1); add('Kemi Obi', 'kemi@example.org', 2, 1); add('Musa Bello', 'musa@example.org', 2, 0); add('Ife Ojo', 'ife@example.org', 1, 1);
  const { guides } = await import('../dist/server/entry-server.js'); for (const g of Object.values(guides)) assert.match(Buffer.from(g, 'base64').subarray(0, 5).toString(), /^%PDF-/); guides['9.1'] = Buffer.from('%PDF-a guide').toString('base64');
  // Quiet versions wait for the next official release, and its email then lists every one of them.
  assert.equal(announce(md.replace(/<!--.*?-->/, '')), 0, 'a quiet version sends nothing'); assert.equal(db.prepare("SELECT value v FROM switches WHERE name='version'").get().v, 2000002, 'and is not counted as told'); const later = '# Changelog\n\n## Version 9.1.1\n\nReleased 6 May 2030\n\n- A quiet fix.\n\n' + md.slice(12);
  assert.equal(announce(later), 2); await send.deliver(); assert.deepEqual(got.map(m => m.to[0]).sort(), ['bola@example.org', 'kemi@example.org']);
  const m = got.find(x => x.to[0] === 'bola@example.org'), file = Buffer.from(m.attachments[1].content, 'base64').toString(); assert.equal(m.subject, 'JOFA website updated to version 9.1'); assert.match(m.text, /^Dear Bola,/); assert.match(m.text, /Version before this: 2\.0\.2/);
  assert.match(file, /Version 9\.1\nReleased 5 May 2030\n\nWhat's new\n\n1\. Teams\n\n- Added a page\./); assert.match(m.text, /MAIN CHANGES\n\nVersion 9\.1\n- Teams: Added a page\.\n\nVersion 9\.0\.3\n- Fixed a form\./); assert.match(m.text, /attached PDF guide/); for (const t of [m.text, file]) { assert.match(t, /Version 9\.0\.3/); assert.doesNotMatch(t, /9\.2|9\.1\.1|<!--|\*\*|##|Old\./); } assert.equal(m.attachments[1].filename, 'JOFA website 9.1 changelog.txt');
  assert.equal(m.attachments.length, 2); assert.equal(m.attachments[0].filename, 'JOFA website 9.1 guide.pdf'); assert.equal(Buffer.from(m.attachments[0].content, 'base64').toString(), '%PDF-a guide'); delete guides['9.1'];
  got.length = 0; assert.equal(announce(later), 0); await send.deliver(); assert.equal(got.length, 0);
});
