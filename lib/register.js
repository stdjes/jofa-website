// The register's own page: scan a card to sign someone in or out. Owners, admins, and anyone who was given "Scan cards" may use it, with their own account.
// A second page with the same sign-in is for writing reports after training and matches.
// Its sign-in is separate from the dashboard's. It opens nothing but these two pages, and there is no way from here to the dashboard.
import { HTTPS } from './config.js';
import { Halt } from './halt.js';
import { headers } from './headers.js';
import { limit, ipOf, send, json, readJson, readBody, ours } from './http.js';
import { cssOf, fileOf } from './assets.js';
import * as A from './admin/auth.js';
import * as K from './admin/keys.js';
import * as Q from './admin/cards.js';
import * as R from './admin/reports.js';
import { log } from './admin/kinds.js';
const me = s => ({ name: s.name, login: s.login, main: s.main, perms: s.perms, csrf: s.csrf, now: Date.now() });
const put = (res, token, age) => res.setHeader('Set-Cookie', A.cookie(token, age, A.DOOR));
function enter(a, req, res) {
  const ua = req.headers['user-agent'], token = A.start(a.id, 'door', ua); put(res, token); log(a, 'signin', `${a.name} opened the register, ${A.device(ua)}`);
  return { stage: 'in', ...me(A.session({ headers: { cookie: `${A.DOOR}=${token}` } }, true)) };
}
const OPEN = {
  begin: (b, req, res, s) => s?.stage === 'door' ? { stage: 'in', ...me(s) } : s ? K.second(s.id) : { stage: 'signin' },
  // The limits are shared with the dashboard's sign-in, so this page gives nobody extra guesses.
  async signin(b, req, res) {
    limit('signin:' + ipOf(req), 12, 600e3); const a = A.byLogin(b.login), rest = a && A.resting(a), ok = await A.checkPassword(rest ? null : a, b.password) && !A.resting(A.person(a.id)); // locked while this was being checked
    if (!ok) { throw new Halt(401, A.wrong(b.login, a, a && A.resting(A.person(a.id)))); }
    if (!a.joined || (A.twoStep(a) && !a.totp)) throw new Halt(403, 'Finish setting up your account in the dashboard first.');
    if (!A.twoStep(a)) { A.clearMiss(a.id); return enter(a, req, res); }
    put(res, A.start(a.id, 'doorcode', req.headers['user-agent']), 600); return K.second(a.id);
  },
  code(b, req, res, s) {
    limit('code:' + ipOf(req), 20, 600e3); if (s?.stage !== 'doorcode') throw new Halt(401, 'That took too long. Sign in again.'); const a = A.person(s.id); if (A.resting(a)) throw new Halt(429, A.CLOSED);
    const how = A.second(s.id, b.code); if (!how) throw new Halt(401, A.used(A.miss(a), 'That code')); if (how === 'backup') log(a, 'main', `${a.name} opened the register with a backup code`); A.clearMiss(s.id); A.end(s.key); return enter(a, req, res);
  },
  keyask: (b, req) => { limit('key:' + ipOf(req), 60, 600e3); return K.question('signin'); },
  twoask(b, req, res, s) { limit('key:' + ipOf(req), 60, 600e3); if (s?.stage !== 'doorcode') throw new Halt(401, 'That took too long. Sign in again.'); return K.askSecond(s.id); },
  twokey(b, req, res, s) { limit('key:' + ipOf(req), 60, 600e3); if (s?.stage !== 'doorcode') throw new Halt(401, 'That took too long. Sign in again.'); K.check(b, 'second', s.id); if (A.resting(A.person(s.id))) throw new Halt(429, A.CLOSED); A.clearTries(s.id); A.end(s.key); return enter(A.person(s.id), req, res); },
  keyin(b, req, res, s) { limit('key:' + ipOf(req), 60, 600e3); const a = A.person(K.check(b, 'signin')); if (!a?.active || !a.hash || !a.joined || (A.twoStep(a) && !a.totp)) throw new Halt(401, 'This account cannot sign in here. Ask an owner.'); if (A.resting(a)) throw new Halt(429, A.CLOSED); if (s) A.end(s.key); A.clearTries(a.id); return enter(a, req, res); },
  out: (b, req, res, s) => { if (s) A.end(s.key); put(res, '', 0); return { stage: 'signin' }; },
};
const mark = who => { if (!who.can('register')) throw new Halt(403, 'You do not have permission for this. Ask an owner or admin.'); };
const IN = { scan: Q.scan, unscan: Q.unscan, early: Q.early, gate: () => Q.gate(), opengate: (who, b) => Q.openGate(who, b.on), names: who => { mark(who); return Q.nameless(); }, byname: (who, b) => { mark(who); return Q.byName(who, b); }, collected: (who, b) => Q.collected(who, b) };
// On the reports page everyone sees and changes only their own reports, owners and admins too. The rest stay in the dashboard.
const own = who => ({ ...who, main: false, owner: false }), REPORT = { reports: who => R.list(own(who)), reportsave: (who, b) => R.save(own(who), b), reportdrop: (who, b) => R.drop(own(who), b), play: (who, b) => R.play(own(who), b), words: (who, b) => R.words(own(who), b) };
export async function registerApi(req, res, act) {
  for (const [k, v] of Object.entries(headers(HTTPS, 'admin'))) res.setHeader(k, v);
  try {
    if (!ours(req)) throw new Halt(403, 'Open the register on its own page.'); limit('register:' + ipOf(req), 600, 60e3); const s = A.session(req, true), report = s?.stage === 'door' && Object.hasOwn(REPORT, act), sound = s?.stage === 'door' && act === 'voice', o = sound ? null : await readJson(req, report ? 65536 : 8192), b = o && typeof o === 'object' && !Array.isArray(o) ? o : {};
    if (Object.hasOwn(OPEN, act)) return json(req, res, 200, await OPEN[act](b, req, res, s));
    if (s?.stage !== 'door') throw Object.assign(new Halt(401, 'Please sign in again.'), { need: 'signin' }); const c = req.headers['x-jofa']; if (typeof c !== 'string' || !A.same(c, s.csrf)) throw new Halt(403, 'Open the register on its own page.');
    if (sound) return json(req, res, 200, R.part(own(s), await readBody(req, 19e5), req.headers['content-type'], req.headers['x-part'])); if (report) return json(req, res, 200, REPORT[act](s, b));
    if (!Object.hasOwn(IN, act)) throw new Halt(404, 'That is not here.'); if (!s.can('scan')) throw new Halt(403, 'You do not have permission to scan cards. Ask an owner or admin.'); limit('scan:' + s.id, 120, 60e3); return json(req, res, 200, IN[act](s, b));
  } catch (e) { if (!e.status) console.error('register', act, e); if (res.headersSent) return res.destroy(); json(req, res, e.status || 500, { error: e.status ? e.message : 'Something went wrong. Try again.', ...(e.errors ? { errors: e.errors } : {}), ...(e.need ? { need: e.need } : {}) }); }
}
export function registerPage(req, res, name = 'register') {
  const k = 'src/register/main.jsx'; for (const [h, v] of Object.entries(headers(HTTPS, 'admin'))) res.setHeader(h, v); res.setHeader('X-Robots-Tag', 'noindex'); res.setHeader('Referrer-Policy', 'no-referrer');
  send(req, res, 200, `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex"><meta name="theme-color" content="#2A2823"><title>JOFA ${name}</title><link rel="icon" type="image/webp" href="/img/crest-icon.webp"><link rel="apple-touch-icon" href="/img/icon-180.png">${cssOf(k).map(c => `<link rel="stylesheet" href="/${c}">`).join('')}<script type="module" src="/${fileOf(k)}"></script></head><body><div id="root"></div><noscript>This page needs JavaScript.</noscript></body></html>`, 'text/html; charset=utf-8', { 'Cache-Control': 'no-store' });
}
