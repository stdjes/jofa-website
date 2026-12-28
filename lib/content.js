// Everything the public pages may know. Surnames of players, hidden records and made-up
// entries on a live site stop here: they are never read, so they can never leak.
import { shirtOf } from './shirts.js';
import { all } from './db.js';
import { SAMPLES } from './config.js';
const REAL = SAMPLES ? '1=1' : 'sample=0';
const TZ = 'Africa/Lagos', f = o => new Intl.DateTimeFormat('en-GB', { timeZone: TZ, ...o });
const F = { d: f({ day: 'numeric' }), m: f({ month: 'short' }), M: f({ month: 'long' }), w: f({ weekday: 'short' }), W: f({ weekday: 'long' }), y: f({ year: 'numeric' }), iso: new Intl.DateTimeFormat('en-CA', { timeZone: TZ }) };
const clock = t => { const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; };
const at = k => new Date(k + ':00+01:00'); // Lagos has no summer time

// First names of players who may be shown. Someone hidden or removed later disappears from old matches too.
const shown = id => all('SELECT first FROM players WHERE id=? AND visible=1', id)[0]?.first;
const MATCH = `SELECT m.id, m.kickoff, m.home, m.venue, m.jofa, m.theirs, m.goals, m.best, t.slug team, t.name, t.face, c.name club, c.crest, c.colors FROM matches m JOIN teams t ON t.id=m.team_id JOIN clubs c ON c.id=m.club_id WHERE ${REAL.replace('sample', 'm.sample')}`;
function match(m) {
  const d = at(m.kickoff);
  return {
    id: m.id, team: m.team, name: m.name, club: m.club, crest: m.crest, colors: JSON.parse(m.colors), home: !!m.home, venue: m.home ? m.venue : m.venue || 'Away', face: m.face,
    title: m.home ? `JOFA ${m.name} v ${m.club}` : `${m.club} v JOFA ${m.name}`,
    day: F.d.format(d), mon: F.m.format(d), short: `${F.w.format(d)} ${F.d.format(d)} ${F.m.format(d)}`, long: `${F.W.format(d)} ${F.d.format(d)} ${F.M.format(d)}`, date: `${F.d.format(d)} ${F.M.format(d)} ${F.y.format(d)}`,
    time: clock(m.kickoff.slice(11)), iso: m.kickoff, ...(m.jofa === null ? {} : { score: `${m.jofa} – ${m.theirs}`, goals: JSON.parse(m.goals).map(([id, n]) => ({ name: shown(id), n })).filter(g => g.name), best: (m.best && shown(m.best)) || '' }),
    lineup: all('SELECT l.name, l.shirt, l.x, l.y, l.player_id IS NOT NULL AND coalesce(p.visible, 0)=0 gone FROM lineup l LEFT JOIN players p ON p.id=l.player_id WHERE l.match_id=?', m.id).map(({ gone, ...p }) => gone ? { ...p, name: '' } : p),
  };
}
const nowKey = now => new Date(+now + 3600e3).toISOString().slice(0, 16);
const OF = "AND (?1='' OR t.slug=?1)"; // one team, or all of them
export const fixtures = (now, n = 6, team = '') => all(`${MATCH} ${OF} AND m.jofa IS NULL AND m.kickoff>=?2 ORDER BY m.kickoff LIMIT ?3`, team, nowKey(now), n).map(match);
export const results = (n = 5, team = '') => all(`${MATCH} ${OF} AND m.jofa IS NOT NULL ORDER BY m.kickoff DESC LIMIT ?2`, team, n).map(match);
export const oneMatch = id => { const m = all(`${MATCH} AND m.id=?`, id)[0]; return m ? match(m) : null; };
export const details = () => ({ ...all('SELECT phone, phone2, whatsapp, email, facebook, instagram, tiktok, youtube, address FROM details WHERE id=1')[0], notice: notice() });
export const notice = (now = new Date()) => { const n = all("SELECT text, link FROM notice WHERE id=1 AND visible=1 AND text<>'' AND (until='' OR until>=?)", F.iso.format(now))[0]; return n ? { ...n } : null; };
export const events = (now = new Date(), n = 40) => all(`SELECT id, title, kind, day, start, finish, place, ages, about, image FROM events WHERE visible=1 AND day>=? AND ${REAL} ORDER BY day, start LIMIT ?`, F.iso.format(now), n).map(({ day, start, finish, ...e }) => { const d = new Date(day + 'T12:00:00Z'); return { ...e, day: F.d.format(d), mon: F.m.format(d), iso: `${day}T${start}:00+01:00`, long: `${F.W.format(d)} ${F.d.format(d)} ${F.M.format(d)}`, time: finish ? `${clock(start)} to ${clock(finish)}` : clock(start) }; });
export const faqs = () => all('SELECT q, a FROM faqs WHERE visible=1 ORDER BY sort, id').map(x => ({ ...x }));
export const eventsPage = (now = new Date()) => ({ teams: teams(), events: events(now) });
export const joinPage = (now = new Date()) => ({ teams: teams(), events: events(now, 3), faqs: faqs() });
export function matchPage(id, now = new Date()) { const m = oneMatch(id); return m && { teams: teams(), match: m, passed: !m.score && m.iso < new Date(+now + 3600e3).toISOString().slice(0, 16), more: fixtures(now, 4, m.team).filter(x => x.id !== id).slice(0, 3) }; }
// What a team has done in every match with a score, and who scored.
function record(slug) {
  const r = all(`${MATCH} AND t.slug=? AND m.jofa IS NOT NULL`, slug), n = f => r.filter(f).length, by = new Map(); if (!r.length) return null;
  for (const m of r) for (const [id, g] of JSON.parse(m.goals)) by.set(id, (by.get(id) || 0) + g);
  return { played: r.length, won: n(m => m.jofa > m.theirs), drawn: n(m => m.jofa === m.theirs), lost: n(m => m.jofa < m.theirs), scored: r.reduce((a, m) => a + m.jofa, 0), top: [...by].map(([id, g]) => ({ name: shown(id), n: g })).filter(x => x.name).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name)).slice(0, 5) };
}
export const teams = () => all('SELECT slug, name, ages, image FROM teams ORDER BY sort').map(t => ({ ...t }));
export function week(now) {
  const today = F.iso.format(now), base = new Date(today + 'T12:00:00Z'), wd = base.getUTCDay() || 7;
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(+base + (i + 1 - wd) * 864e5);
    return { label: F.w.format(d), long: F.W.format(d), day: F.d.format(d), today: i + 1 === wd,
      sessions: all(`SELECT title, start, minutes, place, c.day off, c.reason FROM sessions LEFT JOIN cancels c ON c.session_id=sessions.id AND c.day=? WHERE weekday=? AND ${REAL} ORDER BY start, title`, d.toISOString().slice(0, 10), i + 1).map(s => ({ title: s.title, ...(s.off ? { off: s.reason || 'No training today' } : {}), place: s.place, time: clock(s.start), length: s.minutes % 60 ? (s.minutes > 60 ? `${Math.floor(s.minutes / 60)}½ hours` : `${s.minutes} minutes`) : `${s.minutes / 60} hour${s.minutes > 60 ? 's' : ''}` })) };
  });
}
const longDate = k => { const d = new Date(k + 'T12:00:00Z'); return `${F.d.format(d)} ${F.M.format(d)} ${F.y.format(d)}`; };
export const news = (n = 5) => all('SELECT slug, title, tag, intro, image, cutout, score, published FROM news WHERE visible=1 ORDER BY lead DESC, published DESC, id LIMIT ?', n).map(x => ({ ...x, published: longDate(x.published) }));
export const clips = () => all('SELECT id, title, file, cover, youtube FROM clips WHERE visible=1 ORDER BY sort, id DESC').map(x => ({ ...x }));
export const photos = () => all('SELECT file, alt, wide FROM photos ORDER BY sort').map(x => ({ ...x }));
// The next few training times, soonest first, so an open page can move on to the following one by itself.
export function nextTraining(now) {
  const rows = all(`SELECT id, title, weekday, start, minutes, place FROM sessions WHERE ${REAL} ORDER BY start, title`), off = new Set(all('SELECT session_id, day FROM cancels').map(c => `${c.session_id} ${c.day}`)), base = new Date(F.iso.format(now) + 'T12:00:00Z'), out = [];
  for (let i = 0; i < 9 && out.length < 4; i++) {
    const d = new Date(base.getTime() + i * 864e5), wd = d.getUTCDay() || 7;
    for (const s of rows) {
      if (s.weekday !== wd || off.has(`${s.id} ${d.toISOString().slice(0, 10)}`)) continue; const t = at(`${d.toISOString().slice(0, 10)}T${s.start}`).getTime(), end = t + s.minutes * 6e4, last = out.at(-1);
      if (end <= now.getTime()) continue;
      if (last?.at === t) { last.titles.push(s.title); last.end = Math.max(last.end, end); if (last.place !== s.place) last.place = ''; }
      else out.push({ at: t, end, titles: [s.title], place: s.place, time: clock(s.start), date: `${F.W.format(d)} ${F.d.format(d)} ${F.M.format(d)}` });
    }
  }
  return out;
}
const POS = { GK: 'Goalkeeper', DF: 'Defender', CB: 'Defender', MF: 'Midfielder', FW: 'Forward' };
const squad = id => all(`SELECT first, number, position, captain FROM players WHERE team_id=? AND visible=1 AND ${REAL} ORDER BY CASE position WHEN 'GK' THEN 0 WHEN 'DF' THEN 1 WHEN 'CB' THEN 1 WHEN 'MF' THEN 2 WHEN 'FW' THEN 3 ELSE 4 END, number IS NULL, number, first`, id)
  .map(p => ({ name: p.first, number: p.number, role: (p.captain ? 'Captain' + (POS[p.position] ? ', ' : '') : '') + (p.captain ? (POS[p.position] || '').toLowerCase() : POS[p.position] || 'Player'), shirt: shirtOf(p) }));
