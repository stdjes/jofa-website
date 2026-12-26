// The whole public site: pages, search and files.
import zlib from 'node:zlib';
import { HTTPS, SITE_URL, TRUST_PROXY, ALLOWED_HOSTS } from './config.js';
import { headers } from './headers.js';
import { Halt } from './halt.js';
import { staticFile } from '#platform';
import { home, search, fixtures, results, teams, teamPage, fixturesPage, trainingPage, newsPage, story, staff, partners, photos, movedStory, matchCalendar, trainingCalendar } from './content.js';
import { receive, pass } from './forms.js';
import { page } from './page.js';

const PROTECT = Object.entries(headers(HTTPS));
const buckets = new Map();
export function limit(key, max, ms) {
  const now = Date.now(); let b = buckets.get(key);
  if (!b || b.until < now) buckets.set(key, b = { n: 0, until: now + ms });
  if (++b.n > max) throw new Halt(429, 'That was a lot at once. Wait a minute and try again.');
  if (buckets.size > 5000) for (const [k, v] of buckets) if (v.until < now) buckets.delete(k);
}
const ipOf = req => (TRUST_PROXY && String(req.headers['x-forwarded-for'] || '').split(',').pop().trim().slice(0, 64)) || req.socket.remoteAddress || '?';
function send(req, res, status, body, type, extra = {}) {
  let b = Buffer.from(body); const h = { 'Content-Type': type, Vary: 'Accept-Encoding, Cookie', ...extra };
  if (b.length > 1200 && /\bgzip\b/.test(req.headers['accept-encoding'] || '')) { b = zlib.gzipSync(b); h['Content-Encoding'] = 'gzip'; }
  res.writeHead(status, { ...h, 'Content-Length': b.length }); res.end(req.method === 'HEAD' ? undefined : b);
}
const json = (req, res, status, o) => send(req, res, status, JSON.stringify(o), 'application/json; charset=utf-8', { 'Cache-Control': 'no-store' });

// Addresses from the old website lead to their new homes.
const MOVED = { '/about-us': '/about', '/contact-us': '/contact', '/gallery': '/photos', '/videos': '/#watch', '/join-academy': '/join', '/u13s-registration-form': '/teams/promise', '/category/match-result': '/fixtures', '/category/uncategorized': '/news', '/app.apk': '/' };
const PAGES = {
  '/fixtures': ['fixtures', 'Fixtures and results', 'Every JOFA match: dates, kick-off times, line-ups and scores for all five teams.', fixturesPage],
  '/training': ['training', 'Training days', 'The weekly JOFA training timetable for every team, with times, places and what to bring.', trainingPage],
  '/join': ['join', 'Join JOFA', 'Find the right JOFA team by age and fill in its form. A coach calls you to arrange a first session.', () => ({ teams: teams() })],
  '/meet-the-team': ['people', 'Meet the team', 'The coaches who train JOFA players, and the people who run the academy.', () => ({ teams: teams(), staff: staff() })],
  '/news': ['news', 'News', 'Match reports, club news and videos from Johnny Football Academy.', newsPage],
  '/partners': ['partners', 'Partners', 'Businesses that help young players in Okpanam and Asaba train, travel and play.', () => ({ teams: teams(), partners: partners(), pass: pass() })],
  '/about': ['about', 'Our story', 'How JOFA began, what it stands for and where it is going.', () => ({ teams: teams(), photos: photos().slice(0, 5) })],
  '/photos': ['photos', 'Photos', 'Photos from JOFA matches, training and events.', () => ({ teams: teams(), photos: photos() })],
  '/volunteer': ['volunteer', 'Volunteer', 'Help JOFA as a coach, medic, scout or intern.', () => ({ teams: teams(), pass: pass() })],
  '/contact': ['contact', 'Contact', 'Call, email or send JOFA a message.', () => ({ teams: teams(), pass: pass() })],
  '/privacy': ['privacy', 'Privacy', 'What JOFA stores, why, and how to have it changed or deleted.', () => ({ teams: teams() })],
};
// Forms arrive as small pieces of data, only from our own pages.
async function readJson(req, max = 16384) {
  if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] || '')) throw new Halt(415, 'Send the form from its page.');
  const parts = []; let n = 0; for await (const c of req) { if ((n += c.length) > max) throw new Halt(413, 'That is too long.'); parts.push(c); }
  try { return JSON.parse(Buffer.concat(parts).toString('utf8')); } catch { throw new Halt(400, 'The form did not arrive whole. Try again.'); }
}
const ours = req => req.headers.origin === `${HTTPS ? 'https' : 'http'}://${req.headers.host}` && ['same-origin', undefined].includes(req.headers['sec-fetch-site']);

