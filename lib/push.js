// Notifications. Nothing in the admin has to remember to send one: this looks at what the website shows, compares it with what people were last told, and
// writes what is new. So a change made five times is told once, and something posted and taken down again is never told at all.
// Only what is already public is ever read here: hidden, draft, archived and made-up entries are left out, and so is everything private.
import crypto from 'node:crypto';
import { db, tx, later, CLOCK, adminPath, privatePath } from '#platform';
import { all } from './db.js';
import { part, lock, unlock } from './box.js';
import { limit, ipOf, json, readJson, ours } from './http.js';
import { SITE_URL, adminHost } from './config.js';
import { Halt } from './halt.js';
import { oneMatch, events, teams, pageThere, NOTICE_MS, spanText } from './content.js';
import { newKeys, readSub, sendOne } from './webpush.js';
const one = (sql, ...a) => db.prepare(sql).get(...a), run = (sql, ...a) => db.prepare(sql).run(...a), MIN = 6e4, HOUR = 36e5, DAY = 864e5;
export const TOPICS = { matches: 1, training: 2, news: 4, events: 8 }, MOST = 5000;
export const SWITCHES = ['match', 'matchsoon', 'train', 'off', 'news', 'notice', 'event', 'eventsoon']; // one for each kind of notification, all on at first
export const NAMES = { match: 'new and changed matches', matchsoon: 'matches coming up', train: 'training coming up', off: 'training called off', news: 'news stories', notice: 'announcements', event: 'new events and elections', eventsoon: 'events coming up' };
const STEPS = 26, SETTLE = MIN, LONGEST = 20 * MIN, BATCH = 40, AT_ONCE = 6, MARK = part('push');
export const mark = s => hash(s);
const hash = s => crypto.createHmac('sha256', MARK).update(s).digest('base64url'), flag = name => one('SELECT value FROM switches WHERE name=?', name)?.value, setFlag = (name, v) => run('INSERT INTO switches(name, value) VALUES(?,?) ON CONFLICT(name) DO UPDATE SET value=excluded.value', name, v);
export const pushOn = (kind = '') => flag('push') !== 0 && (!kind || flag(`push ${kind}`) !== 0);
export const pushSet = (kind, on) => setFlag(kind ? `push ${kind}` : 'push', +on);
// Times at the academy, GMT+1.
const local = ms => new Date(ms + HOUR).toISOString(), when = (day, time) => Date.parse(`${day}T${time}:00+01:00`);
const long = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' }), dayWords = day => long.format(new Date(day + 'T12:00:00Z')).replace(',', ''), clock = t => { const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; };
const cut = (s, n) => (s = s.replace(/\s+/g, ' ').trim()).length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : s, list = l => l.length < 2 ? l[0] || '' : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`, lines = (...l) => l.filter(Boolean).join('\n');
// Every page a notification may open: public ones only.
const OPEN = /^\/(?:events#event-(?:vote)?\d{1,9}|(?:matches|news|teams|players)\/[a-z0-9-]{1,150}|events|fixtures|results|training|join|news|players|photos|videos|partners|volunteer|contact|about|privacy|safety|meet-the-team)?$/;
const bit = id => 1 << (id - 1);

// ------------------------------------------------------------------ what the website shows now
// Each entry: "s" is what people care about, so a change there is told. "n", "u" and "t" are its name, its page and its teams, kept for when it is gone.
function showing(now) {
  const today = local(now).slice(0, 10), key = local(now).slice(0, 16), m = new Map(), id = new Map(all('SELECT id, name FROM teams').map(t => [t.name, t.id]));
  for (const x of all('SELECT m.id, m.kickoff, m.venue, m.home, m.team_id, m.club_id, t.name, c.name club FROM matches m JOIN teams t ON t.id=m.team_id JOIN clubs c ON c.id=m.club_id WHERE m.sample=0 AND m.jofa IS NULL AND m.kickoff>?', key)) m.set(`match${x.id}`, { s: [x.kickoff, x.venue, x.home, x.team_id, x.club_id], t: bit(x.team_id), n: x.home ? `JOFA ${x.name} v ${x.club}` : `${x.club} v JOFA ${x.name}` });
  for (const x of all('SELECT id, slug FROM news WHERE visible=1 AND published>=?', local(now - 3 * DAY).slice(0, 10))) m.set(`news${x.id}`, { s: [] });
  for (const x of all("SELECT id FROM notices WHERE visible=1 AND sample=0 AND (until>=? OR (until='' AND began>?))", today, now - NOTICE_MS)) m.set(`notice${x.id}`, { s: [] });
  for (const x of all('SELECT id, title, day, start, place, postponed FROM events WHERE visible=1 AND sample=0 AND (day>=? OR (postponed=1 AND day>=?))', today, local(now - 90 * DAY).slice(0, 10))) if (x.postponed === 1 || when(x.day, x.start || '23:59') > now) m.set(`event${x.id}`, { s: [x.day, x.start, x.place, +(x.postponed === 1)], n: x.title });
  for (const x of all("SELECT id, title, day, made FROM elections WHERE shown=1 AND day>=? AND stage NOT IN ('closed','done')", today)) m.set(`vote${x.id}-${x.made}`, { s: [x.day, '', '', 0], n: x.title });
  for (const x of all('SELECT c.session_id id, c.day, c.span, s.title, s.start FROM cancels c JOIN sessions s ON s.id=c.session_id WHERE s.sample=0 AND c.day>=?', today)) if (when(x.day, x.start) > now) m.set(`cancel${x.id}-${x.day}`, { s: [x.day], t: id.has(x.title) ? bit(id.get(x.title)) : 0, n: x.title, ...(x.span ? { sp: x.span } : {}) });
  return m;
}
const KIND = { match: 'match', news: 'news', notice: 'notice', event: 'event', vote: 'event', cancel: 'off' }, TABLE = { match: 'matches', news: 'news', notice: 'notices', event: 'events', vote: 'elections', cancel: 'sessions' };
const kindOf = key => key.match(/^[a-z]+/)[0], idOf = key => +key.match(/\d+/)[0], lives = key => !!one(`SELECT 1 x FROM ${TABLE[kindOf(key)]} WHERE id=?`, idOf(key)), same = (a, b) => JSON.stringify(a?.s) === JSON.stringify(b?.s), GONE = '"gone"';
// Compares, and notes what has changed. A change waits one minute, so a slip can be put right, and a further change starts the minute again, up to twenty.
// Training called off or back on waits only one minute: people may already be on their way, and every team is changed in one go.
export function look(now = Date.now()) {
  tx(() => {
    const cur = showing(now), rows = new Map(all("SELECT * FROM push_items WHERE key NOT LIKE 'train%'").map(r => [r.key, r])), first = flag('pushed') === undefined; if (first) setFlag('pushed', 1);
    const wait = (r, key, state) => { const since = r?.state ? r.since : now, d = Math.min(now + SETTLE, Math.max(now, since + LONGEST)); run("INSERT INTO push_items(key, state, since, due) VALUES(?,?,?,?) ON CONFLICT(key) DO UPDATE SET state=excluded.state, since=excluded.since, due=excluded.due", key, state, since, d); return d; };
    const drop = r => run(r.told || r.quiet ? "UPDATE push_items SET state='' WHERE key=?" : 'DELETE FROM push_items WHERE key=?', r.key); let fresh = 0;
    for (const [key, x] of cur) {
      const r = rows.get(key), told = r?.told ? JSON.parse(r.told) : null, state = JSON.stringify(x);
      if (first) run('INSERT OR IGNORE INTO push_items(key, told) VALUES(?,?)', key, state); // what was there before notifications began is not news
      else if (told && same(told, x)) { if (r.state) drop(r); if (told.sp !== x.sp) run('UPDATE push_items SET told=? WHERE key=?', state, key); } // the break it belongs to was made longer or shorter
      else if (!r?.state || r.state === GONE || !same(JSON.parse(r.state), x)) { const d = wait(r, key, state); if (!told && key.startsWith('match')) fresh = Math.max(fresh, d); }
    }
    if (fresh) run("UPDATE push_items SET due=min(?, since+?) WHERE key LIKE 'match%' AND told IS NULL AND state<>'' AND due<?", fresh, LONGEST, fresh); // several matches added together are told together
    for (const [key, r] of rows) if (!cur.has(key)) {
      const told = r.told && JSON.parse(r.told), kind = kindOf(key), here = lives(key);
      // A match taken down before it was played is called off. A day off that was taken back means training is on again.
      const off = told && ((kind === 'match' && !here && when(...told.s[0].split('T')) > now) || (kind === 'cancel' && here && when(told.s[0], one('SELECT start FROM sessions WHERE id=?', idOf(key)).start) > now));
      if (off) { if (r.state !== GONE) wait(r, key, GONE); } else if (!here || kind === 'cancel') run('DELETE FROM push_items WHERE key=?', key); else if (r.state) drop(r);
    }
  });
}

// ------------------------------------------------------------------ the words
// A part is one thing to say. Someone following one team gets only that team's part, and two or more parts become one notification with a short list.
const matchPart = (key, head) => { const m = oneMatch(idOf(key)); return m && { m: bit(one('SELECT team_id t FROM matches WHERE id=?', m.id).t), title: `${head}: ${m.title}`, body: lines(`${m.long}, ${m.time}`, m.venue), line: `${m.title}, ${m.short}, ${m.time}`, url: `/matches/${m.slug}`, tag: key }; };
const eventOf = (key, now) => events(new Date(now), 400).find(e => String(e.id) === (key.startsWith('vote') ? `vote${idOf(key)}` : String(idOf(key)))), eventPart = (key, now, head) => { const e = eventOf(key, now); return e && { m: 0, title: head ? `${head}: ${e.title}` : e.title, body: lines(`${e.long}${e.time && `, ${e.time}`}`, e.place), line: `${e.title}${e.time && `, ${e.time}`}`, url: `/events#event-${e.id}`, tag: key }; };
function write(kind, topic, parts, { many = '', url = '/', ends, now, tag, over = 0 }) {
  parts = parts.filter(Boolean); if (!parts.length || !pushOn(kind)) return; const [p] = parts, lone = parts.length === 1;
  const mask = parts.some(x => !x.m) ? 0 : parts.reduce((n, x) => n | x.m, 0);
  run('INSERT INTO push_notes(kind, title, body, url, tag, parts, topic, teams, made, due, ends, over) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)', kind, lone ? p.title : many, lone ? p.body : parts.map(x => x.line).join('\n'), lone ? p.url : url, tag || p.tag, lone ? '[]' : JSON.stringify(parts), topic, mask, now, now, ends, over);
}
// What one phone is shown. "s" is that phone's teams, and 0 means every team.
function words(n, s) {
  const l = n.parts === '[]' ? [] : JSON.parse(n.parts); if (!l.length) return { t: n.title, b: n.body, u: n.url, g: n.tag };
  const mine = l.filter(p => !p.m || !s || p.m & s), [p] = mine; return !p ? null : mine.length === 1 ? { t: p.title, b: p.body, u: p.url, g: p.tag } : { t: n.title.replace(/^\d+/, mine.length), b: cut2(mine.map(x => x.line)), u: n.url, g: n.tag };
}
const cut2 = l => [...l.slice(0, 5), ...(l.length > 5 ? [`and ${l.length - 5} more`] : [])].join('\n');
// Turns settled changes into notifications.
function flush(now) {
  tx(() => {
    const ready = all("SELECT * FROM push_items WHERE state<>'' AND due<=?", now); if (!ready.length) return; const fresh = [], offs = [], backs = [], soon = now + 12 * HOUR;
    for (const r of ready) {
      const kind = kindOf(r.key), told = r.told && JSON.parse(r.told), gone = r.state === GONE, x = gone ? told : JSON.parse(r.state), say = !r.quiet && pushOn(KIND[kind]);
      if (gone) run('DELETE FROM push_items WHERE key=?', r.key); else run("UPDATE push_items SET told=state, state='', at=?, near=? WHERE key=?", say ? now : r.at, (told && told.s[0] === x.s[0] && `${told.s[1]}` === `${x.s[1]}` ? r.near & STEPS : 0) | (say ? 0 : told ? r.near & 4 : 4), r.key);
      if (!say) continue;
      if (kind === 'match' && gone) write('match', TOPICS.matches, [{ m: x.t, title: `Called off: ${x.n}`, body: `It was planned for ${dayWords(x.s[0].slice(0, 10))}, ${clock(x.s[0].slice(11))}.`, url: '/fixtures', tag: r.key }], { now, ends: when(...x.s[0].split('T')) });
      else if (kind === 'match' && !told) fresh.push([matchPart(r.key, 'New match'), when(...x.s[0].split('T'))]);
      else if (kind === 'match') { const [a, b] = [told.s, x.s], head = a[0].slice(0, 10) !== b[0].slice(0, 10) ? 'New date' : a[0] !== b[0] ? 'New time' : a[2] !== b[2] || a[3] !== b[3] || a[4] !== b[4] ? 'Match changed' : 'New place', p = matchPart(r.key, head); write('match', TOPICS.matches, [p && { ...p, m: p.m | told.t }], { now, ends: when(...b[0].split('T')) }); }
      else if (kind === 'news') { const n = one('SELECT title, intro, slug FROM news WHERE id=?', idOf(r.key)); write('news', TOPICS.news, [{ title: n.title, body: cut(n.intro, 160), url: '/news/' + n.slug, tag: r.key }], { now, ends: now + DAY }); }
      else if (kind === 'notice') { const n = one('SELECT text, details, link FROM notices WHERE id=?', idOf(r.key)); write('notice', TOPICS.news, [{ title: n.text, body: cut(n.details, 160), url: OPEN.test(n.link) ? n.link || '/' : '/', tag: r.key }], { now, ends: now + DAY }); }
      else if (kind === 'event' || kind === 'vote') {
        const a = told?.s, b = x.s, off = b[3], head = !a ? off ? 'Postponed' : kind === 'vote' ? 'Election' : 'New event' : off ? 'Postponed' : a[0] !== b[0] || a[3] ? 'New date' : a[1] !== b[1] ? 'New time' : 'New place', p = eventPart(r.key, now, head);
        write('event', TOPICS.events, [p && off ? { ...p, body: `It was planned for ${dayWords(b[0])}. The new date will show on the website first.` } : p], { now, ends: off ? now + DAY : when(b[0], b[1] || '23:59') });
      } else if (kind === 'cancel') { const s = one('SELECT title, start, place FROM sessions WHERE id=?', idOf(r.key)), reason = gone ? '' : one('SELECT reason FROM cancels WHERE session_id=? AND day=?', idOf(r.key), x.s[0])?.reason || ''; if (s) (gone ? backs : offs).push({ ...s, t: x.t, day: x.s[0], reason, sp: x.sp }); }
    }
    if (fresh.length) write('match', TOPICS.matches, fresh.sort((a, b) => a[1] - b[1]).map(f => f[0]), { many: `${fresh.length} new matches`, url: '/fixtures', now, ends: Math.max(...fresh.map(f => f[1])), ...(fresh.length > 1 ? { tag: `new${now}` } : {}) });
    for (const [l, back] of [[offs, false], [backs, true]]) for (const g of Object.values(Object.groupBy(l, s => `${s.sp || s.day} ${s.reason}`))) {
      g.sort((a, b) => a.day < b.day ? -1 : a.day > b.day ? 1 : 0); // a break is told once, by its dates, with each team named once
      const [{ day, reason, sp }] = g, name = day === local(now).slice(0, 10) ? 'today' : day === local(now + DAY).slice(0, 10) ? 'tomorrow' : `on ${dayWords(day)}`, at = s => `${s.title}, ${clock(s.start)}`, title = back ? `Training is back on ${name}`.replace('on on', 'on') : `No training ${sp ? spanText(sp, local(now).slice(0, 10)) : name}`;
      if (sp) { const teams = [...new Map(g.map(s => [s.title, s])).values()].sort((a, b) => a.title < b.title ? -1 : 1); write('off', TOPICS.training, teams.map(s => ({ m: s.t, title, body: lines(back ? at(s) : s.title, back ? s.place : reason), line: back ? at(s) : s.title, url: '/training', tag: `off${day}` })), { many: title, url: '/training', now, ends: Math.min(now + DAY, Math.max(...g.map(s => when(s.day, s.start)))) }); continue; }
      g.sort((a, b) => a.start < b.start ? -1 : a.start > b.start ? 1 : a.title < b.title ? -1 : 1); write('off', TOPICS.training, g.map(s => ({ m: s.t, title, body: lines(at(s), back ? s.place : reason), line: at(s), url: '/training', tag: `off${day}` })), { many: title, url: '/training', now, ends: Math.max(...g.map(s => when(day, s.start))) });
    }
  });
}
// Reminders, three on the day itself: at 7 in the morning, an hour before, and as it starts. Something that starts by 8:30 skips the morning one, and
// something with no start time gets only that. Each has a short time to go out in, so a late one is dropped instead of being wrong.
// "near" remembers which went out: 8, 2 and 16. Someone told about it a moment ago needs no reminder of it. Returns when the next one is due.
const LINES = {
  matchsoon: { topic: TOPICS.matches, url: '/fixtures', day: 'Today: ', now: 'Kick-off: ', many: { day: 'matches today', hour: 'matches in 1 hour', now: 'matches have kicked off' } },
  eventsoon: { topic: TOPICS.events, url: '/events', day: 'Today: ', now: 'Starting now: ', many: { day: 'events today', hour: 'events in 1 hour', now: 'events are starting' } },
  train: { topic: TOPICS.training, url: '/training', day: 'Training today', now: 'Training has started' }
};
function remind(now) {
  if (!pushOn()) return 0; const today = local(now).slice(0, 10), seven = when(today, '07:00'), noon = when(today, '12:00'), items = []; let next = 0;
  tx(() => {
    const rows = all("SELECT * FROM push_items WHERE told IS NOT NULL AND state='' AND quiet=0 AND (key LIKE 'match%' OR key LIKE 'event%' OR key LIKE 'vote%')").map(r => ({ ...r, x: JSON.parse(r.told) })).filter(r => r.x.s[0].slice(0, 10) === today && !(kindOf(r.key) !== 'match' && r.x.s[3])), cur = rows.length ? showing(now - 30 * MIN) : null;
    for (const r of rows) if (same(cur.get(r.key), r.x)) { const match = kindOf(r.key) === 'match', time = match ? r.x.s[0].slice(11) : r.x.s[1]; items.push({ kind: match ? 'matchsoon' : 'eventsoon', time, r }); }
    for (const s of all('SELECT s.title, s.start, s.minutes, s.place, t.id team FROM sessions s LEFT JOIN teams t ON t.name=s.title WHERE s.sample=0 AND s.weekday=? AND NOT EXISTS(SELECT 1 FROM cancels c WHERE c.session_id=s.id AND c.day=?) ORDER BY s.start, s.title', new Date(today + 'T12:00:00Z').getUTCDay() || 7, today)) items.push({ kind: 'train', time: s.start, s });
    const groups = new Map();
    for (const i of items) {
      const at = i.time ? when(today, i.time) : 0;
      for (const [step, mark, from, to, rest] of [['day', 8, seven, at ? Math.min(noon, at - 90 * MIN + 1) : noon, 3 * HOUR], ...(at ? [['hour', 2, at - HOUR, at - 20 * MIN, HOUR], ['now', 16, at, at + 20 * MIN, 0]] : [])]) {
        if (now < from) { if (to > from) next = Math.min(next || from, from); continue; } if (now >= to) continue;
        if (i.r) { if (i.r.near & mark) continue; run('UPDATE push_items SET near=near|? WHERE key=?', mark, i.r.key); i.r.near |= mark; if (i.r.at > now - rest) continue; }
        else { const key = `train${today} ${step} ${step === 'day' ? '' : i.time} ${i.s.title}`; if (one('SELECT 1 x FROM push_items WHERE key=?', key)) continue; run("INSERT INTO push_items(key, told) VALUES(?, '')", key); }
        const g = `${i.kind} ${step} ${step === 'day' ? '' : i.time}`; (groups.get(g) || groups.set(g, { kind: i.kind, step, at, l: [] }).get(g)).l.push({ ...i, at });
      }
    }
    for (const { kind, step, at, l } of groups.values()) {
      const w = LINES[kind], hour = at - now > 50 * MIN, name = step === 'hour' ? hour ? 'In 1 hour: ' : `At ${clock(l[0].time)}: ` : w[step]; l.sort((a, b) => a.time < b.time ? -1 : a.time > b.time ? 1 : 0);
      const title = kind === 'train' ? step === 'hour' ? hour ? 'Training in 1 hour' : `Training at ${clock(l[0].time)}` : w[step] : step === 'hour' && !hour ? `${l.length} ${w.many.day}` : `${l.length} ${w.many[step]}`;
      const parts = l.map(i => {
        if (i.s) { const line = `${i.s.title}, ${clock(i.s.start)}`; return { m: i.s.team ? bit(i.s.team) : 0, title, body: lines(line, i.s.place), line, url: '/training', tag: `train${today}` }; }
        const r = i.r, m = kind === 'matchsoon' && oneMatch(idOf(r.key)), e = !m && eventOf(r.key, now), x = m || e, time = i.time && clock(i.time); if (!x) return null;
        return { m: m ? r.x.t : 0, title: name + x.title, body: lines(time, m ? m.venue : e.place), line: x.title + (time && `, ${time}`), url: m ? `/matches/${m.slug}` : `/events#event-${e.id}`, tag: r.key };
      });
      // When it is over, its reminder leaves the bell: training after its minutes, a match two hours after kick-off, an event at its end time or the end of the day.
      const done = i => i.s ? i.at + i.s.minutes * MIN : kind === 'matchsoon' ? i.at + 2 * HOUR : when(today, one("SELECT finish FROM events WHERE id=? AND ?='event'", idOf(i.r.key), kindOf(i.r.key))?.finish || '23:59');
      write(kind, w.topic, parts, { many: title, url: w.url, now, over: Math.max(...l.map(done)), ends: step === 'now' ? at + 30 * MIN : at && step === 'hour' ? at : Math.max(...l.map(i => i.at || when(today, '21:00'))), ...(l.length > 1 ? { tag: `${kind}${today}` } : {}) });
    }
    run("DELETE FROM push_items WHERE key LIKE 'train%' AND key NOT LIKE ?", `train${today}%`); run('DELETE FROM push_notes WHERE id<=(SELECT max(id) FROM push_notes)-300');
  }); return next;
}

