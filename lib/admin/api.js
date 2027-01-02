// The admin's front door. Every request is checked here, on the server: where it came from,
// who sent it, and whether that person may do it. The buttons on the page are only a convenience.
import * as Pic from './pics.js';
import crypto from 'node:crypto';
import { db, tx, media, adminPath, previewDoor, linkNote } from '#platform';
import { cssOf, fileOf } from '../assets.js';
import { HTTPS, SAMPLES, SITE_URL, ADMIN_SITE } from '../config.js';
import { Halt } from '../halt.js';
import { headers } from '../headers.js';
import { boardOf } from '../card.js';
import { limit, ipOf, send, json, readBody, readJson, ours } from '../http.js';
import { unlock, lock } from '../box.js';
import { text } from '../text.js';
import { FORMS, TEAM_FORMS, ageOn } from '../fields.js';
import { nextPerson } from '../db.js';
import * as site from '../content.js';
import * as A from './auth.js';
import * as K from './keys.js';
import { clearNotices, train, trainIn, callOff, callOffIn, takeBreak, breakIn, KINDS, CRESTS, tags, FORM, EVENTS, PHOTOS, LINKS, noteOf, canDo, edit, save, drop, undo, log, archive, restore, wipe, freshSet, barPut, canBar, pile, label, picsIn, mayTakeBack, show, move, running, barring } from './kinds.js';
import { shirtOf } from '../shirts.js';
import { stats, glance } from './stats.js';
import { mailsFor, wording, reply, person, resetMail, welcomeMail, post } from '../mail.js';
import { SENDING } from '../send.js';
import { cleanImage } from './images.js';
import * as Q from './cards.js';
import * as R from './reports.js';
import { emailWrong } from '../valid.js';
import { COPY, WORDS, LABELS, renamed } from '../copy.js';
import * as V from './elections.js';
import * as Y from './surveys.js';
import { oldSurveys } from '../survey.js';
import * as P from '../push.js';
import * as C from './chat.js';
import { work as working, poke } from './live.js';
const all = (sql, ...a) => db.prepare(sql).all(...a).map(x => ({ ...x })), DAY = 864e5, lagos = (d = Date.now()) => new Date(+d + 36e5).toISOString();
const need = (who, p) => { if (!canDo(who, p)) throw new Halt(403, 'You do not have permission for this. Ask an owner or admin.'); };
const fresh = who => { if (!who.fresh) throw Object.assign(new Halt(403, who.code ? 'Enter a code from your phone to carry on.' : 'Enter your password to carry on.'), { need: 'code' }); };
const loginName = v => { const s = text(v, 120, 'Add an email address.').toLowerCase(); const bad = emailWrong(s); if (bad) throw new Halt(422, bad); return s; };
const permList = (v, coach) => [...new Set(Array.isArray(v) ? v.filter(p => A.mayGet({ coach }).includes(p)) : [])];
const me = s => ({ id: s.id, name: s.name, login: s.login, main: s.main, owner: s.owner, title: s.title, role: s.role, perms: s.perms, code: s.code, keys: K.list(s.id).length, csrf: s.csrf, site: ADMIN_SITE && SITE_URL, door: canDo(s, 'scan') ? Q.pageAt('/register') : '', pen: Q.pageAt('/report') });
const secretFor = (s, agent, res) => { const t = A.newTotp(), token = A.start(s.id, 'enrol', agent, lock(t, `enrol ${s.id}`)); res.setHeader('Set-Cookie', A.cookie(token, 600)); return { stage: 'enrol', secret: t, login: s.login }; };

// The last step of every sign-in: a new session, a line in the log, and a warning when the device is new.
function enter(a, req, res, backup) {
  const ua = req.headers['user-agent'], what = `${a.name} signed in, ${A.device(ua)}`, known = all("SELECT 1 FROM changes WHERE admin_id=? AND area='signin' AND what=? LIMIT 1", a.id, what).length;
  log(a, 'signin', what); if (!known && !backup) log(a, 'main', `${a.name} signed in on a new device: ${A.device(ua)}`);
  const token = A.start(a.id, 'in', ua); res.setHeader('Set-Cookie', A.cookie(token)); return { stage: 'in', backup, ...me(A.session({ headers: { cookie: `${A.COOKIE}=${token}` } })) };
}

// Steps anyone may take. Each is slowed down for repeated attempts.
const OPEN = {
  chatgot: (b, req) => { limit('chatgot:' + ipOf(req), 120, 60e3); return C.arrived(b); },
  begin: (b, req, res, s) => s ? s.stage === 'in' ? { stage: 'in', ...me(s) } : s.stage === 'enrol' ? { stage: 'enrol', secret: unlock(s.pending, `enrol ${s.id}`), login: s.login } : K.second(s.id) : { stage: A.needsSetup() ? 'setup' : 'signin' },
  async setup(b, req, res) {
    limit('setup:' + ipOf(req), 10, 600e3); if (!A.checkFirst(b.code)) throw new Halt(403, 'That setup code is not right.');
    const name = text(b.name, 60, 'Add your name.'), login = loginName(b.login), w = A.weak(b.password, `${name} ${login}`); if (w) throw new Halt(422, w);
    db.prepare('DELETE FROM admins WHERE joined=0').run(); const id = Number(db.prepare('INSERT INTO admins(name, login, main, created) VALUES(?,?,2,?)').run(name, login, new Date().toISOString()).lastInsertRowid);
    await A.setPassword(id, b.password); return secretFor({ id, login }, req.headers['user-agent'], res);
  },
  invited: (b, req) => { limit('invite:' + ipOf(req), 20, 600e3); const a = A.invited(b.token); if (!a) throw new Halt(404, 'This link has been used or has run out. Ask an owner for a new one.'); return { name: a.name, login: a.login }; },
  async accept(b, req, res) {
    limit('invite:' + ipOf(req), 20, 600e3); const a = A.invited(b.token); if (!a) throw new Halt(404, 'This link has been used or has run out. Ask an owner for a new one.');
    const w = A.weak(b.password, `${a.name} ${a.login}`); if (w) throw new Halt(422, w); await A.setPassword(a.id, b.password); if (A.twoStep(a)) return secretFor(a, req.headers['user-agent'], res); A.joined(a.id); return enter(a, req, res);
  },
  async signin(b, req, res) {
    limit('signin:' + ipOf(req), 12, 600e3); const a = A.byLogin(b.login), rest = a && A.resting(a), ok = await A.checkPassword(rest ? null : a, b.password) && !A.resting(A.person(a.id)); // locked while this was being checked
    if (!ok) { throw new Halt(401, A.wrong(b.login, a, a && A.resting(A.person(a.id)))); }
    if (!a.joined || (A.twoStep(a) && !a.totp)) return secretFor(a, req.headers['user-agent'], res); // an owner whose phone is not connected yet
    if (!A.twoStep(a)) { A.clearMiss(a.id); return enter(a, req, res); }
    res.setHeader('Set-Cookie', A.cookie(A.start(a.id, 'code', req.headers['user-agent']), 600)); return K.second(a.id);
  },
  // A forgotten password. The answer is the same whether or not the email belongs to anyone, so it cannot be used to find admins.
  forgot(b, req) {
    limit('forgot:' + ipOf(req), 5, 3600e3); const login = loginName(b.login), url = t => `${doorway()}#reset/${t}`; if (HTTPS && !SENDING) return { how: 'none' };
    let few = true; try { limit('forgotten:' + login, 3, 3600e3); } catch { few = false; } const a = few && A.byLogin(login), t = a && !A.barred(a) && A.forget(a, (x, until) => post(a.id, 'reset', until, resetMail(a, url(x)))); if (t && !SENDING) linkNote.leave(url(t)); if (t) log(a, 'main', `${a.name} asked for a new password`); return { how: SENDING ? 'mail' : 'file' };
  },
  resetting: (b, req) => { limit('reset:' + ipOf(req), 20, 600e3); const a = A.forgotten(b.token); if (!a) throw new Halt(404, 'This link has been used or has run out. Ask for a new one.'); if (A.barred(a)) throw new Halt(429, A.CLOSED); return { name: a.name, login: a.login, code: A.twoStep(a) }; },
  // The link alone is not enough for owners and admins: the code from their phone is still needed.
  async reset(b, req, res) {
    limit('reset:' + ipOf(req), 20, 600e3); const gone = 'This link has been used or has run out. Ask for a new one.', a = A.forgotten(b.token); if (!a) throw new Halt(404, gone); const w = A.weak(b.password, `${a.name} ${a.login}`); if (w) throw new Halt(422, w);
    if (A.barred(a)) throw new Halt(429, A.CLOSED);
    // The only owner may do this while locked, so their wrong codes are counted against the link instead.
    if (A.twoStep(a) && !A.second(a.id, b.code)) { if (!A.resting(a)) throw new Halt(401, A.used(A.miss(a), 'That code')); try { limit('resetcode:' + a.id, 4, 1800e3); } catch { A.unforget(a.id); throw new Halt(429, 'Too many wrong codes. Wait 30 minutes, then ask for a new link.'); } throw new Halt(401, 'That code is not right.'); }
    if (!A.unforget(a.id)) throw new Halt(404, gone); await A.setPassword(a.id, b.password); A.clearMiss(a.id); A.endAll(a.id); C.unbellOthers(a.id, ''); linkNote.done(); log(a, 'main', `${a.name} chose a new password after forgetting the old one`); return enter(a, req, res);
  },
  // The second step, and the same check when setting up a new phone.
  code(b, req, res, s) {
    limit('code:' + ipOf(req), 20, 600e3); if (!s || s.stage === 'in') throw new Halt(401, 'That took too long. Sign in again.'); const a = A.person(s.id); if (A.resting(a)) throw new Halt(429, A.CLOSED);
    let backup;
    if (s.stage === 'enrol') { const t = unlock(s.pending, `enrol ${s.id}`), step = A.totpStep(t, b.code); if (!step) { throw new Halt(401, 'That code is not right. Check the time on your phone is set automatically.'); } A.keep(s.id, t, step); backup = A.newBackup(s.id); A.needsSetup(); }
    else { const how = A.second(s.id, b.code); if (!how) throw new Halt(401, A.used(A.miss(a), 'That code')); if (how === 'backup') log(a, 'main', `${a.name} signed in with a backup code`); }
    A.clearMiss(s.id); A.end(s.key); return enter(a, req, res, backup);
  },
  // Fingerprint or Face ID. It counts as both steps: the phone itself, and the finger, face or lock that opens it.
  keyask: (b, req) => { limit('key:' + ipOf(req), 60, 600e3); return K.question('signin'); },
  // The second step with a fingerprint or face, after the right password. It only takes a key of the same person.
  twoask(b, req, res, s) { limit('key:' + ipOf(req), 60, 600e3); if (s?.stage !== 'code') throw new Halt(401, 'That took too long. Sign in again.'); return K.askSecond(s.id); },
  twokey(b, req, res, s) { limit('key:' + ipOf(req), 60, 600e3); if (s?.stage !== 'code') throw new Halt(401, 'That took too long. Sign in again.'); K.check(b, 'second', s.id); if (A.resting(A.person(s.id))) throw new Halt(429, A.CLOSED); A.clearTries(s.id); A.end(s.key); return enter(A.person(s.id), req, res); },
  keyin(b, req, res, s) {
    limit('key:' + ipOf(req), 60, 600e3); const a = A.person(K.check(b, 'signin')); if (!a?.active || !a.hash || !a.joined) throw new Halt(401, 'This account cannot sign in. Ask an owner.'); if (A.twoStep(a) && !a.totp) throw new Halt(401, 'Sign in with your password this once, to connect your phone.');
    if (A.resting(a)) throw new Halt(429, A.CLOSED); if (s) A.end(s.key); A.clearTries(a.id); return enter(a, req, res);
  },
  out: (b, req, res, s) => { if (s) { A.end(s.key); C.unbell(s.key); } res.setHeader('Set-Cookie', A.cookie('', 0)); return { stage: 'signin' }; },
};

