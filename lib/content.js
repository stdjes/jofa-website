// Everything the public pages may know. Surnames of players, hidden records and made-up
// entries on a live site stop here: they are never read, so they can never leak.
import { all } from './db.js';
import { SAMPLES } from './config.js';
const REAL = SAMPLES ? '1=1' : 'sample=0';
const TZ = 'Africa/Lagos', f = o => new Intl.DateTimeFormat('en-GB', { timeZone: TZ, ...o });
const F = { d: f({ day: 'numeric' }), m: f({ month: 'short' }), M: f({ month: 'long' }), w: f({ weekday: 'short' }), W: f({ weekday: 'long' }), y: f({ year: 'numeric' }), iso: new Intl.DateTimeFormat('en-CA', { timeZone: TZ }) };
const clock = t => { const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; };
const at = k => new Date(k + ':00+01:00'); // Lagos has no summer time

const MATCH = `SELECT m.id, m.kickoff, m.home, m.venue, m.jofa, m.theirs, t.slug team, t.name, t.face, c.name club, c.crest FROM matches m JOIN teams t ON t.id=m.team_id JOIN clubs c ON c.id=m.club_id WHERE ${REAL.replace('sample', 'm.sample')}`;
function match(m) {
  const d = at(m.kickoff);
  return {
    id: m.id, team: m.team, name: m.name, club: m.club, crest: m.crest, home: !!m.home, venue: m.home ? m.venue : m.venue || 'Away', face: m.face,
    title: m.home ? `JOFA ${m.name} v ${m.club}` : `${m.club} v JOFA ${m.name}`,
    day: F.d.format(d), mon: F.m.format(d), short: `${F.w.format(d)} ${F.d.format(d)} ${F.m.format(d)}`, long: `${F.W.format(d)} ${F.d.format(d)} ${F.M.format(d)}`, date: `${F.d.format(d)} ${F.M.format(d)} ${F.y.format(d)}`,
    time: clock(m.kickoff.slice(11)), ...(m.jofa === null ? {} : { score: `${m.jofa} – ${m.theirs}` }),
    lineup: all('SELECT name, shirt, x, y FROM lineup WHERE match_id=?', m.id).map(p => ({ ...p })),
  };
}
const nowKey = now => new Date(+now + 3600e3).toISOString().slice(0, 16);
export const fixtures = (now, n = 6) => all(`${MATCH} AND m.jofa IS NULL AND m.kickoff>=? ORDER BY m.kickoff LIMIT ?`, nowKey(now), n).map(match);
export const results = (n = 5) => all(`${MATCH} AND m.jofa IS NOT NULL ORDER BY m.kickoff DESC LIMIT ?`, n).map(match);
export const teams = () => all('SELECT slug, name, ages, image FROM teams ORDER BY sort').map(t => ({ ...t }));
export function week(now) {
  const today = F.iso.format(now), base = new Date(today + 'T12:00:00Z'), wd = base.getUTCDay() || 7;
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(+base + (i + 1 - wd) * 864e5);
    return { label: F.w.format(d), long: F.W.format(d), day: F.d.format(d), today: i + 1 === wd,
      sessions: all(`SELECT title, start, minutes, place FROM sessions WHERE weekday=? AND ${REAL} ORDER BY start, title`, i + 1).map(s => ({ title: s.title, place: s.place, time: clock(s.start), length: s.minutes % 60 ? (s.minutes > 60 ? `${Math.floor(s.minutes / 60)}½ hours` : `${s.minutes} minutes`) : `${s.minutes / 60} hour${s.minutes > 60 ? 's' : ''}` })) };
  });
}
export const news = (n = 5) => all('SELECT slug, title, tag, intro, image, cutout, score, published FROM news WHERE visible=1 ORDER BY lead DESC, published DESC LIMIT ?', n).map(x => { const d = new Date(x.published + 'T12:00:00Z'); return { ...x, published: `${F.d.format(d)} ${F.M.format(d)} ${F.y.format(d)}` }; });
export const clips = () => all('SELECT title, file, cover, youtube FROM clips ORDER BY sort').map(x => ({ ...x }));
export const photos = () => all('SELECT file, alt, wide FROM photos ORDER BY sort').map(x => ({ ...x }));
// The next few training times, soonest first, so an open page can move on to the following one by itself.
export function nextTraining(now) {
  const rows = all(`SELECT title, weekday, start, minutes, place FROM sessions WHERE ${REAL} ORDER BY start, title`), base = new Date(F.iso.format(now) + 'T12:00:00Z'), out = [];
  for (let i = 0; i < 9 && out.length < 4; i++) {
    const d = new Date(base.getTime() + i * 864e5), wd = d.getUTCDay() || 7;
    for (const s of rows) {
      if (s.weekday !== wd) continue; const t = at(`${d.toISOString().slice(0, 10)}T${s.start}`).getTime(), end = t + s.minutes * 6e4, last = out.at(-1);
      if (end <= now.getTime()) continue;
      if (last?.at === t) { last.titles.push(s.title); last.end = Math.max(last.end, end); if (last.place !== s.place) last.place = ''; }
      else out.push({ at: t, end, titles: [s.title], place: s.place, time: clock(s.start), date: `${F.W.format(d)} ${F.d.format(d)} ${F.M.format(d)}` });
    }
  }
  return out;
}
export const home = (now = new Date()) => ({ now: now.getTime(), next: nextTraining(now), teams: teams(), fixtures: fixtures(now), results: results(), week: week(now), news: news(), clips: clips(), photos: photos() });

