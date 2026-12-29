// The page behind a card: one person's own attendance and nobody else's. The code comes from the card, and the PIN opens it.
// The code sits after a # in the address, so phones never send it when they ask for the page and it is never in a log.
import { shirtOf } from './shirts.js';
import crypto from 'node:crypto';
import { db } from '#platform';
import { HTTPS } from './config.js';
import { Halt } from './halt.js';
import { headers } from './headers.js';
import { limit, ipOf, send, json, readJson, ours } from './http.js';
import { cssOf, fileOf } from './assets.js';
import { details } from './content.js';
import { easyPin } from './pin.js';
import * as Q from './admin/cards.js';
const all = (sql, ...a) => db.prepare(sql).all(...a).map(x => ({ ...x })), one = (sql, ...a) => all(sql, ...a)[0], DAY = 864e5, KEEP = 30 * DAY, NAME = HTTPS ? '__Host-jofa-card' : 'jofa-card', sha = s => crypto.createHash('sha256').update(s).digest('hex');
const token = req => { const m = String(req.headers.cookie || '').split(/;\s*/).find(c => c.startsWith(NAME + '=')), t = m && m.slice(NAME.length + 1); return t && /^[\w-]{43}$/.test(t) ? t : ''; };
const cookie = t => `${NAME}=${t}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${KEEP / 1000}${HTTPS ? '; Secure' : ''}`;
// A phone holds one random token. It opens only the cards whose PIN was entered on it, for 30 days.
const inside = (req, c) => { const t = token(req); return !!t && !!one('SELECT 1 FROM page_logins WHERE token_hash=? AND card_id=? AND at>?', sha(t), c.id, Date.now() - KEEP); };
function remember(req, res, c) { const t = token(req) || crypto.randomBytes(32).toString('base64url'); db.prepare('DELETE FROM page_logins WHERE at<?').run(Date.now() - KEEP); db.prepare('INSERT INTO page_logins(token_hash, card_id, at) VALUES(?,?,?) ON CONFLICT(token_hash, card_id) DO UPDATE SET at=excluded.at').run(sha(t), c.id, Date.now()); res.setHeader('Set-Cookie', cookie(t)); return t; }