// Lists. Each one is read only for people allowed to work on it.
const matches = () => all('SELECT m.id, t.slug team, t.name, c.name club, c.crest, c.colors, m.kickoff, m.home, m.venue, m.jofa, m.theirs, m.goals, m.best, m.summary, m.extra, m.sample, (SELECT count(*) FROM lineup WHERE match_id=m.id AND sub=0) men, m.coach FROM matches m JOIN teams t ON t.id=m.team_id JOIN clubs c ON c.id=m.club_id ORDER BY m.kickoff DESC LIMIT 400').map(m => ({ ...m, goals: JSON.parse(m.goals), colors: JSON.parse(m.colors) }));
const inside = (who, e) => { let v; try { v = unlock(e.box, `${e.kind} ${e.once}`); } catch { return { locked: true }; } if (!who.can('medical') && 'medical' in v) { delete v.medical; v._hid = true; } return v; };
const entry = (who, e) => { const v = inside(who, e); return { id: e.id, kind: e.kind, sent: e.sent, status: e.status, note: noteOf(e), name: v.name || (v.locked ? 'Cannot be opened' : ''), sub: v.business || '', values: v, age: v.dob ? ageOn(v.dob, lagos().slice(0, 10)) : null }; };
// A team's pictures for the line-up image, the one used longest ago first.
const facesOf = slug => { const t = all('SELECT id, image, face FROM teams WHERE slug=?', slug)[0], own = [...new Set([t.face, t.image])].map(file => ({ id: null, file })), at = f => all('SELECT at FROM face_uses WHERE file=?', f)[0]?.at || 0; return [...own, ...all('SELECT id, file FROM faces WHERE team_id=? ORDER BY id', t.id)].map(f => ({ ...f, at: at(f.file) })).sort((a, b) => a.at - b.at).map(({ id, file }) => ({ id, file })); };
const sponsor = () => all("SELECT logo FROM partners WHERE visible=1 AND logo<>'' ORDER BY sort LIMIT 1")[0]?.logo || '';
const bell = () => ({ pushing: P.pushOn(), quiet: P.quietOnes() }); // for the switch "Tell people on their phones"
const LISTS = {
  matches: [['fixtures', 'results', 'lineups'], () => ({ ...bell(), rows: matches(), scorers: all('SELECT p.id, t.slug team, p.first name, p.number FROM players p JOIN teams t ON t.id=p.team_id WHERE p.visible=1 ORDER BY p.first, p.number'), clubs: all('SELECT name, crest, colors FROM clubs ORDER BY name').map(c => ({ ...c, colors: JSON.parse(c.colors) })), crests: CRESTS, image: { list: site.fixtures(new Date(), 60).map(({ lineup, subs, coach, face, ...m }) => m), faces: all('SELECT slug FROM teams ORDER BY sort').flatMap(t => facesOf(t.slug).map(f => ({ team: t.slug, file: f.file }))), sponsor: sponsor() } })],
  lineup: [['lineups'], (who, b) => { const m = matches().find(x => x.id === b.id); if (!m) throw new Halt(404, 'That match is not here.'); const men = id => all('SELECT player_id id, name, shirt, x, y, sub, captain FROM lineup WHERE match_id=? ORDER BY rowid', id), last = all('SELECT m.id, m.coach FROM matches m JOIN teams t ON t.id=m.team_id WHERE t.slug=? AND m.id<>? AND EXISTS(SELECT 1 FROM lineup WHERE match_id=m.id) ORDER BY m.kickoff DESC LIMIT 1', m.team, m.id)[0]; return { match: m, men: men(m.id), last: last ? men(last.id) : [], lastCoach: last?.coach || '', coaches: [...new Set([...all('SELECT coaches FROM teams WHERE slug=?', m.team).flatMap(t => JSON.parse(t.coaches).map(c => c[0])), ...all("SELECT name FROM staff WHERE area IN ('coach','founder') ORDER BY sort, id").map(s => s.name)])], faces: facesOf(m.team), sponsor: sponsor(), look: site.oneMatch(m.id), players: all("SELECT p.id, p.first name, p.number, p.position, p.visible, p.captain, CASE WHEN p.agreed=1 THEN p.photo ELSE '' END pic FROM players p JOIN teams t ON t.id=p.team_id WHERE t.slug=? ORDER BY p.position<>'GK', p.number IS NULL, p.number, p.first", m.team).map(p => ({ ...p, shirt: shirtOf(p) })) }; }],
  training: [['training'], () => ({ rows: all('SELECT * FROM sessions ORDER BY weekday, start, title').map(s => ({ ...s, cancels: all('SELECT day, reason, span FROM cancels WHERE session_id=? AND day>=? ORDER BY day', s.id, lagos(Date.now() - 30 * DAY).slice(0, 10)) })) })],
  players: [['players'], () => ({ rows: all('SELECT p.id, t.slug team, p.first, p.last, p.number, p.position, p.captain, p.visible, p.photo, p.born, p.face, p.foot, p.tech, p.phys, p.ment, p.profile, p.agreed, p.sample FROM players p JOIN teams t ON t.id=p.team_id ORDER BY t.sort, p.number IS NULL, p.number, p.first') })],
  coaches: [['coaches'], () => ({ rows: all('SELECT id, name, role, area, bio, cutout, visible FROM staff ORDER BY sort, id'), teams: all('SELECT id, slug, name, ages, about, coaches, ground, image, face, young, old FROM teams ORDER BY sort').map(t => ({ ...t, coaches: JSON.parse(t.coaches) })) })],
  news: [['news'], () => ({ ...bell(), rows: all('SELECT id, slug, title, tag, intro, body, facts, image, image2, image3, cutout, score, published, visible, lead, bar, barred FROM news ORDER BY published DESC, id DESC LIMIT 500').map(n => ({ ...n, facts: JSON.parse(n.facts), announce: barring(n) })), tags: tags() })],
  clubs: [['fixtures'], () => ({ rows: all('SELECT c.id, c.name, c.crest, c.colors, c.sample, count(m.id) n FROM clubs c LEFT JOIN matches m ON m.club_id=c.id GROUP BY c.id ORDER BY c.name').map(c => ({ ...c, colors: JSON.parse(c.colors) })), crests: CRESTS })],
  clips: [['photos'], () => ({ rows: all('SELECT id, title, file, cover, youtube, link, visible FROM clips ORDER BY sort, id DESC').map(c => ({ ...c, on: c.youtube ? 'YouTube' : c.link ? site.placeOf(c.link) : '' })) })],
  photos: [['photos'], () => ({ rows: all('SELECT id, file, alt, wide, category, event, added FROM photos ORDER BY added DESC, sort, id DESC'), groups: [...PHOTOS, ...site.photoGroups().filter(g => !PHOTOS.some(p => p[0] === g[0]))], events: [...new Set([...all("SELECT DISTINCT event n FROM photos WHERE event<>''"), ...all('SELECT title n FROM events ORDER BY day DESC LIMIT 30')].map(x => x.n))] })],
  partners: [['partners'], () => ({ rows: all('SELECT id, name, about, logo, url, visible FROM partners ORDER BY sort') })],
  forms: [['forms'], who => ({ sending: SENDING, rows: all('SELECT * FROM entries ORDER BY sent DESC LIMIT 1000').map(e => ({ ...entry(who, e), mails: mailsFor(e.id), to: person(e.kind, inside(who, e)).to })) })],
  mails: [['forms'], () => ({ rows: wording() })],
  events: [['events'], () => ({ ...bell(), rows: all('SELECT * FROM events ORDER BY day DESC, start LIMIT 300').map(e => ({ ...e, pics: JSON.parse(e.pics), onbar: +(!!e.onbar && !site.takenOff('event' + e.id)) })), votes: site.events().filter(e => e.kind === 'Election').map(e => ({ id: +e.id.slice(4), title: e.title, long: e.long })), kinds: EVENTS })],
  faqs: [['news'], () => ({ rows: all('SELECT id, q, a, visible FROM faqs ORDER BY sort, id') })],
  notice: [['news'], who => { clearNotices(); const can = x => !who || x.keys.every(k => canBar(who, k)), now = new Date(); return { ...bell(), off: [...site.barNews(now, true), ...site.fresh(now, true), ...site.barEvents(now, true)].map(x => ({ id: x.id, text: x.text, keys: x.keys, can: can(x) })), auto: site.freshOn(), fresh: site.fresh(now).map(({ id, text, keys }) => ({ id, text, keys })), events: site.barEvents().map(e => { const vote = e.id.startsWith('eventvote'); return { id: +e.id.slice(vote ? 9 : 5), vote, text: e.text, keys: e.keys, can: can(e) }; }), onbar: all("SELECT id, title, bar, barred FROM news WHERE visible=1 AND bar<>'' ORDER BY barred DESC").filter(barring).map(n => ({ ...n, ends: new Date(n.barred + site.STORY_MS).toISOString() })), rows: all('SELECT * FROM notices ORDER BY sort, id').map(n => ({ ...n, visible: +running(n), ended: !!n.visible && !running(n), ends: running(n) && !n.until ? new Date(n.began + site.NOTICE_MS).toISOString() : '' })), links: LINKS, matches: [...site.fixtures(new Date(), 12), ...site.results(5)].map(m => ['/matches/' + m.slug, `${m.title}, ${m.score || m.short}`]), stories: site.news(12).map(n => ['/news/' + n.slug, n.title]) }; }],
  // Staff see today's register only. Past days are for owners and admins.
  register: [['register'], who => ({ rows: all('SELECT r.id, t.slug team, r.day, r.present FROM register r JOIN teams t ON t.id=r.team_id WHERE r.day>=? ORDER BY r.day DESC, t.sort', lagos(who.main ? Date.now() - 90 * DAY : Date.now()).slice(0, 10)).map(r => ({ ...r, present: JSON.parse(r.present) })), players: all('SELECT p.id, t.slug team, p.first, p.last, p.number FROM players p JOIN teams t ON t.id=p.team_id ORDER BY p.first, p.last') })],
  details: [['main'], () => { const { id, phone, phone2, whatsapp, email, address, socials } = all('SELECT * FROM details WHERE id=1')[0]; return { row: { id, phone, phone2, whatsapp, email, address, socials: JSON.parse(socials) } }; }],
  copy: [['main'], () => ({ rows: all('SELECT id, page, words FROM copy').map(c => ({ ...c, words: JSON.parse(c.words) })), base: renamed(site.teams()) })],
  people: [['main'], () => ({ rows: all('SELECT id, name, login, main, coach, title, perms, active, joined ready, totp IS NOT NULL two, invite IS NOT NULL AND invite_until>? waiting, locked>? shut FROM admins ORDER BY main DESC, coach DESC, name', Date.now(), Date.now()).map(a => ({ ...a, role: A.roleOf(a), perms: a.main ? [] : A.permsOf(a) })) })],
  log: [['main'], () => ({ rows: all('SELECT id, at, who, area, what, undone, tbl<>\'\' AND (before IS NOT NULL OR after IS NOT NULL) can FROM changes ORDER BY id DESC LIMIT 300') })],
  push: [['main'], () => ({ ...P.pushPage(), links: LINKS, matches: [...site.fixtures(new Date(), 12), ...site.results(5)].map(m => ['/matches/' + m.slug, `${m.title}, ${m.score || m.short}`, m.title, m.score ? `Full time: ${m.score}` : [`${m.long}, ${m.time}`, m.venue].filter(Boolean).join('\n')]), stories: site.news(12).map(n => ['/news/' + n.slug, n.title]), events: site.events(new Date(), 12).map(e => ['/events#event-' + e.id, `${e.title}, ${e.day} ${e.mon}`, e.title, [`${e.long}${e.time ? `, ${e.time}` : ''}`, e.place].filter(Boolean).join('\n')]) })],
};
// A page to show while its words are being changed, and the part to scroll to.
function pageOf(p, at) {
  const teams = site.teams(), find = COPY[p][2][Number.isInteger(at) ? at : 0]?.[1] || '', m = p === 'match' && [...site.resultsPage().results, ...site.fixturesPage().fixtures][0], base = { teams }, V = (name, path, data) => ({ name, path, data });
  const view = { head: () => V('fixtures', '/fixtures', site.fixturesPage()), foot: () => V('fixtures', '/fixtures', site.fixturesPage()), home: () => ({ name: 'home', data: site.home() }), fixtures: () => V('fixtures', '/fixtures', site.fixturesPage()), results: () => V('results', '/results', site.resultsPage()), match: () => m && V('match', '/matches/' + m.slug, site.matchPage(m.id)), training: () => V('training', '/training', site.trainingPage()), events: () => V('events', '/events', site.eventsPage()), team: () => V('team', '/teams/' + teams[0].slug, site.teamPage(teams[0].slug)), join: () => V('join', '/join', site.joinPage()), people: () => V('people', '/meet-the-team', { teams, staff: site.staff() }), news: () => V('news', '/news', site.newsPage()), partners: () => V('partners', '/partners', { teams, partners: site.partners() }), about: () => V('about', '/about', { ...site.aboutPage(), photos: site.photos().slice(0, 5) }), photos: () => V('photos', '/photos', site.galleryPage()), videos: () => V('videos', '/videos', { teams, clips: site.clips() }), players: () => V('players', '/players', site.playersPage()), volunteer: () => V('volunteer', '/volunteer', base), contact: () => V('contact', '/contact', base), safety: () => V('safety', '/safety', base), privacy: () => V('privacy', '/privacy', base), forms: () => V('contact', '/contact', base), missing: () => ({ name: 'missing', title: '', data: base }) }[p]();
  const part = COPY[p][2][Number.isInteger(at) ? at : 0]?.[0] || ''; return view ? [view, p === 'head' && !part.startsWith('Bar') ? '' : find, part.startsWith('On Google') ? 'Visitors see these words in search results and when a link is shared, not on the page.' : part.startsWith('Under') ? 'These show when someone opens the menu.' : ''] : [];
}
const seen = who => all(`SELECT id, at, admin_id, who, what, area, before IS NOT NULL OR after IS NOT NULL can, after IS NULL AND before IS NOT NULL gone, before IS NULL AND after IS NOT NULL made FROM changes WHERE undone=0 AND tbl<>'' ORDER BY id DESC LIMIT 200`).filter(c => canDo(who, c.area)).map(({ admin_id, made, ...c }) => ({ ...c, can: +(!!c.can && !(c.gone && !who.main) && !(made && !mayTakeBack(who, { admin_id, at: c.at }))) }));
const used = p => all('SELECT 1 FROM photos WHERE file=?1 UNION SELECT 1 FROM news WHERE image=?1 OR cutout=?1 OR image2=?1 OR image3=?1 UNION SELECT 1 FROM players WHERE photo=?1 OR face=?1 UNION SELECT 1 FROM staff WHERE cutout=?1 OR image=?1 UNION SELECT 1 FROM partners WHERE logo=?1 UNION SELECT 1 FROM faces WHERE file=?1 UNION SELECT 1 FROM clubs WHERE crest=?1 UNION SELECT 1 FROM clips WHERE cover=?1 UNION SELECT 1 FROM teams WHERE image=?1 OR face=?1 UNION SELECT 1 FROM events WHERE image=?1 OR instr(pics,?1) UNION SELECT 1 FROM archive WHERE instr(data,?1) UNION SELECT 1 FROM changes WHERE instr(before,?1) OR instr(after,?1) LIMIT 1', p).length > 0;
// Erases pictures that nothing on the website, in the archive or in the bin uses any more.
async function erase(names) { for (const n of names) if (!used('/media/' + n)) { await media.drop(n); db.prepare('DELETE FROM uploads WHERE name=?').run(n); } }
let swept = 0;
async function sweep() { // once an hour: forget what is older than 30 days, and pictures nothing uses
  if (Date.now() - swept < 36e5) return; swept = Date.now(); const old = new Date(Date.now() - 30 * DAY).toISOString();
  db.prepare("UPDATE changes SET before=NULL, after=NULL WHERE at<? AND (before IS NOT NULL OR after IS NOT NULL)").run(old); db.prepare('DELETE FROM register WHERE day<?').run(lagos(Date.now() - 365 * DAY).slice(0, 10)); C.old(); Q.old(lagos(Date.now() - 365 * DAY).slice(0, 10)); oldSurveys(lagos(Date.now() - 365 * DAY).slice(0, 10)); db.prepare("DELETE FROM changes WHERE area='signin' AND at<?").run(new Date(Date.now() - 365 * DAY).toISOString());
  await erase(all('SELECT name FROM uploads WHERE at<?', old).map(u => u.name));
}
// A form's name is kept locked, so it is opened only to show it to someone allowed to read forms.
const formOf = (who, e) => { const box = typeof e.box === 'string' ? Buffer.from(e.box, 'base64') : e.box, x = entry(who, { ...e, box }); return { name: x.name, sub: KINDS.entry.name(e).replace(/^A /, ''), day: e.sent.slice(0, 10) }; };
const newForms = who => who.can('forms') ? all("SELECT count(*) n FROM entries WHERE status='new'")[0].n : 0;
// Where each kind of change leads in the admin.
const WHERE = { matches: r => `matches/edit/${r}`, clubs: r => `matches/clubs/${r}`, sessions: r => `training/${r}`, register: r => `attendance/${r}`, events: r => `events/${r}`, players: r => `players/${r}`, staff: r => `coaches/${r}`, teams: r => `teams/${r}`, news: r => `news/${r}`, photos: r => `photos/${r}`, clips: r => `photos/videos/${r}`, partners: r => `info/partners/${r}`, faqs: r => `info/questions/${r}`, notices: r => `announcements/${r}`, details: () => 'info/details', entries: r => `forms/${r}`, words: () => 'forms/replies', copy: r => `info/texts/${all('SELECT page FROM copy WHERE id=?', r)[0]?.page || ''}` };
const PLACE = { fixtures: 'matches', results: 'matches', lineups: 'lineups', training: 'training', register: 'attendance', events: 'events', players: 'players', coaches: 'coaches', news: 'news', photos: 'photos', partners: 'info/partners', forms: 'forms', main: 'settings/log' };
function news(who) {
  const since = new Date(Date.now() - 30 * DAY).toISOString(), done = all("SELECT at, admin_id, who, area, what, tbl, row_id, after IS NULL gone FROM changes WHERE at>? AND undone=0 AND area<>'signin' ORDER BY id DESC LIMIT 200", since).filter(c => canDo(who, c.area)).map(c => ({ title: c.what, sub: c.admin_id === who.id ? 'You' : c.who, mine: c.admin_id === who.id, at: c.at, icon: c.area, go: c.area === 'lineups' && c.row_id ? `lineups/${c.row_id}` : c.area === 'results' && c.row_id ? `matches/score/${c.row_id}` : !c.gone && WHERE[c.tbl]?.(c.row_id) || PLACE[c.area] || 'home' }));
  const forms = who.can('forms') ? all("SELECT id, kind, sent FROM entries WHERE sent>? AND status='new' ORDER BY sent DESC LIMIT 60", since).map(e => ({ title: `New ${KINDS.entry.name(e).replace(/^A /, '')}`, sub: 'Sent through the website', at: e.sent, icon: 'forms', go: `forms/${e.id}` })) : [];
  return [...done, ...forms].sort((a, b) => a.at < b.at ? 1 : -1).slice(0, 40);
}
// The Updates part of the chat: what went on the website and what admins changed there. Staff see the website's own changes only. Forms, medical notes,
// attendance and accounts never show here, whoever is looking.
const SEEN_BY_ALL = ['fixtures', 'results', 'training', 'events', 'news', 'photos'], SITE_AREAS = [...SEEN_BY_ALL, 'lineups', 'players', 'coaches', 'partners', 'main'], areasFor = who => who.main ? SITE_AREAS : SEEN_BY_ALL;
const marks = l => l.map(() => '?').join(','), changed = (who, more = '', ...a) => { const l = areasFor(who); return all(`SELECT id, at, admin_id, who, area, what, tbl, row_id, before IS NULL made, after IS NULL gone, json_extract(before, '$.visible') was, json_extract(after, '$.visible') now FROM changes WHERE undone=0 AND tbl<>'' AND tbl NOT IN ('entries', 'register') AND (before IS NOT NULL OR after IS NOT NULL) AND area IN (${marks(l)}) AND at>? ${more} ORDER BY id DESC LIMIT 150`, ...l, new Date(Date.now() - 14 * DAY).toISOString(), ...a); };
const freshNews = who => { const a = all('SELECT chat_news, created FROM admins WHERE id=?', who.id)[0]; return { news: changed(who, 'AND admin_id IS NOT ? AND id>? AND at>?', who.id, a.chat_news, a.created).length, newsTop: all('SELECT max(id) n FROM changes')[0].n ?? 0 }; };
const placeOf = (who, c) => { const to = c.area === 'lineups' && c.row_id ? `lineups/${c.row_id}` : c.area === 'results' && c.row_id ? `matches/score/${c.row_id}` : !c.gone && WHERE[c.tbl]?.(c.row_id) || PLACE[c.area]; return canDo(who, c.area) ? to : ''; };
const updates = who => ({ rows: changed(who).map(c => ({ id: c.id, at: c.at, what: c.what, who: c.admin_id === who.id ? 'You' : c.who, icon: c.area, is: c.gone ? 'gone' : c.now === 0 ? 'hidden' : c.made || c.was === 0 ? 'live' : 'changed', go: placeOf(who, c) })) });
// What someone is busy with, from the page they have open. Only pages that change the website count, so nobody learns who is reading a form.
const DOING = [[/^news\/new/, 'news', 'writing a news story'], [/^news\/\d/, 'news', 'changing a news story'], [/^matches\/score\/\d/, 'results', 'adding a score'], [/^matches\/(new|edit)/, 'fixtures', 'working on a match'], [/^lineups\/\d/, 'lineups', 'picking a line-up'], [/^training\/(new|\d)/, 'training', 'changing training days'], [/^events\/(new|\d)/, 'events', 'working on an event'], [/^announcements\/(new|\d)/, 'news', 'writing an announcement'], [/^photos\/(new|add|\d|videos\/)/, 'photos', 'working on the gallery'], [/^players\/(new|\d)/, 'players', 'changing a player'], [/^teams\/\d/, 'coaches', 'changing a team'], [/^coaches\/(new|\d)/, 'coaches', 'changing the coaches'], [/^info\/(texts|details)\/?./, 'main', 'changing the website\u2019s words']];
const doing = (who, at) => typeof at === 'string' && DOING.find(([r, area]) => r.test(at) && canDo(who, area))?.[2] || '', areaOf = d => DOING.find(x => x[2] === d)?.[1];
const beside = who => () => { const names = new Map(all('SELECT id, name FROM admins').map(a => [a.id, a.name])), l = working().filter(w => w.id !== who.id && names.has(w.id) && areasFor(who).includes(areaOf(w.doing))); return { ...freshNews(who), doing: l.filter((w, i) => l.findIndex(x => x.id === w.id && x.doing === w.doing) === i).map(w => ({ id: w.id, name: names.get(w.id), doing: w.doing, since: w.since })) }; };
const JOB = { lineups: 'line-ups', fixtures: 'fixtures', results: 'results', training: 'training days', scan: 'scanning cards', register: 'the training register', events: 'events', news: 'news and announcements', photos: 'photos and videos' };
// A new person's private link, and the email that carries it. There is no password in it.
// Where a private admin link starts. A preview needs its key in front, or its gate turns new people away.
const doorway = () => (!HTTPS && previewDoor()) || `${ADMIN_SITE || SITE_URL}${adminPath()}`;
const linkFor = (who, id) => { const token = A.invite(id), a = A.person(id), m = welcomeMail(a, who.name, JSON.parse(a.perms).map(p => JOB[p]).filter(Boolean), `${doorway()}#welcome/${token}`); post(id, 'welcome', a.invite_until, m); return { token, door: !HTTPS && previewDoor(), sent: SENDING, mail: { subject: m.subject, text: m.text } }; };
const lastOwner = id => { if (!all('SELECT 1 FROM admins WHERE main=2 AND active=1 AND joined=1 AND totp IS NOT NULL AND id<>?', id).length) throw new Halt(409, 'Keep at least one owner who can sign in.'); };
const levelOf = v => { const l = { staff: [0, 0], coach: [0, 1], admin: [1, 0], owner: [2, 0] }; if (!Object.hasOwn(l, v ??= 'staff')) throw new Halt(422, 'Choose owner, admin, coach or staff.'); return l[v]; }, titleOf = (v, level) => { const t = v ? text(v, 40, 'Keep the tag under 40 characters.') : '', w = t.toLowerCase(); if (w === level) return ''; if (['owner', 'admin', 'coach', 'staff'].includes(w)) throw new Halt(422, `A tag cannot be “${t}”. Choose that under “What are they?” instead.`); return t; }, LEVEL = a => a.coach ? 'coach' : ['staff', 'admin', 'owner'][a.main];
const target = b => { const a = Number.isSafeInteger(b.id) && A.person(b.id); if (!a) throw new Halt(404, 'That person is not here.'); return a; };