// ------------------------------------------------------------------ sending
let keyPair; export async function keys() {
  if (keyPair) return keyPair; if (!one('SELECT 1 x FROM push_keys')) { const k = await newKeys(); run('INSERT OR IGNORE INTO push_keys(id, pub, box) VALUES(1,?,?)', k.pub, lock(k.jwk, 'push keys')); }
  const r = one('SELECT pub, box FROM push_keys WHERE id=1'); return keyPair = { pub: r.pub, jwk: unlock(r.box, 'push keys') };
}
const WHO = 'FROM push_subs WHERE ((?1=0 AND ?3<>\'\' AND who=?3) OR (?3=\'\' AND (?1=0 OR (topics&?1)<>0))) AND (?2=0 OR teams=0 OR (teams&?2)<>0)';
export const reach = (topic = 0, team = 0, who = '') => one(`SELECT count(*) n ${WHO}`, topic, team, who).n;
// One round: up to 40 phones, because Cloudflare allows about 50 calls each time. The place in the list is written down before anything is sent, so
// if the site stops halfway some phones may miss one, and none gets it twice.
async function round(now) {
  const jobs = [], sub = ({ id, box, mine }) => ({ id, box, mine }); tx(() => {
    run("UPDATE push_notes SET state='done' WHERE state IN ('waiting','sending') AND ends<=?", now); run('DELETE FROM push_tries WHERE note_id IN (SELECT id FROM push_notes WHERE ends<=?)', now);
    for (const t of all('SELECT t.note_id, t.n, s.id, s.box, s.teams mine FROM push_tries t JOIN push_subs s ON s.id=t.sub_id WHERE t.due<=? ORDER BY t.due LIMIT ?', now, BATCH / 2)) { run('DELETE FROM push_tries WHERE note_id=? AND sub_id=?', t.note_id, t.id); jobs.push({ n: one('SELECT * FROM push_notes WHERE id=?', t.note_id), s: sub(t), tries: t.n }); }
    for (const n of all("SELECT * FROM push_notes WHERE state IN ('waiting','sending') AND due<=? ORDER BY state, due, id LIMIT 5", now)) {
      const room = BATCH - jobs.length; if (!room) break; const last = n.last || one('SELECT coalesce(max(id), 0) n FROM push_subs').n, l = all(`SELECT id, box, teams mine ${WHO} AND id>?4 AND id<=?5 ORDER BY id LIMIT ?6`, n.topic, n.teams, n.who, n.upto, last, room);
      run('UPDATE push_notes SET state=?, upto=?, last=? WHERE id=?', l.length < room ? 'done' : 'sending', l.at(-1)?.id ?? n.upto, last, n.id); jobs.push(...l.map(s => ({ n, s: sub(s), tries: 0 })));
    }
  });
  if (!jobs.length) return; const k = await keys(), count = new Map(), add = (n, what) => { const c = count.get(n.id) || count.set(n.id, { sent: 0, lost: 0 }).get(n.id); c[what]++; }, gone = new Set(), wait = [];
  const work = async () => { for (let j; (j = jobs.shift());) {
    const { n, s, tries } = j, w = words(n, s.mine); if (!w || gone.has(s.id)) continue; let r; try { r = await sendOne(unlock(s.box, 'push'), JSON.stringify(w), { keys: k, about: SITE_URL.startsWith('https:') ? SITE_URL : 'https://localhost', ttl: Math.min(DAY, n.ends - now) / 1000, urgent: true, topic: hash(`tag ${w.g}`).slice(0, 32) }); } catch (e) { console.error('notification not sent', e.name); r = { is: 'lost' }; }
    const at = now + Math.max(r.wait || 0, MIN * 5 ** tries); if (r.is === 'gone') gone.add(s.id); else if (r.is === 'later' && tries < 3 && at < n.ends) wait.push([n.id, s.id, tries + 1, at]); else add(n, r.is === 'sent' ? 'sent' : 'lost');
  } };
  await Promise.all(Array.from({ length: AT_ONCE }, work));
  tx(() => {
    for (const id of gone) run('DELETE FROM push_subs WHERE id=?', id); // the phone stopped them, or the browser was removed
    for (const [id, c] of count) run('UPDATE push_notes SET sent=sent+?, lost=lost+? WHERE id=?', c.sent, c.lost, id);
    for (const w of wait) if (one('SELECT 1 x FROM push_subs WHERE id=?', w[1]) && one('SELECT 1 x FROM push_notes WHERE id=?', w[0])) run('INSERT OR IGNORE INTO push_tries(note_id, sub_id, n, due) VALUES(?,?,?,?)', ...w);
  });
}
// Looks, writes what is new, sends one round and sets the next wake-up. Only one runs at a time.
let busy = null; export const tick = (now = Date.now()) => busy ||= (async () => {
  let step = 0; await null; try { look(now); flush(now); step = remind(now); runPlans(now); await round(now); } finally {
    busy = null; const change = one("SELECT min(due) n FROM push_items WHERE state<>''").n, note = one("SELECT min(due) n FROM push_notes WHERE state IN ('waiting','sending')").n, again = one('SELECT min(due) n FROM push_tries').n, plan = one("SELECT min(next) n FROM push_plans WHERE state='on'").n;
    const next = Math.min(...[change && Math.max(change, now), step, note, again, plan, CLOCK ? 0 : now + 10 * MIN].filter(Boolean)); if (next < Infinity) later(Math.max(next - now, 500), wake, 'push');
  }
})();
const wake = () => tick().catch(e => console.error('notifications stopped', e.message));
export const soon = () => queueMicrotask(() => later(1000, wake, 'push')); // after any change in the admin
// At the start, what is already on the website is written down as known, so it is never announced.
export const start = () => { if (flag('pushed') === undefined) look(); soon(); };

