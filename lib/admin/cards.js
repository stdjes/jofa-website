// QR cards and attendance. A card carries only a random code, so a stranger who scans one learns nothing.
// The person behind it is looked up here, and only for someone who is signed in.
import crypto from 'node:crypto';
import { db, tx, privatePath, previewLink } from '#platform';
import { Halt } from '../halt.js';
import { lock, unlock, part } from '../box.js';
import { log } from './kinds.js';
import { text } from '../text.js';
import { SITE_URL, HTTPS, SAMPLES } from '../config.js';
import { easyPin } from '../pin.js';
const all = (sql, ...a) => db.prepare(sql).all(...a).map(x => ({ ...x })), one = (sql, ...a) => all(sql, ...a)[0];
export const lagos = (d = Date.now()) => new Date(+d + 36e5).toISOString(), KEY = part('cards'), PINS = part('pins'), mark = code => crypto.createHmac('sha256', KEY).update(code).digest('hex');
// What a card's square says: its page's private address and its code. Reads any site's card address, so a move does not matter here.
const SAYS = /^(?:JOFA:|https?:\/\/[^\s/#]{1,200}\/[a-z0-9-]{14,60}\/card#)([\w-]{22})$/;
export const pageAt = page => ((!HTTPS && previewLink()) || SITE_URL) + privatePath() + page; // the full address of a private page
export const codeIn = t => typeof t === 'string' ? t.match(SAYS)?.[1] : undefined;
const KINDS = ['player', 'coach', 'user'], AGAIN = 60e3, BACK = 10 * 60e3;
const main = who => { if (!who.main) throw new Halt(403, 'Only owners and admins can do this.'); };
// Everyone who can have a card. Someone who is both a coach and an admin has one card, as a coach.
const PEOPLE = {
  player: "SELECT p.id, trim(p.first || ' ' || p.last) name, p.first, p.last, t.name part, t.slug team, p.number, p.photo, 1 active FROM players p JOIN teams t ON t.id=p.team_id",
  coach: "SELECT p.id, p.name, p.role part, '' team, NULL number, p.image photo, 1 active FROM staff p",
  user: "SELECT p.id, p.name, CASE p.main WHEN 2 THEN 'Owner' WHEN 1 THEN 'Admin' ELSE CASE p.title WHEN '' THEN iif(p.coach, 'Coach', 'Staff') ELSE p.title END END part, '' team, NULL number, '' photo, p.active, p.coach FROM admins p",
};
const ORDER = { player: ' ORDER BY t.sort, p.first, p.last', coach: ' ORDER BY p.sort, p.id', user: ' WHERE NOT EXISTS(SELECT 1 FROM staff s WHERE lower(trim(s.name))=lower(trim(p.name))) ORDER BY p.main DESC, p.name' };
const TYPE = { player: 'Player', coach: 'Staff', user: 'Staff' }, typeOf = (kind, p) => kind === 'user' && /^(Owner|Admin)$/.test(p.part) ? p.part : p.coach ? 'Coach' : TYPE[kind];
export const person = (kind, id) => KINDS.includes(kind) && Number.isSafeInteger(id) ? one(`${PEOPLE[kind]} WHERE p.id=?`, id) : null;
export const everyone = () => KINDS.flatMap(kind => all(PEOPLE[kind] + ORDER[kind]).map(p => ({ kind, id: p.id, name: p.name, part: p.part, team: p.team, number: p.number, type: typeOf(kind, p) })));

export function people(who) { main(who); const made = new Map(all('SELECT c.kind, c.ref, p.card_id page, p.paused, p.locked, p.opened, p.own FROM cards c LEFT JOIN pages p ON p.card_id=c.id').map(c => [c.kind + c.ref, c])), may = new Map(all('SELECT player_id id, count(*) n FROM collectors GROUP BY player_id').map(x => [x.id, x.n]));
  return { ready: HTTPS, collect: collecting(), rows: everyone().map(p => { const c = made.get(p.kind + p.id); return { ...p, card: !!c, page: !c?.page ? '' : c.paused ? 'paused' : c.locked > Date.now() ? 'locked' : 'on', opened: c?.opened || 0, own: !!c?.own, ...(p.kind === 'player' ? { may: may.get(p.id) || 0 } : {}) }; }) }; }
// Makes the cards that are missing and hands back the codes to print. "again" gives a lost card a new code, and the old card stops working.
export function make(who, b) {
  main(who); const list = Array.isArray(b.who) ? b.who.slice(0, 300) : []; if (!list.length) throw new Halt(422, 'Choose who needs a card.'); if (b.again && list.length !== 1) throw new Halt(422, 'Replace one card at a time.');
  return tx(() => { let fresh = 0; const cards = list.map(x => {
    const p = person(x?.kind, x?.id); if (!p) throw new Halt(404, 'Someone on that list is no longer here. Load the page again.');
    // A lost card's page asks for the PIN again on every phone. The PIN itself stays, because it was never on the card.
    const old = one('SELECT id, box FROM cards WHERE kind=? AND ref=?', x.kind, p.id); let code = old && !b.again && unlock(old.box, `card ${x.kind} ${p.id}`); if (old && b.again) db.prepare('DELETE FROM page_logins WHERE card_id=?').run(old.id);
    if (!code) { code = crypto.randomBytes(16).toString('base64url'); db.prepare('INSERT INTO cards(kind, ref, code_hash, box, made) VALUES(?,?,?,?,?) ON CONFLICT(kind, ref) DO UPDATE SET code_hash=excluded.code_hash, box=excluded.box').run(x.kind, p.id, mark(code), lock(code, `card ${x.kind} ${p.id}`), Date.now()); fresh++; }
    // A lost card should not give a child's full name away, so a player's surname is one letter.
    return { kind: x.kind, id: p.id, name: x.kind === 'player' ? `${p.first}${p.last ? ` ${p.last[0].toUpperCase()}.` : ''}` : p.name, part: p.part, number: p.number, type: typeOf(x.kind, p), code: `${pageAt('/card')}#${code}` };
  }); if (fresh) log(who, 'main', b.again ? `${person(list[0].kind, list[0].id).name} was given a new QR card` : `${fresh} QR card${fresh > 1 ? 's were' : ' was'} made`); return { cards }; });
}

// The register for a team follows the cards, so totals and statistics count people who scanned.
function register(kind, id, day, on) {
  if (kind !== 'player') return;
  // Taking someone off a day looks in every team, because they may have moved since.
  if (!on) { for (const r of all('SELECT id, present FROM register WHERE day=? AND EXISTS(SELECT 1 FROM json_each(present) WHERE value=?)', day, id)) { const left = JSON.parse(r.present).filter(x => x !== id); left.length ? db.prepare('UPDATE register SET present=? WHERE id=?').run(JSON.stringify(left), r.id) : db.prepare('DELETE FROM register WHERE id=?').run(r.id); } return; }
  const t = one('SELECT team_id t FROM players WHERE id=?', id)?.t; if (!t) return; const r = one('SELECT id, present FROM register WHERE team_id=? AND day=?', t, day), here = new Set(r ? JSON.parse(r.present) : []); if (here.has(id)) return; here.add(id);
  if (r) db.prepare('UPDATE register SET present=? WHERE id=?').run(JSON.stringify([...here]), r.id); else db.prepare('INSERT INTO register(team_id, day, present) VALUES(?,?,?)').run(t, day, JSON.stringify([...here]));
}
// Anyone still signed in at 8 pm Nigerian time is signed out by the system, and marked so. Someone who came after 8 pm is closed at midnight.
// It runs before every read, so nobody ever sees an old visit left open, and the time is always 8 pm however late it runs.
const CLOSE = '20:00:00', BY_SYSTEM = 'The system', endOf = v => { const e = Date.parse(`${v.day}T${CLOSE}+01:00`); return v.came < e ? e : Date.parse(`${v.day}T23:59:59+01:00`); };
export function tidy(now = Date.now()) { for (const v of all('SELECT id, day, came FROM attendance WHERE went IS NULL AND day<=?', lagos(now).slice(0, 10))) if (endOf(v) <= now) db.prepare('UPDATE attendance SET went=?, by_out=?, auto=1 WHERE id=? AND went IS NULL').run(endOf(v), BY_SYSTEM, v.id); }
// How long after signing in a card may sign its owner out, so a second scan by mistake does nothing.
export const STAY = 90; // minutes
// When cards may be scanned: from two hours before the day's first training until 8 pm. A cancelled training does not open it.
// An owner or admin can also open it at any moment, for training nobody planned or to try the cards. That lasts until the end of the day.
const LEAD = 2 * 36e5, clockAt = (day, t) => Date.parse(`${day}T${t}+01:00`);
const trainAt = day => { const s = one(`SELECT min(start) t FROM sessions s WHERE weekday=? AND start<'20' ${SAMPLES ? '' : 'AND sample=0'} AND NOT EXISTS(SELECT 1 FROM cancels c WHERE c.session_id=s.id AND c.day=?)`, new Date(day + 'T12:00:00Z').getUTCDay() || 7, day)?.t; return s ? clockAt(day, s + ':00') : 0; };
export function gate(now = Date.now()) {
  const day = lagos(now).slice(0, 10), t = trainAt(day), shut = clockAt(day, CLOSE), hand = one("SELECT value FROM switches WHERE name='gate'")?.value || 0;
  if (t && now >= t - LEAD && now < shut) return { open: true, until: shut }; if (now < hand) return { open: true, until: hand, hand: true };
  for (let i = 0; i < 15; i++) { const d = lagos(now + i * 864e5).slice(0, 10), x = trainAt(d), at = x && Math.max(x - LEAD, clockAt(d, '00:00:00')); if (at > now) return { open: false, next: at }; } return { open: false, next: 0 };
}
export function openGate(who, on) {
  main(who); if (typeof on !== 'boolean') throw new Halt(422, 'Choose open or closed.'); const now = Date.now(), g = gate(now), day = lagos(now).slice(0, 10), shut = clockAt(day, CLOSE); if (on === g.open) return g; if (!on && !g.hand) throw new Halt(409, 'It is open for training, and closes at 8:00 pm.');
  db.prepare("INSERT INTO switches(name, value) VALUES('gate', ?) ON CONFLICT(name) DO UPDATE SET value=excluded.value").run(on ? now < shut ? shut : clockAt(day, '23:59:59') : 0); log(who, 'main', `${who.name} ${on ? 'opened' : 'closed'} the register by hand`); return gate(now);
}
const inside = () => one('SELECT count(*) n FROM attendance WHERE day=? AND went IS NULL', lagos().slice(0, 10)).n;
const signOut = (who, v, now) => db.prepare('UPDATE attendance SET went=?, by_out=?, auto=0 WHERE id=?').run(now, who.name, v.id);
// Without a card, staff can sign someone in by name on the scanning page, on this many days a month. After that they need their card.
// Signing out by name is always allowed, and so is coming back on a day they have already signed in.
export const GRACE = 2;
const graced = (kind, id, day) => one("SELECT count(DISTINCT day) n FROM attendance WHERE kind=? AND ref=? AND hand=1 AND substr(day,1,7)=?", kind, id, day.slice(0, 7)).n;
// The first scan of the day signs a person in and the next one signs them out. A card held in front of the camera does not count twice.
function step(who, kind, id, name = false) {
  if (!gate().open) throw Object.assign(new Halt(409, `The register is closed. ${who.main ? 'You can open it now.' : 'An owner or admin can open it.'}`), { need: 'gate' });
  const p = person(kind, id); if (!p) throw new Halt(404, 'This card no longer works. Ask an owner or admin for a new one.'); if (!p.active) throw new Halt(403, `${p.name} is paused, so this card does not work.`);
  return tx(() => { const now = Date.now(), day = lagos(now).slice(0, 10); tidy(now); const last = one('SELECT * FROM attendance WHERE kind=? AND ref=? AND day=? ORDER BY id DESC LIMIT 1', kind, id, day), out = { name: p.name, part: p.part, number: p.number, photo: p.photo, type: typeOf(kind, p) };
    // The system closed this visit at 8 pm, and here they are leaving: the real time takes its place.
    if (last?.auto) { signOut(who, last, now); return { ...out, id: last.id, way: 'out', at: now, came: last.came, inside: inside(), ...askWho(kind, id) }; }
    const opens = last && !last.went ? Math.min(last.came + STAY * 6e4, endOf(last)) : 0; if (now < opens) return { ...out, id: last.id, way: 'in', at: last.came, same: true, opens, inside: inside() };
    const at = last && (last.went || last.came); if (last && now - at < AGAIN) return { ...out, id: last.id, way: last.went ? 'out' : 'in', at, same: true, inside: inside(), ...(last.went && !last.got ? askWho(kind, id) : {}) };
    if (last && !last.went) { signOut(who, last, now); return { ...out, id: last.id, way: 'out', at: now, came: last.came, inside: inside(), ...askWho(kind, id) }; }
    const hand = +(name && !last); if (hand && graced(kind, id, day) >= GRACE) throw new Halt(409, `${p.name} has already signed in without a card on ${GRACE} days this month. They need their card now. If it is lost, an owner or admin can make a new one.`);
    const r = db.prepare('INSERT INTO attendance(kind, ref, name, part, type, day, came, by_in, hand) VALUES(?,?,?,?,?,?,?,?,?)').run(kind, id, p.name, p.part, out.type, day, now, who.name, hand); register(kind, id, day, true); return { ...out, id: Number(r.lastInsertRowid), way: 'in', at: now, hand, inside: inside() }; });
}
// Someone who has to go before the shortest stay is over. It is asked for on purpose, and owners and admins can see who did it.
export function early(who, b) {
  return tx(() => { const now = Date.now(), v = Number.isSafeInteger(b.id) && one('SELECT * FROM attendance WHERE id=? AND went IS NULL AND day=?', b.id, lagos(now).slice(0, 10)), p = v && person(v.kind, v.ref); if (!p) throw new Halt(409, 'They are not signed in now. Scan the card again.');
    signOut(who, v, now); log(who, 'main', `${who.name} signed ${v.name} out early, after ${Math.max(1, Math.round((now - v.came) / 6e4))} minutes`); return { name: p.name, part: p.part, number: p.number, photo: p.photo, type: typeOf(v.kind, p), id: v.id, way: 'out', at: now, came: v.came, inside: inside(), ...askWho(v.kind, v.ref) }; });
}
// One code for two jobs: scanned here it signs a person in or out, and any phone's camera opens that person's own page.
export const byCode = code => typeof code === 'string' && /^[\w-]{22}$/.test(code) ? one('SELECT * FROM cards WHERE code_hash=?', mark(code)) : undefined;
export function scan(who, b) { const code = codeIn(b.code); if (!code) throw new Halt(422, 'That is not a JOFA card.'); const c = byCode(code); if (!c) throw new Halt(404, 'This card no longer works. Ask an owner or admin for a new one.'); return step(who, c.kind, c.ref); }
// For a card left at home: owners, admins, and staff who look after the register, and only on the scanning page.
export const names = () => ({ rows: everyone() });
// The same list with the days each person has left this month. "free" means they have signed in today, so nothing more is used up.
export function nameless() {
  const day = lagos().slice(0, 10), used = new Map(all('SELECT kind, ref, count(DISTINCT day) n FROM attendance WHERE hand=1 AND substr(day,1,7)=? GROUP BY kind, ref', day.slice(0, 7)).map(x => [x.kind + x.ref, x.n])), came = new Set(all('SELECT kind, ref FROM attendance WHERE day=?', day).map(x => x.kind + x.ref));
  return { grace: GRACE, rows: everyone().map(p => ({ ...p, left: Math.max(0, GRACE - (used.get(p.kind + p.id) || 0)), free: came.has(p.kind + p.id) })) };
}
export const byName = (who, b) => { if (!person(b.kind, b.id)) throw new Halt(404, 'That person is not here.'); return step(who, b.kind, b.id, true); };
// Takes back the last scan, for a few minutes, by the person who made it or an owner or admin.
export function unscan(who, b) {
  return tx(() => { const v = Number.isSafeInteger(b.id) && one('SELECT * FROM attendance WHERE id=?', b.id), at = v && (v.went || v.came); if (!v || Date.now() - at > BACK || (!who.main && (v.went ? v.by_out : v.by_in) !== who.name)) throw new Halt(409, 'It is too late to take this back. Ask an owner or admin.');
    if (v.went) db.prepare("UPDATE attendance SET went=NULL, by_out=NULL, auto=0, got='', got_ok=0 WHERE id=?").run(v.id); else away(v); return { ok: true, inside: inside() }; });
}
function away(v) { db.prepare('DELETE FROM attendance WHERE id=?').run(v.id); if (!one('SELECT 1 FROM attendance WHERE kind=? AND ref=? AND day=?', v.kind, v.ref, v.day)) register(v.kind, v.ref, v.day, false); }
export function remove(who, b) { main(who); return tx(() => { const v = Number.isSafeInteger(b.id) && one('SELECT * FROM attendance WHERE id=?', b.id); if (!v) throw new Halt(404, 'That is no longer here.'); away(v); log(who, 'main', `Attendance removed: ${v.name}, ${v.day}`); return { ok: true }; }); }
const DAYKEY = /^\d{4}-\d\d-\d\d$/;
export function visits(who, b) {
  main(who); tidy(); const day = DAYKEY.test(b.day) ? b.day : lagos().slice(0, 10);
  return { day, collect: collecting(), stay: STAY, days: all('SELECT day, count(DISTINCT kind || ref) n FROM attendance GROUP BY day ORDER BY day DESC LIMIT 60'), rows: all('SELECT id, kind, name, part, type, came, went, by_in, by_out, auto, hand, got, got_ok FROM attendance WHERE day=? ORDER BY came DESC', day) };
}
const clock = t => t ? lagos(t).slice(11, 16) : '';
export function sheet(who, b) {
  main(who); const from = DAYKEY.test(b.from) ? b.from : '', to = DAYKEY.test(b.to) ? b.to : ''; if (!from || !to || from > to) throw new Halt(422, 'Choose the first and last day.'); tidy();
  const rows = all('SELECT * FROM attendance WHERE day BETWEEN ? AND ? ORDER BY day, came', from, to); log(who, 'main', `${who.name} downloaded attendance for ${from} to ${to}`);
  return { name: `jofa-attendance-${from}-to-${to}.csv`, n: rows.length, rows: [['Date', 'Name', 'Type', 'Team or role', 'In', 'Out', 'Minutes', 'Signed in by', 'Signed out by', 'Collected by', 'On the approved list', 'No card, marked by hand'], ...rows.map(v => [v.day, v.name, v.type, v.part, clock(v.came), clock(v.went), v.went && !v.auto ? Math.round((v.went - v.came) / 6e4) : '', v.by_in, v.auto ? 'The system (not signed out)' : v.by_out, v.got, v.got ? v.got_ok ? 'Yes' : 'No' : '', v.hand ? 'Yes' : ''])] };
}
// Who took a player home. Off until JOFA is ready for it. Signing out never waits for this, so a busy gate is not held up.
export const collecting = () => !!one("SELECT value FROM switches WHERE name='collect'")?.value;
const list = id => all('SELECT id, name, relation FROM collectors WHERE player_id=? ORDER BY id', id), said = c => c.relation ? `${c.name}, ${c.relation.toLowerCase()}` : c.name;
const askWho = (kind, id) => kind === 'player' && collecting() ? { ask: list(id) } : {};
export function collectOn(who, on) { main(who); if (typeof on !== 'boolean') throw new Halt(422, 'Choose on or off.'); if (on !== collecting()) { db.prepare("INSERT INTO switches(name, value) VALUES('collect', ?) ON CONFLICT(name) DO UPDATE SET value=excluded.value").run(+on); log(who, 'main', `Recording who collects players was turned ${on ? 'on' : 'off'}`); } return { ok: true }; }
export function approved(who, id) { main(who); if (!person('player', id)) throw new Halt(404, 'That player is not here.'); return { rows: list(id) }; }
export function approve(who, id, rows) {
  main(who); const p = person('player', id); if (!p) throw new Halt(404, 'That player is not here.'); if (rows.length > 6) throw new Halt(422, 'Six people at most.');
  return tx(() => { db.prepare('DELETE FROM collectors WHERE player_id=?').run(id); for (const r of rows) db.prepare('INSERT INTO collectors(player_id, name, relation) VALUES(?,?,?)').run(id, r.name, r.relation); log(who, 'main', `Who may collect ${p.name} was changed`); return { rows: list(id) }; });
}
export function collected(who, b) {
  const name = b.by === undefined ? text(b.name, 60, 'Type the name of the person who collected them.') : '';
  if (!collecting()) throw new Halt(409, 'Recording who collects players is turned off.');
  return tx(() => { const v = Number.isSafeInteger(b.id) && one("SELECT * FROM attendance WHERE id=? AND kind='player' AND went IS NOT NULL", b.id); if (!v || (!who.main && (v.by_out !== who.name || Date.now() - v.went > BACK))) throw new Halt(409, 'It is too late to change this. Ask an owner or admin.');
    const c = Number.isSafeInteger(b.by) && one('SELECT name, relation FROM collectors WHERE id=? AND player_id=?', b.by, v.ref); if (!name && b.by !== 'self' && !c) throw new Halt(422, 'Choose who collected them.'); const got = name || (c ? said(c) : 'Left on their own');
    db.prepare('UPDATE attendance SET got=?, got_ok=? WHERE id=?').run(got, name ? 0 : 1, v.id); if (name) log(who, 'main', `${v.name} was collected by ${name}, who is not on their approved list`); return { ok: true, got }; });
}

// The page behind a card. The PIN is random, shown once to hand over, and never readable again. Five wrong tries lock that page only:
// 15 minutes the first time, then twice as long each time, up to a day. The card still signs its owner in and out.
const TRIES = 5, stamp = (salt, pin) => crypto.createHmac('sha256', PINS).update(salt).update(pin).digest();
const newPin = () => { let p; do p = String(crypto.randomInt(1e6)).padStart(6, '0'); while (easyPin(p)); return p; };
const setPin = (id, pin, own) => { const salt = crypto.randomBytes(16); db.prepare('INSERT INTO pages(card_id, salt, pin, own) VALUES(?,?,?,?) ON CONFLICT(card_id) DO UPDATE SET salt=excluded.salt, pin=excluded.pin, own=excluded.own, tries=0, locked=0').run(id, salt, stamp(salt, pin), own); };
const whose = c => { const p = person(c.kind, c.ref); return p ? c.kind === 'player' ? p.first : p.name : ''; };
export function pins(who, b) {
  main(who); const l = Array.isArray(b.who) ? b.who.slice(0, 300) : []; if (!l.length) throw new Halt(422, 'Choose who needs a PIN.');
  return tx(() => { const rows = l.map(x => { const p = person(x?.kind, x?.id), c = p && one('SELECT id FROM cards WHERE kind=? AND ref=?', x.kind, p.id); if (!c) throw new Halt(404, 'Make the card first, then give the PIN.'); if (l.length > 1 && one('SELECT 1 FROM pages WHERE card_id=?', c.id)) return null; const pin = newPin(); setPin(c.id, pin, 0); db.prepare('DELETE FROM page_logins WHERE card_id=?').run(c.id); return { kind: x.kind, id: p.id, name: p.name, part: p.part, pin }; }).filter(Boolean); if (!rows.length) throw new Halt(409, 'Everyone on this list has a PIN already.');
    log(who, 'main', rows.length === 1 ? `${rows[0].name} was given a new PIN for their attendance page` : `${rows.length} PINs were made for attendance pages`); return { rows }; });
}
export function pausePage(who, b) { main(who); const p = person(b.kind, b.id), c = p && one('SELECT c.id FROM cards c JOIN pages g ON g.card_id=c.id WHERE c.kind=? AND c.ref=?', b.kind, p.id); if (!c || typeof b.on !== 'boolean') throw new Halt(404, 'That page is not here.'); db.prepare('UPDATE pages SET paused=? WHERE card_id=?').run(+b.on, c.id); log(who, 'main', `${p.name}'s attendance page was ${b.on ? 'paused' : 'opened again'}`); return { ok: true }; }
export const pageOf = c => one('SELECT * FROM pages WHERE card_id=?', c.id);
// Reading, checking and counting happen in one go, so guesses sent together cannot slip past the limit.
export function tryPin(c, pin) {
  const g = pageOf(c), left = () => Math.ceil((pageOf(c).locked - Date.now()) / 6e4), wait = m => m < 60 ? `${m} minute${m === 1 ? '' : 's'}` : `${Math.ceil(m / 60)} hour${m > 60 ? 's' : ''}`; if (!g) throw new Halt(409, 'This page has no PIN yet. Ask a JOFA admin for one.');
  if (g.locked > Date.now()) throw Object.assign(new Halt(423, `Too many wrong tries. Wait ${wait(left())}, or ask a JOFA admin for a new PIN.`), { state: 'locked' });
  if (typeof pin !== 'string' || !/^\d{6}$/.test(pin)) throw new Halt(422, 'The PIN is six numbers.');
  if (crypto.timingSafeEqual(stamp(g.salt, pin), Buffer.from(g.pin))) { db.prepare('UPDATE pages SET tries=0, locked=0 WHERE card_id=?').run(c.id); return; }
  const n = g.tries + 1, shut = n % TRIES === 0; db.prepare('UPDATE pages SET tries=?, locked=? WHERE card_id=?').run(n, shut ? Date.now() + Math.min(1440, 15 * 2 ** (n / TRIES - 1)) * 6e4 : 0, c.id);
  if (shut) { log({ id: null, name: 'The website' }, 'main', `${person(c.kind, c.ref)?.name}'s attendance page locked after ${TRIES} wrong PINs`); throw Object.assign(new Halt(423, `Too many wrong tries. Wait ${wait(left())}, or ask a JOFA admin for a new PIN.`), { state: 'locked' }); }
  const more = TRIES - n % TRIES; throw new Halt(401, `That PIN is not right. ${more} ${more === 1 ? 'try' : 'tries'} left.`);
}
export const ownPin = (c, pin) => setPin(c.id, pin, 1);
export { whose };
export const old = day => db.prepare('DELETE FROM attendance WHERE day<?').run(day);

// Every training day that counts for one person, as their own page and the best attendance list both show it.
export const wdOf = d => new Date(d + 'T12:00:00Z').getUTCDay() || 7;
export function tally(kind, ref, name, made) {
  const player = kind === 'player', now = Date.now(), today = lagos(now).slice(0, 10), year = lagos(now - 365 * 864e5).slice(0, 10), mine = all('SELECT day, came, went, by_in, by_out, auto, hand, got FROM attendance WHERE kind=? AND ref=? ORDER BY came', kind, ref);
  // Counting starts on the first day they came, scanned or marked by hand, or the day the card was made if that was earlier.
  const since = [mine[0]?.day, player && one('SELECT min(day) d FROM register WHERE EXISTS(SELECT 1 FROM json_each(present) WHERE value=?)', ref)?.d, made && lagos(made).slice(0, 10)].filter(Boolean).sort()[0], from = since > year ? since : year;
  if (!since) return null;
  const teams = player ? all('SELECT t.id, t.name FROM teams t JOIN players p ON p.team_id=t.id WHERE p.id=?', ref) : all('SELECT id, name, coaches FROM teams').filter(t => JSON.parse(t.coaches).some(x => String(x[0]).trim().toLowerCase() === name.trim().toLowerCase()));
  // A player who moved is judged by the team they were in on each day. The day of the move itself never counts as missed.
  const spans = []; let after = ''; if (player) for (const m of all('SELECT m.team_id id, t.name, m.day FROM moves m JOIN teams t ON t.id=m.team_id WHERE m.player_id=? ORDER BY m.id', ref)) { spans.push({ id: m.id, name: m.name, after, before: m.day }); after = m.day; } for (const t of teams) spans.push({ ...t, after, before: '9999' });
  const within = (t, day) => day > t.after && day < t.before;
  // A day signed in without the card is present, but counts as half.
  const days = new Map(); for (const v of mine) if (v.day >= from) { const d = days.get(v.day) || { day: v.day, came: true, visits: [] }; d.visits.push(v); if (v.hand) d.half = true; days.set(v.day, d); }
  // A training day is one the register shows, so a day nobody was marked, or a cancelled one, never counts against anyone. One player signing in alone does not make it a training day for the others.
  // A day cancelled in the timetable never counts as missed, even if a few players came anyway. A second session that day which still went on does count.
  const off = new Map(); for (const t of spans) for (const x of all('SELECT c.day, c.reason FROM cancels c JOIN sessions s ON s.id=c.session_id WHERE lower(s.title)=lower(?) AND c.day BETWEEN ? AND ?', t.name, from, today)) if (within(t, x.day) && !one('SELECT 1 FROM sessions s WHERE lower(s.title)=lower(?) AND s.weekday=? AND NOT EXISTS(SELECT 1 FROM cancels c WHERE c.session_id=s.id AND c.day=?)', t.name, wdOf(x.day), x.day)) off.set(t.id + x.day, x);
  if (player) for (const r of all('SELECT DISTINCT day FROM register WHERE day BETWEEN ? AND ? AND EXISTS(SELECT 1 FROM json_each(present) WHERE value=?)', from, today, ref)) if (!days.has(r.day)) days.set(r.day, { day: r.day, came: true, visits: [] });
  for (const t of spans) for (const r of all('SELECT day, present FROM register WHERE team_id=? AND day>=? AND day<?', t.id, from, today)) if (!days.has(r.day) && within(t, r.day) && !off.has(t.id + r.day) && JSON.parse(r.present).length > 1) days.set(r.day, { day: r.day, came: false, visits: [] });
  return { today, from, teams, days, off };
}
// A stretch of time by its key: a month (2026-12), a quarter (2026-Q4) or a year (2026).
const pad = n => String(n).padStart(2, '0'), FORM = { month: /^\d{4}-(0[1-9]|1[0-2])$/, quarter: /^\d{4}-Q[1-4]$/, year: /^\d{4}$/ };
const keyOf = (kind, day) => kind === 'month' ? day.slice(0, 7) : kind === 'quarter' ? `${day.slice(0, 4)}-Q${Math.ceil(+day.slice(5, 7) / 3)}` : day.slice(0, 4);
const span = (kind, k) => kind === 'month' ? [k + '-01', k + '-31'] : kind === 'quarter' ? [`${k.slice(0, 4)}-${pad(k[6] * 3 - 2)}-01`, `${k.slice(0, 4)}-${pad(k[6] * 3)}-31`] : [k + '-01-01', k + '-12-31'];
const shift = (kind, k, n) => { const [a] = span(kind, k); return keyOf(kind, new Date(Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1 + n * { month: 1, quarter: 3, year: 12 }[kind], 1)).toISOString().slice(0, 10)); };
// What a stretch is worth in full days: "came" counts every day they were there, and each day without the card gives half back.
export const sumOf = l => { const o = { came: 0, half: 0, all: l.length }; for (const d of l) if (d.came) { o.came++; if (d.half) o.half++; } return o; };
const worthOf = o => o.came - o.half / 2;
// The story of a longer stretch. The score is 80 points for the days they came and 20 for the months at 70% or more, so it rewards coming and coming steadily.
export function roundup(days) {
  const l = [...days].sort((a, b) => a.day < b.day ? -1 : 1), { came, half, all } = sumOf(l), worth = came - half / 2; if (!all) return null; let run = 0, r = 0; for (const d of l) { r = d.came ? r + 1 : 0; run = Math.max(run, r); }
  const by = new Map(), wd = Array(8).fill(0); for (const d of l) { const m = by.get(d.day.slice(0, 7)) || { month: d.day.slice(0, 7), came: 0, half: 0, all: 0 }; m.all++; if (d.came) { m.came++; if (d.half) m.half++; wd[wdOf(d.day)]++; } by.set(m.month, m); }
  const months = [...by.values()].filter(m => m.all >= 3), good = months.filter(m => Math.round(worthOf(m) / m.all * 100) >= 70).length, top = months.filter(m => m.came).sort((a, b) => worthOf(b) * a.all - worthOf(a) * b.all || b.came - a.came || (a.month < b.month ? 1 : -1))[0] || null, most = Math.max(...wd);
  return { came, half, all, run, top, perfect: months.filter(m => worthOf(m) === m.all).length, wd: most > 1 && wd.filter(n => n === most).length === 1 ? wd.indexOf(most) : 0, on: most, score: Math.min(worth === all ? 100 : 99, Math.round(80 * worth / all + 20 * (months.length ? good / months.length : worth / all))) };
}
export const roundOn = () => one("SELECT value FROM switches WHERE name='roundup'")?.value !== 0;
export function roundSet(who, on) { main(who); if (typeof on !== 'boolean') throw new Halt(422, 'Choose on or off.'); if (on !== roundOn()) { db.prepare("INSERT INTO switches(name, value) VALUES('roundup', ?) ON CONFLICT(name) DO UPDATE SET value=excluded.value").run(+on); log(who, 'main', `Player round-ups were turned ${on ? 'on' : 'off'}`); } return { ok: true }; }
// What a player's own page offers: the year in December, and the last quarter in January, April, July and October. Records older than a year are deleted, so the year is shown while it is still whole.
// Owners and admins can look at any time of year, so they get the newest one that has enough days in it.
export function wrapped(t, look) {
  if (!t || !(look || roundOn())) return null; const m = +t.today.slice(5, 7), kind = m === 12 ? 'year' : m % 3 === 1 ? 'quarter' : '', get = k => stretch(t, k); return (kind && get(kind)) || (look && (get('year') || get('quarter'))) || null;
}
function stretch(t, kind) {
  const now = keyOf(kind, t.today), key = kind === 'year' ? now : shift(kind, now, -1), [a, z] = span(kind, key), days = [...t.days.values()].filter(d => d.day >= a && d.day <= z), r = days.length >= 5 && roundup(days); return r ? { kind, key, live: kind === 'year', since: t.from > a ? t.from : '', ...r } : null;
}
// Everyone with their share of training days this month, to choose whose page to open. Only owners and admins.
export function shares(who) {
  main(who); tidy(); const month = lagos().slice(0, 7), made = new Map(all('SELECT kind, ref, made FROM cards').map(c => [c.kind + c.ref, c.made]));
  return { month, teams: all('SELECT slug, name FROM teams ORDER BY sort').map(t => [t.slug, t.name]), rows: everyone().map(p => { const t = tally(p.kind, p.id, p.name, made.get(p.kind + p.id)), l = t ? [...t.days.values()] : []; return { kind: p.kind, id: p.id, name: p.name, part: p.part, team: p.team, number: p.number, counts: !!t && t.teams.length > 0, now: sumOf(l.filter(d => d.day.startsWith(month))), total: sumOf(l) }; }) };
}
// The attendance of a month, a quarter or a year, for the dashboard and the full list. A person's days are counted just as on their own page.
const reach = () => { const today = lagos().slice(0, 10), back = lagos(Date.now() - 365 * 864e5).slice(0, 10), oldest = [one('SELECT min(day) d FROM register')?.d, one('SELECT min(day) d FROM attendance')?.d, today].filter(Boolean).sort()[0]; return { today, back, first: oldest > back ? oldest : back }; };
export function report(who, b) {
  main(who); tidy(); const kind = Object.hasOwn(FORM, b.kind) ? b.kind : 'month', { today, back, first } = reach(), now = keyOf(kind, today), from = keyOf(kind, first), key = b.key === undefined ? now : b.key;
  if (typeof key !== 'string' || !FORM[kind].test(key) || key > now || key < from) throw new Halt(422, 'There is no attendance for that time.'); const [a, z] = span(kind, key), teams = all('SELECT slug, name FROM teams ORDER BY sort').map(t => [t.slug, t.name]), pick = teams.some(t => t[0] === b.team) ? b.team : '';
  const made = new Map(all('SELECT kind, ref, made FROM cards').map(c => [c.kind + c.ref, c.made])), on = new Map(), rows = [];
  for (const p of everyone()) {
    const t = tally(p.kind, p.id, p.name, made.get(p.kind + p.id)), l = (t ? [...t.days.values()] : []).sort((x, y) => x.day < y.day ? 1 : -1), s = l.filter(d => d.day >= a && d.day <= z), away = l.findIndex(d => d.came);
    rows.push({ kind: p.kind, id: p.id, name: p.name, part: p.part, team: p.team, number: p.number, counts: !!t && t.teams.length > 0, ...sumOf(s), last: l.find(d => d.came)?.day || '', away: p.kind === 'player' ? away < 0 ? l.length : away : 0 });
    if (p.kind === 'player' && (!pick || p.team === pick)) for (const d of s) { const k = kind === 'month' ? d.day : d.day.slice(0, 7), o = on.get(k) || { k, came: 0, missed: 0 }; o[d.came ? 'came' : 'missed']++; on.set(k, o); }
  }
  return { kind, key, team: pick, live: key === now, prev: key > from ? shift(kind, key, -1) : '', next: key < now ? shift(kind, key, 1) : '', part: back > a ? back : '', teams, rows, over: [...on.values()].sort((x, y) => x.k < y.k ? -1 : 1), days: one('SELECT count(DISTINCT r.day) n FROM register r JOIN teams t ON t.id=r.team_id WHERE r.day BETWEEN ? AND ? AND (?=\'\' OR t.slug=?) AND json_array_length(r.present)>1', a, z, pick, pick).n };
}
// One person's whole year: every month and every day, with who signed them in and out.
export function history(who, b) {
  main(who); tidy(); const p = person(b.kind, b.id); if (!p) throw new Halt(404, 'That person is not here any more.'); const t = tally(b.kind, b.id, p.name, one('SELECT made FROM cards WHERE kind=? AND ref=?', b.kind, b.id)?.made), l = t ? [...t.days.values()].sort((x, y) => x.day < y.day ? 1 : -1) : [], by = new Map(); for (const d of l) { const k = d.day.slice(0, 7); by.set(k, [...(by.get(k) || []), d]); }
  return { kind: b.kind, id: b.id, name: p.name, part: p.part, counts: !!t && t.teams.length > 0, since: t?.from || '', month: lagos().slice(0, 7), total: sumOf(l), run: l.length ? roundup(l).run : 0, months: [...by].map(([k, d]) => ({ k, ...sumOf(d) })), days: l.map(d => ({ day: d.day, came: d.came, ...(d.half ? { half: 1 } : {}), visits: d.visits.map(v => ({ came: v.came, went: v.went, auto: v.auto, by: v.by_in, by2: v.by_out })) })), off: t ? [...new Map([...t.off.values()].map(x => [x.day, x.reason]))].filter(x => !t.days.has(x[0])).map(([day, reason]) => ({ day, reason })) : [] };
}
// Made-up players, so an owner can see every colour and hear every tune before real records build up. Nothing here is stored.
const SHOW = { top: ['Chidubem', 1, 10], hi: ['Ebube', .84, 9], mid: ['Tamuno', .6, 7], low: ['Ifeanyi', .38, 4] };
export function sample(level) {
  if (!Object.hasOwn(SHOW, level)) throw new Halt(404, 'That is not here.'); const [name, r, number] = SHOW[level], real = lagos().slice(0, 10), noon = d => Date.parse(d + 'T12:00:00Z'), iso = n => new Date(n).toISOString().slice(0, 10), today = +real.slice(8) < 28 ? iso(noon(real.slice(0, 8) + '01') - 864e5) : real, days = new Map(), off = new Map(), nth = {}; let i = 0, from = today;
  for (let n = noon(today) - 864e5; iso(n) >= iso(noon(today.slice(0, 8) + '01') - 80 * 864e5).slice(0, 8) + '01'; n -= 864e5) { const day = iso(n); if (![2, 4, 6].includes(wdOf(day))) continue; if (i++ === 5) { off.set(day, { day, reason: 'Heavy rain' }); continue; } const m = day.slice(0, 7), k = nth[m] = (nth[m] ?? -1) + 1, q = level === 'mid' && Object.keys(nth).length === 3 ? .78 : r, came = Math.floor((k + 1) * q + .5) > Math.floor(k * q + .5), at = Date.parse(day + 'T16:04:00+01:00'); days.set(day, { day, came, visits: came ? [{ came: at, went: at + 72e5, by_in: 'Coach', by_out: 'Coach', auto: 0, got: '' }] : [] }); from = day; }
  return { p: { first: name, name, part: 'Promise', number }, t: { today, from, teams: [{ id: 0, name: '' }], days, off } };
}
// Who came most, team by team. It helps a coach choose the player of the month, so only owners and admins see it.
export function best(who, b) {
  main(who); tidy(); const kind = Object.hasOwn(FORM, b.kind) ? b.kind : 'month', today = lagos().slice(0, 10), now = keyOf(kind, today), back = lagos(Date.now() - 365 * 864e5).slice(0, 10), oldest = [one('SELECT min(day) d FROM register')?.d, one("SELECT min(day) d FROM attendance WHERE kind='player'")?.d, today].filter(Boolean).sort()[0], from = keyOf(kind, oldest > back ? oldest : back);
  const key = b.key === undefined ? now : b.key; if (typeof key !== 'string' || !FORM[kind].test(key) || key > now || key < from) throw new Halt(422, 'There is no attendance for that time.'); const [a, z] = span(kind, key), least = kind === 'month' ? 3 : 5;
  const made = new Map(all("SELECT ref, made FROM cards WHERE kind='player'").map(c => [c.ref, c.made]));
  const teams = all('SELECT id, name, slug FROM teams ORDER BY sort').map(t => ({ name: t.name, slug: t.slug, rows: [], few: 0 })), at = new Map(teams.map(t => [t.slug, t]));
  for (const p of all(PEOPLE.player + ORDER.player)) { const t = at.get(p.team), x = tally('player', p.id, p.name, made.get(p.id)), r = x && roundup([...x.days.values()].filter(d => d.day >= a && d.day <= z)); if (!r || r.all < least) { t.few++; continue; } t.rows.push({ id: p.id, name: p.name, first: p.first, came: r.came, half: r.half, all: r.all, ...(kind === 'month' ? {} : { score: r.score, run: r.run }) }); }
  // Places go by the percentage people read for a month, and by the score for longer.
  const worth = r => r.score ?? Math.round(worthOf(r) / r.all * 100); for (const t of teams) { t.rows.sort((x, y) => worth(y) - worth(x) || y.came - x.came || (x.name < y.name ? -1 : 1)); t.rows.forEach((r, i, l) => { r.rank = i && worth(l[i - 1]) === worth(r) ? l[i - 1].rank : i + 1; }); }
  return { kind, key, live: key === now, least, prev: key > from ? shift(kind, key, -1) : '', next: key < now ? shift(kind, key, 1) : '', part: back > a ? back : '', shown: roundOn(), teams };
}