// Spreadsheet cells. One that starts like a formula is made plain text.
const cell = v => { let s = v === true ? 'Yes' : v === false ? 'No' : String(v ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return `"${s.replaceAll('"', '""')}"`; };
const IN = {
  // The team chat. "chatwait" is the one that stays open until there is something new.
  chat: (who, b) => C.state(who, b, beside(who)), chatwait: (who, b) => C.wait(who, b, beside(who), doing(who, b.at)), chatold: (who, b) => C.older(who, b), chatsend: (who, b) => C.send(who, b), chatplay: (who, b) => C.play(who, b), chatseen: (who, b) => C.seen(who, b), chatvote: (who, b) => C.vote(who, b), chatdone: (who, b) => C.done(who, b), chatpin: (who, b) => C.pin(who, b), chatdrop: (who, b) => C.drop(who, b), chatthings: () => C.things(), chatroom: who => { need(who, 'main'); return C.room(); }, chatbell: (who, b) => C.bell(who, b),
  chatnews(who, b) { const r = updates(who); if (b.seen === true) { db.prepare('UPDATE admins SET chat_news=max(chat_news, coalesce((SELECT max(id) FROM changes), 0)) WHERE id=?').run(who.id); } return r; },
  async home(who) {
    await sweep(); const now = lagos().slice(0, 16), out = [];
    if (who.can('results')) for (const m of matches().filter(m => m.jofa === null && m.kickoff < now && (SAMPLES || !m.sample)).slice(0, 5)) out.push({ title: `${m.name} v ${m.club}`, sub: 'The match has started or finished. No score yet.', button: 'Add score', go: `matches/score/${m.id}`, y: 1 });
    const n = newForms(who); if (n) out.push({ title: `${n} new form${n > 1 ? 's' : ''}`, sub: 'Sent through the website', button: 'Read', go: 'forms' });
    if (who.can('lineups')) for (const m of matches().filter(m => m.jofa === null && m.kickoff >= now && m.kickoff < lagos(Date.now() + 7 * DAY) && !m.men).slice(0, 3)) out.push({ title: `${m.name} v ${m.club}`, sub: 'This week. No line-up yet.', button: 'Pick line-up', go: `lineups/${m.id}` });
    if (who.can('training')) for (const s of all("SELECT * FROM sessions WHERE place=''").slice(0, 3)) out.push({ title: `${s.title} training`, sub: 'No place set', button: 'Set place', go: `training/${s.id}` });
    if (who.main) { const old = all('SELECT count(*) n FROM entries WHERE sent<?', new Date(Date.now() - 365 * DAY).toISOString())[0].n; if (old) out.push({ title: `${old} form${old > 1 ? 's are' : ' is'} over a year old`, sub: 'Archive or delete the ones JOFA no longer needs', button: 'Look', go: 'archive/add/entry' }); }
    if (who.main) for (const a of all('SELECT name, main FROM admins WHERE active=1 AND locked>? AND id<>? ORDER BY name LIMIT 3', Date.now(), who.id)) out.push({ title: `${a.name}'s account is locked`, sub: `Five wrong tries. ${who.owner || !a.main ? 'Check it was them, then unlock it.' : 'An owner can unlock it.'}`, button: 'Admins', go: 'settings/people' });
    if (who.main) for (const c of all("SELECT what, at FROM changes WHERE area='main' AND (what LIKE '%new device%' OR what LIKE '%backup code%' OR what LIKE '%after forgetting%' OR what LIKE '%turned off two-factor%') AND at>? ORDER BY id DESC LIMIT 3", new Date(Date.now() - 2 * DAY).toISOString())) out.push({ title: c.what, sub: who.owner ? 'If this was not them, open Settings and give them a new link.' : 'If this was not them, tell an owner.', button: 'Admins', go: 'settings/people' });
    if (who.main && !who.code) out.push({ title: 'Turn on two-factor authentication', sub: 'You can see families’ private details. A code from your phone keeps others out, even if they learn your password.', button: 'Turn it on', go: 'settings/account' });
    return { attention: out, recent: seen(who).slice(0, 6), forms: n, ...glance(who.main) };
  },
  stats(who, b) { if (!who.main) throw new Halt(403, 'You do not have permission for this. Ask an owner or admin.'); return stats(typeof b.team === 'string' ? b.team : '', /^\d{4}$/.test(b.year) ? b.year : ''); },
  list(who, b) { const l = Object.hasOwn(LISTS, b.of) && LISTS[b.of]; if (!l) throw new Halt(404, 'That is not here.'); if (!l[0].some(p => canDo(who, p))) need(who, l[0][0]); return { ...l[1](who, b), forms: newForms(who), teamList: all('SELECT slug, name FROM teams ORDER BY sort') }; },
  show: (who, b) => show(who, b.kind, b.id, b.on), move: (who, b) => move(who, b.kind, b.id, b.up),
  // An email written by hand to someone who sent a form. It is kept locked with the form and sent a moment later.
  reply(who, b) {
    need(who, 'forms'); limit('reply:' + who.id, 60, 3600e3); const e = Number.isSafeInteger(b.id) && all('SELECT * FROM entries WHERE id=?', b.id)[0]; if (!e) throw new Halt(404, 'That form is no longer here.');
    const v = inside(who, e); if (!person(e.kind, v).to) throw new Halt(422, 'This form has no email address. Call them instead.'); const subject = text(b.subject, 120, 'Write a subject, under 120 characters.'), body = typeof b.body === 'string' ? b.body.normalize('NFC').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, ' ').trim() : ''; if (!body || body.length > 3000) throw new Halt(422, 'Write your reply, under 3,000 characters.');
    reply(e, v, subject, body, who.name); log(who, 'forms', `Reply written to ${KINDS.entry.name(e).toLowerCase()}`); return { ok: true };
  },
  unsend(who, b) { need(who, 'forms'); if (!Number.isSafeInteger(b.id) || !db.prepare("DELETE FROM mails WHERE id=? AND kind='reply' AND status='waiting'").run(b.id).changes) throw new Halt(404, 'That email is no longer waiting.'); log(who, 'forms', 'A waiting reply was deleted'); return { ok: true }; },
  // The bell: what changed in the areas this person works on, and forms nobody has read. Their own changes show but never count as new.
  bell(who) { const at = all('SELECT seen, created FROM admins WHERE id=?', who.id)[0], since = at.seen || Date.parse(at.created), rows = news(who).map(n => ({ ...n, fresh: !n.mine && Date.parse(n.at) > since })); return { rows, n: rows.filter(r => r.fresh).length }; },
  belled(who) { db.prepare('UPDATE admins SET seen=? WHERE id=?').run(Date.now(), who.id); return { ok: true }; },
  save: (who, b) => save(who, b.kind, b.id ?? null, b.values), train: (who, b) => train(who, b), calloff: (who, b) => callOff(who, b), break: (who, b) => takeBreak(who, b), drop: (who, b) => drop(who, b.kind, b.id), undo: (who, b) => undo(who, b.id),
  used(who, b) { need(who, 'lineups'); const t = all('SELECT slug FROM teams WHERE slug=?', String(b.team))[0], f = t && facesOf(t.slug).find(x => x.file === b.file); if (!f) throw new Halt(404, 'That picture is not here.'); db.prepare('INSERT INTO face_uses VALUES(?,?) ON CONFLICT(file) DO UPDATE SET at=excluded.at').run(f.file, Date.now()); return { ok: true }; },
  // Archive: owners and admins put things away and bring them back. Only owners delete for good, with a recent phone code.
  archive: (who, b) => archive(who, b.kind, b.ids), restore: (who, b) => restore(who, b.ids),
  attic: who => { need(who, 'main'); return { rows: all('SELECT id, at, who, kind, name, sub, day, CASE kind WHEN \'entry\' THEN data END data FROM archive ORDER BY id DESC').map(({ data, ...a }) => data ? { ...a, ...formOf(who, JSON.parse(data)) } : a) }; },
  pile: (who, b) => ({ rows: pile(who, b.kind).map(r => ({ id: r.id, ...(b.kind === 'entry' ? formOf(who, r) : label(b.kind, r)) })) }),
  async wipe(who, b) { need(who, 'owner'); fresh(who); await erase(wipe(who, b.ids)); return { ok: true }; },
  bin: who => { need(who, 'main'); return { rows: all("SELECT id, at, who, what FROM changes WHERE undone=0 AND tbl<>'' AND after IS NULL AND before IS NOT NULL ORDER BY id DESC") }; },
  async forget(who, b) { need(who, 'owner'); fresh(who); const gone = Number.isSafeInteger(b.id) && all('SELECT tbl, row_id FROM changes WHERE id=? AND after IS NULL AND before IS NOT NULL', b.id)[0], pics = gone ? picsIn(gone.tbl, gone.row_id) : []; const n = Number.isSafeInteger(b.id) && db.prepare("UPDATE changes SET before=NULL WHERE id=? AND after IS NULL").run(b.id).changes; if (!n) throw new Halt(404, 'That is not here.'); const c = all('SELECT tbl, row_id FROM changes WHERE id=?', b.id)[0]; db.prepare('UPDATE changes SET before=NULL, after=NULL WHERE tbl=? AND row_id=?').run(c.tbl, c.row_id); log(who, 'main', 'Something in the bin was deleted for good'); await erase(pics); return { ok: true }; },
  // Shows the real page with the change in place, then takes the change back. Nothing is kept.
  preview(who, b) {
    limit('preview:' + who.id, 240, 60e3); let view, find, note = ''; const back = new Error('back');
    try { tx(() => {
      const { id } = b.kind === 'session' ? trainIn(who, b.values, true) : b.kind === 'break' ? breakIn(who, b.values, true) : b.kind === 'cancel' && Array.isArray(b.values?.ids) ? callOffIn(who, b.values, true) : edit(who, b.kind, b.id ?? null, { ...b.values, ...(['story', 'player', 'staff', 'partner', 'event', 'faq', 'notice', 'clip'].includes(b.kind) ? { visible: true } : {}) }, true), g = (sql) => all(sql, id)[0];
      if (b.kind === 'score') { const d = site.matchPage(id); view = { name: 'match', path: '/matches/' + d.match.slug, data: d }; find = '.ph1'; }
      if (b.kind === 'match') { const m = g('SELECT * FROM matches WHERE id=?'); view = { name: 'fixture', data: { m: site.oneMatch(id) } }; if (m.jofa === null && m.kickoff < lagos().slice(0, 16)) note = 'This date has passed, so the match shows once you add the score.'; }
      if (b.kind === 'club') { const f = site.fixturesPage(), r = site.resultsPage(), c = g('SELECT name FROM clubs WHERE id=?').name, m = [...f.fixtures, ...r.results].find(x => x.club === c); view = m?.score ? { name: 'results', path: '/results', data: r } : { name: 'fixtures', path: '/fixtures', data: f }; find = m ? `[data-m="${m.id}"]` : ''; if (!m) note = 'This club has no match yet. The badge shows here once you add one.'; }
      if (b.kind === 'clip') { const d = { teams: site.teams(), clips: site.clips() }; d.clips.sort((x, y) => (y.id === id) - (x.id === id)); view = { name: 'videos', path: '/videos', data: d }; find = '#watch'; }
      if (b.kind === 'lineup') view = { name: 'lineup', data: { m: site.oneMatch(id) } };
      if (['session', 'cancel', 'break'].includes(b.kind)) { view = { name: 'training', path: '/training', data: site.trainingPage() }; find = '#week'; if (b.kind !== 'session' && !b.values.back) note = 'The timetable shows this week. Later weeks change by themselves.'; }
      if (b.kind === 'player') { const p = b.values.profile && b.values.agreed && site.playerPage('x-' + id), s = g('SELECT t.slug FROM players p JOIN teams t ON t.id=p.team_id WHERE p.id=?').slug; if (p) { view = { name: 'player', path: '/players/' + p.player.slug, data: p }; find = '.pp-c'; } else { view = { name: 'team', path: '/teams/' + s, data: site.teamPage(s) }; find = '#squad'; } if (!b.values.visible) note = 'Hidden: this player will not show until you turn on "Show on the website".'; }
      if (b.kind === 'staff') { const a = g('SELECT area FROM staff WHERE id=?').area; view = { name: 'people', path: '/meet-the-team', data: { teams: site.teams(), staff: site.staff() } }; find = { founder: '.own', coach: '#coaches', management: '.mg' }[a]; }
      if (b.kind === 'team') { const s = g('SELECT slug FROM teams WHERE id=?').slug; view = { name: 'team', path: '/teams/' + s, data: site.teamPage(s) }; find = '.ph1'; }
      if (b.kind === 'story') { const s = g('SELECT slug FROM news WHERE id=?').slug; view = { name: 'story', path: '/news/' + s, data: site.story(s) }; find = '.arh'; }
      if (b.kind === 'photo') { view = { name: 'photos', path: '/photos', data: site.galleryPage() }; find = '.wall2'; }
      if (b.kind === 'partner') { view = { name: 'partners', path: '/partners', data: { teams: site.teams(), partners: site.partners() } }; find = '.ptl'; }
      if (b.kind === 'event') { view = { name: 'events', path: '/events', data: site.eventsPage() }; find = `[data-e="${id}"]`; if (g('SELECT day FROM events WHERE id=?').day < lagos().slice(0, 10)) note = 'This date has passed, so visitors no longer see it.'; }
      if (b.kind === 'faq') { view = { name: 'join', path: '/join', data: site.joinPage() }; find = '#questions'; }
      if (b.kind === 'notice') { db.prepare('UPDATE notices SET visible=0 WHERE id<>?').run(id); view = { name: 'home', data: site.home() }; find = '.hero'; }
      if (b.kind === 'details') { view = { name: 'contact', path: '/contact', data: { teams: site.teams() } }; find = JSON.stringify(b.values.socials) === b.was ? '.cts' : 'footer .so'; }
      if (b.kind === 'copy') [view, find, note] = pageOf(g('SELECT page FROM copy WHERE id=?').page, b.at);
      if (view) view.site = site.details(); throw back;
    }); } catch (e) { if (e !== back) throw e; } if (!view) throw new Halt(404, 'There is no preview for this.'); return { view, find, note };
  },
  search(who, b) {
    limit('asearch:' + who.id, 120, 60e3); const q = String(b.q || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').trim().slice(0, 60); if (q.length < 2) return { rows: [] };
    const words = q.split(/\s+/), hit = s => { const t = String(s).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, ''); return words.every(w => t.includes(w)); }, out = [], add = (type, rows, f) => { let n = 0; for (const r of rows) { const [title, sub, go, more = ''] = f(r); if (n < 6 && hit(`${type} ${title} ${sub} ${more}`)) { out.push({ type, title, sub, go }); n++; } } };
    if (['fixtures', 'results', 'lineups'].some(p => who.can(p))) add('Match', matches(), m => [`${m.name} v ${m.club}`, `${m.kickoff.slice(0, 10)}${m.jofa === null ? '' : `, ${m.jofa} – ${m.theirs}`}`, who.can('fixtures') ? `matches/edit/${m.id}` : who.can('results') ? `matches/score/${m.id}` : `lineups/${m.id}`, m.venue]);
    if (who.can('training')) add('Training', LISTS.training[1]().rows, s => [`${s.title} training`, `${['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][s.weekday]}, ${s.start}`, `training/${s.id}`, s.place]);
    if (who.can('players')) add('Player', LISTS.players[1]().rows, p => [`${p.first} ${p.last}`.trim(), `${FORM(p.team)}${p.number ? `, number ${p.number}` : ''}`, `players/${p.id}`]);
    if (who.can('coaches')) add('Team', LISTS.coaches[1]().teams, t => [`JOFA ${t.name}`, t.ages, `teams/${t.id}`, t.about]);
    if (who.can('coaches')) add('Coach or staff', LISTS.coaches[1]().rows, s => [s.name, s.role, `coaches/${s.id}`]);
    if (who.can('news')) add('Story', LISTS.news[1]().rows, n => [n.title, `${n.tag}, ${n.published}`, `news/${n.id}`, n.intro]);
    if (who.can('fixtures')) add('Club', LISTS.clubs[1]().rows, c => [c.name, c.n === 1 ? '1 match' : `${c.n} matches`, `matches/clubs/${c.id}`]);
    if (who.can('photos')) add('Video', LISTS.clips[1]().rows, c => [c.title, 'Video', `photos/videos/${c.id}`]);
    if (who.can('photos')) add('Photo', LISTS.photos[1]().rows, p => [p.alt, 'Photo', `photos/${p.id}`]);
    if (who.can('events')) add('Event', LISTS.events[1]().rows, e => [e.title, `${e.kind}, ${e.day}`, `events/${e.id}`, e.place]);
    if (who.can('news')) add('Question', LISTS.faqs[1]().rows, f => [f.q, 'Common question', `info/questions/${f.id}`, f.a]);
    if (who.can('news')) add('Announcement', LISTS.notice[1]().rows, n => [n.text, n.visible ? 'On the website' : 'Hidden', `announcements/${n.id}`]);
    if (who.can('partners')) add('Partner', LISTS.partners[1]().rows, p => [p.name, 'Partner', `info/partners/${p.id}`]);
    if (who.can('forms')) add('Form', LISTS.forms[1](who).rows, e => [e.name, `${FORM(e.kind)} form, ${e.sent.slice(0, 10)}`, `forms/${e.id}`, e.sub]);
    if (who.main) { const own = site.words(); add('Page text', Object.entries(LABELS).filter(([k]) => typeof WORDS[k] === 'string'), ([k, l]) => { const s = own[k] ?? WORDS[k]; return [s.length > 70 ? s.slice(0, 68) + '…' : s, `${COPY[l.page][0]}, ${l.part}`, `info/texts/${l.page}/${l.i}`, `${l.label} ${s}`]; }); }
    if (who.main) add('Admin', LISTS.people[1]().rows, a => [a.name, a.role, 'settings/people', a.login]);
    return { rows: out };
  },
  // The spreadsheet. Asks for a phone code again if the last one was a while ago, and is written in the log.
  sheet(who, b) {
    need(who, 'forms'); fresh(who); const kinds = b.kind === 'teams' ? TEAM_FORMS : Object.hasOwn(FORMS, b.kind) ? [b.kind] : null; if (!kinds) throw new Halt(404, 'That form is not here.');
    const fields = new Map(); for (const k of kinds) for (const f of FORMS[k]) if (f.k !== 'medical' || who.can('medical')) fields.set(f.k, fields.get(f.k) || (f.k === 'consent' ? 'Agreed to storing' : f.k === 'photos' ? 'Photo permission' : f.label)); if (b.kind === 'teams') fields.set('name', 'Player');
    // A cell that starts like a formula is made plain text, so a spreadsheet never runs it.
    const rows = all('SELECT * FROM entries ORDER BY sent DESC').filter(e => kinds.includes(e.kind)).map(e => { const v = inside(who, e); return [FORM(e.kind), e.sent.slice(0, 10), e.status, ...[...fields.keys()].map(k => v[k]), noteOf(e)]; });
    log(who, 'main', `${who.name} downloaded ${rows.length} ${b.kind === 'teams' ? 'registration' : b.kind} form${rows.length === 1 ? '' : 's'}`); return { name: `jofa-${b.kind}-${lagos().slice(0, 10)}.csv`, n: rows.length, csv: '\ufeff' + [['Form', 'Received', 'Status', ...fields.values(), 'Note'], ...rows].map(r => r.map(cell).join(',')).join('\r\n') + '\r\n' };
  },
  // The addresses on the printed links card. They are private, so only owners and admins get them together.
  links(who) { need(who, 'main'); return { ready: HTTPS, site: SITE_URL, admin: doorway(), scan: Q.pageAt('/register'), report: Q.pageAt('/report') }; },
  // Attendance. Scanning cards is a permission of its own. Only owners and admins make cards and read who came and when.
  scan(who, b) { need(who, 'scan'); limit('scan:' + who.id, 120, 60e3); return Q.scan(who, b); },
  unscan(who, b) { need(who, 'scan'); limit('scan:' + who.id, 120, 60e3); return Q.unscan(who, b); },
  gate: () => Q.gate(), opengate: (who, b) => Q.openGate(who, b.on),
  early(who, b) { need(who, 'scan'); limit('scan:' + who.id, 120, 60e3); return Q.early(who, b); },
  names(who) { need(who, 'register'); return Q.names(); },
  cards: who => Q.people(who), makecards(who, b) { limit('cards:' + who.id, 60, 3600e3); return Q.make(who, b); },
  // The page behind a card: its PIN, pausing it, and who may collect a player and who did.
  pins(who, b) { need(who, 'main'); fresh(who); limit('pins:' + who.id, 60, 3600e3); return Q.pins(who, b); }, pagepause: (who, b) => Q.pausePage(who, b), collecton: (who, b) => Q.collectOn(who, b.on), approved: (who, b) => Q.approved(who, b.id),
  approve(who, b) { need(who, 'main'); if (!Array.isArray(b.rows)) throw new Halt(422, 'Add their names.'); return Q.approve(who, b.id, b.rows.slice(0, 7).map(r => ({ name: text(r?.name, 60, 'Give everyone a name.'), relation: r?.relation ? text(r.relation, 30, 'Keep the relationship short.') : '' }))); },
  collected(who, b) { need(who, 'scan'); limit('scan:' + who.id, 120, 60e3); return Q.collected(who, b); },
  visits: (who, b) => Q.visits(who, b), best: (who, b) => Q.best(who, b), shares: who => Q.shares(who), attendance: (who, b) => Q.report(who, b), history: (who, b) => Q.history(who, b), person: (who, b) => boardOf(who, b), roundshow: (who, b) => Q.roundSet(who, b.on), visitdrop: (who, b) => Q.remove(who, b),
  visitsheet(who, b) { need(who, 'main'); fresh(who); const { rows, ...r } = Q.sheet(who, b); return { ...r, csv: '\ufeff' + rows.map(x => x.map(cell).join(',')).join('\r\n') + '\r\n' }; },
  // Reports after training and matches, and the summaries drawn from them. Anyone signed in may send a report. Only owners and admins read everyone's.
  reports: who => R.list(who), reportsave: (who, b) => R.save(who, b), reportdrop: (who, b) => R.drop(who, b), play: (who, b) => R.play(who, b), words: (who, b) => R.words(who, b), summary: (who, b) => R.summary(who, b), sumwrite: (who, b) => R.write(who, b), aichoose(who, b) { if (b.on) fresh(who); return R.choose(who, b.on); },
  // Surveys. Only owners and admins use them, because players rate their coach.
  surveys: who => Y.list(who), survview: (who, b) => Y.view(who, b), survgone: (who, b) => Y.gone(who, b), freshset: (who, b) => freshSet(who, b.on), barput: (who, b) => barPut(who, b), survey: (who, b) => Y.read(who, b), survset: (who, b) => Y.set(who, b), survask: (who, b) => Y.form(who, b), survsave: (who, b) => Y.save(who, b), survdrop: (who, b) => Y.drop(who, b),
  // Notifications. Only owners and admins turn them on or off, or write one.
  pushset(who, b) { need(who, 'main'); const k = b.kind || ''; if (typeof b.on !== 'boolean' || (k && !P.SWITCHES.includes(k))) throw new Halt(422, 'Choose on or off.'); if (b.on !== (k ? P.pushPage().kinds[k] : P.pushOn())) tx(() => { P.pushSet(k, b.on); log(who, 'main', `${k ? `Notifications for ${P.NAMES[k]}` : 'Phone notifications'} turned ${b.on ? 'on' : 'off'}`); }); return { ok: true }; },
  pushcount(who, b) { need(who, 'main'); return { n: P.reach(P.audience(b)) }; },
  pushsend(who, b) { need(who, 'main'); if (!P.pushOn()) throw new Halt(409, 'Notifications are off. Turn them on first.'); const topic = P.audience(b); limit('pushsend:' + who.id, 10, 3600e3); return tx(() => { const r = P.tell({ title: b.title, body: b.body, url: b.url || '/', topic, by: who.name }); log(who, 'main', `Notification sent: ${String(b.title).trim().slice(0, 60)}`); return r; }); },
  pushplan(who, b) { need(who, 'main'); if (!P.pushOn()) throw new Halt(409, 'Notifications are off. Turn them on first.'); const topic = P.audience(b); limit('pushplan:' + who.id, 60, 3600e3); return tx(() => { const r = P.plan({ id: Number.isSafeInteger(b.id) ? b.id : 0, title: b.title, body: b.body, url: b.url || '/', day: b.day, time: b.time, every: b.every, times: b.times, topic, by: who.name }); log(who, 'main', `Notification ${b.id ? 'schedule changed' : 'scheduled'}: ${String(b.title).trim().slice(0, 60)}`); return r; }); },
  pushunplan(who, b) { need(who, 'main'); return tx(() => { log(who, 'main', `Scheduled notification stopped: ${P.unplan(b.id)}`); return { ok: true }; }); },
  pushstop(who, b) { need(who, 'main'); return tx(() => { log(who, 'main', `Notification removed: ${P.unsend(b.id)}`); return { ok: true }; }); },
  // Elections. Opening and closing the vote, sharing a voting device and publishing all ask who you are again.
  elections: who => V.list(who), election: (who, b) => V.read(who, b.id), elecsave: (who, b) => V.save(who, b, text), elecrace: (who, b) => V.race(who, b, text), elecstand: (who, b) => V.stand(who, b, text), elecname: (who, b) => V.answer(who, b), elecnew: (who, b) => V.relink(who, b),
  elecstage(who, b) { need(who, 'main'); if (b.to === 'open' || b.to === 'closed') fresh(who); return V.stage(who, b); }, elecdevice(who, b) { need(who, 'main'); if (!b.off) fresh(who); limit('device:' + who.id, 30, 3600e3); return V.device(who, b); },
  elecdone(who, b) { need(who, 'main'); fresh(who); return V.publish(who, b); }, elecdrop(who, b) { need(who, 'main'); fresh(who); return V.drop(who, b); },
  // Your own account
  account: who => ({ sessions: all("SELECT rowid id, agent, created, seen, token_hash=? here FROM logins WHERE admin_id=? AND stage IN ('in','door') ORDER BY seen DESC", who.key, who.id), codes: JSON.parse(A.person(who.id).backup).length, keys: K.list(who.id) }),
  keynew(who) { fresh(who); return K.options(A.person(who.id)); },
  keyadd(who, b) { fresh(who); limit('keyadd:' + who.id, 10, 600e3); K.add(A.person(who.id), b, who.agent); log(who, 'main', `${who.name} turned on biometrics: ${who.agent}`); return { ok: true }; },
  keydrop(who, b) { if (!K.forget(who.id, b.id)) throw new Halt(404, 'That is not here.'); log(who, 'main', `${who.name} removed a device from biometrics`); return { ok: true }; },
  keyproof: who => ({ ...K.question('confirm', who.id), only: K.creds(who.id) }),
  async confirm(who, b) { limit('confirm:' + who.id, 10, 600e3); if (A.resting(A.person(who.id))) throw new Halt(429, A.CLOSED); if (b.key) { K.check(obj(b.key), 'confirm', who.id); A.refresh(who.key); return { ok: true }; } const a = A.person(who.id); if (!who.code) { if (A.resting(a) || !await A.checkPassword(a, b.password)) throw new Halt(401, A.used(A.miss(a), 'That password')); A.clearMiss(who.id); A.refresh(who.key); return { ok: true }; } if (A.resting(a) || !A.second(who.id, b.code)) throw new Halt(401, A.used(A.miss(a), 'That code')); A.clearMiss(who.id); A.refresh(who.key); return { ok: true }; },
  async password(who, b) { limit('password:' + who.id, 6, 600e3); fresh(who); const a = A.person(who.id); if (!await A.checkPassword(a, b.old)) throw new Halt(401, 'Your current password is not right.'); const w = A.weak(b.password, `${a.name} ${a.login}`); if (w) throw new Halt(422, w); await A.setPassword(who.id, b.password); A.endAll(who.id, who.key); C.unbellOthers(who.id, who.key); log(who, 'main', `${who.name} changed their password`); return { ok: true }; },
  // Owners always use the phone code. For everyone else it is their own choice. Turning it on needs a code that works; turning it off needs one too.
  twostart(who) { if (who.code) throw new Halt(409, 'It is already on.'); fresh(who); const t = A.newTotp(); A.pend(who.key, lock(t, `enrol ${who.id}`)); return { secret: t, login: who.login }; },
  twoon(who, b) { limit('code:' + who.id, 20, 600e3); if (who.code) throw new Halt(409, 'It is already on.'); fresh(who); if (!who.pending) throw new Halt(409, 'Start again.'); const t = unlock(who.pending, `enrol ${who.id}`), step = A.totpStep(t, b.code); if (!step) throw new Halt(401, 'That code is not right. Check the time on your phone is set automatically.'); A.keep(who.id, t, step); A.pend(who.key, null); A.endAll(who.id, who.key); C.unbellOthers(who.id, who.key); log(who, 'main', `${who.name} turned on two-factor authentication`); return { backup: A.newBackup(who.id) }; },
  twooff(who) { if (who.owner) throw new Halt(403, 'An owner always needs the phone code.'); if (!who.code) throw new Halt(409, 'It is already off.'); fresh(who); A.twoOff(who.id); log(who, 'main', `${who.name} turned off two-factor authentication`); return { ok: true }; },
  codes(who) { if (!who.code) throw new Halt(409, 'Your account does not use phone codes.'); fresh(who); log(who, 'main', `${who.name} made new backup codes`); return { backup: A.newBackup(who.id) }; },
  others(who) { A.endAll(who.id, who.key); C.unbellOthers(who.id, who.key); return { ok: true }; },
  // People. Nobody changes their own status, and an owner stays an owner. Only owners change a person's status,
  // or remove admins. Admins may add and remove coaches and staff, change what they can do, or lock them out. Always with a recent phone code.
  invite: (who, b) => { need(who, 'main'); fresh(who); const [main, coach] = levelOf(b.level); if (!who.owner && main) throw new Halt(403, 'Only an owner can add owners and admins.'); const name = text(b.name, 60, 'Add their name.'), login = loginName(b.login), title = titleOf(b.title, LEVEL({ main, coach })), perms = permList(b.perms, coach); if (!main && !perms.length) throw new Halt(422, 'Choose at least one thing they can do.'); if (all('SELECT 1 FROM admins WHERE login=?', login).length) throw new Halt(409, 'Someone already uses that email.');
    return tx(() => { const id = Number(db.prepare('INSERT INTO admins(id, name, login, main, coach, title, perms, created, chat_from) VALUES(?,?,?,?,?,?,?,?,?)').run(nextPerson(), name, login, main, coach, title, JSON.stringify(perms), new Date().toISOString(), C.last()).lastInsertRowid); log(who, 'main', `${name} added as ${coach ? 'a coach' : ['staff', 'an admin', 'an owner'][main]}${title && `, ${title}`}`); return { id, ...linkFor(who, id) }; }); },
  allow: (who, b) => { need(who, 'main'); fresh(who); const a = target(b), [main, coach] = levelOf(b.level), active = typeof b.active === 'boolean' ? b.active : !!a.active, perms = permList(b.perms, coach); if (!who.owner && (a.main || main)) throw new Halt(403, 'Only an owner can change owners and admins.'); if (!who.owner && coach !== a.coach) throw new Halt(403, 'Only an owner can change what someone is.'); if (a.id === who.id) throw new Halt(409, 'You cannot change your own status.'); if (a.main === 2 && main !== 2) throw new Halt(409, 'An owner stays an owner.'); if (a.main === 2 && !active) lastOwner(a.id); if (active && !main && !perms.length) throw new Halt(422, 'Choose at least one thing they can do.'); const title = who.owner && b.title !== undefined ? titleOf(b.title, LEVEL({ main, coach })) : a.title;
    tx(() => { db.prepare('UPDATE admins SET main=?, coach=?, title=?, perms=?, active=? WHERE id=?').run(main, coach, title, JSON.stringify(perms), +active, a.id); if (!active || (main === 2 && !a.totp)) A.endAll(a.id); log(who, 'main', !active ? `${a.name} can no longer sign in` : main ? `${a.name} is now an ${main === 2 ? 'owner' : 'admin'}` : `${a.name}${coach !== a.coach ? ` is now ${coach ? 'a coach' : 'staff'} and` : ''} can now work on: ${perms.map(p => JOB[p]).join(', ')}`); }); return { ok: true }; },
  // The tag alone. An owner may tag anyone, themselves too: it is only a name, and gives nobody more to do.
  tag: (who, b) => { need(who, 'owner'); fresh(who); const a = target(b), title = titleOf(b.title, LEVEL(a)); tx(() => { db.prepare('UPDATE admins SET title=? WHERE id=?').run(title, a.id); log(who, 'main', title ? `${a.name} is tagged ${title}` : `${a.name} no longer has a tag`); }); return { role: A.roleOf({ ...a, title }) }; },
  // The chat from before a person was added. New people see it only when an owner or admin shows it to them, and it can be hidden again.
  chatpast: (who, b) => { need(who, 'main'); if (b.id === undefined) return { rows: C.newer(who) }; fresh(who); const a = target(b), on = b.on === true; if (!who.owner && a.main) throw new Halt(403, 'Only an owner can change this for an admin.'); tx(() => { if (C.past(a.id, on)) log(who, 'main', `${a.name} can ${on ? 'now' : 'no longer'} see older chat messages`); }); return { rows: C.newer(who) }; },
  picgone: (who, b) => Pic.drop(who, b.who, log),
  // Pausing signs a person out everywhere and keeps them out, with their role, privileges and biometrics as they were. Unpausing brings it all back.
  pause: (who, b) => { need(who, 'main'); fresh(who); const a = target(b), on = b.on === true; if (!who.owner && a.main) throw new Halt(403, 'Only an owner can pause owners and admins.'); if (a.id === who.id) throw new Halt(409, 'You cannot pause yourself.'); if (on && a.main === 2) lastOwner(a.id);
    tx(() => { db.prepare('UPDATE admins SET active=?, tries=0, locked=0 WHERE id=?').run(+!on, a.id); if (on) { A.endAll(a.id); A.unforget(a.id); } if (on === !!a.active) log(who, 'main', `${a.name} was ${on ? 'paused' : 'unpaused'}`); }); return { ok: true }; },
  // After five wrong tries. An owner can unlock anyone, and an admin can unlock staff. The password stays the same.
  unlock: (who, b) => { need(who, 'main'); fresh(who); const a = target(b); if (!who.owner && a.main) throw new Halt(403, 'Only an owner can unlock owners and admins.'); if (a.id === who.id) throw new Halt(409, 'Ask another owner to unlock your account.'); if (!A.resting(a)) throw new Halt(409, 'This account is not locked.'); A.clearMiss(a.id); log(who, 'main', `${a.name}'s account was unlocked`); return { ok: true }; },
  link: (who, b) => { need(who, 'main'); fresh(who); const a = target(b); if (!who.owner && (a.main || a.hash)) throw new Halt(403, 'Only an owner can do this.'); if (a.id === who.id) throw new Halt(409, 'Ask another owner to make a link for you.'); if (!a.active) throw new Halt(409, 'Unpause this person first.'); log(who, 'main', `New sign-in link made for ${a.name}`); return linkFor(who, a.id); },
  remove: (who, b) => { need(who, 'main'); fresh(who); const a = target(b); if (!who.owner && a.main) throw new Halt(403, 'Only an owner can remove owners and admins.'); if (a.id === who.id) throw new Halt(409, 'You cannot remove yourself.'); if (a.main === 2) lastOwner(a.id); tx(() => { db.prepare('DELETE FROM admins WHERE id=?').run(a.id); log(who, 'main', `${a.name} was removed from the admin`); }); return { ok: true }; },
};

