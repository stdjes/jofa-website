// The whole public site: pages, search and files.
import { HTTPS, SITE_URL, ALLOWED_HOSTS, ADMIN_SITE, adminHost } from './config.js';
import { headers } from './headers.js';
import { Halt } from './halt.js';
import { limit, ipOf, send, json, readJson, ours } from './http.js';
import { staticFile, media, adminPath, privatePath } from '#platform';
import { adminApi, adminPage, adminApp, adminFile, adminPic } from './admin/api.js';
import { longDate, home, search, fixtures, results, teams, teamPage, fixturesPage, trainingPage, newsPage, story, staff, partners, photos, movedStory, matchCalendar, trainingCalendar, eventCalendar, eventsPage, joinPage, matchPage, matchBySlug, matchArt, resultsPage, aboutPage, playersPage, playerPage, galleryPage, clips } from './content.js';
import { receive, pass } from './forms.js';
import { cardApi, cardPage } from './card.js';
import { electionApi, electionPage } from './elections.js';
import { surveyApi, surveyPage, surveyPath } from './survey.js';
import { registerApi, registerPage } from './register.js';
import { robots, sitemap, summary, teamTitle, AREA } from './seo.js';
import { page, whole } from './page.js';
import { start } from './send.js';
import { pushApi, start as watch } from './push.js';
import { announce } from './release.js';

const ADMIN = adminPath(), INSIDE = privatePath(), SURVEY = surveyPath(); // private: any other address, /admin, /card and /elections included, is simply not found
start(); // emails left waiting when the site last stopped
watch(); // and notifications
try { announce(); } catch (e) { console.error('version email not written', e.message); }
const PROTECT = Object.entries(headers(HTTPS)), PUBLIC = headers(HTTPS, 'public')['Content-Security-Policy'];
// Addresses from the old website lead to their new homes.
const MOVED = { '/teams/ellas': '/teams/sempres', '/about-us': '/about', '/contact-us': '/contact', '/gallery': '/photos', '/join-academy': '/join', '/u13s-registration-form': '/teams/promise', '/category/match-result': '/results', '/category/uncategorized': '/news', '/app.apk': '/',
  '/home': '/',
  '/sitemap_index.xml': '/sitemap.xml', '/wp-sitemap.xml': '/sitemap.xml',
  '/disappointing-result-in-westend': '/news/tough-outing-for-jofa-a-3-1-defeat-at-westend-mix-secondary-school',
  '/even-a-pressure-cooker-cooks-beans-the-elites-are-boiling-over-but-they-are-not-cooking': '/news',
  '/jofa-talent-set-for-debut-match-against-leaders-fc': '/news/jofa-talent-set-for-debut-match-against-leaders-fc-2',
  '/matchday-jofa-talent-set-to-make-their-debut-against-leaders-fc': '/matches/leaders-fc-v-talents',
  '/starting-xi': '/matches/leaders-fc-v-talents',
  '/upcoming-match-between-jofa-leaders-football-club-heavenpoint-high-school': '/matches/leaders-fc-v-talents',
  '/the-light-that-may-never-reach-us': '/news',
  '/the-light-that-may-never-reach-us-2': '/news' };
