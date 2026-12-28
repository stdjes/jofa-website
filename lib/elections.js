// Elections, for people inside the academy. Nothing here is on the website: the page opens only with a private link.
// One link shows an election and takes nominations. Another kind, made for one phone or tablet at the academy, takes the votes.
import crypto from 'node:crypto';
import { db, tx } from '#platform';
import { HTTPS, SITE_URL } from './config.js';
import { Halt } from './halt.js';
import { limit, ipOf, send, json, readJson, ours } from './http.js';
import { cssOf, fileOf } from './assets.js';
import { headers } from './headers.js';
import { lock, unlock, part } from './box.js';
import { pass, readPass } from './forms.js';
import * as Q from './admin/cards.js';
const all = (sql, ...a) => db.prepare(sql).all(...a).map(x => ({ ...x })), one = (sql, ...a) => all(sql, ...a)[0], sha = s => crypto.createHash('sha256').update(s).digest('hex'), SLIPS = part('voting slips');
const TOKEN = /^[\w-]{22}$/, SHIFT = 12 * 3600e3, today = () => Q.lagos().slice(0, 10);
export const newKey = () => crypto.randomBytes(16).toString('base64url'), hashOf = sha;
export const linkOf = e => `${SITE_URL}/election#e${unlock(e.box, `election ${e.key_hash}`)}`, boxKey = k => lock(k, `election ${sha(k)}`);
export const racesOf = id => all('SELECT r.id, r.title, r.kind, r.won, t.name team, t.slug FROM races r LEFT JOIN teams t ON t.id=r.team_id WHERE r.election_id=? ORDER BY r.id', id).map(r => ({ ...r, won: JSON.parse(r.won) }));
export const menOf = (race, counts) => all('SELECT id, kind, ref, name, more, part, words, n FROM standing WHERE race_id=? ORDER BY name, id', race).map(({ n, ...c }) => counts ? { ...c, n } : c);
export const takingNames = e => e.stage === 'names' && (!e.until || e.until >= today());

// Who may vote: active coaches and staff, and players of the teams chosen for this election.
const mayVote = (e, kind, p) => kind !== 'player' || JSON.parse(e.teams).includes(p.team);
export const voters = e => Q.everyone().filter(p => mayVote(e, p.kind, p) && Q.person(p.kind, p.id)?.active);
export const turnout = e => ({ voted: one('SELECT count(*) n FROM voted WHERE election_id=?', e.id).n, able: e.able || voters(e).length });
// How many came from each team, and from the coaches and staff. It says who came to vote, never what they chose.
export const byPart = e => { const m = new Map(), did = new Set(all('SELECT kind, ref FROM voted WHERE election_id=?', e.id).map(v => v.kind + v.ref)); for (const p of voters(e)) { const k = p.kind === 'player' ? p.part : 'Coaches and staff', x = m.get(k) || [k, 0, 0]; x[2]++; if (did.has(p.kind + p.id)) x[1]++; m.set(k, x); } return [...m.values()]; };
const racesFor = (e, kind, p) => racesOf(e.id).filter(r => kind !== 'player' || !r.slug || r.slug === p.team);