// "look" is an owner or admin reading it in the dashboard, where the round-up opens at any time of year.
function board(c, p, look, made) {
  if (!made) Q.tidy(); const player = made || c.kind === 'player', count = made || Q.tally(c.kind, c.ref, p.name, c.made); if (!count) return null;
  const { today, from, teams, days, off } = count, wrap = player ? Q.wrapped(count, look) : null;
  const called = [...new Map([...off.values()].map(x => [x.day, x])).values()].filter(x => !days.has(x.day)).map(x => ({ day: x.day, reason: x.reason }));
  const seen = Q.collecting(), list = [...days.values()].sort((a, b) => a.day < b.day ? 1 : -1).map(d => { const a = d.visits[0], z = d.visits.at(-1); return { day: d.day, came: d.came, ...(d.half ? { half: 1 } : {}), ...(a ? { in: a.came, out: z.went, by: a.by_in, by2: z.by_out, ...(z.auto ? { auto: 1 } : {}), ...(seen && z.got ? { got: z.got } : {}) } : {}) }; });
  const wd = Q.wdOf(today), due = teams.flatMap(t => all("SELECT s.start, s.place, c.day off FROM sessions s LEFT JOIN cancels c ON c.session_id=s.id AND c.day=? WHERE s.weekday=? AND lower(s.title)=lower(?)", today, wd, t.name)).sort((a, b) => a.start < b.start ? -1 : 1), t = list[0]?.day === today ? list[0] : null, on = due.find(s => !s.off);
  return { name: player ? p.first : p.name, part: player ? `${p.part} team` : p.part, player, today, since: from, days: list, off: called, now: t ? t.in && !t.out ? 'at' : 'home' : on ? 'none' : due.length ? 'off' : 'free', start: on?.start || '', place: on?.place || '', counts: teams.length > 0, ...(wrap ? { wrap: { ...wrap, shirt: shirtOf(made ? p : one('SELECT number, position FROM players WHERE id=?', c.ref)) } } : {}) };
}
// Any person's page for an owner or admin, without the PIN. It does not count as the person opening it.
export function boardOf(who, b) {
  if (!who.main) throw new Halt(403, 'Only owners and admins can see this.'); if (b.sample !== undefined) { const { p, t } = Q.sample(b.sample); return { ...board({}, p, true, t), sample: true }; }
  const p = Q.person(b.kind, b.id); if (!p) throw new Halt(404, 'That person is not here any more.'); const c = one('SELECT made FROM cards WHERE kind=? AND ref=?', b.kind, b.id);
  const o = board({ kind: b.kind, ref: b.id, made: c?.made }, p, true); return o?.days.length ? o : { empty: true, name: p.name };
}
const ACTS = {
  // What this card may show on this phone right now.
  look(req, res, c, p) { const g = Q.pageOf(c); if (!g) return { state: 'none' }; if (g.paused) return { state: 'paused' }; if (inside(req, c)) { db.prepare('UPDATE pages SET opened=? WHERE card_id=?').run(Date.now(), c.id); return { state: 'in', ...board(c, p) }; } return { state: g.locked > Date.now() ? 'locked' : 'pin' }; },
  open(req, res, c, p, b) { limit('pin:' + ipOf(req), 60, 600e3); shut(c); Q.tryPin(c, b.pin); remember(req, res, c); db.prepare('UPDATE pages SET opened=? WHERE card_id=?').run(Date.now(), c.id); return { state: 'in', ...board(c, p) }; },
  // Changing the PIN needs the one in use, and every other phone is asked for the new one.
  change(req, res, c, p, b) {
    limit('pin:' + ipOf(req), 60, 600e3); shut(c); if (!inside(req, c)) throw new Halt(401, 'Enter the PIN first.'); Q.tryPin(c, b.now); if (!b.pin && b.check === true) return { ok: true };
    if (typeof b.pin !== 'string' || !/^\d{6}$/.test(b.pin)) throw new Halt(422, 'The PIN is six numbers.'); if (easyPin(b.pin)) throw new Halt(422, 'That one is too easy to guess. Choose another.'); if (b.pin === b.now) throw new Halt(422, 'That is the PIN you use now. Choose another.');
    Q.ownPin(c, b.pin); db.prepare('DELETE FROM page_logins WHERE card_id=? AND token_hash<>?').run(c.id, sha(token(req))); return { ok: true };
  },
  leave(req, res, c) { const t = token(req); if (t) db.prepare('DELETE FROM page_logins WHERE token_hash=? AND card_id=?').run(sha(t), c.id); return { state: 'pin' }; },
};
const shut = c => { if (Q.pageOf(c)?.paused) throw Object.assign(new Halt(403, 'This page is paused. Ask a JOFA admin.'), { state: 'paused' }); };
export async function cardApi(req, res, act) {
  try {
    if (!Object.hasOwn(ACTS, act)) throw new Halt(404, 'That is not here.'); if (!ours(req)) throw new Halt(403, 'Open this from the card.'); limit('card:' + ipOf(req), 300, 60e3);
    const o = await readJson(req, 2048), b = o && typeof o === 'object' ? o : {}, c = Q.byCode(b.code), p = c && Q.person(c.kind, c.ref); if (!p || !p.active) throw Object.assign(new Halt(404, 'This card no longer works. Ask a JOFA admin for a new one.'), { state: 'gone' });
    return json(req, res, 200, ACTS[act](req, res, c, p, b));
  } catch (e) { if (!e.status) console.error('card', act, e); if (res.headersSent) return res.destroy(); json(req, res, e.status || 500, { error: e.status ? e.message : 'Something went wrong. Try again.', ...(e.state ? { state: e.state } : {}) }); }
}
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
// Inside the dashboard it is an empty frame, and the dashboard hands it the person to show.
export function cardPage(req, res, framed) {
  const k = 'src/card/main.jsx', d = details(); if (framed) for (const [n, v] of Object.entries(headers(HTTPS, 'preview'))) res.setHeader(n, v); res.setHeader('X-Robots-Tag', 'noindex'); res.setHeader('Referrer-Policy', 'no-referrer');
  send(req, res, 200, `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex"><meta name="theme-color" content="#24231F"><meta name="format-detection" content="telephone=no"><title>My attendance | JOFA</title><script src="/theme.js"></script><link rel="icon" type="image/webp" href="/img/crest-icon.webp"><link rel="apple-touch-icon" href="/img/icon-180.png">${cssOf(k).map(c => `<link rel="stylesheet" href="/${c}">`).join('')}<script type="module" src="/${fileOf(k)}"></script></head><body><div id="root"${framed ? ' data-framed="1"' : ''} data-phone="${esc(d.phone)}" data-chat="${esc(d.whatsapp)}"></div><noscript><p>This page needs JavaScript. Turn it on in your browser settings, or ask a JOFA admin.</p></noscript></body></html>`, 'text/html; charset=utf-8', { 'Cache-Control': 'no-store' });
}
