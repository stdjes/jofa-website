// The survey after training. One link, open to anybody: players, staff, parents and observers. It opens by itself when a training ends, for 24 hours.
// No names are taken. An answer is kept with its training day and nothing that points to a person or a phone.
import crypto from 'node:crypto';
import { db, tx } from '#platform';
import { HTTPS, SAMPLES, SITE_URL } from './config.js';
import { Halt } from './halt.js';
import { limit, ipOf, send, json, readJson, ours } from './http.js';
import { cssOf, fileOf } from './assets.js';
import { lock, unlock, part } from './box.js';
import { pass, readPass } from './forms.js';
import { lagos } from './admin/cards.js';
const all = (sql, ...a) => db.prepare(sql).all(...a).map(x => ({ ...x })), one = (sql, ...a) => all(sql, ...a)[0], sha = s => crypto.createHash('sha256').update(s).digest('hex'), NAME = HTTPS ? '__Host-jofa-survey' : 'jofa-survey', DAY = 864e5;
export const MOST = 500, ROLES = ['player', 'staff', 'parent', 'observer'], FEEL = ['Great', 'Good', 'Okay', 'Not good', 'Bad'], LEARN = ['Yes', 'A little', 'No'];
// The survey is shared freely, so it has a long address of its own. It gives away nothing about the folder the other private pages sit in.
export const surveyPath = () => '/' + [...part('survey address').subarray(0, 24)].map(b => 'abcdefghjkmnpqrstuvwxyz234567899'[b & 31]).join('') + '/survey';
export const surveyLink = () => SITE_URL + surveyPath();
const sw = name => one('SELECT value FROM switches WHERE name=?', name)?.value;
export const surveyOn = () => sw('survey') !== 0, put = (name, value) => db.prepare('INSERT INTO switches(name, value) VALUES(?,?) ON CONFLICT(name) DO UPDATE SET value=excluded.value').run(name, value);
// Each training of the last and next days, with when it ends. A day that was called off is left out.
function trainings(from, to) {
  const out = []; for (let t = from; t <= to; t += DAY) { const day = lagos(t).slice(0, 10), wd = new Date(day + 'T12:00:00Z').getUTCDay() || 7; for (const s of all("SELECT title, start, minutes FROM sessions s WHERE weekday=? AND sample<=? AND NOT EXISTS (SELECT 1 FROM cancels c WHERE c.session_id=s.id AND c.day=?)", wd, SAMPLES ? 1 : 0, day)) out.push({ day, title: s.title, end: Date.parse(`${day}T${s.start}:00+01:00`) + s.minutes * 6e4 }); } return out.sort((a, b) => a.end - b.end);
}
// What is open now: until when, for which training day, and the day each team's answers belong to.
export function windowNow(now = Date.now()) {
  const on = surveyOn(), hand = sw('surveyhand') || 0, teams = all('SELECT id, name FROM teams ORDER BY id'), past = on ? trainings(now - 2 * DAY, now).filter(t => t.end <= now && t.end + DAY > now) : []; if (on && hand > now) past.push({ day: lagos(hand - DAY).slice(0, 10), title: '', end: hand - DAY });
  if (!past.length) { const next = on ? trainings(now, now + 8 * DAY).find(t => t.end > now) : null; return { open: false, on, next: next ? next.end : 0 }; }
  past.sort((a, b) => a.end - b.end); const last = past.at(-1), whole = past.filter(t => !teams.some(x => x.name.toLowerCase() === t.title.toLowerCase())).at(-1); // opened by hand, or training such as Goalkeepers, is for any team
  return { open: true, on, until: last.end + DAY, day: last.day, teams: teams.map(t => { const own = past.filter(p => p.title.toLowerCase() === t.name.toLowerCase()).at(-1), p = own && whole ? (own.end > whole.end ? own : whole) : own || whole; return p && { id: t.id, name: t.name, day: p.day }; }).filter(Boolean) };
}
export const openWords = a => { try { return a.box ? unlock(a.box, `survey answer ${a.id}`) : ''; } catch { return ''; } };
const token = req => { const m = String(req.headers.cookie || '').split(/;\s*/).find(c => c.startsWith(NAME + '=')), t = m && m.slice(NAME.length + 1); return t && /^[\w-]{43}$/.test(t) ? t : ''; };
// A phone is kept only as a scramble, and a different one every training day. Phones are counted, not internet addresses: many phones in Nigeria share one address.
const mark = (day, t) => sha(`${day} ${t}`), sent = (day, t) => !!one('SELECT 1 FROM survey_phones WHERE phone=?', mark(day, t));
const ACTS = {
  look(req, res) {
    const w = windowNow(); if (!w.open) return { open: false, next: w.next ? lagos(w.next).slice(0, 16) : '' };
    const t = token(req) || crypto.randomBytes(32).toString('base64url'); res.setHeader('Set-Cookie', `${NAME}=${t}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000${HTTPS ? '; Secure' : ''}`);
    if ([...new Set([w.day, ...w.teams.map(x => x.day)])].every(day => sent(day, t))) return { open: true, done: 1 };
    return { open: true, day: w.day, today: w.day === lagos().slice(0, 10), until: lagos(w.until).slice(0, 16), teams: w.teams, feel: FEEL, learn: LEARN, pass: pass() };
  },
  send(req, res, b) {
    limit('surveysend:' + ipOf(req), 90, 600e3); const w = windowNow(); if (!w.open) throw Object.assign(new Halt(409, 'The survey has closed. It opens again after the next training.'), { state: 'shut' });
    const p = readPass(b.pass); if (!p || p.age < 2500 || p.age > DAY) throw Object.assign(new Halt(409, 'One moment, then send it again.'), { pass: pass() }); if (b.website) return { ok: true };
    const t = token(req); if (!t) throw new Halt(409, 'This phone is not keeping cookies, which the survey needs. Turn them on in your browser settings, then open the link again.');
    if (!ROLES.includes(b.role)) throw new Halt(422, 'Choose who you are.'); const player = b.role === 'player', team = player ? w.teams.find(x => x.id === b.team) : null, pick = (v, n, say) => { if (!Number.isInteger(v) || v < 0 || v >= n) throw new Halt(422, say); return v; };
    if (player && !team) throw new Halt(422, 'Choose your team.'); const feel = player ? pick(b.feel, FEEL.length, 'Say how training was.') : null, learn = player ? pick(b.learn, LEARN.length, 'Say if you learned anything new.') : null, rate = player ? pick(b.rate - 1, 5, 'Rate the coach.') + 1 : null;
    const words = typeof b.words === 'string' ? b.words.normalize('NFC').replace(/[\u0000-\u0009\u000b-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').trim() : ''; if (words.length > 600) throw new Halt(422, 'Keep your message under 600 letters.'); if (!player && words.length < 2) throw new Halt(422, 'Write your message first.');
    // One answer from a phone for each training day, whoever is answering.
    const day = team?.day || w.day, phone = mark(day, t);
    return tx(() => {
      if (sent(day, t)) throw Object.assign(new Halt(409, 'This phone has already sent a survey for this training. You can send another after the next one.'), { state: 'done' }); if (one('SELECT count(*) n FROM survey_answers WHERE day=?', day).n >= MOST) throw Object.assign(new Halt(409, 'The survey is full for today. Thank you.'), { state: 'shut' });
      const id = crypto.randomBytes(12).toString('hex'); db.prepare('INSERT INTO survey_phones(phone, day) VALUES(?,?)').run(phone, day); db.prepare('INSERT INTO survey_answers(id, day, role, team_id, feel, learn, rate, box) VALUES(?,?,?,?,?,?,?,?)').run(id, day, b.role, team?.id ?? null, feel, learn, rate, words ? lock(words, `survey answer ${id}`) : null); return { ok: true };
    });
  },
};
export async function surveyApi(req, res, act) {
  try {
    if (!Object.hasOwn(ACTS, act)) throw new Halt(404, 'That is not here.'); if (!ours(req)) throw new Halt(403, 'Open this from its own page.'); limit('survey:' + ipOf(req), 400, 60e3);
    const o = await readJson(req, 8192); return json(req, res, 200, ACTS[act](req, res, o && typeof o === 'object' && !Array.isArray(o) ? o : {}));
  } catch (e) { if (!e.status) console.error('survey', act, e); if (res.headersSent) return res.destroy(); json(req, res, e.status || 500, { error: e.status ? e.message : 'Something went wrong. Try again.', ...(e.state ? { state: e.state } : {}), ...(e.pass ? { pass: e.pass } : {}) }); }
}
export function surveyPage(req, res) {
  const k = 'src/survey/main.jsx'; res.setHeader('X-Robots-Tag', 'noindex'); res.setHeader('Referrer-Policy', 'no-referrer');
  send(req, res, 200, `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex"><meta name="theme-color" content="#24231F"><meta name="format-detection" content="telephone=no"><title>Training survey | JOFA</title><script src="/theme.js"></script><link rel="icon" type="image/webp" href="/img/crest-icon.webp"><link rel="apple-touch-icon" href="/img/icon-180.png">${cssOf(k).map(c => `<link rel="stylesheet" href="/${c}">`).join('')}<script type="module" src="/${fileOf(k)}"></script></head><body><div id="root"></div><noscript><p>This page needs JavaScript. Turn it on in your browser settings.</p></noscript></body></html>`, 'text/html; charset=utf-8', { 'Cache-Control': 'no-store' });
}
// Answers are kept for a year, and the scrambled phones for a week, which is only as long as they are needed.
export const oldSurveys = day => { db.prepare('DELETE FROM survey_answers WHERE day<?').run(day); db.prepare('DELETE FROM survey_phones WHERE day<?').run(lagos(Date.now() - 7 * DAY).slice(0, 10)); };
