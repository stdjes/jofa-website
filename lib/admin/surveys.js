// What people said after training. Only owners and admins read it, because players rate their coach.
import { db, tx } from '#platform';
import { Halt } from '../halt.js';
import { log } from './kinds.js';
import { FEEL, LEARN, ROLES, openWords, put, surveyLink, surveyOn, windowNow } from '../survey.js';
const all = (sql, ...a) => db.prepare(sql).all(...a).map(x => ({ ...x })), one = (sql, ...a) => all(sql, ...a)[0], DATE = /^\d{4}-\d\d-\d\d$/;
const main = who => { if (!who.main) throw new Halt(403, 'Only owners and admins can do this.'); };
const state = () => { const w = windowNow(), iso = t => t ? new Date(t).toISOString() : ''; return { on: surveyOn(), open: w.open, until: iso(w.until), next: iso(w.next), hand: (one("SELECT value FROM switches WHERE name='surveyhand'")?.value || 0) > Date.now(), link: surveyLink() }; };
export function list(who) { main(who); return { ...state(), rows: all("SELECT day, count(*) n, sum(role='player') players, sum(box IS NOT NULL) notes FROM survey_answers GROUP BY day ORDER BY day DESC LIMIT 120") }; }
export function read(who, b) {
  main(who); if (!DATE.test(b.day)) throw new Halt(422, 'Choose a day.'); const rows = all('SELECT * FROM survey_answers WHERE day=? ORDER BY id', b.day), names = new Map(all('SELECT id, name FROM teams').map(t => [t.id, t.name]));
  const sum = l => { const rated = l.filter(r => r.rate); return { n: l.length, rate: rated.length ? rated.reduce((s, r) => s + r.rate, 0) / rated.length : 0, rates: [5, 4, 3, 2, 1].map(k => [k, l.filter(r => r.rate === k).length]), feel: FEEL.map((t, k) => [t, l.filter(r => r.feel === k).length]), learn: LEARN.map((t, k) => [t, l.filter(r => r.learn === k).length]) }; };
  const players = rows.filter(r => r.role === 'player'), teams = [...new Set(players.map(r => r.team_id))].sort((a, c) => a - c).map(id => ({ id, name: names.get(id) || 'A team no longer here', ...sum(players.filter(r => r.team_id === id)) })), note = r => ({ id: r.id, role: r.role, team: r.team_id ? names.get(r.team_id) || '' : '', teamId: r.team_id, words: openWords(r) });
  return { day: b.day, all: sum(players), teams, came: one("SELECT count(DISTINCT ref) n FROM attendance WHERE kind='player' AND day=?", b.day).n, notes: rows.filter(r => r.box).map(note).sort((a, c) => ROLES.indexOf(a.role) - ROLES.indexOf(c.role)) };
}
export function set(who, b) {
  main(who); if (typeof b.on === 'boolean') { put('survey', +b.on); log(who, 'main', `The training survey was turned ${b.on ? 'on' : 'off'}`); }
  else if (b.hand === true) { if (!surveyOn()) throw new Halt(409, 'Turn the survey on first.'); put('surveyhand', Date.now() + 864e5); log(who, 'main', 'The training survey was opened for 24 hours'); } else if (b.hand === false) { put('surveyhand', 0); log(who, 'main', 'The training survey opened by hand was closed'); } else throw new Halt(422, 'Choose on or off.'); return state();
}
// Anybody can write, so an unkind message can be taken out on its own.
export function drop(who, b) {
  main(who); return tx(() => { if (b.id) { if (typeof b.id !== 'string' || !db.prepare('UPDATE survey_answers SET box=NULL WHERE id=? AND box IS NOT NULL').run(b.id).changes) throw new Halt(404, 'That message is not here.'); db.prepare("DELETE FROM survey_answers WHERE id=? AND role<>'player'").run(b.id); log(who, 'main', 'A survey message was deleted'); return { ok: true }; }
    if (!DATE.test(b.day) || !db.prepare('DELETE FROM survey_answers WHERE day=?').run(b.day).changes) throw new Halt(404, 'There are no answers for that day.'); log(who, 'main', `Survey answers deleted for ${b.day}`); return { ok: true }; });
}