// ------------------------------------------------------------------ writing one by hand, and the chat later
const inside = s => [adminPath(), privatePath(), ...(adminHost ? [adminHost] : [])].some(p => s.toLowerCase().includes(p));
// "topic" and "teams" choose who gets it, and "who" is one person's own phones. Nothing private may be in it, and it opens only a public page.
function checked({ title, body = '', url = '/' }) {
  const clean = (s, n, name) => { if (typeof s !== 'string') throw new Halt(422, `Check the ${name}.`); s = s.normalize('NFC').replace(/[\u0000-\u0009\u000b-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, ' ').replace(/ +/g, ' ').trim(); if (s.length > n) throw new Halt(422, `Keep the ${name} under ${n} characters.`); if (inside(s)) throw new Halt(422, 'That has a private address in it. Take it out first.'); return s; };
  title = clean(title, 60, 'title'); body = clean(body, 180, 'message'); if (!title) throw new Halt(422, 'Write a title.'); if (typeof url !== 'string' || !OPEN.test(url)) throw new Halt(422, 'Choose the page it opens.'); return { title, body, url };
}
export function tell({ topic = 0, teams: mask = 0, who = '', by = '', kind = 'hand', tag = '', now = Date.now(), ...text }) {
  const { title, body, url } = checked(text), id = Number(run('INSERT INTO push_notes(kind, title, body, url, tag, topic, teams, who, by, made, due, ends) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)', kind, title, body, url, tag || `hand${now}`, topic, mask, who, by, now, now, now + DAY).lastInsertRowid); soon(); return { id };
}
// Written now, sent later. Each time is worked out from the first one, so a monthly one on the 31st goes back to the 31st after a short month.
export const EVERY = ['once', 'hour', 'day', 'week', 'month'], MOST_TIMES = 60; const LATE = 2 * HOUR;
export const planAt = (first, every, n) => { if (every !== 'month') return first + n * ({ hour: HOUR, day: DAY, week: 7 * DAY }[every] || 0); const d = new Date(first + HOUR), y = d.getUTCFullYear(), m = d.getUTCMonth() + n; return Date.UTC(y, m, Math.min(d.getUTCDate(), new Date(Date.UTC(y, m + 1, 0)).getUTCDate()), d.getUTCHours(), d.getUTCMinutes()) - HOUR; };
export function plan({ id = 0, day, time, every = 'once', times = 1, topic = 0, by = '', now = Date.now(), ...text }) {
  const t = checked(text), at = /^\d{4}-\d\d-\d\d$/.test(day) && /^([01]\d|2[0-3]):[0-5]\d$/.test(time) ? when(day, time) : NaN; if (!(at > 0) || local(at).slice(0, 10) !== day) throw new Halt(422, 'Choose the date and time.');
  if (at <= now) throw new Halt(422, 'That time has passed. Choose a later one.'); if (at > now + 366 * DAY) throw new Halt(422, 'Choose a date within a year.'); if (!EVERY.includes(every)) throw new Halt(422, 'Choose how often it goes out.');
  if (every === 'once') times = 1; else if (!Number.isInteger(times) || times < 2 || times > MOST_TIMES) throw new Halt(422, `Choose how many times, from 2 to ${MOST_TIMES}.`);
  if (id) { if (!run("UPDATE push_plans SET title=?, body=?, url=?, topic=?, by=?, first=?, next=?, every=?, times=?, used=0, sent=0 WHERE id=? AND state='on'", t.title, t.body, t.url, topic, by, at, at, every, times, id).changes) throw new Halt(404, 'It has already finished or was stopped.'); }
  else { if (one("SELECT count(*) n FROM push_plans WHERE state='on'").n >= 50) throw new Halt(409, 'There are 50 waiting already. Stop one first.'); id = Number(run('INSERT INTO push_plans(title, body, url, topic, by, first, next, every, times) VALUES(?,?,?,?,?,?,?,?,?)', t.title, t.body, t.url, topic, by, at, at, every, times).lastInsertRowid); }
  soon(); return { id };
}
export const unplan = id => { const r = Number.isSafeInteger(id) && one("SELECT title FROM push_plans WHERE id=? AND state='on'", id); if (!r) throw new Halt(404, 'It has already finished or was stopped.'); run('DELETE FROM push_plans WHERE id=?', id); return r.title; };
// Sends what is due. Times missed while notifications were off, or more than two hours late, are left out and never pile up.
function runPlans(now) {
  tx(() => {
    for (const p of all("SELECT * FROM push_plans WHERE state='on' AND next<=?", now)) {
      let used = p.used, at = p.next, last = at; while (used < p.times && at <= now) { last = at; at = planAt(p.first, p.every, ++used); } const more = used < p.times, go = pushOn() && now - last <= LATE;
      if (go) run('INSERT INTO push_notes(kind, title, body, url, tag, topic, by, made, due, ends) VALUES(?,?,?,?,?,?,?,?,?,?)', 'plan', p.title, p.body, pageThere(p.url) ? p.url : '/', `plan${p.id}`, p.topic, p.by, now, now, more ? Math.min(at, now + DAY) : now + DAY);
      run('UPDATE push_plans SET used=?, sent=sent+?, next=?, state=? WHERE id=?', used, +go, more ? at : last, more ? 'on' : 'done', p.id);
    }
    run("DELETE FROM push_plans WHERE state='done' AND next<?", now - 14 * DAY);
  });
}
export const maskOf = slugs => { const l = all('SELECT id, slug FROM teams'); if (!Array.isArray(slugs) || slugs.length > l.length || slugs.some(s => !l.some(t => t.slug === s))) throw new Halt(422, 'Choose the teams again.'); const m = l.filter(t => slugs.includes(t.slug)).reduce((n, t) => n | bit(t.id), 0); return slugs.length && new Set(slugs).size === l.length ? 0 : m; };
const topicsOf = l => { if (!Array.isArray(l) || l.length > 4 || !l.every(t => Object.hasOwn(TOPICS, t))) throw new Halt(422, 'Choose what you want to hear about.'); return l.reduce((n, t) => n | TOPICS[t], 0); };
// An admin may keep one match, story or event off people's phones. Turning it on again tells people about it, if they never heard.
export const PUSHED = { match: 'match', story: 'news', notice: 'notice', event: 'event', postpone: 'event' };
export function hush(kind, id, quiet) {
  const key = `${PUSHED[kind]}${id}`, r = one('SELECT * FROM push_items WHERE key=?', key); if (!r) { if (quiet) run('INSERT INTO push_items(key, quiet) VALUES(?,1)', key); return; } if (!!r.quiet === quiet) return; soon();
  run(`UPDATE push_items SET quiet=?, told=CASE WHEN ? THEN NULL ELSE told END, near=near&${STEPS} WHERE key=?`, +quiet, +(!quiet && !!(r.near & 4)), key); if (quiet && r.near & 4) run('UPDATE push_items SET near=near|4 WHERE key=?', key);
}
export const quietOnes = () => all('SELECT key FROM push_items WHERE quiet=1').map(r => r.key);

// ------------------------------------------------------------------ what a visitor's browser asks
const chosen = r => { const l = all('SELECT id, slug FROM teams'); return { topics: Object.keys(TOPICS).filter(t => r.topics & TOPICS[t]), teams: r.teams ? l.filter(t => r.teams & bit(t.id)).map(t => t.slug) : [] }; };
export async function pushApi(req, res, act) {
  if (!ours(req)) throw new Halt(403, 'Open this from the website.'); limit('push:' + ipOf(req), 120, 10 * MIN); const b = await readJson(req, 4096) || {}, day = local(Date.now()).slice(0, 10), from = typeof b?.endpoint === 'string' && b.endpoint.length <= 1000 ? hash(b.endpoint) : '';
  if (act === 'key') return json(req, res, 200, pushOn() ? { on: true, key: (await keys()).pub, teams: teams().map(t => ({ slug: t.slug, name: t.name, ages: t.ages })) } : { on: false });
  if (act === 'look') { const r = from && one('SELECT topics, teams FROM push_subs WHERE mark=?', from); return json(req, res, 200, r ? { in: true, ...chosen(r) } : { in: false }); }
  if (act === 'stop') { if (from) run('DELETE FROM push_subs WHERE mark=?', from); return json(req, res, 200, { ok: true }); }
  // One to this phone alone, so a person can see whether they arrive.
  if (act === 'test') {
    limit('push test:' + ipOf(req), 30, 10 * MIN); const r = from && one('SELECT id, box FROM push_subs WHERE mark=?', from); if (!r) return json(req, res, 200, { is: 'gone' }); limit('push test:' + from, 5, 10 * MIN);
    const { is } = await sendOne(unlock(r.box, 'push'), JSON.stringify({ t: 'Notifications are working', b: 'This is how JOFA updates will reach you.', u: '/', g: 'test' }), { keys: await keys(), about: SITE_URL.startsWith('https:') ? SITE_URL : 'https://localhost', ttl: 300, urgent: true });
    if (is === 'gone') run('DELETE FROM push_subs WHERE id=?', r.id); return json(req, res, 200, { is });
  }
  if (act !== 'save' && act !== 'swap') throw new Halt(404, 'That is not here.');
  const sub = await readSub(b.sub); if (!sub) throw new Halt(422, 'This browser cannot get notifications from us.'); const mark = hash(sub.endpoint), box = lock(sub, 'push'), had = one('SELECT id FROM push_subs WHERE mark=?', mark);
  // The browser itself changed its address. The choices move to the new one.
  if (act === 'swap') { if (from && !had) run('UPDATE push_subs SET mark=?, box=? WHERE mark=?', mark, box, from); return json(req, res, 200, { ok: true }); }
  const topics = topicsOf(b.topics), mask = maskOf(b.teams ?? []); if (!topics) throw new Halt(422, 'Choose at least one thing to hear about.'); if (!pushOn()) throw new Halt(409, 'Notifications are off right now.');
  if (had) run('UPDATE push_subs SET box=?, topics=?, teams=? WHERE id=?', box, topics, mask, had.id); else {
    limit('push new:' + ipOf(req), 60, HOUR); limit('push new', 600, HOUR); if (one('SELECT count(*) n FROM push_subs').n >= MOST) throw new Halt(503, 'The list is full right now. Please try again another day.');
    run('INSERT INTO push_subs(mark, box, topics, teams, day) VALUES(?,?,?,?,?)', mark, box, topics, mask, day);
  }
  return json(req, res, 200, { in: true, ...chosen({ topics, teams: mask }) });
}

// ------------------------------------------------------------------ the admin page
const teamNames = m => m ? list(all('SELECT id, name FROM teams ORDER BY sort').filter(t => m & bit(t.id)).map(t => t.name)) : '';
export const pushPage = (now = Date.now()) => {
  const l = all('SELECT id, name, slug FROM teams ORDER BY sort'), n = (w, ...a) => one(`SELECT count(*) n FROM push_subs ${w}`, ...a).n;
  return { on: pushOn(), kinds: Object.fromEntries(SWITCHES.map(k => [k, flag(`push ${k}`) !== 0])), phones: n(''), week: n('WHERE day>?', local(now - 7 * DAY).slice(0, 10)), full: n('') >= MOST, topics: Object.fromEntries(Object.entries(TOPICS).map(([k, b]) => [k, n('WHERE topics&?', b)])), teams: l.map(t => ({ slug: t.slug, name: t.name, n: n('WHERE teams=0 OR teams&?', bit(t.id)) })),
    plans: all("SELECT id, title, body, url, topic, by, first, next, every, times, used, sent, state FROM push_plans ORDER BY state DESC, next LIMIT 80").map(x => ({ ...x, ends: planAt(x.first, x.every, x.times - 1), topic: Object.keys(TOPICS).find(k => TOPICS[k] === x.topic) || '' })),
    last: all("SELECT id, kind, title, body, url, topic, teams, by, made, due, state, sent, lost FROM push_notes WHERE who='' ORDER BY id DESC LIMIT 30").map(x => ({ ...x, teams: teamNames(x.teams), topic: Object.keys(TOPICS).find(k => TOPICS[k] === x.topic) || '' })) };
};
export const audience = b => b?.topic ? topicsOf([b.topic]) : 0;
// Takes one out of the list under the bell. A phone that already has it keeps it, and one still waiting for it never gets it.
export const unsend = id => { const r = Number.isSafeInteger(id) && one("SELECT title FROM push_notes WHERE id=? AND who=''", id); if (!r) throw new Halt(404, 'It is already gone.'); run('DELETE FROM push_notes WHERE id=?', id); return r.title; };
