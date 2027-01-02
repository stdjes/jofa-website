// The team chat: messages, voice recordings, photos, documents, polls, tasks and shared matches, and the notification that says how many are new.
// Everybody who can sign in to the admin is in the one group. Words are kept locked, like the forms.
import { tags } from './pics.js';
import { db, tx, later } from '#platform';
import { all } from '../db.js';
import { Halt } from '../halt.js';
import { lock, unlock } from '../box.js';
import { limit } from '../http.js';
import { cleanImage } from './images.js';
import { SITE_URL, ADMIN_SITE } from '../config.js';
import { oneMatch, fixtures, results, events, longDate } from '../content.js';
import { keys, mark as hash } from '../push.js';
import { readSub, sendOne } from '../webpush.js';
import * as L from './live.js';
import { roleOf } from './auth.js';
const one = (sql, ...a) => db.prepare(sql).get(...a), run = (sql, ...a) => db.prepare(sql).run(...a), DAY = 864e5, MIN = 6e4, PAGE = 60, UID = /^[a-f0-9]{32}$/;
// Nothing in the chat is cleared by itself. Recordings, photos and files share ROOM, so the chat can never fill the website's own storage (5 GB on Cloudflare's free plan).
export const LONGEST = 300, ROOM = 3.5e9, FILE_MOST = 5e6;
const mainOnly = (who, what) => { if (!who.main) throw new Halt(403, `Only owners and admins can ${what}.`); };
const clean = (v, max, empty, long = `Keep this under ${max} characters.`) => { const s = typeof v === 'string' ? v.normalize('NFC').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, ' ').replace(/\n{4,}/g, '\n\n\n').trim() : ''; if (!s && empty) throw new Halt(422, empty); if (s.length > max) throw new Halt(422, long); return s; };
const line = (v, max, empty) => clean(v, max, empty).replace(/\s+/g, ' ');
const shut = (o, uid) => lock(o, `chat ${uid}`), open = r => { try { return unlock(r.box, `chat ${r.uid}`); } catch { return { text: 'This message cannot be opened.' }; } };
const team = () => all('SELECT id, name, main, coach, title, created, chat_seen, chat_got FROM admins WHERE active=1 AND joined=1 ORDER BY main DESC, coach DESC, name'), from = who => { const a = one('SELECT main, chat_from FROM admins WHERE id=?', who.id); return !a ? Infinity : a.main === 2 ? -1 : a.chat_from; },
  get = (id, who) => { const r = Number.isSafeInteger(id) && one('SELECT * FROM chat WHERE id=? AND gone=0', id); if (!r || (r.id <= from(who) && r.to_id !== who.id)) throw new Halt(404, 'That message is no longer here.'); return r; };
