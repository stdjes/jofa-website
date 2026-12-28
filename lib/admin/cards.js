// QR cards and attendance. A card carries only a random code, so a stranger who scans one learns nothing.
// The person behind it is looked up here, and only for someone who is signed in.
import crypto from 'node:crypto';
import { db, tx } from '#platform';
import { Halt } from '../halt.js';
import { lock, unlock, part } from '../box.js';
import { log } from './kinds.js';
const all = (sql, ...a) => db.prepare(sql).all(...a).map(x => ({ ...x })), one = (sql, ...a) => all(sql, ...a)[0];
const lagos = (d = Date.now()) => new Date(+d + 36e5).toISOString(), KEY = part('cards'), mark = code => crypto.createHmac('sha256', KEY).update(code).digest('hex');
const KINDS = ['player', 'coach', 'user'], AGAIN = 60e3, BACK = 10 * 60e3;
const main = who => { if (!who.main) throw new Halt(403, 'Only owners and admins can do this.'); };
// Everyone who can have a card. Someone who is both a coach and an admin has one card, as a coach.
const PEOPLE = {
  player: "SELECT p.id, trim(p.first || ' ' || p.last) name, p.first, p.last, t.name part, t.slug team, p.number, p.photo, 1 active FROM players p JOIN teams t ON t.id=p.team_id",
  coach: "SELECT p.id, p.name, p.role part, '' team, NULL number, p.image photo, 1 active FROM staff p",
  user: "SELECT p.id, p.name, CASE p.main WHEN 2 THEN 'Owner' WHEN 1 THEN 'Admin' ELSE CASE p.title WHEN '' THEN 'Staff' ELSE p.title END END part, '' team, NULL number, '' photo, p.active FROM admins p",
};
const ORDER = { player: ' ORDER BY t.sort, p.first, p.last', coach: ' ORDER BY p.sort, p.id', user: ' WHERE NOT EXISTS(SELECT 1 FROM staff s WHERE lower(trim(s.name))=lower(trim(p.name))) ORDER BY p.main DESC, p.name' };
const TYPE = { player: 'Player', coach: 'Staff', user: 'Staff' }, typeOf = (kind, p) => kind === 'user' && /^(Owner|Admin)$/.test(p.part) ? p.part : TYPE[kind];
const person = (kind, id) => KINDS.includes(kind) && Number.isSafeInteger(id) ? one(`${PEOPLE[kind]} WHERE p.id=?`, id) : null;
export const everyone = () => KINDS.flatMap(kind => all(PEOPLE[kind] + ORDER[kind]).map(p => ({ kind, id: p.id, name: p.name, part: p.part, team: p.team, number: p.number, type: typeOf(kind, p) })));

export function people(who) { main(who); const made = new Set(all('SELECT kind, ref FROM cards').map(c => c.kind + c.ref)); return { rows: everyone().map(p => ({ ...p, card: made.has(p.kind + p.id) })) }; }
// Makes the cards that are missing and hands back the codes to print. "again" gives a lost card a new code, and the old card stops working.
export function make(who, b) {
  main(who); const list = Array.isArray(b.who) ? b.who.slice(0, 300) : []; if (!list.length) throw new Halt(422, 'Choose who needs a card.'); if (b.again && list.length !== 1) throw new Halt(422, 'Replace one card at a time.');
  return tx(() => { let fresh = 0; const cards = list.map(x => {
    const p = person(x?.kind, x?.id); if (!p) throw new Halt(404, 'Someone on that list is no longer here. Load the page again.'); if (b.again) db.prepare('DELETE FROM cards WHERE kind=? AND ref=?').run(x.kind, p.id);
    const old = one('SELECT box FROM cards WHERE kind=? AND ref=?', x.kind, p.id); let code = old && unlock(old.box, `card ${x.kind} ${p.id}`);
    if (!code) { code = crypto.randomBytes(16).toString('base64url'); db.prepare('INSERT INTO cards(kind, ref, code_hash, box, made) VALUES(?,?,?,?,?)').run(x.kind, p.id, mark(code), lock(code, `card ${x.kind} ${p.id}`), Date.now()); fresh++; }
    // A lost card should not give a child's full name away, so a player's surname is one letter.
    return { kind: x.kind, id: p.id, name: x.kind === 'player' ? `${p.first}${p.last ? ` ${p.last[0].toUpperCase()}.` : ''}` : p.name, part: p.part, number: p.number, type: typeOf(x.kind, p), code: 'JOFA:' + code };
  }); if (fresh) log(who, 'main', b.again ? `${person(list[0].kind, list[0].id).name} was given a new QR card` : `${fresh} QR card${fresh > 1 ? 's were' : ' was'} made`); return { cards }; });
}