const joined = a => a.length < 2 ? a[0] || '' : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`;
export function teamPage(slug, now = new Date()) {
  const t = all('SELECT id, slug, name, ages, image, face, about, coach, ground FROM teams WHERE slug=?', slug)[0]; if (!t) return null;
  const { id, ...team } = t, next = fixtures(now, 4, slug), last = results(12, slug);
  return { teams: teams(), team, next, last: last[0] || null, eleven: next.find(m => m.lineup.length) || last.find(m => m.lineup.length) || null, squad: squad(id), record: record(slug), days: joined(week(now).filter(d => d.sessions.some(s => s.title === team.name)).map(d => d.label)), training: week(now).flatMap(d => d.sessions.filter(s => s.title === team.name).map(s => ({ ...s, day: d.long }))) };
}
export const fixturesPage = (now = new Date()) => ({ teams: teams(), fixtures: fixtures(now, 60), results: results(60) });
export const trainingPage = (now = new Date()) => ({ now: now.getTime(), next: nextTraining(now), teams: teams(), week: week(now) });
export const newsPage = () => ({ teams: teams(), news: news(60), clips: clips() });
export function story(slug) {
  const n = all('SELECT slug, title, tag, intro, body, facts, image, cutout, score, published FROM news WHERE visible=1 AND slug=?', slug)[0]; if (!n) return null;
  return { teams: teams(), story: { ...n, facts: JSON.parse(n.facts), published: longDate(n.published), minutes: Math.max(1, Math.round((n.intro + ' ' + n.body).split(/\s+/).length / 200)) }, more: news(7).filter(x => x.slug !== slug).slice(0, 4) };
}
// A story keeps its old address in the database, so old links still find it.
export const movedStory = old => all("SELECT slug FROM news WHERE visible=1 AND (slug=?1 OR was=?1) LIMIT 1", old)[0]?.slug;
export const staff = () => all('SELECT name, role, cutout, area, bio FROM staff WHERE visible=1 ORDER BY sort').map(x => ({ ...x }));
export const partners = () => all('SELECT name, about, logo, url FROM partners WHERE visible=1 ORDER BY sort').map(x => ({ ...x }));
// Calendar files. Commas, semicolons and line breaks are escaped, so a title cannot add its own lines.
const stamp = ms => new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g, ''), esc = s => String(s).replace(/[\\;,]/g, '\\$&').replace(/[\r\n]+/g, ' ');
const fold75 = l => { const out = []; let cur = '', n = 0; for (const c of l) { const b = Buffer.byteLength(c); if (n + b > 74) { out.push(cur); cur = ' '; n = 1; } cur += c; n += b; } return [...out, cur].join('\r\n'); };
const cal = (title, host, events) => ['BEGIN:VCALENDAR', 'VERSION:2.0', `PRODID:-//JOFA//${title}//EN`, 'CALSCALE:GREGORIAN', `X-WR-CALNAME:${esc(title)}`, ...events.flatMap(e => ['BEGIN:VEVENT', `UID:${e.id}@${host}`, `DTSTAMP:${stamp(Date.now())}`, `DTSTART:${stamp(e.at)}`, `DTEND:${stamp(e.end)}`, ...(e.rule ? [`RRULE:${e.rule}`] : []), ...(e.skip?.length ? e.skip.map(x => `EXDATE:${x}`) : []), `SUMMARY:${esc(e.title)}`, `LOCATION:${esc(e.place)}`, 'END:VEVENT']), 'END:VCALENDAR', ''].map(fold75).join('\r\n');
export const eventCalendar = (team, host, now = new Date()) => cal('JOFA events', host, all(`SELECT id, title, day, start, finish, place FROM events WHERE visible=1 AND day>=? AND ${REAL} ORDER BY day`, F.iso.format(now)).map(e => { const t = +at(`${e.day}T${e.start}`); return { id: `event-${e.id}`, at: t, end: e.finish ? +at(`${e.day}T${e.finish}`) : t + 72e5, title: `JOFA: ${e.title}`, place: e.place }; }));
export const matchCalendar = (team, host, now = new Date(), one = 0) => cal('JOFA matches', host, all(`${MATCH} ${OF} AND m.jofa IS NULL AND m.kickoff>=?2 AND (?3=0 OR m.id=?3) ORDER BY m.kickoff LIMIT 100`, team, nowKey(now), one).map(m => ({ id: `match-${m.id}`, at: +at(m.kickoff), end: +at(m.kickoff) + 72e5, title: match(m).title, place: m.venue })));
export const trainingCalendar = (team, host, now = new Date()) => { const base = new Date(F.iso.format(now) + 'T12:00:00Z'), wd = base.getUTCDay() || 7; return cal('JOFA training', host, all(`SELECT id, title, weekday, start, minutes, place FROM sessions WHERE (?1='' OR lower(title)=?1) AND ${REAL}`, team).map(s => { const t = +at(`${new Date(+base + ((s.weekday - wd + 7) % 7) * 864e5).toISOString().slice(0, 10)}T${s.start}`); return { id: `training-${s.id}`, at: t, end: t + s.minutes * 6e4, rule: 'FREQ=WEEKLY', skip: all('SELECT day FROM cancels WHERE session_id=?', s.id).map(c => stamp(+at(`${c.day}T${s.start}`))), title: `${s.title} training`, place: s.place }; })); };
export const home = (now = new Date()) => ({ now: now.getTime(), next: nextTraining(now), teams: teams(), fixtures: fixtures(now), results: results(), week: week(now), news: news(), clips: clips(), photos: photos(), events: events(now, 2) });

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
  add('Events', events(now).map(e => ({ title: e.title, sub: `${e.long}, ${e.time}`, more: `${e.kind} ${e.place} ${e.ages} ${e.about}`, icon: 'tar', href: '/events' })));
  add('Training', week(now).flatMap(d => d.sessions.map(s => ({ title: `${s.title} training`, sub: `${d.long}, ${s.time}`, more: s.place, icon: 'ca', href: '/training' }))));
  add('News', news(60).map(n => ({ title: n.title, sub: `${n.tag}, ${n.published}`, more: n.intro, image: n.image, href: `/news/${n.slug}` })));
  add('Pages', [['Fixtures and results', 'Every JOFA match', '/fixtures'], ['Training days', 'The weekly timetable', '/training'], ['Join JOFA', 'Find the right team and its form', '/join'], ['Coaches & staff', 'Coaches and management', '/meet-the-team'], ['Partners', 'Sponsors and how to help', '/partners'], ['Trials and events', 'Trial days, camps and tournaments', '/events'], ['Questions parents ask', 'Ages, cost and what to bring', '/join#questions'], ['Keeping players safe', 'How JOFA looks after children', '/safety'], ['Our story', 'Mission, vision and founder', '/about'], ['Volunteer', 'Coach, scout or medical help', '/volunteer'], ['Contact', 'Phone, email and message', '/contact'], ['Privacy', 'How we look after your details', '/privacy']].map(([title, sub, href]) => ({ title, sub, href, icon: 'arr' })));
  add('Photos', photos().map(p => ({ title: p.alt, sub: 'Photo', image: p.file, href: '/photos' })));
  return out;
}