export async function listener(req, res) {
  for (const [k, v] of PROTECT) res.setHeader(k, v);
  let path = '/';
  try {
    if (!ALLOWED_HOSTS.has(req.headers.host)) throw new Halt(421, 'Unknown address.');
    const form = req.method === 'POST' && req.url.match(/^\/api\/form\/([a-z]{1,20})$/)?.[1];
    if (form) {
      path = '/api/form'; if (!ours(req)) throw new Halt(403, 'Send the form from its page.');
      limit('form:' + ipOf(req), 12, 600e3); const r = receive(form, await readJson(req)); return json(req, res, r.status, r.body);
    }
    if (!['GET', 'HEAD'].includes(req.method)) { res.setHeader('Allow', 'GET, HEAD'); throw new Halt(405, 'Not allowed.'); }
    if (req.url.length > 2000 || !req.url.startsWith('/') || req.url.startsWith('//')) throw new Halt(400, 'That address is not right.');
    const u = new URL(req.url, 'http://x'); path = u.pathname;
    if (staticFile(req, res, path)) return;
    if (/^\/people\/[a-z0-9-]+\.webp$/.test(path) && staticFile(req, res, '/img/placeholder.svg')) return; // photos are not in the public code
    if (path !== '/' && path.endsWith('/')) path = path.replace(/\/+$/, '') || '/';
    if (path === '/api/search') { limit('find:' + ipOf(req), 90, 60e3); return json(req, res, 200, { results: search(u.searchParams.get('q') || '') }); }
    if (path === '/api/match') { limit('match:' + ipOf(req), 120, 60e3); const id = Number(u.searchParams.get('id')), m = Number.isSafeInteger(id) && [...fixtures(new Date(), 60), ...results(200)].find(x => x.id === id); if (!m) throw new Halt(404, 'That match is not here.'); return json(req, res, 200, m); }
    if (Object.hasOwn(MOVED, path)) { res.writeHead(301, { Location: MOVED[path] }); return res.end(); }
    const ics = path === '/matches.ics' ? matchCalendar : path === '/training.ics' ? trainingCalendar : null;
    if (ics) { limit('ics:' + ipOf(req), 30, 60e3); const q = u.searchParams.get('team') || '', t = teams().some(x => x.slug === q) ? q : ''; return send(req, res, 200, ics(t, new URL(SITE_URL).hostname), 'text/calendar; charset=utf-8', { 'Content-Disposition': `attachment; filename="jofa-${path.slice(1, -4)}${t && '-' + t}.ics"`, 'Cache-Control': 'no-cache' }); }
    const html = (status, view) => send(req, res, status, page(view, /(?:^|;\s*)jofa-theme=light(?:;|$)/.test(req.headers.cookie || '')), 'text/html; charset=utf-8', { 'Cache-Control': 'private, no-cache' });
    if (path === '/') return html(200, { name: 'home', data: home() });
    if (Object.hasOwn(PAGES, path)) { const [name, title, about, data] = PAGES[path]; return html(200, { name, title, about, path, data: data() }); }
    const team = path.match(/^\/teams\/([a-z]+)$/)?.[1], t = team && teamPage(team); if (t) return html(200, { name: 'team', title: `JOFA ${t.team.name}`, about: t.team.about, path, data: { ...t, pass: pass() } });
    if (path === '/teams') { res.writeHead(301, { Location: '/join' }); return res.end(); }
    const slug = path.match(/^\/news\/([a-z0-9-]{1,140})$/)?.[1], n = slug && story(slug); if (n) return html(200, { name: 'story', title: n.story.title, about: n.story.intro, path, data: n });
    // Stories used to sit at the top level.
    const was = path.match(/^\/([a-z0-9-]{4,140})$/)?.[1], to = was && movedStory(was); if (to) { res.writeHead(301, { Location: `/news/${to}` }); return res.end(); }
    return html(404, { name: 'missing', title: 'Page not found', data: { teams: teams() } });
  } catch (e) {
    if (!e.status) console.error(req.method, path, e);
    if (res.headersSent) return res.destroy();
    const status = e.status || 500, msg = e.status ? e.message : 'Something went wrong. Try again.';
    if (path.startsWith('/api/')) return json(req, res, status, { error: msg });
    send(req, res, status, msg, 'text/plain; charset=utf-8', { 'Cache-Control': 'no-store' });
  }
}