// ------------------------------------------------------------------ search
// Looks only through the lists above, so it cannot find anything the pages would not show.
const fold = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export function search(raw, now = new Date()) {
  const q = fold(String(raw).normalize('NFC').replace(/[\u0000-\u001f\u007f]/g, '').trim()).slice(0, 60);
  if (q.length < 2) return [];
  const words = q.split(/\s+/).slice(0, 6), out = [];
  const add = (group, items) => { const hit = items.map(i => { const t = fold(i.title), a = t + ' ' + fold(i.sub + ' ' + (i.more || '')); return words.every(w => a.includes(w)) ? { i, rank: t.startsWith(q) ? 0 : words.every(w => t.includes(w)) ? 1 : 2 } : null; }).filter(Boolean).sort((a, b) => a.rank - b.rank).slice(0, 6); for (const { i } of hit) out.push({ group, title: i.title, sub: i.sub, href: i.href, image: i.image || '', crest: i.crest || '', icon: i.icon || '', match: i.match || 0 }); };
  add('People', [
    ...all('SELECT name, role, image FROM staff WHERE visible=1 ORDER BY sort').map(s => ({ title: s.name, sub: s.role, image: s.image, icon: 'ppl', href: '/meet-the-team' })),
    ...all(`SELECT p.first, p.number, t.name, t.slug FROM players p JOIN teams t ON t.id=p.team_id WHERE p.visible=1 AND ${REAL.replace('sample', 'p.sample')}`).map(p => ({ title: p.first, sub: `Player, JOFA ${p.name}${p.number ? `, number ${p.number}` : ''}`, icon: 'kit', href: `/teams/${p.slug}` })),
  ]);
  add('Teams', teams().map(t => ({ title: `JOFA ${t.name}`, sub: t.ages, image: t.image, href: `/teams/${t.slug}` })));
  add('Matches', [...fixtures(now, 30), ...results(60)].map(m => ({ title: m.title, sub: m.score ? `${m.score}, ${m.date}` : `${m.long}, ${m.time}`, more: m.venue + ' ' + m.lineup.map(p => p.name).join(' '), crest: m.crest, href: '/fixtures', match: m.id })));
  add('Training', week(now).flatMap(d => d.sessions.map(s => ({ title: `${s.title} training`, sub: `${d.long}, ${s.time}`, more: s.place, icon: 'ca', href: '/training' }))));
  add('News', news(60).map(n => ({ title: n.title, sub: `${n.tag}, ${n.published}`, more: n.intro, image: n.image, href: `/news/${n.slug}` })));
  add('Photos', photos().map(p => ({ title: p.alt, sub: 'Photo', image: p.file, href: '/photos' })));
  return out;
}
