// Running an election: owners and admins set it up, and only an owner sees the totals and publishes them.
import { db, tx } from '#platform';
import { Halt } from '../halt.js';
import { unlock } from '../box.js';
import { log } from './kinds.js';
import * as Q from './cards.js';
import { boxKey, byPart, hashOf, linkOf, menOf, newKey, racesOf, takingNames, turnout } from '../elections.js';
const all = (sql, ...a) => db.prepare(sql).all(...a).map(x => ({ ...x })), one = (sql, ...a) => all(sql, ...a)[0];
const main = who => { if (!who.main) throw new Halt(403, 'Only owners and admins can do this.'); }, owner = who => { if (!who.owner) throw new Halt(403, 'Only an owner can do this.'); };
export const KINDS = ['Team captain', 'Player leader', 'Award', 'Club official', 'Something else'];
const DATE = /^\d{4}-\d\d-\d\d$/, OPEN = ['off', 'names', 'ready'];
const get = id => { const e = Number.isSafeInteger(id) && one('SELECT * FROM elections WHERE id=?', id); if (!e) throw new Halt(404, 'That election is not here.'); return e; };
// Once voting opens, nothing about the vote can change.
const soft = e => { if (!OPEN.includes(e.stage)) throw new Halt(409, 'Voting has opened, so this cannot change.'); return e; };
const raceOf = id => { const r = Number.isSafeInteger(id) && one('SELECT * FROM races WHERE id=?', id); if (!r) throw new Halt(404, 'That vote is not here.'); return { r, e: soft(get(r.election_id)) }; };

