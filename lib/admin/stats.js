// The numbers on the Statistics page. All of it is counted from the club's own records; nothing here follows visitors.
import { db } from '#platform';
import { SAMPLES } from '../config.js';
const all = (sql, ...a) => db.prepare(sql).all(...a).map(x => ({ ...x })), one = (sql, ...a) => all(sql, ...a)[0].n;
const REAL = SAMPLES ? '1=1' : 'sample=0', lagos = (d = Date.now()) => new Date(+d + 36e5).toISOString();
const outcome = m => m.jofa > m.theirs ? 'won' : m.jofa < m.theirs ? 'lost' : 'drawn';
export const years = () => all(`SELECT DISTINCT substr(kickoff,1,4) y FROM matches WHERE ${REAL} UNION SELECT DISTINCT substr(day,1,4) FROM register UNION SELECT DISTINCT substr(sent,1,4) FROM entries ORDER BY y DESC`).map(r => r.y).filter(y => y <= lagos().slice(0, 4));

export function stats(team = '', year = '') {
  const now = lagos().slice(0, 16), teams = all('SELECT id, slug, name FROM teams ORDER BY sort'), t = teams.find(x => x.slug === team), T = t ? `AND team_id=${t.id}` : '';
  const span = f => year ? `AND substr(${f},1,4)='${year}'` : '';
  const games = all(`SELECT id, team_id, club_id, kickoff, jofa, theirs, goals FROM matches WHERE ${REAL} ${T} ORDER BY kickoff, id`), played = games.filter(m => m.jofa !== null && (!year || m.kickoff.startsWith(year))), ahead = games.filter(m => m.jofa === null && m.kickoff >= now);
  const clubs = new Map(all('SELECT id, name FROM clubs').map(c => [c.id, c.name])), teamOf = new Map(teams.map(x => [x.id, x.name])), n = k => played.filter(m => outcome(m) === k).length;
  const men = all(`SELECT id, team_id, first, last, number, position, photo, agreed FROM players WHERE ${REAL} ${T}`), nameOf = new Map(men.map(p => [p.id, `${p.first} ${p.last}`.trim()]));
  const goals = new Map(), apps = new Map(), add = (m, k, x) => nameOf.has(k) && m.set(k, (m.get(k) || 0) + x), best = m => [...m].sort((a, b) => b[1] - a[1] || nameOf.get(a[0]).localeCompare(nameOf.get(b[0]))).slice(0, 5).map(([id, x]) => ({ id, name: nameOf.get(id), n: x }));
  for (const m of played) for (const [id, x] of JSON.parse(m.goals)) add(goals, id, x);
  const done = new Set(played.map(m => m.id)); for (const l of all('SELECT DISTINCT match_id, player_id FROM lineup WHERE sub=0 AND player_id IS NOT NULL')) if (done.has(l.match_id)) add(apps, l.player_id, 1);
  // The last twelve months, or the twelve months of the chosen year.
  const months = Array.from({ length: 12 }, (_, i) => { const d = year ? new Date(Date.UTC(+year, i, 1)) : new Date(Date.UTC(+now.slice(0, 4), +now.slice(5, 7) - 12 + i, 1)); return d.toISOString().slice(0, 7); });
  const byMonth = months.map(k => { const l = played.filter(m => m.kickoff.startsWith(k)); return { k, won: l.filter(m => outcome(m) === 'won').length, drawn: l.filter(m => outcome(m) === 'drawn').length, lost: l.filter(m => outcome(m) === 'lost').length }; });
  const days = all(`SELECT day, sum(json_array_length(present)) n FROM register WHERE day<=? ${T} ${span('day')} GROUP BY day ORDER BY day`, now.slice(0, 10));
  const forms = all(`SELECT kind, count(*) n, sum(status='new') fresh FROM entries WHERE 1=1 ${T} ${span('sent')} GROUP BY kind ORDER BY n DESC, kind`);
  return {
    teams: teams.map(x => [x.slug, x.name]), years: years(),
    players: men.length, squads: (t ? [t] : teams).map(x => ({ name: x.name, n: men.filter(p => p.team_id === x.id).length })),
    todo: { number: men.filter(p => p.number === null).length, position: men.filter(p => !p.position).length, photo: men.filter(p => !p.photo).length },
    played: played.length, won: n('won'), drawn: n('drawn'), lost: n('lost'), scored: played.reduce((a, m) => a + m.jofa, 0), against: played.reduce((a, m) => a + m.theirs, 0), clean: played.filter(m => !m.theirs).length,
    form: played.slice(-5).map(m => ({ how: outcome(m), what: `${teamOf.get(m.team_id)} ${m.jofa}-${m.theirs} ${clubs.get(m.club_id)}` })),
    ahead: ahead.length, next: ahead[0] ? { id: ahead[0].id, what: `${teamOf.get(ahead[0].team_id)} v ${clubs.get(ahead[0].club_id)}`, at: ahead[0].kickoff } : null,
    byMonth, scorers: best(goals), apps: best(apps),
    days: days.slice(-12), sessions: days.length, average: days.length ? Math.round(days.reduce((a, d) => a + d.n, 0) / days.length) : 0,
    forms, formsAll: forms.reduce((a, f) => a + f.n, 0), fresh: forms.reduce((a, f) => a + f.fresh, 0),
    site: t ? null : { coaches: one('SELECT count(*) n FROM staff WHERE visible=1'), stories: one('SELECT count(*) n FROM news WHERE visible=1'), photos: one('SELECT count(*) n FROM photos'), videos: one('SELECT count(*) n FROM clips WHERE visible=1'), events: one(`SELECT count(*) n FROM events WHERE visible=1 AND ${REAL} AND day>=?`, now.slice(0, 10)) },
  };
}
// The few numbers on the dashboard's welcome panel.
export function glance(main) {
  const now = lagos().slice(0, 16), m = all(`SELECT m.id, t.name, c.name club, m.kickoff FROM matches m JOIN teams t ON t.id=m.team_id JOIN clubs c ON c.id=m.club_id WHERE m.jofa IS NULL AND m.kickoff>=? AND ${REAL.replace('sample', 'm.sample')} ORDER BY m.kickoff LIMIT 1`, now)[0] || null;
  if (!main) return { next: m }; const s = stats(); return { next: m, nums: { players: s.players, played: s.played, won: s.won, ahead: s.ahead } };
}