// Older messages stay hidden from a new person until an owner or admin shows them. An owner sees everything. A task given to somebody always shows to them.
export const last = () => one('SELECT max(id) n FROM chat').n ?? 0;
// The people added since the chat began, for the list an owner or admin chooses from. -2 is a new person who was shown the older messages.
export const newer = who => all('SELECT id, name, main, coach, title, joined, chat_from FROM admins WHERE active=1 AND main<2 AND chat_from<>-1 AND id<>? ORDER BY created DESC, id DESC', who.id).filter(a => who.owner || !a.main).map(a => ({ id: a.id, name: a.name, role: roleOf(a), joined: !!a.joined, on: a.chat_from < 0 }));
export function past(id, on) { const a = one('SELECT main, created, chat_from f FROM admins WHERE id=?', id); if (a.main === 2 || a.f === -1) throw new Halt(409, 'This person already sees the whole chat.'); if (on === a.f < 0) return false; run('UPDATE admins SET chat_from=? WHERE id=?', on ? -2 : one('SELECT max(id) n FROM chat WHERE at<=?', Date.parse(a.created) || 0).n ?? 0, id); L.poke(); return true; }
const nextRev = () => (one('SELECT max(rev) n FROM chat').n ?? 0) + 1, touch = id => { run('UPDATE chat SET rev=? WHERE id=?', nextRev(), id); L.poke(); };
// What a shared thing says now, so a match that was moved never shows its old time.
function shared({ of, ref, title, sub }) {
  if (of === 'match') { const m = oneMatch(ref); return m ? { title: m.title, sub: m.score ? `${m.score}, ${m.long}` : `${m.long}, ${m.time}`, url: `/matches/${m.slug}`, go: m.score ? `matches/score/${ref}` : `lineups/${ref}`, perm: m.score ? 'results' : 'lineups', button: m.score ? 'Open match' : 'Open line-up' } : { title, sub, off: true }; }
  if (of === 'event') { const e = one('SELECT title, day, place, postponed FROM events WHERE id=? AND visible=1', ref); return e ? { title: e.title, sub: e.postponed === 1 ? 'Postponed' : [longDate(e.day), e.place].filter(Boolean).join(', '), url: `/events#event-${ref}`, go: `events/${ref}`, perm: 'events', button: 'Open event' } : { title, sub, off: true }; }
  const n = one('SELECT title, tag, slug FROM news WHERE id=? AND visible=1', ref); return n ? { title: n.title, sub: n.tag || 'Story', url: `/news/${n.slug}`, go: `news/${ref}`, perm: 'news', button: 'Open story' } : { title, sub, off: true };
}
const short = (r, b) => r.kind === 'voice' ? 'Voice recording' : r.kind === 'photo' ? b.text ? `Photo: ${b.text}` : 'Photo' : r.kind === 'file' ? b.name : r.kind === 'poll' ? `Poll: ${b.q}` : r.kind === 'task' ? `Task: ${b.title}` : r.kind === 'share' ? b.title : b.text;
const cut = (s, n = 140) => (s = s.replace(/\s+/g, ' ')).length > n ? s.slice(0, n - 1).trimEnd() + '…' : s;
function show(who, r, people, low = from(who)) {
  const a = people.get(r.admin_id), base = { id: r.id, uid: r.uid, rev: r.rev, by: r.admin_id, who: a?.name || r.who, role: a ? roleOf(a) : r.role, at: r.at, kind: r.kind }; if (r.gone) return { ...base, gone: 1 }; const b = open(r);
  const o = { ...base, ...b }; if (r.reply) { const t = one('SELECT * FROM chat WHERE id=?', r.reply); o.reply = t && t.id <= low && t.to_id !== who.id ? { text: 'An older message.' } : t ? { id: t.id, who: people.get(t.admin_id)?.name || t.who, by: t.admin_id, text: t.gone ? 'This message was deleted.' : cut(short(t, open(t))) } : { text: 'This message is no longer kept.' }; }
  if (r.kind === 'poll') { const v = all('SELECT admin_id, pick FROM chat_votes WHERE msg_id=?', r.id); o.votes = b.choices.map((_, i) => v.filter(x => x.pick === i).length); o.mine = v.find(x => x.admin_id === who.id)?.pick ?? null; o.ended = !!b.ends && b.ends <= Date.now(); }
  if (r.kind === 'task') Object.assign(o, { to: r.to_id, toName: people.get(r.to_id)?.name || r.to_name, due: r.due, done: r.done || null, doneBy: r.done_by });
  if (r.kind === 'share') { const { perm, ...s } = shared(b); Object.assign(o, s, { can: !s.off && who.can(perm) }); }
  return o;
}
const fresh = (id, seen, created) => one('SELECT count(*) n FROM chat WHERE id>? AND admin_id<>? AND gone=0 AND at>?', seen, id, Date.parse(created) || 0).n;
// Everything beside the messages. It is small, so each answer carries all of it.
function around(who, people, news) {
  const me = one('SELECT chat_seen, created FROM admins WHERE id=?', who.id), low = from(who), pin = one('SELECT * FROM chat WHERE pinned>0 AND gone=0 AND (id>? OR to_id=?) ORDER BY pinned DESC LIMIT 1', low, who.id);
  return { turn: L.turn(), me: who.id, pics: tags(), from: low, seen: me.chat_seen, n: fresh(who.id, me.chat_seen, me.created), ...news,
    team: [...people.values()].map(a => ({ id: a.id, name: a.name, role: roleOf(a), here: a.id === who.id || L.here(a.id), seen: a.chat_seen, got: Math.max(a.chat_got, a.chat_seen), since: Date.parse(a.created) || 0 })),
    tasks: [...all("SELECT * FROM chat WHERE kind='task' AND gone=0 AND done=0 AND (id>? OR to_id=?) ORDER BY due='', due, id LIMIT 300", low, who.id), ...all("SELECT * FROM chat WHERE kind='task' AND gone=0 AND done>0 AND (id>? OR to_id=?) ORDER BY done DESC LIMIT 60", low, who.id)].map(r => show(who, r, people, low)),
    pin: pin ? { id: pin.id, text: cut(short(pin, open(pin)), 200), by: pin.pin_by } : null };
}
// The last messages, or what changed since "rev". A page that was away too long starts again with the last ones.
function since(who, rev, people) {
  const low = from(who), top = one('SELECT max(rev) n FROM chat').n ?? 0, known = Number.isSafeInteger(rev) && rev >= 0 && rev <= top, l = known ? all('SELECT * FROM chat WHERE rev>? AND id>? ORDER BY rev LIMIT 201', rev, low) : []; if (known && l.length <= 200) return { rev: top, rows: l.map(r => show(who, r, people, low)) };
  const l2 = all('SELECT * FROM chat WHERE gone=0 AND id>? ORDER BY id DESC LIMIT ?', low, PAGE + 1); return { rev: top, all: 1, more: l2.length > PAGE, rows: l2.slice(0, PAGE).reverse().map(r => show(who, r, people, low)) };
}
const people = () => new Map(team().map(a => [a.id, a]));
// A message is delivered once the person's open page, or their phone's notification, says it has arrived. Several answers close together are told to the others as one.
let told = null; const got = (id, top) => { if (run('UPDATE admins SET chat_got=? WHERE id=? AND chat_got<?', top, id, top).changes && !told) { told = setTimeout(() => { told = null; L.poke(); }, 600); told.unref?.(); } };
// The phone answers with the slip that came locked inside its notification, so it works when the app is closed and nobody else can answer for it.
export function arrived(b) { let s; try { s = unlock(Buffer.from(typeof b.a === 'string' ? b.a.slice(0, 400) : '', 'base64url'), 'chat arrived'); } catch { throw new Halt(400, 'That did not arrive whole.'); } const r = one('SELECT s.admin_id FROM chat_subs s JOIN admins a ON a.id=s.admin_id WHERE s.id=? AND a.active=1', s.s); if (r) got(r.admin_id, s.t); return { ok: true }; }
// "news" comes from the door, which knows who may see which changes.
export const state = (who, b, news) => { const p = people(); return { ...since(who, b.rev, p), ...around(who, p, news()) }; };
export async function wait(who, b, news, doing) {
  L.mark(who.key, typeof b.tab === 'string' ? b.tab.slice(0, 16) : '', who.id, b.here === true, b.here === true ? doing : ''); const top = one('SELECT max(rev) n FROM chat').n ?? 0; if (b.rev === top) got(who.id, one('SELECT max(id) n FROM chat').n ?? 0);
  if (b.now !== true && b.rev === top && b.turn === L.turn()) await L.hold(who.id); return () => state(who, b, news);
}
export function older(who, b) { if (!Number.isSafeInteger(b.before)) throw new Halt(400, 'That did not arrive whole. Try again.'); const low = from(who), l = all('SELECT * FROM chat WHERE gone=0 AND id<? AND id>? ORDER BY id DESC LIMIT ?', b.before, low, PAGE + 1), p = people(); return { more: l.length > PAGE, rows: l.slice(0, PAGE).reverse().map(r => show(who, r, p, low)) }; }