export function list(who) { main(who); return { rows: all('SELECT * FROM elections ORDER BY id DESC').map(e => ({ id: e.id, title: e.title, stage: e.stage, until: e.until, day: e.day, votes: one('SELECT count(*) n FROM races WHERE election_id=?', e.id).n, news: one("SELECT count(*) n FROM nominations n JOIN races r ON r.id=n.race_id WHERE r.election_id=? AND n.state='new'", e.id).n })) }; }
export function read(who, id) {
  main(who); const e = get(id), seen = e.stage === 'done' || (e.stage === 'closed' && who.owner);
  return { id: e.id, title: e.title, about: e.about, shown: !!e.shown, until: e.until, day: e.day, teams: JSON.parse(e.teams), stage: e.stage, taking: takingNames(e), link: linkOf(e), ended: e.ended, ...turnout(e), devices: one('SELECT count(*) n FROM stations WHERE election_id=? AND made>?', e.id, Date.now() - 12 * 3600e3).n, totals: seen, parts: seen ? JSON.parse(e.parts) : [], kinds: KINDS,
    races: racesOf(e.id).map(r => ({ ...r, team: r.slug || '', teamName: r.team || '', people: menOf(r.id, seen) })),
    names: all('SELECT n.* FROM nominations n JOIN races r ON r.id=n.race_id WHERE r.election_id=? ORDER BY n.state DESC, n.id DESC', e.id).map(n => { let v; try { v = unlock(n.box, `nomination ${n.once}`); } catch { v = { who: 'Cannot be opened', why: '', name: '', phone: '' }; } return { id: n.id, race: n.race_id, sent: n.sent, state: n.state, ...v }; }) };
}
export function save(who, b, text) {
  main(who); const title = text(b.title, 80, 'Give the election a name, up to 80 letters.'), about = b.about ? text(b.about, 400, 'Keep the details under 400 letters.') : '', until = DATE.test(b.until) ? b.until : '', day = DATE.test(b.day) ? b.day : '', known = all('SELECT slug FROM teams').map(t => t.slug), teams = Array.isArray(b.teams) ? known.filter(s => b.teams.includes(s)) : [];
  if (until && day && until > day) throw new Halt(422, 'Nominations must close on or before voting day.');
  return tx(() => { if (b.id) { const e = soft(get(b.id)); db.prepare('UPDATE elections SET title=?, about=?, until=?, day=?, teams=?, shown=? WHERE id=?').run(title, about, until, day, JSON.stringify(teams), b.shown === undefined ? e.shown : +(b.shown === true), e.id); log(who, 'main', `Election changed: ${title}`); return { id: e.id }; }
    const k = newKey(), id = Number(db.prepare('INSERT INTO elections(title, about, until, day, teams, shown, key_hash, box, made) VALUES(?,?,?,?,?,?,?,?,?)').run(title, about, until, day, JSON.stringify(teams), +(b.shown !== false), hashOf(k), boxKey(k), Date.now()).lastInsertRowid); log(who, 'main', `Election added: ${title}`); return { id }; });
}
export function race(who, b, text) {
  main(who); if (b.drop) { const { r } = raceOf(b.id); db.prepare('DELETE FROM races WHERE id=?').run(r.id); return { ok: true }; }
  const title = text(b.title, 60, 'Say what people are voting for, up to 60 letters.'), kind = KINDS.includes(b.kind) ? b.kind : KINDS.at(-1), team = b.team ? one('SELECT id FROM teams WHERE slug=?', String(b.team))?.id : null; if (b.team && !team) throw new Halt(422, 'Choose a team.');
  if (b.id) { const { r } = raceOf(b.id); db.prepare('UPDATE races SET title=?, kind=?, team_id=? WHERE id=?').run(title, kind, team, r.id); return { ok: true }; }
  const e = soft(get(b.election)); if (one('SELECT count(*) n FROM races WHERE election_id=?', e.id).n >= 20) throw new Halt(422, 'Twenty votes at most in one election.'); db.prepare('INSERT INTO races(election_id, title, kind, team_id) VALUES(?,?,?,?)').run(e.id, title, kind, team); return { ok: true };
}
export function stand(who, b, text) {
  main(who); if (b.drop) { const s = Number.isSafeInteger(b.id) && one('SELECT * FROM standing WHERE id=?', b.id); if (!s) throw new Halt(404, 'That person is not here.'); raceOf(s.race_id); db.prepare('DELETE FROM standing WHERE id=?').run(s.id); return { ok: true }; }
  const { r } = raceOf(b.race), p = Q.person(b.kind, b.ref), words = b.words ? text(b.words, 160, 'Keep their message under 160 letters.') : ''; if (!p) throw new Halt(404, 'That person is not here.'); if (one('SELECT count(*) n FROM standing WHERE race_id=?', r.id).n >= 12) throw new Halt(422, 'Twelve people at most in one vote.');
  // Players are shown by first name. The ballot adds one letter, so two people with the same name can be told apart.
  const player = b.kind === 'player'; return tx(() => { db.prepare('INSERT INTO standing(race_id, kind, ref, name, more, part, words) VALUES(?,?,?,?,?,?,?) ON CONFLICT(race_id, kind, ref) DO UPDATE SET words=excluded.words').run(r.id, b.kind, p.id, player ? p.first : p.name, player && p.last ? p.last[0].toUpperCase() : '', player ? `${p.part}${p.number ? `, number ${p.number}` : ''}` : p.part, words); if (Number.isSafeInteger(b.from)) db.prepare("UPDATE nominations SET state='yes' WHERE id=? AND race_id=?").run(b.from, r.id); return { ok: true }; });
}
export function answer(who, b) { main(who); const n = Number.isSafeInteger(b.id) && one('SELECT * FROM nominations WHERE id=?', b.id); if (!n) throw new Halt(404, 'That nomination is not here.'); raceOf(n.race_id); db.prepare('UPDATE nominations SET state=? WHERE id=?').run(b.no ? 'no' : 'new', n.id); return { ok: true }; }

