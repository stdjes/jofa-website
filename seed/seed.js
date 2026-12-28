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
// Puts the right picture on each of the first stories, unless someone has already changed it.
export function seedPics(db) { for (const { slug, was, image, cutout } of (read('local.json') || read('sample.json')).newsPics || []) db.prepare('UPDATE news SET image=?, cutout=? WHERE slug=? AND image=?').run(image, cutout, slug, was); }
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
// The first questions use only what the website already says. The one about cost waits, hidden, for the academy's own answer.
const FAQS = [
  ['What age can a child start?', 'From age five. The Starters are for ages 5 to 12, and the other teams follow by age.'],
  ['Does my child need to have played before?', 'No. New players are welcome. The coach talks with you first, then arranges a first session.'],
  ['Can girls join?', "Yes. Sempres is our girls' team, with its own squad, training days and fixtures."],
  ['What should a player bring to training?', 'Boots, long socks, shin pads and a full bottle of water with their name on it. Wear JOFA kit or a plain black top.'],
  ['Who fills in the form?', 'A parent or guardian fills it in for any player under 18.'],
  ['Will photos of my child be on the website?', "Only if you agree. It is a separate choice on the form, and saying no does not affect your child's place. Young players are shown by first name only."],
  ['What does it cost?', 'Write what JOFA charges here, then turn on "Show on the website".', 0],
];
// Announcements ready to turn on. They stay hidden until someone chooses one.
export function seedNotices(db) {
  const top = db.prepare('SELECT count(*) n FROM notices').get().n; [
    ['New fixtures are out', 'The next matches for our teams are on the website, with dates, kick-off times and grounds.', '/fixtures'], ["This week's training times", 'Check your team\'s days and times before you set out. Any cancelled day is marked there.', '/training'], ['Open trial days are coming', 'New players can come and show what they can do. The dates, ages and places are on the Events page.', '/events'], ['The line-up is ready', 'See who starts, who is on the bench and who wears the captain\'s star.', '/fixtures'],
    ['Registration is open', 'Every JOFA team is taking new players. A parent or guardian fills in the form for anyone under 18.', '/join'], ['New match report', 'Read how the match went, who scored and who stood out.', '/news'], ['New photos are in', 'The newest pictures from matches and training are in the gallery.', '/photos'], ['JOFA needs volunteers', 'A few hours a month from coaches, first aiders and photographers makes a real difference.', '/volunteer'],
  ].forEach(([text, details, link], i) => db.prepare('INSERT INTO notices(text, details, link, sort, sample) VALUES(?,?,?,?,1)').run(text, details, link, top + i));
}
export function seedExtras(db) {
  FAQS.forEach(([q, a, visible = 1], i) => db.prepare('INSERT INTO faqs(q, a, visible, sort) VALUES(?,?,?,?)').run(q, a, visible, i));
  const add = db.prepare('INSERT INTO events(title, kind, day, start, finish, place, ages, about, sample) VALUES(?,?,?,?,?,?,?,?,1)'); // samples never show on the live site
  add.run('Open trial day', 'Trial day', '2027-01-23', '09:00', '12:00', 'St. Mulumba Field', 'Ages 9 to 15', 'Come and train with our coaches. Bring boots, shin pads and water, and a parent or guardian.');
  add.run('Half-term football camp', 'Camp', '2027-02-18', '09:00', '13:00', 'St. Mulumba Field', 'Ages 5 to 12', 'Three mornings of small games and skills for young players.');
}