// ------------------------------------------------------------------ writing
const person = id => { const a = Number.isSafeInteger(id) && one('SELECT id, name FROM admins WHERE id=? AND active=1 AND joined=1', id); if (!a) throw new Halt(422, 'Choose who it is for.'); return a; };
const DUE = /^\d{4}-\d\d-\d\d$/, today = () => new Date(Date.now() + 36e5).toISOString().slice(0, 10);
const MAKE = {
  text: (who, b) => ({ box: { text: clean(b.text, 4000, 'Write a message.', 'Keep a message under 4,000 characters.') } }),
  voice(who, b) {
    const secs = Math.round(Number(b.secs)), bars = Array.isArray(b.bars) ? b.bars.slice(0, 48).map(x => Math.max(0, Math.min(9, Math.round(Number(x) || 0)))) : [], got = all('SELECT n, type FROM chat_voices WHERE uid=? AND admin_id=? ORDER BY n', b.uid, who.id);
    if (!(secs >= 1 && secs <= LONGEST + 5)) throw new Halt(422, 'That recording is too short.'); if (!Number.isInteger(b.parts) || b.parts < 1 || b.parts > MOST_PARTS || got.length < b.parts || got.some((g, i) => g.n !== i)) throw Object.assign(new Halt(409, 'Part of the recording is missing. Send it again.'), { need: 'parts' }); return { box: { secs, bars, parts: b.parts } };
  },
  photo(who, b) { const [p] = sent(who, b, 1); if (!p.type.startsWith('image/')) throw new Halt(415, 'Choose a picture.'); const [w, h] = cleanImage(Buffer.from(one('SELECT body FROM chat_voices WHERE uid=? AND n=0', b.uid).body)).size; return { box: { w, h, size: p.size, text: clean(b.text, 1000) } }; },
  file(who, b) {
    const l = sent(who, b, 3), size = l.reduce((n, p) => n + p.size, 0), raw = line(b.name, 300), ext = raw.match(/\.([a-z]{3,4})$/i)?.[1].toLowerCase(), is = Object.hasOwn(DOCS, ext || '') && DOCS[ext], head = Buffer.from(one('SELECT body FROM chat_voices WHERE uid=? AND n=0', b.uid).body).subarray(0, 1024);
    if (!is || l.some(p => !p.type.startsWith('application/')) || !is[1](head)) throw new Halt(415, 'That file cannot be shared here. Send a PDF, Word, Excel, PowerPoint or text file.'); if (size > FILE_MOST) throw new Halt(413, 'Keep a file under 5 MB.');
    return { box: { name: (raw.slice(0, -ext.length - 1).replace(/[\\/:*?"<>|]/g, ' ').trim().slice(0, 120) || 'File') + '.' + ext, size, parts: l.length } };
  },
  poll(who, b) {
    mainOnly(who, 'make polls'); const q = line(b.q, 200, 'Write your question.'), choices = (Array.isArray(b.choices) ? b.choices : []).slice(0, 20).map(c => line(c, 100)).filter(Boolean); if (choices.length < 2) throw new Halt(422, 'Add at least two choices.'); if (choices.length > 10) throw new Halt(422, 'Keep it to ten choices.');
    if (new Set(choices.map(c => c.toLowerCase())).size < choices.length) throw new Halt(422, 'Two of the choices are the same.'); let ends = 0; if (b.day || b.time) { ends = DUE.test(b.day) && /^([01]\d|2[0-3]):[0-5]\d$/.test(b.time) ? Date.parse(`${b.day}T${b.time}:00+01:00`) : NaN; if (!(ends > Date.now())) throw new Halt(422, 'Choose a closing date and time that have not passed.'); if (ends > Date.now() + 366 * DAY) throw new Halt(422, 'Close it within a year.'); }
    return { box: { q, choices, ends } };
  },
  task(who, b) { mainOnly(who, 'give tasks'); const title = line(b.title, 140, 'Write what needs doing.'), note = clean(b.note, 1000), a = person(b.to), due = b.due ? String(b.due) : ''; if (due && (!DUE.test(due) || Number.isNaN(Date.parse(due)) || due < today())) throw new Halt(422, 'Choose a day that has not passed.'); return { box: { title, note }, to: a, due }; },
  share(who, b) { if (!['match', 'event', 'story'].includes(b.of) || !Number.isSafeInteger(b.ref)) throw new Halt(422, 'Choose what to share.'); const s = shared({ of: b.of, ref: b.ref, title: '', sub: '' }); if (s.off) throw new Halt(404, 'That is no longer on the website.'); return { box: { of: b.of, ref: b.ref, title: s.title, sub: s.sub } }; },
};
// "uid" is made on the phone, so a message sent twice on a bad connection arrives once.
export function send(who, b) {
  limit('chat:' + who.id, 60, MIN); if (typeof b.uid !== 'string' || !UID.test(b.uid) || !Object.hasOwn(MAKE, b.kind)) throw new Halt(400, 'That did not arrive whole. Try again.');
  const had = one('SELECT * FROM chat WHERE uid=?', b.uid); if (had) { if (had.admin_id !== who.id) throw new Halt(409, 'Write this again.'); return { row: show(who, had, people()) }; }
  const { box, to, due = '' } = MAKE[b.kind](who, b), reply = b.reply == null ? null : get(b.reply, who).id, me = one('SELECT main, coach, title FROM admins WHERE id=?', who.id);
  const id = tx(() => Number(run('INSERT INTO chat(uid, rev, kind, admin_id, who, role, box, at, reply, to_id, to_name, due) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)', b.uid, nextRev(), b.kind, who.id, who.name, roleOf(me), shut(box, b.uid), Date.now(), reply, to?.id ?? null, to?.name ?? '', due).lastInsertRowid));
  L.poke(); soon(); return { row: show(who, one('SELECT * FROM chat WHERE id=?', id), people()) };
}
const MOST_PARTS = 12, KINDS = /^(audio\/(webm|mp4|ogg|mpeg|aac)|image\/(jpeg|webp|png)|application\/octet-stream)$/;
// The documents that can be shared, each known by how the file begins as well as by its name. They are only ever saved, never opened on the website.
const pdf = b => b.includes('%PDF-'), zip = b => b.subarray(0, 4).equals(Buffer.from([80, 75, 3, 4])), ole = b => b.subarray(0, 8).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])), words = b => !b.includes(0), OFFICE = 'application/vnd.openxmlformats-officedocument.';
const DOCS = { pdf: ['application/pdf', pdf], docx: [OFFICE + 'wordprocessingml.document', zip], xlsx: [OFFICE + 'spreadsheetml.sheet', zip], pptx: [OFFICE + 'presentationml.presentation', zip], doc: ['application/msword', ole], xls: ['application/vnd.ms-excel', ole], ppt: ['application/vnd.ms-powerpoint', ole], csv: ['text/csv', words], txt: ['text/plain', words] };
// What arrived for a photo or a file, before its message. Every part must be there.
function sent(who, b, most) { const l = all('SELECT n, type, length(body) size FROM chat_voices WHERE uid=? AND admin_id=? ORDER BY n', b.uid, who.id); if (!Number.isInteger(b.parts) || b.parts < 1 || b.parts > most || l.length !== b.parts || l.some((p, i) => p.n !== i)) throw new Halt(409, 'Part of it is missing. Send it again.'); return l; }
export const room = () => ({ used: one('SELECT coalesce(sum(length(body)), 0) n FROM chat_voices').n, most: ROOM });
// A recording, a photo or a file arrives in slices of the one file, each small enough for one message, and is put back together when it is played.
export function slice(who, buf, type, tag) {
  limit('chatvoice:' + who.id, 240, 36e5); const [uid, n] = String(tag || '').split('.'), kind = String(type || '').split(';')[0]; if (!UID.test(uid) || !/^(\d|1[01])$/.test(n || '')) throw new Halt(400, 'That did not arrive whole. Try again.'); if (!KINDS.test(kind) || !buf.length) throw new Halt(415, 'That did not come through. Only recordings, pictures and documents can be sent.');
  if (kind.startsWith('image/')) buf = cleanImage(buf).buf; if (room().used + buf.length > ROOM) throw new Halt(507, 'The chat has no room left for photos, files and recordings. An owner can delete old ones to make room.');
  const was = one('SELECT admin_id FROM chat_voices WHERE uid=? LIMIT 1', uid); if (was && was.admin_id !== who.id) throw new Halt(409, 'Send it again.'); if (one('SELECT 1 x FROM chat WHERE uid=?', uid)) return { ok: true };
  if (one('SELECT count(*) n FROM chat_voices v WHERE admin_id=? AND NOT EXISTS(SELECT 1 FROM chat c WHERE c.uid=v.uid)', who.id).n >= 48) throw new Halt(429, 'Too many things are waiting to be sent. Try again tomorrow.');
  run('INSERT INTO chat_voices(uid, n, admin_id, type, body, at) VALUES(?,?,?,?,?,?) ON CONFLICT(uid, n) DO UPDATE SET type=excluded.type, body=excluded.body', uid, +n, who.id, kind, buf, Date.now()); return { ok: true };
}
export function play(who, b) { const r = get(b.id, who), v = r.kind === 'voice' && Number.isInteger(b.n) && one('SELECT type, body FROM chat_voices WHERE uid=? AND n=?', r.uid, b.n); if (!v) throw new Halt(404, 'That recording is no longer here.'); return { type: v.type, data: Buffer.from(v.body).toString('base64') }; }
// A photo or a document, whole, with the name it is saved under.
export function thing(id, who) { const r = get(id, who); if (r.kind !== 'photo' && r.kind !== 'file') throw new Halt(404, 'That is not here.'); const l = all('SELECT type, body FROM chat_voices WHERE uid=? ORDER BY n', r.uid); if (!l.length) throw new Halt(404, 'That is no longer here.'); const doc = r.kind === 'file' ? open(r).name : ''; return { tag: `"${r.uid}"`, type: doc ? DOCS[doc.split('.').at(-1)][0] : l[0].type, name: doc || `JOFA photo ${new Date(r.at + 36e5).toISOString().slice(0, 10)} ${r.id}.${l[0].type.slice(6).replace('jpeg', 'jpg')}`, photo: r.kind === 'photo', body: Buffer.concat(l.map(p => Buffer.from(p.body))) }; }

// ------------------------------------------------------------------ doing things to a message
export function seen(who, b) { const top = one('SELECT max(id) n FROM chat').n ?? 0, id = Number.isSafeInteger(b.id) ? Math.min(b.id, top) : 0; if (run('UPDATE admins SET chat_seen=? WHERE id=? AND chat_seen<?', id, who.id, id).changes) L.poke(); return { ok: true }; }
export function vote(who, b) {
  limit('chatvote:' + who.id, 60, MIN); const r = get(b.id, who), p = r.kind === 'poll' && open(r); if (!p || !Number.isInteger(b.pick) || b.pick < 0 || b.pick >= p.choices.length) throw new Halt(422, 'Choose one of the answers.'); if (p.ends && p.ends <= Date.now()) throw new Halt(409, 'This poll has closed.');
  run('INSERT INTO chat_votes(msg_id, admin_id, pick) VALUES(?,?,?) ON CONFLICT(msg_id, admin_id) DO UPDATE SET pick=excluded.pick', r.id, who.id, b.pick); touch(r.id); return { row: show(who, one('SELECT * FROM chat WHERE id=?', r.id), people()) };
}
export function done(who, b) { const r = get(b.id, who); if (r.kind !== 'task') throw new Halt(422, 'That is not a task.'); if (!who.main && r.to_id !== who.id) throw new Halt(403, 'Only the person it was given to, an owner or an admin can do this.'); run('UPDATE chat SET done=?, done_by=? WHERE id=?', b.on === false ? 0 : Date.now(), b.on === false ? '' : who.name, r.id); touch(r.id); return { row: show(who, one('SELECT * FROM chat WHERE id=?', r.id), people()) }; }
export function pin(who, b) { mainOnly(who, 'pin a message'); const r = get(b.id, who); tx(() => { run("UPDATE chat SET pinned=0, pin_by='' WHERE pinned>0"); if (b.on !== false) run('UPDATE chat SET pinned=?, pin_by=? WHERE id=?', Date.now(), who.name, r.id); }); L.poke(); return { ok: true }; }
// A deleted message leaves only the fact that it was there.
export function drop(who, b) { const r = get(b.id, who); if (r.admin_id !== who.id && !who.owner) throw new Halt(403, 'You can delete your own messages. Only an owner can delete other people\'s.'); tx(() => { run("UPDATE chat SET gone=1, pinned=0, pin_by='', box=? WHERE id=?", shut({}, r.uid), r.id); run('DELETE FROM chat_voices WHERE uid=?', r.uid); run('DELETE FROM chat_votes WHERE msg_id=?', r.id); }); touch(r.id); return { ok: true }; }
// What can be shared: what the website shows now.
export const things = () => ({ rows: [...[...fixtures(new Date(), 12), ...results(6)].map(m => ({ of: 'match', ref: m.id, title: m.title, sub: m.score ? `${m.score}, ${m.long}` : `${m.long}, ${m.time}` })), ...events(new Date(), 12).filter(e => /^\d+$/.test(String(e.id))).map(e => ({ of: 'event', ref: +e.id, title: e.title, sub: e.long || '' })), ...all('SELECT id, title, tag FROM news WHERE visible=1 ORDER BY published DESC, id DESC LIMIT 12').map(n => ({ of: 'story', ref: n.id, title: n.title, sub: n.tag || 'Story' }))] });
export function old(now = Date.now()) {
  run('DELETE FROM chat_voices WHERE at<? AND NOT EXISTS(SELECT 1 FROM chat c WHERE c.uid=chat_voices.uid)', now - DAY); // sent halfway, and never finished
}

// ------------------------------------------------------------------ phones
// Only the chat ever shows on a phone: one notification that says how many messages are new, and nothing about what they say.
const ABOUT = SITE_URL.startsWith('https:') ? SITE_URL : 'https://localhost', ROUND = 40, AT_ONCE = 6;
const ring = (n, s, top) => JSON.stringify({ a: Buffer.from(lock({ s, t: top }, 'chat arrived')).toString('base64url'), t: `${n} new message${n === 1 ? '' : 's'}`, b: 'JOFA team chat', g: 'chat', n });
let busy = null; const wake = () => deliver().catch(e => console.error('chat notifications stopped', e?.name));
export const soon = (ms = 1500) => later(ms, wake, 'chat'); // a moment later, so a person who is already reading is left alone
export const deliver = (now = Date.now()) => busy ||= (async () => {
  try {
    const top = one('SELECT max(id) n FROM chat').n ?? 0, jobs = []; let more = false;
    tx(() => {
      for (const s of all('SELECT s.*, a.chat_seen, a.created, a.active, a.joined, a.locked FROM chat_subs s JOIN admins a ON a.id=s.admin_id WHERE s.upto<? AND s.due<=? ORDER BY s.id', top, now)) {
        if (jobs.length >= ROUND) { more = true; break; } const ok = s.active && s.joined && s.locked <= now, news = ok && !L.looking(s.login, now) && fresh(s.admin_id, Math.max(s.chat_seen, s.upto), s.created);
        run('UPDATE chat_subs SET upto=?, due=0 WHERE id=?', top, s.id); if (news) jobs.push({ ...s, n: fresh(s.admin_id, s.chat_seen, s.created) }); // written down first, so nobody is told twice
      }
    });
    const k = jobs.length && await keys(); let i = 0;
    await Promise.all(Array.from({ length: Math.min(AT_ONCE, jobs.length) }, async () => { while (i < jobs.length) {
      const s = jobs[i++]; let r; try { r = await sendOne(unlock(s.box, 'push'), ring(s.n, s.id, top), { keys: k, about: ABOUT, ttl: 86400, urgent: true, topic: 'chat' }); } catch { r = { is: 'gone' }; }
      if (r.is === 'gone') run('DELETE FROM chat_subs WHERE id=?', s.id); else if (r.is === 'later' && s.tries < 5) run('UPDATE chat_subs SET upto=?, tries=tries+1, due=? WHERE id=? AND upto=?', s.upto, now + Math.max(r.wait, MIN), s.id, top); else if (s.tries) run('UPDATE chat_subs SET tries=0 WHERE id=?', s.id);
    } }));
    if (more) later(1000, wake, 'chat'); else { const next = one('SELECT min(due) n FROM chat_subs WHERE due>0').n; if (next) later(Math.max(1000, next - Date.now()), wake, 'chat'); }
  } finally { busy = null; }
})();
// This phone's own sign-up. Each belongs to one person and one sign-in, and ends when they sign out.
export async function bell(who, b) {
  limit('chatbell:' + who.id, 60, 10 * MIN); const from = typeof b.endpoint === 'string' && b.endpoint.length <= 1000 ? hash(b.endpoint) : '', mine = () => from && one('SELECT * FROM chat_subs WHERE mark=? AND admin_id=?', from, who.id);
  if (b.do === 'key') return { key: (await keys()).pub };
  if (b.do === 'look') { const r = mine(); if (r && r.login !== who.key) run('UPDATE chat_subs SET login=? WHERE id=?', who.key, r.id); return { in: !!r }; }
  if (b.do === 'stop') { if (from) run('DELETE FROM chat_subs WHERE mark=? AND admin_id=?', from, who.id); return { in: false }; }
  if (b.do === 'test') { const r = mine(); if (!r) return { is: 'gone' }; limit('chatbell test:' + who.id, 5, 10 * MIN); const { is } = await sendOne(unlock(r.box, 'push'), JSON.stringify({ t: 'Chat notifications are working', b: 'New messages will show here.', g: 'test' }), { keys: await keys(), about: ABOUT, ttl: 300, urgent: true }); if (is === 'gone') run('DELETE FROM chat_subs WHERE id=?', r.id); return { is }; }
  if (b.do !== 'save') throw new Halt(404, 'That is not here.'); const sub = await readSub(b.sub); if (!sub) throw new Halt(422, 'This browser cannot get notifications from us.');
  // Someone who turns them on at the admin's own address no longer gets the ones from the old address, or each message would show twice.
  if (ADMIN_SITE) run("DELETE FROM chat_subs WHERE admin_id=? AND at<(SELECT value FROM switches WHERE name='moved')", who.id);
  const top = one('SELECT max(id) n FROM chat').n ?? 0; run('INSERT INTO chat_subs(mark, box, admin_id, login, upto, at) VALUES(?,?,?,?,?,?) ON CONFLICT(mark) DO UPDATE SET box=excluded.box, admin_id=excluded.admin_id, login=excluded.login, upto=excluded.upto, tries=0, due=0', hash(sub.endpoint), lock(sub, 'push'), who.id, who.key, top, Date.now());
  run('DELETE FROM chat_subs WHERE admin_id=? AND id NOT IN (SELECT id FROM chat_subs WHERE admin_id=? ORDER BY id DESC LIMIT 12)', who.id, who.id); return { in: true };
}
export const unbell = key => { run('DELETE FROM chat_subs WHERE login=?', key); L.away(key); };
export const unbellOthers = (id, key) => run('DELETE FROM chat_subs WHERE admin_id=? AND login<>?', id, key);
export const start = () => { if (ADMIN_SITE) run("INSERT INTO switches(name, value) VALUES('moved', ?) ON CONFLICT(name) DO NOTHING", Date.now()); soon(3000); }; // "moved" is when the admin first had its own address