const NEXT = { off: ['names', 'ready'], names: ['ready', 'off'], ready: ['names', 'open', 'off'], open: ['closed'], closed: [], done: [] }, SAID = { off: 'was turned off', names: 'is taking nominations', ready: 'shows who is standing', open: 'opened for voting', closed: 'closed for voting' };
export function stage(who, b) {
  main(who); return tx(() => { const e = get(b.id), to = b.to; if (!NEXT[e.stage].includes(to)) throw new Halt(409, 'That step is not possible now. Load the page again.');
    const races = racesOf(e.id); if (to !== 'off' && !races.length) throw new Halt(422, 'Add at least one vote first.');
    if (to === 'open') { const thin = races.find(r => menOf(r.id).length < 2); if (thin) throw new Halt(422, `${thin.title} needs at least two people standing. Add someone or remove that vote.`); const n = turnout({ ...e, able: 0 }).able; if (!n) throw new Halt(422, 'Nobody can vote yet. Choose which teams may vote.'); db.prepare('UPDATE elections SET able=? WHERE id=?').run(n, e.id); }
    if (to === 'closed') { db.prepare('DELETE FROM stations WHERE election_id=?').run(e.id); const t = turnout({ ...e, able: 0 }); db.prepare('UPDATE elections SET ended=?, able=?, parts=? WHERE id=?').run(Date.now(), Math.max(t.able, t.voted), JSON.stringify(byPart(e)), e.id); }
    db.prepare('UPDATE elections SET stage=? WHERE id=?').run(to, e.id); log(who, 'main', `${e.title} ${SAID[to]}`); return { ok: true }; });
}
// A link for one phone or tablet at the academy. It can only scan cards and take votes, and stops after 12 hours or when voting closes.
export function device(who, b) { main(who); const e = get(b.id); if (e.stage !== 'open') throw new Halt(409, 'Open voting first.'); if (b.off) { db.prepare('DELETE FROM stations WHERE election_id=?').run(e.id); log(who, 'main', `Voting devices were closed for ${e.title}`); return { ok: true }; }
  const k = newKey(); db.prepare('INSERT INTO stations(token_hash, election_id, by, made) VALUES(?,?,?,?)').run(hashOf(k), e.id, who.name, Date.now()); log(who, 'main', `A voting device was opened for ${e.title}`); return { link: `${Q.pageAt('/elections')}#v${k}` }; }
export function relink(who, b) { main(who); const e = get(b.id), k = newKey(); db.prepare('UPDATE elections SET key_hash=?, box=? WHERE id=?').run(hashOf(k), boxKey(k), e.id); log(who, 'main', `New private link made for ${e.title}`); return { ok: true }; }
// Publishing names the winners. When people have the same number of votes, the owner says who won, or that it is shared.
export function publish(who, b) {
  owner(who); return tx(() => { const e = get(b.id); if (e.stage !== 'closed') throw new Halt(409, 'Close voting first.'); const picks = b.won && typeof b.won === 'object' && !Array.isArray(b.won) ? b.won : {};
    for (const r of racesOf(e.id)) { const men = menOf(r.id, true), top = Math.max(0, ...men.map(m => m.n)), best = top ? men.filter(m => m.n === top).map(m => m.id) : [], said = Object.hasOwn(picks, r.id) ? picks[r.id] : null; let won = best;
      if (best.length > 1) { if (said !== 'shared' && !best.includes(said)) throw new Halt(422, `${r.title} is a tie. Choose who won, or share it.`); if (said !== 'shared') won = [said]; } db.prepare('UPDATE races SET won=? WHERE id=?').run(JSON.stringify(won), r.id); }
    // The nominations held phone numbers. They are no longer needed.
    db.prepare('DELETE FROM nominations WHERE race_id IN (SELECT id FROM races WHERE election_id=?)').run(e.id); db.prepare("UPDATE elections SET stage='done' WHERE id=?").run(e.id); log(who, 'main', `The results of ${e.title} were published on its private link`); return { ok: true }; });
}
export function drop(who, b) { main(who); const e = get(b.id); if (!OPEN.includes(e.stage)) owner(who); db.prepare('DELETE FROM elections WHERE id=?').run(e.id); log(who, 'main', `Election deleted: ${e.title}`); return { ok: true }; }