// Five photos spread across the gallery; a wide one goes in the wide space.
const mix = list => { const wide = list.filter(p => p.wide), tall = list.filter(p => !p.wide), n = Math.max(1, Math.floor(tall.length / 4)), t = [0, 1, 2, 3].map(k => tall[k * n]); return [t[0], wide[0], t[1], wide[1] || t[2], wide[2] || t[3]].filter((p, k, a) => p && a.indexOf(p) === k); };
const PAGES = {
  '/fixtures': ['fixtures', 'Fixtures', fixturesPage],
  '/results': ['results', 'Results', resultsPage],
  '/training': ['training', 'Training days', trainingPage],
  '/join': ['join', 'Join JOFA', joinPage],
  '/events': ['events', 'Upcoming events', eventsPage],
  '/safety': ['safety', 'Keeping players safe', () => ({ teams: teams() })],
  '/meet-the-team': ['people', 'Coaches & staff', () => ({ teams: teams(), staff: staff() })],
  '/news': ['news', 'News and updates', newsPage],
  '/partners': ['partners', 'Partners', () => ({ teams: teams(), partners: partners(), pass: pass() })],
  '/about': ['about', 'Our story', () => ({ ...aboutPage(), photos: mix(photos()) })],
  '/photos': ['photos', 'Photos', galleryPage],
  '/videos': ['videos', 'Videos', () => ({ teams: teams(), clips: clips() })],
  '/players': ['players', 'Player profiles', playersPage],
  '/volunteer': ['volunteer', 'Volunteer', () => ({ teams: teams(), pass: pass() })],
  '/contact': ['contact', 'Contact', () => ({ teams: teams(), pass: pass() })],
  '/privacy': ['privacy', 'Privacy policy', () => ({ teams: teams() })],
};
export async function listener(req, res) {
  for (const [k, v] of PROTECT) res.setHeader(k, v);
  let path = '/';
  try {
    if (!ALLOWED_HOSTS.has(req.headers.host)) throw new Halt(421, 'Unknown address.');
    if (ADMIN_SITE) {
      const theirs = req.headers.host === adminHost, asked = req.url.split(/[?#]/)[0], admin = asked === ADMIN || asked.startsWith(ADMIN + '/');
      // The admin's own address has the admin, its pictures and its files, and nothing else. Search engines are told to stay out.
      if (theirs) { res.setHeader('X-Robots-Tag', 'noindex, nofollow'); if (!admin && !/^\/(assets|img|media|people|snd)\/|^\/[a-z-]+\.(js|css)$/.test(asked)) throw new Halt(404, 'That page is not here.'); }
      // The old link leads to the new one. A page still open on the old one is told, and phones signed up there can still say that a message arrived.
      else if (admin && req.url !== ADMIN + '/do/chatgot') { res.setHeader('Referrer-Policy', 'no-referrer'); if (!['GET', 'HEAD'].includes(req.method)) { path = '/api/admin'; throw new Halt(410, 'The admin has moved to its own address. Close this page and open your admin link again.'); } res.writeHead(302, { Location: ADMIN_SITE + req.url, 'Cache-Control': 'no-store' }); return res.end(); }
    }
    if (req.url.startsWith(ADMIN + '/do/')) { path = '/api/admin'; return await adminApi(req, res, req.url.slice(ADMIN.length + 4)); }
    const form = req.method === 'POST' && req.url.match(/^\/api\/form\/([a-z]{1,20})$/)?.[1];
    if (form) {
      path = '/api/form'; if (!ours(req)) throw new Halt(403, 'Send the form from its page.');
      limit('form:' + ipOf(req), 12, 600e3); const r = receive(form, await readJson(req)); return json(req, res, r.status, r.body);
    }
    const bell = req.method === 'POST' && req.url.match(/^\/api\/push\/([a-z]{1,8})$/)?.[1]; if (bell) { path = '/api/push'; return await pushApi(req, res, bell); }
    if (req.method === 'POST' && req.url.startsWith(SURVEY + '/do/')) { path = 'the survey'; return await surveyApi(req, res, req.url.slice(SURVEY.length + 4)); }
    if (req.method === 'POST' && req.url.startsWith(INSIDE + '/')) {
      const [, page, act] = req.url.slice(INSIDE.length).match(/^\/(card|elections|register|report)\/do\/([a-z]{1,10})$/) || []; path = 'a private page'; if (!page) throw new Halt(404, 'That is not here.');
      return await ({ card: cardApi, elections: electionApi, register: registerApi, report: registerApi })[page](req, res, act);
    }
    if (!['GET', 'HEAD'].includes(req.method)) { res.setHeader('Allow', 'GET, HEAD'); throw new Halt(405, 'Not allowed.'); }
    if (req.url.length > 2000 || !req.url.startsWith('/') || req.url.startsWith('//')) throw new Halt(400, 'That address is not right.');
    const u = new URL(req.url, 'http://x'); path = u.pathname;
    if (staticFile(req, res, path)) return;
    const pic = path.match(/^\/media\/([a-f0-9]{32}\.(webp|jpg|png))$/); if (pic) { const b = await media.get(pic[1]); if (!b) throw new Halt(404, 'That picture is not here.'); return send(req, res, 200, b, { webp: 'image/webp', jpg: 'image/jpeg', png: 'image/png' }[pic[2]], { 'Cache-Control': 'public, max-age=86400' }); }
    if (path === ADMIN + '/attendance') { path = 'the admin page'; return cardPage(req, res, true); }
    if (path === ADMIN + '/survey') { path = 'the admin page'; return surveyPage(req, res, true); }
    const shared = path.startsWith(ADMIN + '/chat/') && path.slice(ADMIN.length + 6).match(/^(\d{1,12})(\/save)?$/); if (shared) { path = 'a file in the chat'; return adminFile(req, res, +shared[1], !!shared[2]); }
    const pict = path.startsWith(ADMIN + '/pic/') && path.slice(ADMIN.length + 5).match(/^(\d{1,9})-([a-f0-9]{16})$/); if (pict) { path = 'a profile picture'; return adminPic(req, res, +pict[1], pict[2]); }
    if (path === ADMIN + '/app.webmanifest') { path = 'the admin page'; return adminApp(req, res); }
    if (path === ADMIN || path === ADMIN + '/preview') { const show = path !== ADMIN; path = 'the admin page'; return adminPage(req, res, show); }
    if (/^\/people\/[a-z0-9-]+\.webp$/.test(path) && staticFile(req, res, '/img/placeholder.svg')) return; // photos are not in the public code
    if (path !== '/' && path.endsWith('/')) path = path.replace(/\/+$/, '') || '/';
    if (path === '/api/search') { limit('find:' + ipOf(req), 90, 60e3); return json(req, res, 200, { results: search(u.searchParams.get('q') || '') }); }
    if (path === '/api/match') { limit('match:' + ipOf(req), 120, 60e3); const id = Number(u.searchParams.get('id')), m = Number.isSafeInteger(id) && [...fixtures(new Date(), 60), ...results(200)].find(x => x.id === id); if (!m) throw new Halt(404, 'That match is not here.'); return json(req, res, 200, { ...m, ...matchArt(m) }); }
    if (Object.hasOwn(MOVED, path)) { res.writeHead(301, { Location: MOVED[path] }); return res.end(); }
    const ics = path === '/matches.ics' ? matchCalendar : path === '/training.ics' ? trainingCalendar : path === '/events.ics' ? eventCalendar : null;
    if (ics) { limit('ics:' + ipOf(req), 30, 60e3); const q = u.searchParams.get('team') || '', t = teams().some(x => x.slug === q) ? q : ''; return send(req, res, 200, ics(t, new URL(SITE_URL).hostname, new Date(), path === '/matches.ics' && /^\d{1,9}$/.test(u.searchParams.get('match') || '') ? +u.searchParams.get('match') : 0), 'text/calendar; charset=utf-8', { 'Content-Disposition': `attachment; filename="jofa-${path.slice(1, -4)}${t && '-' + t}.ics"`, 'Cache-Control': 'no-cache' }); }
    const html = (status, view) => live ? json(req, res, 200, fresh(status, whole(view))) : send(req, res, status, page(view, /(?:^|;\s*)jofa-theme=light(?:;|$)/.test(req.headers.cookie || '')), 'text/html; charset=utf-8', { 'Cache-Control': 'private, no-cache', 'Content-Security-Policy': PUBLIC });
    // What an open page asks for, again and again, so that anything new shows without loading it again. It is told only what has changed.
    const live = path === '/api/live', fresh = (status, w) => w.v === u.searchParams.get('v') ? { v: w.v, b: w.b } : { v: w.v, b: w.b, bell: w.site.bell, ...(status === 200 ? { view: w } : {}) };
    if (live) { limit('live:' + ipOf(req), 900, 60e3); path = u.searchParams.get('at') || ''; if (!/^\/[a-z0-9/-]{0,160}$/.test(path) || [ADMIN, INSIDE, SURVEY].some(p => path.startsWith(p))) throw new Halt(404, 'That page is not here.'); }
    if (path === INSIDE + '/card') { path = 'a private page'; return cardPage(req, res); } // the page behind a card
    if (path === INSIDE + '/elections') { path = 'a private page'; return electionPage(req, res); } // shows nothing without the rest of the link
    if (path === SURVEY) { path = 'the survey'; return surveyPage(req, res); } // shared freely after training, and never listed
    if (path === INSIDE + '/register') { path = 'a private page'; return registerPage(req, res); } // staff sign in here to scan cards
    if (path === INSIDE + '/report') { path = 'a private page'; return registerPage(req, res, 'reports'); } // and here, with the same sign-in, to write a report
    if (path === '/robots.txt') return send(req, res, 200, robots(), 'text/plain; charset=utf-8', { 'Cache-Control': 'public, max-age=3600' });
    if (path === '/sitemap.xml') { limit('map:' + ipOf(req), 30, 60e3); return send(req, res, 200, sitemap(Object.keys(PAGES)), 'application/xml; charset=utf-8', { 'Cache-Control': 'public, max-age=3600' }); }
    if (path === '/llms.txt') { limit('map:' + ipOf(req), 30, 60e3); return send(req, res, 200, summary(), 'text/plain; charset=utf-8', { 'Cache-Control': 'public, max-age=3600' }); }
    if (path === '/') return html(200, { name: 'home', data: home() });
    if (Object.hasOwn(PAGES, path)) { const [name, title, data] = PAGES[path]; return html(200, { name, title, path, data: data() }); }
    const team = path.match(/^\/teams\/([a-z]+)$/)?.[1], t = team && teamPage(team); if (t) return html(200, { name: 'team', title: teamTitle(t.team), about: `${t.team.about} JOFA is a football academy in ${AREA}.`, path, data: { ...t, pass: pass() } });
    const who = path.match(/^\/players\/([a-z0-9-]{1,80})$/)?.[1], pp = who && playerPage(who); if (pp) { if (pp.player.slug !== who) { res.writeHead(302, { Location: '/players/' + pp.player.slug }); return res.end(); } return html(200, { name: 'player', title: `${pp.player.name}, JOFA ${pp.player.teamName}`, about: `${pp.player.position} for JOFA ${pp.player.teamName}.`, path, hide: true, data: pp }); }
    if (path === '/teams') { res.writeHead(301, { Location: '/join' }); return res.end(); }
    const slug = path.match(/^\/news\/([a-z0-9-]{1,140})$/)?.[1], n = slug && story(slug); if (n) return html(200, { name: 'story', title: n.story.title, about: n.story.intro, path, data: n });
    const mid = path.match(/^\/matches\/([a-z0-9-]{1,150})$/)?.[1], hit = mid && (/^\d{1,9}$/.test(mid) ? matchPage(+mid)?.match : matchBySlug(mid)); // old addresses were numbers
    if (hit && hit.slug !== mid) { res.writeHead(302, { Location: `/matches/${hit.slug}` }); return res.end(); }
    const mp = hit && matchPage(hit.id); if (mp) return html(200, { name: 'match', title: `${mp.match.title}, ${longDate(mp.match.iso.slice(0, 10))}`, about: mp.match.score ? `${mp.match.title}, ${mp.match.score}, ${mp.match.date}. The score, scorers and summary from JOFA, a football academy in ${AREA}.` : `${mp.match.title}: ${mp.match.long}, ${mp.match.time}, ${mp.match.venue}. A match with JOFA, a football academy in ${AREA}.`, path, data: mp });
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