// The register for a team follows the cards, so totals and statistics count people who scanned.
function register(kind, id, day, on) {
  if (kind !== 'player') return; const t = one('SELECT team_id t FROM players WHERE id=?', id)?.t; if (!t) return; const r = one('SELECT id, present FROM register WHERE team_id=? AND day=?', t, day), here = new Set(r ? JSON.parse(r.present) : []); if (here.has(id) === on) return; on ? here.add(id) : here.delete(id);
  if (r) here.size ? db.prepare('UPDATE register SET present=? WHERE id=?').run(JSON.stringify([...here]), r.id) : db.prepare('DELETE FROM register WHERE id=?').run(r.id); else db.prepare('INSERT INTO register(team_id, day, present) VALUES(?,?,?)').run(t, day, JSON.stringify([...here]));
}
const inside = () => one('SELECT count(*) n FROM attendance WHERE day=? AND went IS NULL', lagos().slice(0, 10)).n;
// The first scan of the day signs a person in and the next one signs them out. A card held in front of the camera does not count twice.
function step(who, kind, id) {
  const p = person(kind, id); if (!p) throw new Halt(404, 'This card no longer works. Ask an owner or admin for a new one.'); if (!p.active) throw new Halt(403, `${p.name} is paused, so this card does not work.`);
  return tx(() => { const now = Date.now(), day = lagos(now).slice(0, 10), last = one('SELECT * FROM attendance WHERE kind=? AND ref=? AND day=? ORDER BY id DESC LIMIT 1', kind, id, day), out = { name: p.name, part: p.part, number: p.number, photo: p.photo, type: typeOf(kind, p) };
    const at = last && (last.went || last.came); if (last && now - at < AGAIN) return { ...out, id: last.id, way: last.went ? 'out' : 'in', at, same: true, inside: inside() };
    if (last && !last.went) { db.prepare('UPDATE attendance SET went=?, by_out=? WHERE id=?').run(now, who.name, last.id); return { ...out, id: last.id, way: 'out', at: now, came: last.came, inside: inside() }; }
    const r = db.prepare('INSERT INTO attendance(kind, ref, name, part, type, day, came, by_in) VALUES(?,?,?,?,?,?,?,?)').run(kind, id, p.name, p.part, out.type, day, now, who.name); register(kind, id, day, true); return { ...out, id: Number(r.lastInsertRowid), way: 'in', at: now, inside: inside() }; });
}
export function scan(who, b) { const code = typeof b.code === 'string' && b.code.match(/^JOFA:([\w-]{22})$/)?.[1]; if (!code) throw new Halt(422, 'That is not a JOFA card.'); const c = one('SELECT kind, ref FROM cards WHERE code_hash=?', mark(code)); if (!c) throw new Halt(404, 'This card no longer works. Ask an owner or admin for a new one.'); return step(who, c.kind, c.ref); }
// For a lost or forgotten card: owners, admins, and staff who look after the register.
export const names = () => ({ rows: everyone() });
export const byName = (who, b) => { if (!person(b.kind, b.id)) throw new Halt(404, 'That person is not here.'); return step(who, b.kind, b.id); };
// Takes back the last scan, for a few minutes, by the person who made it or an owner or admin.
export function unscan(who, b) {
  return tx(() => { const v = Number.isSafeInteger(b.id) && one('SELECT * FROM attendance WHERE id=?', b.id), at = v && (v.went || v.came); if (!v || Date.now() - at > BACK || (!who.main && (v.went ? v.by_out : v.by_in) !== who.name)) throw new Halt(409, 'It is too late to take this back. Ask an owner or admin.');
    if (v.went) db.prepare('UPDATE attendance SET went=NULL, by_out=NULL WHERE id=?').run(v.id); else away(v); return { ok: true, inside: inside() }; });
}
function away(v) { db.prepare('DELETE FROM attendance WHERE id=?').run(v.id); if (!one('SELECT 1 FROM attendance WHERE kind=? AND ref=? AND day=?', v.kind, v.ref, v.day)) register(v.kind, v.ref, v.day, false); }
export function remove(who, b) { main(who); return tx(() => { const v = Number.isSafeInteger(b.id) && one('SELECT * FROM attendance WHERE id=?', b.id); if (!v) throw new Halt(404, 'That is no longer here.'); away(v); log(who, 'main', `Attendance removed: ${v.name}, ${v.day}`); return { ok: true }; }); }
const DAYKEY = /^\d{4}-\d\d-\d\d$/;
export function visits(who, b) {
  main(who); const day = DAYKEY.test(b.day) ? b.day : lagos().slice(0, 10);
  return { day, days: all('SELECT day, count(DISTINCT kind || ref) n FROM attendance GROUP BY day ORDER BY day DESC LIMIT 60'), rows: all('SELECT id, kind, name, part, type, came, went, by_in, by_out FROM attendance WHERE day=? ORDER BY came DESC', day) };
}
const clock = t => t ? lagos(t).slice(11, 16) : '';
export function sheet(who, b) {
  main(who); const from = DAYKEY.test(b.from) ? b.from : '', to = DAYKEY.test(b.to) ? b.to : ''; if (!from || !to || from > to) throw new Halt(422, 'Choose the first and last day.');
  const rows = all('SELECT * FROM attendance WHERE day BETWEEN ? AND ? ORDER BY day, came', from, to); log(who, 'main', `${who.name} downloaded attendance for ${from} to ${to}`);
  return { name: `jofa-attendance-${from}-to-${to}.csv`, n: rows.length, rows: [['Date', 'Name', 'Type', 'Team or role', 'In', 'Out', 'Minutes', 'Signed in by', 'Signed out by'], ...rows.map(v => [v.day, v.name, v.type, v.part, clock(v.came), clock(v.went), v.went ? Math.round((v.went - v.came) / 6e4) : '', v.by_in, v.by_out])] };
}
export const old = day => db.prepare('DELETE FROM attendance WHERE day<?').run(day);
