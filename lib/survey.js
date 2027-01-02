// Surveys. Each has one link, open to anybody it is for: players, staff, parents and observers. A survey opens by itself for 24 hours when a training ends,
// or stays open until a day that is chosen.
// A name is optional, and kept locked with the message. Otherwise an answer is kept with its training day and nothing that points to a person or a phone.
import crypto from 'node:crypto';
import { db, tx } from '#platform';
import { HTTPS, SAMPLES, SITE_URL } from './config.js';
import { Halt } from './halt.js';
import { limit, ipOf, send, json, readJson, ours } from './http.js';
import { cssOf, fileOf } from './assets.js';
import { headers } from './headers.js';
import { lock, unlock, part } from './box.js';
import { pass, readPass } from './forms.js';
import { lagos } from './admin/cards.js';
const all = (sql, ...a) => db.prepare(sql).all(...a).map(x => ({ ...x })), one = (sql, ...a) => all(sql, ...a)[0], sha = s => crypto.createHash('sha256').update(s).digest('hex'), NAME = HTTPS ? '__Host-jofa-survey' : 'jofa-survey', DAY = 864e5;
export const MOST = 500, ROLES = ['player', 'staff', 'parent', 'observer'], FACES = ['Great', 'Good', 'Okay', 'Not good', 'Bad'], STARS = ['1 star', '2 stars', '3 stars', '4 stars', '5 stars'], TYPES = ['faces', 'stars', 'one', 'list', 'many', 'text'];
export const choices = q => q.type === 'faces' ? FACES : q.type === 'stars' ? STARS : q.opts;
export const questions = (survey, gone = false) => all(`SELECT * FROM survey_questions WHERE survey_id=? ${gone ? '' : 'AND gone=0 '}ORDER BY spot, id`, survey).map(q => ({ ...q, opts: JSON.parse(q.opts), who: JSON.parse(q.who), must: !!q.must }));
export const tidy = (v, n) => typeof v === 'string' ? v.normalize('NFC').replace(/[\u0000-\u0009\u000b-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, n + 1) : '';
// The survey is shared freely, so it has a long address of its own. It gives away nothing about the folder the other private pages sit in.
export const surveyPath = () => '/' + [...part('survey address').subarray(0, 24)].map(b => 'abcdefghjkmnpqrstuvwxyz234567899'[b & 31]).join('') + '/survey';
// The page behind "Take a survey" in the website's menu: every survey that is open now.
export const surveyList = () => surveyPath() + '#all';
const shape = x => x && { ...x, auto: !!x.auto, live: !!x.live, names: !!x.names, who: JSON.parse(x.who) };
export const surveyOf = id => shape(one('SELECT * FROM surveys WHERE id=?', Number.isSafeInteger(id) ? id : 0)), surveyLink = x => SITE_URL + surveyPath() + (x.link ? '#s' + x.link : '');
const byLink = k => { const x = typeof k === 'string' && /^([\w-]{16})?$/.test(k) && shape(one('SELECT * FROM surveys WHERE link=?', k)); if (!x) throw Object.assign(new Halt(404, 'This survey is not here. Check the link you were given.'), { state: 'none' }); return x; };
// Each training of the last and next days, with when it ends. A day that was called off is left out.
function trainings(from, to) {
  const out = []; for (let t = from; t <= to; t += DAY) { const day = lagos(t).slice(0, 10), wd = new Date(day + 'T12:00:00Z').getUTCDay() || 7; for (const s of all("SELECT title, start, minutes FROM sessions s WHERE weekday=? AND sample<=? AND NOT EXISTS (SELECT 1 FROM cancels c WHERE c.session_id=s.id AND c.day=?)", wd, SAMPLES ? 1 : 0, day)) out.push({ day, title: s.title, end: Date.parse(`${day}T${s.start}:00+01:00`) + s.minutes * 6e4 }); } return out.sort((a, b) => a.end - b.end);
}
// What is open now: until when, for which training day, and the day each team's answers belong to.
export function windowNow(now = Date.now(), x = surveyOf(1)) {
  const on = x.live, teams = all('SELECT id, name FROM teams ORDER BY id'), today = lagos(now).slice(0, 10); if (!x.auto) { const open = on && (!x.closes || x.closes >= today); return { open, on, next: 0, ended: on && !open, until: open && x.closes ? Date.parse(x.closes + 'T23:59:59+01:00') : 0, day: today, teams: teams.map(t => ({ ...t, day: today })) }; }
  const hand = x.hand, past = on ? trainings(now - 2 * DAY, now).filter(t => t.end <= now && t.end + DAY > now) : []; if (on && hand > now) past.push({ day: lagos(hand - DAY).slice(0, 10), title: '', end: hand - DAY });
  if (!past.length) { const next = on ? trainings(now, now + 8 * DAY).find(t => t.end > now) : null; return { open: false, on, next: next ? next.end : 0 }; }
  past.sort((a, b) => a.end - b.end); const last = past.at(-1), whole = past.filter(t => !teams.some(x => x.name.toLowerCase() === t.title.toLowerCase())).at(-1); // opened by hand, or training such as Goalkeepers, is for any team
  return { open: true, on, until: last.end + DAY, day: last.day, teams: teams.map(t => { const own = past.filter(p => p.title.toLowerCase() === t.name.toLowerCase()).at(-1), p = own && whole ? (own.end > whole.end ? own : whole) : own || whole; return p && { id: t.id, name: t.name, day: p.day }; }).filter(Boolean) };
}
// What was typed: the message at the end, and any question answered in words.
export const openWords = a => { try { const o = a.box ? unlock(a.box, `survey answer ${a.id}`) : ''; return typeof o === 'string' ? { words: o, texts: {}, name: '' } : { name: '', ...o }; } catch { return { words: '', texts: {}, name: '' }; } };
const token = req => { const m = String(req.headers.cookie || '').split(/;\s*/).find(c => c.startsWith(NAME + '=')), t = m && m.slice(NAME.length + 1); return t && /^[\w-]{43}$/.test(t) ? t : ''; };
// A phone is kept only as a scramble. It may answer once for each training day, or once in all for a survey that stays open. Phones are counted, not internet
// addresses: many phones in Nigeria share one address.
const mark = (x, day, t) => sha(`${x.id === 1 ? '' : `${x.id} `}${x.auto ? day : 'once'} ${t}`), sent = (x, day, t) => !!one('SELECT 1 FROM survey_phones WHERE phone=?', mark(x, day, t));
const answered = (x, w, t) => !!t && [...new Set([w.day, ...w.teams.map(x => x.day)])].every(day => sent(x, day, t));
const ACTS = {
  // Everything that is open, the one that closes first on top, and which of them this phone has already answered.
  open(req) {
    const t = token(req), now = Date.now(); return { rows: all('SELECT * FROM surveys WHERE live=1 ORDER BY id DESC').map(shape).map(x => ({ x, w: windowNow(now, x) })).filter(({ w }) => w.open).sort((a, b) => (a.w.until || Infinity) - (b.w.until || Infinity) || 0).map(({ x, w }) => ({ key: x.link, title: x.title, auto: x.auto, roles: x.who, until: w.until ? lagos(w.until).slice(0, 16) : '', done: answered(x, w, t) })) };
  },
  look(req, res, b) {
    const x = byLink(b.key ?? ''), w = windowNow(Date.now(), x), head = { title: x.title, auto: x.auto }; if (!w.open) return { ...head, open: false };
    const t = token(req) || crypto.randomBytes(32).toString('base64url'); res.setHeader('Set-Cookie', `${NAME}=${t}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000${HTTPS ? '; Secure' : ''}`);
    if (answered(x, w, t)) return { ...head, open: true, done: 1 };
    return { ...head, note: x.note, roles: x.who, open: true, day: w.day, until: w.until ? lagos(w.until).slice(0, 16) : '', teams: w.teams, names: x.names, questions: questions(x.id).map(({ id, text, type, opts, who, must }) => ({ id, text, type, opts, who, must })), pass: pass() };
  },
  send(req, res, b) {
    limit('surveysend:' + ipOf(req), 90, 600e3); const x = byLink(b.key ?? ''), w = windowNow(Date.now(), x); if (!w.open) throw Object.assign(new Halt(409, 'The survey has closed.'), { state: 'shut' });
    const p = readPass(b.pass); if (!p || p.age < 2500 || p.age > DAY) throw Object.assign(new Halt(409, 'One moment, then send it again.'), { pass: pass() }); if (b.website) return { ok: true };
    const t = token(req); if (!t) throw new Halt(409, 'This phone is not keeping cookies, which the survey needs. Turn them on in your browser settings, then open the link again.');
    if (!x.who.includes(b.role)) throw new Halt(422, 'Choose who you are.'); const player = b.role === 'player', team = player ? w.teams.find(x => x.id === b.team) : null; if (player && !team) throw new Halt(422, 'Choose your team.');
    // The questions this person was shown, so a change made while they were answering does not lose their answers.
    const seen = Array.isArray(b.seen) ? b.seen.slice(0, 40) : [], given = b.picks && typeof b.picks === 'object' && !Array.isArray(b.picks) ? b.picks : {}, picks = {}, texts = {};
    for (const q of questions(x.id, true).filter(q => q.who.includes(b.role) && seen.includes(q.id))) {
      const v = Object.hasOwn(given, q.id) ? given[q.id] : null, n = choices(q).length, one_ = k => Number.isInteger(k) && k >= 0 && k < n, bad = () => { throw new Halt(422, `Check your answer to “${q.text}”.`); };
      if (v === null || v === '' || (Array.isArray(v) && !v.length)) { if (q.must) throw new Halt(422, `Answer “${q.text}” first.`); continue; }
      if (q.type === 'text') { const t = tidy(v, 300); if (!t || t.length > 300) bad(); texts[q.id] = t; } else if (q.type === 'many') { if (!Array.isArray(v) || v.length > n || !v.every(one_) || new Set(v).size !== v.length) bad(); picks[q.id] = [...v].sort((x, y) => x - y); } else { if (!one_(v)) bad(); picks[q.id] = v; }
    }
    const words = tidy(b.words, 600), typed = Object.keys(texts).length > 0, name = x.names ? tidy(b.name, 60).replace(/\s+/g, ' ') : ''; if (name.length > 60) throw new Halt(422, 'Keep your name under 60 letters.'); if (words.length > 600) throw new Halt(422, 'Keep your message under 600 letters.'); if (!Object.keys(picks).length && !typed && words.length < 2) throw new Halt(422, 'Write your message first.');
    const day = team?.day || w.day;
    return tx(() => {
      if (sent(x, day, t)) throw Object.assign(new Halt(409, x.auto ? 'This phone has already answered the survey for this training.' : 'This phone has already answered this survey.'), { state: 'done' }); if (one('SELECT count(*) n FROM survey_answers WHERE survey_id=? AND day=?', x.id, day).n >= MOST) throw Object.assign(new Halt(409, 'The survey is full for today. Thank you.'), { state: 'shut' });
      const id = crypto.randomBytes(12).toString('hex'); db.prepare('INSERT INTO survey_phones(phone, day, survey_id) VALUES(?,?,?)').run(mark(x, day, t), day, x.id); db.prepare('INSERT INTO survey_answers(id, survey_id, day, role, team_id, picks, box) VALUES(?,?,?,?,?,?,?)').run(id, x.id, day, b.role, team?.id ?? null, JSON.stringify(picks), words || typed || name ? lock({ words, texts, name }, `survey answer ${id}`) : null); return { ok: true };
    });
  },
};
export async function surveyApi(req, res, act) {
  try {
    if (!Object.hasOwn(ACTS, act)) throw new Halt(404, 'That is not here.'); if (!ours(req)) throw new Halt(403, 'Open this from its own page.'); limit('survey:' + ipOf(req), 400, 60e3);
    const o = await readJson(req, 32768); return json(req, res, 200, ACTS[act](req, res, o && typeof o === 'object' && !Array.isArray(o) ? o : {}));
  } catch (e) { if (!e.status) console.error('survey', act, e); if (res.headersSent) return res.destroy(); json(req, res, e.status || 500, { error: e.status ? e.message : 'Something went wrong. Try again.', ...(e.state ? { state: e.state } : {}), ...(e.pass ? { pass: e.pass } : {}) }); }
}
export function surveyPage(req, res, framed = false) {
  const k = 'src/survey/main.jsx'; if (framed) for (const [n, v] of Object.entries(headers(HTTPS, 'preview'))) res.setHeader(n, v);
  res.setHeader('X-Robots-Tag', 'noindex'); res.setHeader('Referrer-Policy', 'no-referrer');
  send(req, res, 200, `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex"><meta name="theme-color" content="#24231F"><meta name="format-detection" content="telephone=no"><title>Survey | JOFA</title><script src="/theme.js"></script><link rel="icon" type="image/webp" href="/img/crest-icon.webp"><link rel="apple-touch-icon" href="/img/icon-180.png">${cssOf(k).map(c => `<link rel="stylesheet" href="/${c}">`).join('')}<script type="module" src="/${fileOf(k)}"></script></head><body><div id="root"></div><noscript><p>This page needs JavaScript. Turn it on in your browser settings.</p></noscript></body></html>`, 'text/html; charset=utf-8', { 'Cache-Control': 'no-store' });
}
// Answers are kept for a year. The scrambled phones are kept only as long as they are needed: a week after training, or until a survey that stays open is deleted.
export const oldSurveys = day => { db.prepare('DELETE FROM survey_answers WHERE day<?').run(day); db.prepare('DELETE FROM survey_phones WHERE day<? AND survey_id NOT IN (SELECT id FROM surveys WHERE auto=0)').run(lagos(Date.now() - 7 * DAY).slice(0, 10)); };
