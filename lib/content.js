// Everything the public pages may know. Surnames of players, hidden records and made-up
// entries on a live site stop here: they are never read, so they can never leak.
import { shirtOf, frontOf } from './shirts.js';
import { all } from './db.js';
import { SAMPLES } from './config.js';
import { renamed } from './copy.js';
const REAL = SAMPLES ? '1=1' : 'sample=0';
const TZ = 'Africa/Lagos', f = o => new Intl.DateTimeFormat('en-GB', { timeZone: TZ, ...o });
const F = { d: f({ day: 'numeric' }), m: f({ month: 'short' }), M: f({ month: 'long' }), w: f({ weekday: 'short' }), W: f({ weekday: 'long' }), y: f({ year: 'numeric' }), iso: new Intl.DateTimeFormat('en-CA', { timeZone: TZ }) };
const clock = t => { const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; };
const at = k => new Date(k + ':00+01:00'); // Lagos has no summer time

// First names of players who may be shown. Someone hidden or removed later disappears from old matches too.
const shown = id => all('SELECT first FROM players WHERE id=? AND visible=1', id)[0]?.first;
const MATCH = `SELECT m.id, m.kickoff, m.home, m.venue, m.jofa, m.theirs, m.goals, m.best, m.summary, m.extra, m.coach, (SELECT count(*) FROM matches o WHERE o.team_id=m.team_id AND o.club_id=m.club_id AND o.home=m.home AND o.id<m.id) twin, t.slug team, t.name, t.face, c.name club, c.crest, c.colors FROM matches m JOIN teams t ON t.id=m.team_id JOIN clubs c ON c.id=m.club_id WHERE ${REAL.replace('sample', 'm.sample')}`;
// A match's address says who plays: elites-v-riverside-fc. It uses the team's own address, so a new name never breaks a shared link. A later match between the same sides adds its date.
const plain = s => s.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
const slugOf = m => `${(m.home ? [m.team, m.club] : [m.club, m.team]).map(plain).join('-v-')}${m.twin ? '-' + m.kickoff.slice(0, 10) : ''}`;
// A player's face shows only when they agreed and their date of birth says they are 18 or older. The coach's scores
// show only with that agreement too, a parent's for someone younger. The date of birth and the age never leave the server.
const ADULT = "p.agreed=1 AND p.born<>'' AND date(p.born, '+18 years')<=date('now', '+1 hour')", FACE = (k, as = k) => `CASE WHEN p.visible=1 AND ${ADULT} THEN p.${k} ELSE '' END ${as}`;
const CARD = `p.id, p.first, p.number, p.position, p.captain, p.agreed, p.foot, p.tech, p.phys, p.ment, ${FACE('face')}, p.visible=1 AND p.profile=1 AND p.agreed=1 AND t.slug='elites' profile, t.name team`;
const cardOf = p => { const score = k => p.agreed && p[k] !== null ? { [k]: p[k] } : {}; return { name: p.first, team: p.team, number: p.number, position: POS[p.position] || 'Player', front: frontOf(p), ...(p.captain ? { captain: true } : {}), ...(p.foot ? { foot: p.foot } : {}), ...score('tech'), ...score('phys'), ...score('ment'), ...(p.face ? { face: p.face } : {}), ...(p.profile ? { href: `/players/${playerSlug(p)}` } : {}) }; };
// Who starts and who waits on the bench.
function eleven(id) {
  const l = all("SELECT l.name, l.shirt, l.x, l.y, l.sub, l.captain, l.player_id IS NOT NULL AND coalesce(p.visible, 0)=0 gone, l.player_id, " + FACE('photo', 'pic') + " FROM lineup l LEFT JOIN players p ON p.id=l.player_id WHERE l.match_id=? ORDER BY l.rowid", id), who = new Map(l.length ? all(`SELECT ${CARD} FROM players p JOIN teams t ON t.id=p.team_id WHERE p.visible=1 AND p.id IN (SELECT player_id FROM lineup WHERE match_id=?)`, id).map(p => [p.id, cardOf(p)]) : []), men = l.map(({ sub, captain, gone, pic, player_id, ...p }) => ({ sub, gone, p: { ...p, ...(gone ? { name: '' } : { ...(captain ? { captain: true } : {}), ...(pic ? { pic } : {}), ...(who.has(player_id) ? { card: who.get(player_id) } : {}) }) } }));
  return { lineup: men.filter(x => !x.sub).map(x => x.p), subs: men.filter(x => x.sub && !x.gone).map(({ p }) => ({ name: p.name, shirt: p.shirt, ...(p.card ? { card: p.card } : {}) })) };
}
function match(m) {
  const d = at(m.kickoff);
  return {
    id: m.id, slug: slugOf(m), team: m.team, name: m.name, club: m.club, crest: m.crest, colors: JSON.parse(m.colors), home: !!m.home, venue: m.home ? m.venue : m.venue || 'Away', face: m.face,
    title: m.home ? `JOFA ${m.name} v ${m.club}` : `${m.club} v JOFA ${m.name}`,
    day: F.d.format(d), mon: F.m.format(d), short: `${F.w.format(d)} ${F.d.format(d)} ${F.m.format(d)}`, long: `${F.W.format(d)} ${F.d.format(d)} ${F.M.format(d)}`, date: `${F.d.format(d)} ${F.M.format(d)} ${F.y.format(d)}`,
    time: clock(m.kickoff.slice(11)), iso: m.kickoff, ...(m.jofa === null ? {} : { score: `${m.jofa} – ${m.theirs}`, goals: JSON.parse(m.goals).map(([id, n]) => ({ name: shown(id), n })).filter(g => g.name), best: (m.best && shown(m.best)) || '', summary: m.summary, extra: m.extra }),
    coach: m.coach, ...eleven(m.id),
  };
}
const nowKey = now => new Date(+now + 3600e3).toISOString().slice(0, 16);
const OF = "AND (?1='' OR t.slug=?1)"; // one team, or all of them
export const fixtures = (now, n = 6, team = '') => all(`${MATCH} ${OF} AND m.jofa IS NULL AND m.kickoff>=?2 ORDER BY m.kickoff LIMIT ?3`, team, nowKey(now), n).map(match);
export const results = (n = 5, team = '') => all(`${MATCH} ${OF} AND m.jofa IS NOT NULL ORDER BY m.kickoff DESC LIMIT ?2`, team, n).map(match);
export const oneMatch = id => { const m = all(`${MATCH} AND m.id=?`, id)[0]; return m ? match(m) : null; };
// Finds a match by its address. A date that is missing or no longer needed still leads to the right one.
export function matchBySlug(s) { const l = all(`${MATCH} ORDER BY m.kickoff DESC`), bare = x => x.replace(/-\d{4}-\d\d-\d\d$/, ''), m = l.find(x => slugOf(x) === s) || l.find(x => `${bare(slugOf(x))}-${x.kickoff.slice(0, 10)}` === s) || l.find(x => bare(slugOf(x)) === s); return m && { id: m.id, slug: slugOf(m) }; }
// What the match pictures need besides the match itself: this team's pictures and the sponsor's logo.
export const matchArt = m => ({ faces: [...new Set([...all('SELECT face file FROM teams WHERE slug=?', m.team), ...all('SELECT f.file FROM faces f JOIN teams t ON t.id=f.team_id WHERE t.slug=? ORDER BY f.id', m.team)].map(f => f.file))], sponsor: all("SELECT logo FROM partners WHERE visible=1 AND logo<>'' ORDER BY sort LIMIT 1")[0]?.logo || '' });
// What an admin has changed on the pages, all in one list. Anything not here keeps its original words.
export const words = () => Object.assign(renamed(teams()), ...all('SELECT words FROM copy').map(r => JSON.parse(r.words)));
const contact = () => { const { socials, ...d } = all('SELECT phone, phone2, whatsapp, email, address, socials FROM details WHERE id=1')[0], l = JSON.parse(socials); return { ...d, socials: l, youtube: l.find(s => s[0] === 'youtube')?.[1] || '' }; };
// What the bell on the website lists: the newest notifications of the last 14 days. One about something since hidden or deleted is left out, and of several about the same thing only the newest stays. A reminder leaves once what it was about is over.
const LASTS = 14 * 864e5, SOON = new Set(['matchsoon', 'train', 'eventsoon']), there = { match: id => !!oneMatch(id), news: id => all('SELECT 1 FROM news WHERE id=? AND visible=1', id).length, notice: id => all('SELECT 1 FROM notices WHERE id=? AND visible=1', id).length, event: id => all('SELECT 1 FROM events WHERE id=? AND visible=1', id).length, vote: id => all('SELECT 1 FROM elections WHERE id=? AND shown=1', id).length };
// Whether the match, story or event an address opens is still on the website. A general page always is.
export const pageThere = url => { const [, page, slug] = url.match(/^\/(matches|news|events#event-)\/?(.+)$/) || []; return page === 'matches' ? !!matchBySlug(slug) : page === 'news' ? all('SELECT 1 FROM news WHERE slug=? AND visible=1', slug).length > 0 : page ? (slug.startsWith('vote') ? there.vote(+slug.slice(4)) : there.event(+slug)) > 0 : true; };
export function bellList(now = Date.now()) {
  const seen = new Set(), out = [];
  for (const { tag, over, ...n } of all("SELECT id, kind, title, body, url, tag, topic, made, max(over, ends) over FROM push_notes WHERE who='' AND state IN ('sending','done') AND made>? ORDER BY id DESC LIMIT 60", now - LASTS)) {
    if (seen.has(tag)) continue; seen.add(tag); if (SOON.has(n.kind) && (over <= now || seen.has(tag.replace('train', 'off')) && n.kind === 'train')) continue; const [, k, id] = tag.match(/^(match|news|notice|event|vote)(\d+)(?:-\d+)?$/) || [];
    if (n.kind === 'matchsoon' && k && oneMatch(+id)?.score) continue;
    if ((k && n.url !== '/fixtures' && !there[k](+id)) || !pageThere(n.url)) continue;
    if (out.push(n) === 12) break;
  } return out;
}
// The logos at the foot of every page and on the home page. A partner that was added twice shows once.
const logos = () => { const m = new Map(); for (const { about, ...p } of partners()) if (!m.has(p.name.toLowerCase())) m.set(p.name.toLowerCase(), p); return [...m.values()]; };
export const details = () => ({ bell: bellList(), partners: logos(), words: words(), ...contact(), notices: bar(), push: all("SELECT 1 FROM switches WHERE name='push' AND value=0").length === 0, profiles: all(`SELECT 1 FROM players p WHERE p.visible=1 AND ${REAL.replace('sample', 'p.sample')} LIMIT 1`).length > 0 });
// An announcement comes off by itself: after its last day, or after seven days when none was chosen. It is then deleted (see clearNotices in admin/kinds.js).
export const NOTICE_MS = 7 * 864e5;
export const notices = (now = new Date()) => all("SELECT id, text, details, link FROM notices WHERE visible=1 AND (until>=? OR (until='' AND began>?)) ORDER BY sort, id LIMIT 5", F.iso.format(now), +now - NOTICE_MS).map(n => ({ ...n }));
// What someone has taken out of Updates by hand. Each thing has its own key, such as match12, so removing "3 new matches" never hides a fourth one.
const removed = () => new Set(all("SELECT name FROM switches WHERE name LIKE 'barhide:%'").map(r => r.name.slice(8)));
export const takenOff = key => all('SELECT 1 x FROM switches WHERE name=?', 'barhide:' + key).length > 0;
// A new story goes on the bar by itself for 48 hours, with its opening lines as the details. With "out", each of these lists what was removed instead.
export const STORY_MS = 2 * 864e5;
export const barNews = (now = new Date(), out = false, gone = removed()) => all("SELECT id, slug, bar, intro FROM news WHERE visible=1 AND bar<>'' AND barred>? ORDER BY barred DESC LIMIT 20", +now - STORY_MS).filter(n => gone.has('news' + n.id) === out).slice(0, 3).map(n => ({ id: 'news' + n.id, keys: ['news' + n.id], text: n.bar, details: n.intro, link: '/news/' + n.slug }));
// Events go up by themselves and stay until they are over: at the time they end, or at the end of that day when no end time was given.
export const barEvents = (now = new Date(), out = false, gone = removed()) => all(`SELECT id, title, kind, day, start, finish, place, about, postponed FROM events WHERE visible=1 AND onbar=1 AND (day>?1 OR (day=?1 AND (finish='' OR finish>?2))) AND ${REAL} ORDER BY day, start, id LIMIT 40`, F.iso.format(now), new Date(+now + 36e5).toISOString().slice(11, 16)).concat(votes(now)).filter(e => gone.has('event' + e.id) === out).sort((a, b) => a.day < b.day ? -1 : a.day > b.day ? 1 : a.start < b.start ? -1 : 1).slice(0, 3).map(e => {
  const d = new Date(e.day + 'T12:00:00Z'), off = e.postponed === 1, date = `${F.d.format(d)} ${F.M.format(d)}`; return { id: 'event' + e.id, keys: ['event' + e.id], ...(off ? {} : { title: `${e.kind === 'Election' && !/elect|vot/i.test(e.title) ? 'Election: ' : ''}${e.title}`, date: `${F.d.format(d)} ${F.M.format(d).slice(0, 3)}` }), text: off ? `Postponed: ${e.title}` : `${e.kind === 'Election' && !/elect|vot/i.test(e.title) ? 'Election: ' : ''}${e.title}, ${date}`, details: off ? `It was planned for ${F.W.format(d)} ${date}. The new date shows here first.` : `${F.W.format(d)} ${date}${e.start && `, ${clock(e.start)}`}${e.finish ? ` to ${clock(e.finish)}` : ''}${e.start && `, ${e.place}`}.${e.about ? `\n${e.about}` : ''}`, link: `/events#event-${e.id}` };
});
// A break in the words people use: "until 31 January" once it has begun, and "from 5 to 31 January" before that.
export const spanText = (span, today) => { const [a, b] = span.split('/').map(k => [k, ...['d', 'M'].map(x => F[x].format(new Date(k + 'T12:00:00Z')))]), end = `${b[1]} ${b[2]}`; return a[0] <= today ? `until ${end}` : `from ${a[1]}${a[2] === b[2] && a[0].slice(0, 4) === b[0].slice(0, 4) ? '' : ' ' + a[2]} to ${end}`; };
// Everything else that is new goes up by itself for 48 hours: matches, results, photos, videos, partners and coaches. The change log says when each was
// first shown, so changing something later does not put it back. Training that is called off stays up until that day is over.
export const freshOn = () => all("SELECT value FROM switches WHERE name='freshbar'")[0]?.value !== 0;
export function fresh(now = new Date(), removedOnes = false, gone = removed()) {
  if (!freshOn()) return []; const keep = key => gone.has(key) === removedOnes; const from = new Date(+now - STORY_MS).toISOString(), day = F.iso.format(now), when = iso => { const d = new Date(iso + 'T12:00:00Z'); return { date: `${F.d.format(d)} ${F.M.format(d).slice(0, 3)}`, long: `${F.W.format(d)} ${F.d.format(d)} ${F.M.format(d)}` }; };
  const NEW = 'before IS NULL', SHOWN = "before IS NULL OR (json_extract(before, '$.visible')=0 AND json_extract(after, '$.visible')=1)", ids = (tbl, how) => new Set(all(`SELECT row_id id FROM changes WHERE tbl=? AND undone=0 AND after IS NOT NULL AND at>? AND (${how})`, tbl, from).map(r => r.id)), out = [], add = (id, keys, text, details, link, go, x = {}) => out.push({ id: 'new' + id, keys, title: text, text: x.date ? `${text}, ${x.date}` : text, details, link, go, ...x });
  const off = Map.groupBy(all(`SELECT s.id sid, s.title, c.day, c.reason, c.span FROM cancels c JOIN sessions s ON s.id=c.session_id WHERE c.day>=? AND c.day<=? AND ${REAL.replace('sample', 's.sample')} ORDER BY c.day, s.start, s.title`, day, F.iso.format(new Date(+now + 7 * 864e5))).map(c => ({ ...c, key: c.span ? `break${c.span}:${c.sid}` : `off${c.day}:${c.sid}` })).filter(c => keep(c.key)), c => c.span || c.day);
  for (const [d, l] of [...off].slice(0, 2)) { const span = l[0].span, t = [...new Set(l.map(c => c.title))], why = [...new Set(l.map(c => c.reason).filter(Boolean))], who = t.length < 3 ? '' : `Called off for ${listing(t)}. `; if (span) { const to = spanText(span, day); add('off' + d, [...new Set(l.map(c => c.key))], `No ${t.length < 3 ? listing(t) + ' ' : ''}training ${to}`, `${who}${why.join(' ')}`.trim() || 'The training page shows when it starts again.', '/training', 'See training days'); continue; } const w = when(d); add('off' + d, l.map(c => c.key), t.length < 3 ? `No ${listing(t)} training` : 'No training', `${w.long}. ${who}${why.join(' ')}`.trim(), '/training', 'See training days', { date: w.date }); }
  const done = ids('matches', "before IS NOT NULL AND json_extract(before, '$.jofa') IS NULL AND json_extract(after, '$.jofa') IS NOT NULL"); if (done.size) for (const m of results(60).filter(m => done.has(m.id) && keep('score' + m.id)).slice(0, 3)) { const [us, them] = m.score.split(' – '), jofa = `JOFA ${m.name}`; add('score' + m.id, ['score' + m.id], `Full time: ${m.home ? `${jofa} ${us} – ${them} ${m.club}` : `${m.club} ${them} – ${us} ${jofa}`}`, `${m.long}.${m.goals.length ? ` Goals: ${m.goals.map(g => g.n > 1 ? `${g.name} ${g.n}` : g.name).join(', ')}.` : ''}`, '/matches/' + m.slug, 'See the match'); }
  const set = ids('matches', NEW), next = set.size ? fixtures(now, 60).filter(m => set.has(m.id) && keep('match' + m.id)) : []; if (next.length > 2) add('matches', next.map(m => 'match' + m.id), `${next.length} new matches`, next.slice(0, 4).map(m => `${m.title}, ${m.short}`).join('\n') + (next.length > 4 ? '\nAnd more on the fixtures page.' : ''), '/fixtures', 'See the fixtures'); else for (const m of next) add('match' + m.id, ['match' + m.id], m.title, `New match. ${m.long}, ${m.time}, ${m.venue}.`, '/matches/' + m.slug, 'See the match', { date: `${m.day} ${m.long.split(' ').at(-1).slice(0, 3)}` });
  const few = (tbl, key, rows, one, many, link, go) => { const got = ids(tbl, SHOWN), l = got.size ? rows().filter(r => got.has(r.id) && keep(key + r.id)) : []; if (l.length === 1) add(key + l[0].id, [key + l[0].id], ...one(l[0]), link, go); else if (l.length) add(key, l.map(r => key + r.id), `${l.length} ${many}`, `${listing(l.slice(0, 3).map(r => r.title || r.name))}${l.length > 3 ? ', and more' : ''}.`, link, go); };
  few('clips', 'clip', clips, c => [`New video: ${c.title}`, 'The newest videos are on the Videos page.'], 'new videos', '/videos', 'See the videos');
  const pics = all('SELECT id, event FROM photos WHERE added>?', from).filter(p => keep('photo' + p.id)), what = [...new Set(pics.map(p => p.event).filter(Boolean))]; if (pics.length) add('photos', pics.map(p => 'photo' + p.id), pics.length === 1 ? 'A new photo' : `${pics.length} new photos`, what.length ? `From ${listing(what.slice(0, 3))}.` : 'The newest pictures are in the gallery.', '/photos', 'See the photos');
  few('partners', 'partner', () => all('SELECT id, name, about FROM partners WHERE visible=1 ORDER BY sort'), p => [`New partner: ${p.name}`, p.about], 'new partners', '/partners', 'See our partners');
  few('staff', 'staff', () => all('SELECT id, name, role FROM staff WHERE visible=1 ORDER BY sort'), p => [`Meet ${p.name}`, `${p.role}.`], 'new people at JOFA', '/meet-the-team', 'Meet the team'); return out.slice(0, 6);
}
export const bar = now => [...[...barNews(now), ...notices(now)].slice(0, 5), ...fresh(now), ...barEvents(now)].map(({ keys, ...n }) => n);
const listing = l => l.length < 2 ? l[0] || '' : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`;
// An election with a voting day is an event too. Only its name, its day and what is voted on are public: never the private link, who is standing, or the
// details written for people inside JOFA.
const votes = now => all("SELECT id, title, day, until, teams, stage FROM elections WHERE shown=1 AND day>=? AND stage NOT IN ('closed','done')", F.iso.format(now)).map(e => {
  const what = [...new Set(all('SELECT title FROM races WHERE election_id=? ORDER BY id', e.id).map(r => r.title))], who = all('SELECT slug, name FROM teams ORDER BY id').filter(t => JSON.parse(e.teams).includes(t.slug)).map(t => t.name), u = e.stage === 'names' && e.until >= F.iso.format(now) ? new Date(e.until + 'T12:00:00Z') : null;
  return { id: 'vote' + e.id, title: e.title, kind: 'Election', day: e.day, start: '', finish: '', place: contact().address || 'Johnny Football Academy', ages: `For ${who.length ? `${listing(who)} players, ` : ''}coaches and staff`, about: `Voting${what.length ? ` for ${listing(what)}` : ''} is at the academy. Bring your JOFA card.${u ? ` Nominations close on ${F.d.format(u)} ${F.M.format(u)}. Ask a coach how to put a name forward.` : ''}`, image: '', pics: '[]', postponed: 0 };
});
const bySoon = (a, b) => (a.postponed === 1) - (b.postponed === 1) || (a.day < b.day ? -1 : a.day > b.day ? 1 : a.start < b.start ? -1 : a.start > b.start ? 1 : 0);
export const events = (now = new Date(), n = 40) => all(`SELECT id, title, kind, day, start, finish, place, ages, about, image, pics, postponed FROM events WHERE visible=1 AND (day>=?1 OR (postponed=1 AND day>=?2)) AND ${REAL} ORDER BY postponed=1, day, start LIMIT ?3`, F.iso.format(now), F.iso.format(new Date(+now - 90 * 864e5)), n).concat(votes(now)).sort(bySoon).slice(0, n).map(({ day, start, finish, pics, postponed, ...e }) => { const d = new Date(day + 'T12:00:00Z'); return { ...e, pics: JSON.parse(pics), state: ['', 'Postponed', 'New date'][postponed], day: F.d.format(d), mon: F.m.format(d), iso: start ? `${day}T${start}:00+01:00` : day, long: `${F.W.format(d)} ${F.d.format(d)} ${F.M.format(d)}`, time: finish ? `${clock(start)} to ${clock(finish)}` : start && clock(start) }; });
export const faqs = () => all('SELECT q, a FROM faqs WHERE visible=1 ORDER BY sort, id').map(x => ({ ...x }));
export const eventsPage = (now = new Date()) => ({ teams: teams(), events: events(now) });
export const joinPage = () => ({ teams: teams(), faqs: faqs() });
export function matchPage(id, now = new Date()) { const m = oneMatch(id); return m && { teams: teams(), match: m, passed: !m.score && m.iso < new Date(+now + 3600e3).toISOString().slice(0, 16), more: fixtures(now, 4, m.team).filter(x => x.id !== id).slice(0, 3) }; }
// What a team has done in every match with a score, and who scored.
function record(slug) {
  const r = all(`${MATCH} AND t.slug=? AND m.jofa IS NOT NULL`, slug), n = f => r.filter(f).length, by = new Map(); if (!r.length) return null;
  for (const m of r) for (const [id, g] of JSON.parse(m.goals)) by.set(id, (by.get(id) || 0) + g);
  return { played: r.length, won: n(m => m.jofa > m.theirs), drawn: n(m => m.jofa === m.theirs), lost: n(m => m.jofa < m.theirs), scored: r.reduce((a, m) => a + m.jofa, 0), top: [...by].map(([id, g]) => ({ name: shown(id), n: g })).filter(x => x.name).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name)).slice(0, 5) };
}
export const teamFacts = () => all('SELECT slug, name, ages, about FROM teams ORDER BY sort').map(t => ({ ...t }));
export const teams = () => all('SELECT slug, name, ages, image, young, old FROM teams ORDER BY sort').map(t => ({ ...t }));
export function week(now) {
  const today = F.iso.format(now), base = new Date(today + 'T12:00:00Z'), wd = base.getUTCDay() || 7;
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(+base + (i + 1 - wd) * 864e5);
    return { label: F.w.format(d), long: F.W.format(d), day: F.d.format(d), today: i + 1 === wd,
      sessions: all(`SELECT title, start, minutes, place, c.day off, c.reason FROM sessions LEFT JOIN cancels c ON c.session_id=sessions.id AND c.day=? WHERE weekday=? AND ${REAL} ORDER BY start, title`, d.toISOString().slice(0, 10), i + 1).map(s => ({ title: s.title, ...(s.off ? { off: s.reason || 'No training today' } : {}), place: s.place, time: clock(s.start), length: s.minutes % 60 ? (s.minutes > 60 ? `${Math.floor(s.minutes / 60)}½ hours` : `${s.minutes} minutes`) : `${s.minutes / 60} hour${s.minutes > 60 ? 's' : ''}` })) };
  });
}
export const longDate = k => { const d = new Date(k + 'T12:00:00Z'); return `${F.d.format(d)} ${F.M.format(d)} ${F.y.format(d)}`; };
export const news = (n = 5) => all('SELECT slug, title, tag, intro, image, cutout, score, published FROM news WHERE visible=1 ORDER BY lead DESC, published DESC, id LIMIT ?', n).map(x => ({ ...x, published: longDate(x.published) }));
// Stories, and every match that has its score and details, newest first. A match posts itself.
export const feed = (n = 5) => {
  const written = all('SELECT slug, title, tag, intro, image, cutout, score, published, lead FROM news WHERE visible=1').map(x => ({ ...x, href: '/news/' + x.slug })), played = results(60).filter(m => m.summary || m.goals.length).map(m => ({ slug: 'match-' + m.id, href: '/matches/' + m.slug, title: `${m.name} ${m.score} ${m.club}`, tag: 'Match report', intro: m.summary.split(/\n/)[0].slice(0, 220) || `JOFA goals: ${m.goals.map(g => g.n > 1 ? `${g.name} (${g.n})` : g.name).join(', ')}.`, image: m.face, cutout: m.face, auto: 1, score: m.score.replaceAll(' ', ''), published: m.iso.slice(0, 10), lead: 0 }));
  return [...written, ...played].sort((a, b) => b.lead - a.lead || (a.published < b.published ? 1 : a.published > b.published ? -1 : 0)).slice(0, n).map(({ lead, ...x }) => ({ ...x, published: longDate(x.published) }));
};
export const clips = () => all('SELECT id, title, file, cover, youtube, link FROM clips WHERE visible=1 ORDER BY sort, id DESC').map(x => ({ ...x, on: x.link ? placeOf(x.link) : '' }));
const PLACES = [['tiktok', 'TikTok'], ['instagram', 'Instagram'], ['facebook', 'Facebook'], ['fb.watch', 'Facebook'], ['vimeo', 'Vimeo'], ['x.com', 'X'], ['twitter', 'X']];
export const placeOf = link => { const h = new URL(link).hostname; return PLACES.find(p => h.includes(p[0]))?.[1] || 'another site'; };
export const photos = () => all('SELECT file, alt, wide, category, event, added FROM photos ORDER BY added DESC, sort, id DESC').map(({ added, ...x }) => ({ ...x, month: added ? `${F.M.format(new Date(added))} ${F.y.format(new Date(added))}` : 'Earlier' }));
// The photo groups in use: the ready-made ones first, then any an admin has added.
export const photoGroups = () => { const used = all('SELECT DISTINCT category c FROM photos ORDER BY category').map(x => x.c); return [...PHOTOS.filter(p => used.includes(p[0])), ...used.filter(c => !PHOTOS.some(p => p[0] === c)).map(c => [c, c])]; };
export const PHOTOS = [['training', 'Training'], ['matches', 'Matches'], ['team', 'Team members'], ['events', 'Events'], ['gym', 'Gym'], ['other', 'Others']];
export const galleryPage = () => ({ teams: teams(), photos: photos(), groups: photoGroups() });
// The next few training times, soonest first, so an open page can move on to the following one by itself. During a long break it looks further ahead, for the day training starts again.
export function nextTraining(now) {
  const rows = all(`SELECT id, title, weekday, start, minutes, place FROM sessions WHERE ${REAL} ORDER BY start, title`), off = new Set(all('SELECT session_id, day FROM cancels').map(c => `${c.session_id} ${c.day}`)), base = new Date(F.iso.format(now) + 'T12:00:00Z'), out = [];
  for (let i = 0; rows.length && i < (out.length ? 9 : 220) && out.length < 4; i++) {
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
const squad = id => all(`SELECT ${CARD}, ${FACE('photo')} FROM players p JOIN teams t ON t.id=p.team_id WHERE p.team_id=? AND p.visible=1 AND ${REAL.replace('sample', 'p.sample')} ORDER BY CASE p.position WHEN 'GK' THEN 0 WHEN 'DF' THEN 1 WHEN 'CB' THEN 1 WHEN 'MF' THEN 2 WHEN 'FW' THEN 3 ELSE 4 END, p.number IS NULL, p.number, p.first`, id)
  .map(p => ({ name: p.first, card: cardOf(p), number: p.number, photo: p.photo, position: POS[p.position] || 'Player', captain: !!p.captain, role: (p.captain ? 'Captain' + (POS[p.position] ? ', ' : '') : '') + (p.captain ? (POS[p.position] || '').toLowerCase() : POS[p.position] || 'Player'), shirt: shirtOf(p) }));
// Every player on the website has a card, listed team by team. The Elites can also have a page of their own, for players an admin has chosen and who have
// agreed. First names only: no surname, school, contact or training place is ever read here.
const playerSlug = p => `${plain(p.first) || 'player'}-${p.id}`, OPEN = `p.team_id=(SELECT id FROM teams WHERE slug='elites') AND p.visible=1 AND p.profile=1 AND p.agreed=1 AND ${REAL.replace('sample', 'p.sample')}`;
const card = p => ({ slug: playerSlug(p), name: p.first, number: p.number, photo: p.photo, position: POS[p.position] || 'Player', captain: !!p.captain, shirt: shirtOf(p), team: p.team, teamName: p.name });
const cards = (where = '', ...a) => all(`SELECT p.id, p.first, p.number, p.position, p.captain, ${FACE('photo')}, t.slug team, t.name FROM players p JOIN teams t ON t.id=p.team_id WHERE ${OPEN} ${where} ORDER BY t.sort, p.captain DESC, p.number IS NULL, p.number, p.first`, ...a);
export const playersPage = () => { const l = teams(); return { teams: l, players: all('SELECT id, slug, name FROM teams ORDER BY sort').flatMap(t => squad(t.id).map(({ card, photo, shirt }) => ({ slug: t.slug, teamName: t.name, photo, shirt, card }))) }; };
export function playerPage(slug) {
  const id = +(slug.match(/-(\d{1,9})$/)?.[1] || 0), p = id && cards('AND p.id=?', id)[0]; if (!p) return null; const done = all(`SELECT m.goals, EXISTS(SELECT 1 FROM lineup WHERE match_id=m.id AND player_id=? AND sub=0) began FROM matches m WHERE m.jofa IS NOT NULL AND ${REAL.replace('sample', 'm.sample')}`, id);
  return { teams: teams(), player: { ...card(p), starts: done.filter(m => m.began).length, goals: done.reduce((n, m) => n + (JSON.parse(m.goals).find(g => g[0] === id)?.[1] || 0), 0) }, more: cards('AND t.slug=? AND p.id<>?', p.team, id).slice(0, 6).map(card) };
}
const joined = a => a.length < 2 ? a[0] || '' : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`;
export function teamPage(slug, now = new Date()) {
  const t = all('SELECT id, slug, name, ages, image, face, about, coaches, ground FROM teams WHERE slug=?', slug)[0]; if (!t) return null;
  const { id, coaches, ...rest } = t, team = { ...rest, coaches: JSON.parse(coaches) }, next = fixtures(now, 4, slug), last = results(12, slug);
  return { teams: teams(), team, next, last: last[0] || null, eleven: next.find(m => m.lineup.length) || last.find(m => m.lineup.length) || null, squad: squad(id), record: record(slug), days: joined(week(now).filter(d => d.sessions.some(s => s.title === team.name)).map(d => d.label)), training: week(now).flatMap(d => d.sessions.filter(s => s.title === team.name).map(s => ({ ...s, day: d.long }))) };
}
export const fixturesPage = (now = new Date()) => ({ teams: teams(), fixtures: fixtures(now, 60) });
export const resultsPage = () => ({ teams: teams(), results: results(60) });
// Where the academy is now, counted from its own records.
export const aboutPage = (now = new Date()) => { const one = (sql, ...a) => all(sql, ...a)[0].n; return { teams: teams(), now: { players: one(`SELECT count(*) n FROM players WHERE ${REAL}`), sessions: one(`SELECT count(*) n FROM sessions WHERE ${REAL}`), played: one(`SELECT count(*) n FROM matches WHERE jofa IS NOT NULL AND ${REAL}`), coaches: one("SELECT count(*) n FROM staff WHERE visible=1 AND area IN ('founder','coach')") } }; };
export const trainingPage = (now = new Date()) => ({ now: now.getTime(), next: nextTraining(now), teams: teams(), week: week(now) });
export const newsPage = () => ({ teams: teams(), news: feed(60), clips: clips(), events: events(new Date(), 6) });
export function story(slug) {
  const n = all('SELECT slug, title, tag, intro, body, facts, image, image2, image3, cutout, score, published FROM news WHERE visible=1 AND slug=?', slug)[0]; if (!n) return null;
  return { teams: teams(), story: { ...n, facts: JSON.parse(n.facts), day: n.published, published: longDate(n.published), minutes: Math.max(1, Math.round((n.intro + ' ' + n.body).split(/\s+/).length / 200)) }, more: feed(7).filter(x => x.slug !== slug).slice(0, 4) };
}
export const newsDays = () => Object.fromEntries(all('SELECT slug, published FROM news WHERE visible=1').map(n => [n.slug, n.published])); // for search engines
// A story keeps its old address in the database, so old links still find it.
export const movedStory = old => all("SELECT slug FROM news WHERE visible=1 AND (slug=?1 OR was=?1) LIMIT 1", old)[0]?.slug;
export const staff = () => all('SELECT name, role, cutout, area, bio FROM staff WHERE visible=1 ORDER BY sort').map(x => ({ ...x }));
export const partners = () => all('SELECT name, about, logo, url FROM partners WHERE visible=1 ORDER BY sort').map(x => ({ ...x }));
// Calendar files. Commas, semicolons and line breaks are escaped, so a title cannot add its own lines.
const stamp = ms => new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g, ''), esc = s => String(s).replace(/[\\;,]/g, '\\$&').replace(/[\r\n]+/g, ' ');
const fold75 = l => { const out = []; let cur = '', n = 0; for (const c of l) { const b = Buffer.byteLength(c); if (n + b > 74) { out.push(cur); cur = ' '; n = 1; } cur += c; n += b; } return [...out, cur].join('\r\n'); };
const cal = (title, host, events) => ['BEGIN:VCALENDAR', 'VERSION:2.0', `PRODID:-//JOFA//${title}//EN`, 'CALSCALE:GREGORIAN', `X-WR-CALNAME:${esc(title)}`, ...events.flatMap(e => ['BEGIN:VEVENT', `UID:${e.id}@${host}`, `DTSTAMP:${stamp(Date.now())}`, ...(e.whole ? [`DTSTART;VALUE=DATE:${e.whole.replace(/-/g, '')}`] : [`DTSTART:${stamp(e.at)}`, `DTEND:${stamp(e.end)}`]), ...(e.rule ? [`RRULE:${e.rule}`] : []), ...(e.skip?.length ? e.skip.map(x => `EXDATE:${x}`) : []), `SUMMARY:${esc(e.title)}`, `LOCATION:${esc(e.place)}`, 'END:VEVENT']), 'END:VCALENDAR', ''].map(fold75).join('\r\n');
export const eventCalendar = (team, host, now = new Date()) => cal('JOFA events', host, all(`SELECT id, title, day, start, finish, place FROM events WHERE visible=1 AND postponed<>1 AND day>=? AND ${REAL} ORDER BY day`, F.iso.format(now)).map(e => { const t = +at(`${e.day}T${e.start}`); return { id: `event-${e.id}`, at: t, end: e.finish ? +at(`${e.day}T${e.finish}`) : t + 72e5, title: `JOFA: ${e.title}`, place: e.place }; }).concat(votes(now).map(e => ({ id: `event-${e.id}`, whole: e.day, title: `JOFA: ${e.title}`, place: e.place }))));
export const matchCalendar = (team, host, now = new Date(), one = 0) => cal('JOFA matches', host, all(`${MATCH} ${OF} AND m.jofa IS NULL AND m.kickoff>=?2 AND (?3=0 OR m.id=?3) ORDER BY m.kickoff LIMIT 100`, team, nowKey(now), one).map(m => ({ id: `match-${m.id}`, at: +at(m.kickoff), end: +at(m.kickoff) + 72e5, title: match(m).title, place: m.venue })));
export const trainingCalendar = (team, host, now = new Date()) => { const base = new Date(F.iso.format(now) + 'T12:00:00Z'), wd = base.getUTCDay() || 7; return cal('JOFA training', host, all(`SELECT id, title, weekday, start, minutes, place FROM sessions WHERE (?1='' OR lower(title)=(SELECT lower(name) FROM teams WHERE slug=?1)) AND ${REAL}`, team).map(s => { const t = +at(`${new Date(+base + ((s.weekday - wd + 7) % 7) * 864e5).toISOString().slice(0, 10)}T${s.start}`); return { id: `training-${s.id}`, at: t, end: t + s.minutes * 6e4, rule: 'FREQ=WEEKLY', skip: all('SELECT day FROM cancels WHERE session_id=?', s.id).map(c => stamp(+at(`${c.day}T${s.start}`))), title: `${s.title} training`, place: s.place }; })); };
export const home = (now = new Date()) => ({ now: now.getTime(), next: nextTraining(now), teams: teams(), fixtures: fixtures(now), results: results(), week: week(now), news: feed(), clips: clips(), photos: photos(), events: events(now, 2) });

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
    ...all(`SELECT p.id, p.first, p.number, p.profile=1 AND p.agreed=1 AND t.slug='elites' profile, t.name, t.slug FROM players p JOIN teams t ON t.id=p.team_id WHERE p.visible=1 AND ${REAL.replace('sample', 'p.sample')}`).map(p => ({ title: p.first, sub: `Player, JOFA ${p.name}${p.number ? `, number ${p.number}` : ''}`, icon: 'kit', href: p.profile ? `/players/${playerSlug(p)}` : `/teams/${p.slug}` })),
  ]);
  add('Teams', teams().map(t => ({ title: `JOFA ${t.name}`, sub: t.ages, image: t.image, href: `/teams/${t.slug}` })));
  add('Matches', [...fixtures(now, 30), ...results(60)].map(m => ({ title: m.title, sub: m.score ? `${m.score}, ${m.date}` : `${m.long}, ${m.time}`, more: m.venue + ' ' + m.lineup.map(p => p.name).join(' '), crest: m.crest, href: `/matches/${m.slug}`, match: m.id })));
  add('Events', events(now).map(e => ({ title: e.title, sub: `${e.long}${e.time && `, ${e.time}`}`, more: `${e.kind} ${e.place} ${e.ages} ${e.about}`, icon: 'tar', href: `/events#event-${e.id}` })));
  add('Training', week(now).flatMap(d => d.sessions.map(s => ({ title: `${s.title} training`, sub: `${d.long}, ${s.time}`, more: s.place, icon: 'ca', href: '/training' }))));
  add('News', news(60).map(n => ({ title: n.title, sub: `${n.tag}, ${n.published}`, more: n.intro, image: n.image, href: `/news/${n.slug}` })));
  add('Pages', [['Fixtures', 'Every match coming up', '/fixtures'], ['Results', 'Every score, with match summaries', '/results'], ['Training days', 'The weekly timetable', '/training'], ['Join JOFA', 'Find the right team and its form', '/join'], ['Coaches & staff', 'Coaches and management', '/meet-the-team'], ['Player profiles', 'Meet some of our players', '/players'], ['Photos', 'Matches, training and events', '/photos'], ['Videos', 'Clips from the academy', '/videos'], ['Partners', 'Sponsors and how to help', '/partners'], ['Events', 'Trials, JOFA Day, camps and more', '/events'], ['Common questions', 'Ages, cost and what to bring', '/join#questions'], ['Keeping players safe', 'How JOFA looks after children', '/safety'], ['Our story', 'How it began, where we are now and next steps', '/about'], ['Volunteer', 'Coach, scout or medical help', '/volunteer'], ['Contact', 'Phone, email and message', '/contact'], ['Privacy policy', 'How we look after your details', '/privacy']].map(([title, sub, href]) => ({ title, sub, href, icon: 'arr' })));
  add('Photos', photos().map(p => ({ title: p.alt, sub: 'Photo', image: p.file, href: '/photos' })));
  return out;
}
