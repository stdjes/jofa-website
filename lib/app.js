// The whole public site: pages, search and files.
import zlib from 'node:zlib';
import { HTTPS, TRUST_PROXY, ALLOWED_HOSTS } from './config.js';
import { headers } from './headers.js';
import { Halt } from './halt.js';
import { staticFile } from '#platform';
import { home, search, fixtures, results, teams } from './content.js';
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
const COMING = { '/fixtures': 'Fixtures and results', '/training': 'Training days', '/meet-the-team': 'Meet the team', '/news': 'News', '/partners': 'Partners', '/about': 'Our story', '/photos': 'Photos', '/volunteer': 'Volunteer', '/contact': 'Contact', '/join': 'Join JOFA', '/privacy': 'Privacy' };

export async function listener(req, res) {
  for (const [k, v] of PROTECT) res.setHeader(k, v);
  let path = '/';
  try {
    if (!ALLOWED_HOSTS.has(req.headers.host)) throw new Halt(421, 'Unknown address.');
    if (!['GET', 'HEAD'].includes(req.method)) { res.setHeader('Allow', 'GET, HEAD'); throw new Halt(405, 'Not allowed.'); }
    if (req.url.length > 2000 || !req.url.startsWith('/') || req.url.startsWith('//')) throw new Halt(400, 'That address is not right.');
    const u = new URL(req.url, 'http://x'); path = u.pathname;
    if (staticFile(req, res, path)) return;
    if (/^\/people\/[a-z0-9-]+\.webp$/.test(path) && staticFile(req, res, '/img/placeholder.svg')) return; // photos are not in the public code
    if (path !== '/' && path.endsWith('/')) path = path.replace(/\/+$/, '') || '/';
    if (path === '/api/search') { limit('find:' + ipOf(req), 90, 60e3); return json(req, res, 200, { results: search(u.searchParams.get('q') || '') }); }
    if (path === '/api/match') { limit('match:' + ipOf(req), 120, 60e3); const id = Number(u.searchParams.get('id')), m = Number.isSafeInteger(id) && [...fixtures(new Date(), 60), ...results(200)].find(x => x.id === id); if (!m) throw new Halt(404, 'That match is not here.'); return json(req, res, 200, m); }
    if (Object.hasOwn(MOVED, path)) { res.writeHead(301, { Location: MOVED[path] }); return res.end(); }
    const html = (status, view) => send(req, res, status, page(view, /(?:^|;\s*)jofa-theme=light(?:;|$)/.test(req.headers.cookie || '')), 'text/html; charset=utf-8', { 'Cache-Control': 'private, no-cache' });
    if (path === '/') return html(200, { name: 'home', data: home() });
    const team = path.match(/^\/teams\/([a-z]+)$/)?.[1], t = team && teams().find(x => x.slug === team);
    if (t || Object.hasOwn(COMING, path) || /^\/news\/[a-z0-9-]{1,140}$/.test(path)) return html(200, { name: 'coming', title: t ? `JOFA ${t.name}` : COMING[path] || 'News story', data: { teams: teams() } });
    return html(404, { name: 'missing', title: 'Page not found', data: { teams: teams() } });
  } catch (e) {
    if (!e.status) console.error(req.method, path, e);
    if (res.headersSent) return res.destroy();
    const status = e.status || 500, msg = e.status ? e.message : 'Something went wrong. Try again.';
    if (path.startsWith('/api/')) return json(req, res, status, { error: msg });
    send(req, res, status, msg, 'text/plain; charset=utf-8', { 'Cache-Control': 'no-store' });
  }
}