// Public names are first names for players. The winner and the totals show here only after an owner publishes them.
function view(e) {
  const done = e.stage === 'done', show = ['ready', 'open', 'closed', 'done'].includes(e.stage);
  return { title: e.title, about: e.about, stage: e.stage === 'names' && !takingNames(e) ? 'wait' : e.stage, until: e.until, day: e.day, ...(done ? turnout(e) : {}), ...(takingNames(e) ? { pass: pass() } : {}),
    races: racesOf(e.id).map(r => ({ id: r.id, title: r.title, team: r.team || '', people: show ? menOf(r.id, done).map(({ id, name, part, words, n }) => ({ id, name, part, words, ...(done ? { n, won: r.won.includes(id) } : {}) })) : [] })) };
}
const byKey = k => { const e = typeof k === 'string' && TOKEN.test(k) && one('SELECT * FROM elections WHERE key_hash=?', sha(k)); if (!e || e.stage === 'off') throw Object.assign(new Halt(404, 'This link does not open an election. Ask JOFA for the right one.'), { state: 'gone' }); return e; };
const booth = k => { const s = typeof k === 'string' && TOKEN.test(k) && one('SELECT * FROM stations WHERE token_hash=? AND made>?', sha(k), Date.now() - SHIFT), e = s && one('SELECT * FROM elections WHERE id=?', s.election_id); if (!e || e.stage !== 'open') throw Object.assign(new Halt(404, 'Voting is closed on this device. An owner or admin can open it again.'), { state: 'shut' }); return { s, e }; };
const clean = (v, max, lines) => typeof v === 'string' ? v.normalize('NFC').replace(lines ? /[\u0000-\u0009\u000b-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g : /[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, max + 1) : '';

// A slip lets one person vote once, on the device that scanned their card, within ten minutes.
const sign = (s, x) => crypto.createHmac('sha256', SLIPS).update(`${s.token_hash} ${x}`).digest('base64url');
const slip = (s, kind, ref) => { const x = `${kind}.${ref}.${Date.now() + 600e3}`; return `${x}.${sign(s, x)}`; };
function readSlip(s, v) {
  const m = /^((player|coach|user)\.(\d{1,9})\.(\d{13}))\.([\w-]{43})$/.exec(typeof v === 'string' ? v : ''), want = m && Buffer.from(sign(s, m[1])); if (!m || !crypto.timingSafeEqual(want, Buffer.from(m[5]))) throw new Halt(409, 'Scan the card again.');
  if (+m[4] < Date.now()) throw new Halt(409, 'That took too long. Scan the card again.'); return { kind: m[2], ref: +m[3] };
}
function check(e, kind, ref) {
  const p = Q.person(kind, ref); if (!p || !p.active) throw new Halt(404, 'This card no longer works. Ask an owner or admin for a new one.');
  if (!voters(e).some(v => v.kind === kind && v.id === ref)) throw new Halt(403, `${kind === 'player' ? p.first : p.name} cannot vote in this election.`); if (one('SELECT 1 FROM voted WHERE election_id=? AND kind=? AND ref=?', e.id, kind, ref)) throw new Halt(409, `${kind === 'player' ? p.first : p.name} has voted already.`); return p;
}
const ACTS = {
  look: (req, b) => view(byKey(b.key)),
  // Someone puts a name forward. It is stored locked, and an owner or admin decides who stands.
  nominate(req, b) {
    limit('nominate:' + ipOf(req), 12, 600e3); const e = byKey(b.key); if (!takingNames(e)) throw new Halt(409, 'Nominations have closed.');
    const p = readPass(b.pass); if (!p || p.age < 2500 || p.age > 864e5) throw Object.assign(new Halt(409, 'One moment, then send it again.'), { pass: pass() }); if (b.website) return { ok: true };
    const race = Number.isSafeInteger(b.race) && one('SELECT id FROM races WHERE id=? AND election_id=?', b.race, e.id), v = { who: clean(b.who, 80), why: clean(b.why, 400, 1), name: clean(b.name, 80), phone: clean(b.phone, 24) }, errors = {};
    if (!race) errors.race = 'Choose what they should stand for.'; if (v.who.length < 2 || v.who.length > 80) errors.who = 'Add their name.'; if (v.why.length > 400) errors.why = 'Keep this under 400 letters.'; if (v.name.length < 2 || v.name.length > 80) errors.name = 'Add your name.'; if (v.phone && !/^\+?[\d ()-]{7,24}$/.test(v.phone)) errors.phone = 'Check the phone number.';
    if (Object.keys(errors).length) throw Object.assign(new Halt(422, 'Some answers need another look.'), { errors }); if (one('SELECT 1 FROM nominations WHERE once=?', p.once)) return { ok: true };
    if (one('SELECT count(*) n FROM nominations n JOIN races r ON r.id=n.race_id WHERE r.election_id=?', e.id).n >= 500) throw new Halt(429, 'Nominations are full. Please speak to JOFA.');
    db.prepare('INSERT INTO nominations(race_id, once, box, sent) VALUES(?,?,?,?)').run(race.id, p.once, lock(v, `nomination ${p.once}`), Date.now()); return { ok: true, pass: pass() };
  },
  station(req, b) { const { e } = booth(b.key); return { title: e.title, ...turnout(e) }; },
  scan(req, b) {
    limit('ballot:' + ipOf(req), 240, 60e3); const { s, e } = booth(b.key), code = typeof b.code === 'string' && b.code.match(/^(?:JOFA:|https?:\/\/[^\s/#]{1,200}\/card#)([\w-]{22})$/)?.[1], c = code && Q.byCode(code); if (!code) throw new Halt(422, 'That is not a JOFA card.'); if (!c) throw new Halt(404, 'This card no longer works. Ask an owner or admin for a new one.');
    const p = check(e, c.kind, c.ref), races = racesFor(e, c.kind, p).map(r => ({ id: r.id, title: r.title, team: r.team || '', people: menOf(r.id).map(({ id, name, more, part, words }) => ({ id, name: `${name}${more && ` ${more}.`}`, part, words })) })); if (!races.length) throw new Halt(403, 'There is nothing for this person to vote on.');
    return { name: c.kind === 'player' ? p.first : p.name, slip: slip(s, c.kind, c.ref), races };
  },
  // Counting the vote and marking the person as voted happen together, and are never written side by side.
  cast(req, b) {
    limit('ballot:' + ipOf(req), 240, 60e3); const { s, e } = booth(b.key), { kind, ref } = readSlip(s, b.slip), picks = b.picks && typeof b.picks === 'object' && !Array.isArray(b.picks) ? b.picks : {};
    return tx(() => { const p = check(e, kind, ref), add = []; for (const r of racesFor(e, kind, p)) { const id = Object.hasOwn(picks, r.id) ? picks[r.id] : null; if (id === null) continue; if (!Number.isSafeInteger(id) || !one('SELECT 1 FROM standing WHERE id=? AND race_id=?', id, r.id)) throw new Halt(422, 'Choose from the people shown.'); add.push(id); }
      if (!add.length) throw new Halt(422, 'Choose at least one person.'); db.prepare('INSERT INTO voted(election_id, kind, ref) VALUES(?,?,?)').run(e.id, kind, ref); for (const id of add) db.prepare('UPDATE standing SET n=n+1 WHERE id=?').run(id); return { ok: true, ...turnout(e) }; });
  },
};
export async function electionApi(req, res, act) {
  try {
    if (!Object.hasOwn(ACTS, act)) throw new Halt(404, 'That is not here.'); if (!ours(req)) throw new Halt(403, 'Open this from its own page.'); limit('election:' + ipOf(req), 300, 60e3);
    const o = await readJson(req, 8192); return json(req, res, 200, ACTS[act](req, o && typeof o === 'object' && !Array.isArray(o) ? o : {}));
  } catch (e) { if (!e.status) console.error('election', act, e); if (res.headersSent) return res.destroy(); json(req, res, e.status || 500, { error: e.status ? e.message : 'Something went wrong. Try again.', ...(e.state ? { state: e.state } : {}), ...(e.errors ? { errors: e.errors } : {}), ...(e.pass ? { pass: e.pass } : {}) }); }
}
export function electionPage(req, res) {
  const k = 'src/vote/main.jsx'; for (const [n, v] of Object.entries(headers(HTTPS, 'vote'))) res.setHeader(n, v); res.setHeader('X-Robots-Tag', 'noindex'); res.setHeader('Referrer-Policy', 'no-referrer');
  send(req, res, 200, `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex"><meta name="theme-color" content="#24231F"><meta name="format-detection" content="telephone=no"><title>Elections | JOFA</title><script src="/theme.js"></script><link rel="icon" type="image/webp" href="/img/crest-icon.webp"><link rel="apple-touch-icon" href="/img/icon-180.png">${cssOf(k).map(c => `<link rel="stylesheet" href="/${c}">`).join('')}<script type="module" src="/${fileOf(k)}"></script></head><body><div id="root"></div><noscript><p>This page needs JavaScript. Turn it on in your browser settings, or ask a JOFA admin.</p></noscript></body></html>`, 'text/html; charset=utf-8', { 'Cache-Control': 'no-store' });
}
