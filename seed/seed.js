// First content. The real academy content lives only on the owner's computer (seed/local.json);
// anyone else gets invented sample content.
import fs from 'node:fs';
import path from 'node:path';
const read = f => { try { return JSON.parse(fs.readFileSync(path.join(import.meta.dirname, f), 'utf8')); } catch (e) { if (e.code === 'ENOENT') return null; throw e; } };
// Extra pictures for the line-up image; that table arrives after the first content does.
export function seedFaces(db) {
  const c = read('local.json') || read('sample.json'), add = db.prepare('INSERT INTO faces(team_id, file) SELECT id, ? FROM teams WHERE slug=?');
  for (const { team, file } of c.faces || []) add.run(file, team);
}
export function seed(db) {
  const c = read('local.json') || read('sample.json');
  const put = (table, rows) => rows.map(r => { const k = Object.keys(r); return Number(db.prepare(`INSERT INTO ${table}(${k.join(',')}) VALUES(${k.map(() => '?').join(',')})`).run(...Object.values(r)).lastInsertRowid); });
  put('teams', c.teams.map((t, i) => ({ ...t, sort: i })));
  const team = Object.fromEntries(db.prepare('SELECT id, slug FROM teams').all().map(t => [t.slug, t.id]));
  put('clubs', c.clubs); const club = Object.fromEntries(db.prepare('SELECT id, crest FROM clubs').all().map(t => [t.crest, t.id]));
  put('players', c.players.map(({ team: t, ...p }) => ({ team_id: team[t], ...p })));
  put('staff', c.staff.map((s, i) => ({ ...s, sort: i })));
  for (const { team: t, club: k, lineup = [], ...m } of c.matches) { const [id] = put('matches', [{ team_id: team[t], club_id: club[k], ...m }]); put('lineup', lineup.map(([name, shirt, x, y]) => ({ match_id: id, name, shirt, x, y }))); }
  put('sessions', c.sessions); put('partners', (c.partners || []).map((x, i) => ({ ...x, sort: i }))); put('news', c.news.map(n => ({ ...n, facts: JSON.stringify(n.facts || []) }))); put('clips', c.clips.map((x, i) => ({ ...x, sort: i }))); put('photos', c.photos.map((x, i) => ({ ...x, sort: i })));
}