export async function adminApi(req, res, ask) {
  for (const [k, v] of Object.entries(headers(HTTPS, 'admin'))) res.setHeader(k, v); let act = '';
  try {
    act = ask.match(/^[a-z]{1,12}$/)?.[0] || ''; if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); throw new Halt(405, 'Not allowed.'); }
    if (!ours(req)) throw new Halt(403, 'Open the admin on its own page.'); limit('admin:' + ipOf(req), 900, 60e3);
    const s = A.session(req, false, act === 'chatwait');
    if (Object.hasOwn(OPEN, act)) return json(req, res, 200, await OPEN[act](obj(await readJson(req)), req, res, s));
    if (!s || s.stage !== 'in') throw Object.assign(new Halt(401, 'Please sign in again.'), { need: 'signin' });
    const c = req.headers['x-jofa']; if (typeof c !== 'string' || !A.same(c, s.csrf)) throw new Halt(403, 'Open the admin on its own page.');
    if (act === 'upload') {
      if (!['news', 'photos', 'coaches', 'partners', 'lineups', 'fixtures', 'events', 'players'].some(p => s.can(p))) need(s, 'photos'); limit('upload:' + s.id, 120, 600e3); if (!/^image\/(webp|jpeg|png)$/.test(req.headers['content-type'] || '')) throw new Halt(415, 'Choose a picture.');
      const img = cleanImage(await readBody(req, 2 ** 20)), name = `${crypto.randomBytes(16).toString('hex')}.${img.ext}`; await media.put(name, img.buf); db.prepare('INSERT INTO uploads VALUES(?,?,?)').run(name, s.id, new Date().toISOString()); return json(req, res, 200, { file: '/media/' + name, wide: img.size[0] > img.size[1] });
    }
    if (act === 'pic') { limit('pic:' + s.id, 30, 600e3); const r = Pic.put(s, await readBody(req, 5e5), req.headers['content-type'], req.headers['x-part'], log); poke(); return json(req, res, 200, r); }
    if (act === 'voice') return json(req, res, 200, R.part(s, await readBody(req, 19e5), req.headers['content-type'], req.headers['x-part']));
    if (act === 'chatvoice') return json(req, res, 200, C.slice(s, await readBody(req, 19e5), req.headers['content-type'], req.headers['x-part']));
    if (!Object.hasOwn(IN, act)) throw new Halt(404, 'That is not here.');
    const out = await IN[act](s, obj(await readJson(req, 65536))); if (['allow', 'tag', 'remove', 'picgone'].includes(act)) poke(); if (act !== 'chatwait') return json(req, res, 200, out); // a new tag shows in the chat straight away
    const still = A.session(req, false, true); if (!still || still.stage !== 'in') throw Object.assign(new Halt(401, 'Please sign in again.'), { need: 'signin' }); return json(req, res, 200, out()); // they may have been signed out while it waited
  } catch (e) {
    if (!e.status) console.error('admin', act, e); if (res.headersSent) return res.destroy();
    json(req, res, e.status || 500, { error: e.status ? e.message : 'Something went wrong. Try again.', ...(e.errors ? { errors: e.errors } : {}), ...(e.need ? { need: e.need } : {}) });
  }
}
// Somebody's profile picture, for people who are signed in. Its address changes with the picture, so a phone may keep it for a day.
export function adminPic(req, res, id, tag) {
  for (const [k, v] of Object.entries(headers(HTTPS, 'admin'))) res.setHeader(k, v); res.setHeader('X-Robots-Tag', 'noindex'); res.setHeader('Referrer-Policy', 'no-referrer'); limit('pics:' + ipOf(req), 900, 60e3);
  const s = A.session(req, false, true); if (!s || s.stage !== 'in') throw new Halt(401, 'Please sign in again.'); const p = Pic.open(id, tag);
  res.writeHead(200, { 'Content-Type': p.type, 'Content-Length': p.body.length, 'Cache-Control': 'private, max-age=86400', Vary: 'Cookie' }); res.end(p.body);
}
// A photo or a document from the chat, only for somebody who is signed in. The phone keeps its copy and asks each time if it may still show it.
export function adminFile(req, res, id, save) {
  for (const [k, v] of Object.entries(headers(HTTPS, 'admin'))) res.setHeader(k, v); res.setHeader('X-Robots-Tag', 'noindex'); res.setHeader('Referrer-Policy', 'no-referrer'); limit('admin:' + ipOf(req), 900, 60e3);
  const s = A.session(req, false, true); if (!s || s.stage !== 'in') throw new Halt(401, 'Please sign in again.'); const f = C.thing(id, s), h = { ETag: f.tag, 'Cache-Control': 'private, no-cache', Vary: 'Cookie' };
  if (!save && f.photo && req.headers['if-none-match'] === f.tag) { res.writeHead(304, h); return res.end(); }
  res.writeHead(200, { ...h, 'Content-Type': f.type, 'Content-Length': f.body.length, 'Content-Disposition': `${save || !f.photo ? 'attachment' : 'inline'}; filename="${f.name.replace(/[^ -~]|["\\%]/g, '_')}"; filename*=UTF-8''${encodeURIComponent(f.name).replace(/['()*]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase())}` }); res.end(f.body);
}
const obj = b => { if (!b || typeof b !== 'object' || Array.isArray(b)) throw new Halt(400, 'That did not arrive whole. Try again.'); return b; };
export function adminPage(req, res, show) {
  const kind = show ? 'preview' : 'admin', key = show ? 'src/entry-preview.jsx' : 'src/admin/main.jsx'; for (const [k, v] of Object.entries(headers(HTTPS, kind))) res.setHeader(k, v); res.setHeader('X-Robots-Tag', 'noindex'); res.setHeader('Referrer-Policy', 'no-referrer');
  send(req, res, 200, `<!doctype html><html lang="en"${show ? ' class="dark ready"' : ''}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex"><meta name="theme-color" content="#2A2823"><title>${show ? 'Preview' : 'JOFA admin'}</title>${show ? '' : `<meta name="apple-mobile-web-app-title" content="JOFA Admins"><link rel="apple-touch-icon" href="/img/admins-180.png">`}<link rel="icon" type="image/webp" href="/img/crest-icon.webp">${cssOf(key).map(c => `<link rel="stylesheet" href="/${c}">`).join('')}<script type="module" src="/${fileOf(key)}"></script></head><body><div id="root"></div>${show ? '' : '<noscript>The admin needs JavaScript.</noscript>'}</body></html>`, 'text/html; charset=utf-8', { 'Cache-Control': 'no-store' });
}
// JOFA Admins, the app on a phone's Home Screen. Its file is given only at the admin's own address, so nothing public says where that is.
export function adminApp(req, res) {
  const at = adminPath(), icon = (n, purpose) => ({ src: `/img/admins-${purpose ? 'mask-' : ''}${n}.png`, sizes: `${n}x${n}`, type: 'image/png', ...(purpose ? { purpose } : {}) }); res.setHeader('X-Robots-Tag', 'noindex'); res.setHeader('Referrer-Policy', 'no-referrer');
  send(req, res, 200, JSON.stringify({ name: 'JOFA Admins', short_name: 'JOFA Admins', description: 'The JOFA dashboard and team chat.', id: at, start_url: at, scope: at, display: 'standalone', background_color: '#FFFFFF', theme_color: '#2A2823', lang: 'en', icons: [icon(192), icon(512), icon(512, 'maskable')], shortcuts: [{ name: 'Chats', url: `${at}#chats` }] }), 'application/manifest+json', { 'Cache-Control': 'no-store' });
}
C.start();
