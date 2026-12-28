// The whole public site: pages, search and files.
import { HTTPS, SITE_URL, ALLOWED_HOSTS } from './config.js';
import { headers } from './headers.js';
import { Halt } from './halt.js';
import { limit, ipOf, send, json, readJson, ours } from './http.js';
import { staticFile, media, adminPath, privatePath } from '#platform';
import { adminApi, adminPage } from './admin/api.js';
import { home, search, fixtures, results, teams, teamPage, fixturesPage, trainingPage, newsPage, story, staff, partners, photos, movedStory, matchCalendar, trainingCalendar, eventCalendar, eventsPage, joinPage, matchPage, matchBySlug, matchArt, resultsPage, aboutPage, playersPage, playerPage, galleryPage, clips } from './content.js';
import { receive, pass } from './forms.js';
import { cardApi, cardPage } from './card.js';
import { electionApi, electionPage } from './elections.js';
import { registerApi, registerPage } from './register.js';
import { robots, sitemap } from './seo.js';
import { page } from './page.js';

const ADMIN = adminPath(), INSIDE = privatePath(); // private: any other address, /admin, /card and /elections included, is simply not found
const PROTECT = Object.entries(headers(HTTPS));
// Addresses from the old website lead to their new homes.
const MOVED = { '/teams/ellas': '/teams/sempres', '/about-us': '/about', '/contact-us': '/contact', '/gallery': '/photos', '/join-academy': '/join', '/u13s-registration-form': '/teams/promise', '/category/match-result': '/results', '/category/uncategorized': '/news', '/app.apk': '/' };
// Five photos spread across the gallery; a wide one goes in the wide space.
const mix = list => { const wide = list.filter(p => p.wide), tall = list.filter(p => !p.wide), n = Math.max(1, Math.floor(tall.length / 4)), t = [0, 1, 2, 3].map(k => tall[k * n]); return [t[0], wide[0], t[1], wide[1] || t[2], wide[2] || t[3]].filter((p, k, a) => p && a.indexOf(p) === k); };
const PAGES = {
  '/fixtures': ['fixtures', 'Fixtures', 'Every JOFA match coming up: dates, kick-off times, places and line-ups for all five teams.', fixturesPage],
  '/results': ['results', 'Results', 'JOFA scores, scorers and match summaries for all five teams.', resultsPage],
  '/training': ['training', 'Training days', 'The weekly JOFA training timetable for every team, with times, places and what to bring.', trainingPage],
  '/join': ['join', 'Join JOFA', 'Find the right JOFA team by age and fill in its form. A coach calls you to arrange a first session.', joinPage],
  '/events': ['events', 'Upcoming events', 'What is on at JOFA: trials, JOFA Day, camps, tournaments and community days, with dates, times and places.', eventsPage],
  '/safety': ['safety', 'Keeping players safe', 'How JOFA looks after the children who train with us, and how to raise a worry.', () => ({ teams: teams() })],
  '/meet-the-team': ['people', 'Coaches & staff', 'The coaches who train JOFA players, and the people who run the academy.', () => ({ teams: teams(), staff: staff() })],
  '/news': ['news', 'News and updates', 'Match reports, player of the month, events, club news and videos from Johnny Football Academy.', newsPage],
  '/partners': ['partners', 'Partners', 'Businesses that help young players in Okpanam and Asaba train, travel and play.', () => ({ teams: teams(), partners: partners(), pass: pass() })],
  '/about': ['about', 'Our story', 'How JOFA began, what it stands for and where it is going.', () => ({ ...aboutPage(), photos: mix(photos()) })],
  '/photos': ['photos', 'Photos', 'Photos from JOFA matches, training and events.', galleryPage],
  '/videos': ['videos', 'Videos', 'Clips from JOFA matches, training and events.', () => ({ teams: teams(), clips: clips() })],
  '/players': ['players', 'Player profiles', 'Meet some of the players of Johnny Football Academy, team by team.', playersPage],
  '/volunteer': ['volunteer', 'Volunteer', 'Help JOFA as a coach, medic, scout or intern.', () => ({ teams: teams(), pass: pass() })],
  '/contact': ['contact', 'Contact', 'Call, email or send JOFA a message.', () => ({ teams: teams(), pass: pass() })],
  '/privacy': ['privacy', 'Privacy policy', 'What JOFA stores, why, and how to have it changed or deleted.', () => ({ teams: teams() })],
};
export async function listener(req, res) {
  for (const [k, v] of PROTECT) res.setHeader(k, v);
  let path = '/';
  try {
    if (!ALLOWED_HOSTS.has(req.headers.host)) throw new Halt(421, 'Unknown address.');
    if (req.url.startsWith(ADMIN + '/do/')) { path = '/api/admin'; return await adminApi(req, res, req.url.slice(ADMIN.length + 4)); }
    const form = req.method === 'POST' && req.url.match(/^\/api\/form\/([a-z]{1,20})$/)?.[1];
    if (form) {
      path = '/api/form'; if (!ours(req)) throw new Halt(403, 'Send the form from its page.');
      limit('form:' + ipOf(req), 12, 600e3); const r = receive(form, await readJson(req)); return json(req, res, r.status, r.body);
    }
    if (req.method === 'POST' && req.url.startsWith(INSIDE + '/')) {
      const [, page, act] = req.url.slice(INSIDE.length).match(/^\/(card|elections|register)\/do\/([a-z]{1,10})$/) || []; path = 'a private page'; if (!page) throw new Halt(404, 'That is not here.');
      return await ({ card: cardApi, elections: electionApi, register: registerApi })[page](req, res, act);
    }
    if (!['GET', 'HEAD'].includes(req.method)) { res.setHeader('Allow', 'GET, HEAD'); throw new Halt(405, 'Not allowed.'); }
    if (req.url.length > 2000 || !req.url.startsWith('/') || req.url.startsWith('//')) throw new Halt(400, 'That address is not right.');
    const u = new URL(req.url, 'http://x'); path = u.pathname;
    if (staticFile(req, res, path)) return;
    const pic = path.match(/^\/media\/([a-f0-9]{32}\.(webp|jpg|png))$/); if (pic) { const b = await media.get(pic[1]); if (!b) throw new Halt(404, 'That picture is not here.'); return send(req, res, 200, b, { webp: 'image/webp', jpg: 'image/jpeg', png: 'image/png' }[pic[2]], { 'Cache-Control': 'public, max-age=86400' }); }
    if (path === ADMIN || path === ADMIN + '/preview') { const show = path !== ADMIN; path = 'the admin page'; return adminPage(req, res, show); }
    if (/^\/people\/[a-z0-9-]+\.webp$/.test(path) && staticFile(req, res, '/img/placeholder.svg')) return; // photos are not in the public code
    if (path !== '/' && path.endsWith('/')) path = path.replace(/\/+$/, '') || '/';
    if (path === '/api/search') { limit('find:' + ipOf(req), 90, 60e3); return json(req, res, 200, { results: search(u.searchParams.get('q') || '') }); }
    if (path === '/api/match') { limit('match:' + ipOf(req), 120, 60e3); const id = Number(u.searchParams.get('id')), m = Number.isSafeInteger(id) && [...fixtures(new Date(), 60), ...results(200)].find(x => x.id === id); if (!m) throw new Halt(404, 'That match is not here.'); return json(req, res, 200, { ...m, ...matchArt(m) }); }
    if (Object.hasOwn(MOVED, path)) { res.writeHead(301, { Location: MOVED[path] }); return res.end(); }
    const ics = path === '/matches.ics' ? matchCalendar : path === '/training.ics' ? trainingCalendar : path === '/events.ics' ? eventCalendar : null;
    if (ics) { limit('ics:' + ipOf(req), 30, 60e3); const q = u.searchParams.get('team') || '', t = teams().some(x => x.slug === q) ? q : ''; return send(req, res, 200, ics(t, new URL(SITE_URL).hostname, new Date(), path === '/matches.ics' && /^\d{1,9}$/.test(u.searchParams.get('match') || '') ? +u.searchParams.get('match') : 0), 'text/calendar; charset=utf-8', { 'Content-Disposition': `attachment; filename="jofa-${path.slice(1, -4)}${t && '-' + t}.ics"`, 'Cache-Control': 'no-cache' }); }
    const html = (status, view) => send(req, res, status, page(view, /(?:^|;\s*)jofa-theme=light(?:;|$)/.test(req.headers.cookie || '')), 'text/html; charset=utf-8', { 'Cache-Control': 'private, no-cache' });
    if (path === INSIDE + '/card') { path = 'a private page'; return cardPage(req, res); } // the page behind a card
    if (path === INSIDE + '/elections') { path = 'a private page'; return electionPage(req, res); } // shows nothing without the rest of the link
    if (path === INSIDE + '/register') { path = 'a private page'; return registerPage(req, res); } // staff sign in here to scan cards
    if (path === '/robots.txt') return send(req, res, 200, robots(), 'text/plain; charset=utf-8', { 'Cache-Control': 'public, max-age=3600' });
    if (path === '/sitemap.xml') { limit('map:' + ipOf(req), 30, 60e3); return send(req, res, 200, sitemap(Object.keys(PAGES)), 'application/xml; charset=utf-8', { 'Cache-Control': 'public, max-age=3600' }); }
    if (path === '/') return html(200, { name: 'home', data: home() });
    if (Object.hasOwn(PAGES, path)) { const [name, title, about, data] = PAGES[path]; return html(200, { name, title, about, path, data: data() }); }
    const team = path.match(/^\/teams\/([a-z]+)$/)?.[1], t = team && teamPage(team); if (t) return html(200, { name: 'team', title: `JOFA ${t.team.name}`, about: t.team.about, path, data: { ...t, pass: pass() } });
    const who = path.match(/^\/players\/([a-z0-9-]{1,80})$/)?.[1], pp = who && playerPage(who); if (pp) { if (pp.player.slug !== who) { res.writeHead(302, { Location: '/players/' + pp.player.slug }); return res.end(); } return html(200, { name: 'player', title: `${pp.player.name}, JOFA ${pp.player.teamName}`, about: `${pp.player.position} for JOFA ${pp.player.teamName}.`, path, hide: true, data: pp }); }
    if (path === '/teams') { res.writeHead(301, { Location: '/join' }); return res.end(); }
    const slug = path.match(/^\/news\/([a-z0-9-]{1,140})$/)?.[1], n = slug && story(slug); if (n) return html(200, { name: 'story', title: n.story.title, about: n.story.intro, path, data: n });
    const mid = path.match(/^\/matches\/([a-z0-9-]{1,150})$/)?.[1], hit = mid && (/^\d{1,9}$/.test(mid) ? matchPage(+mid)?.match : matchBySlug(mid)); // old addresses were numbers
    if (hit && hit.slug !== mid) { res.writeHead(302, { Location: `/matches/${hit.slug}` }); return res.end(); }
    const mp = hit && matchPage(hit.id); if (mp) return html(200, { name: 'match', title: mp.match.title, about: mp.match.score ? `${mp.match.score}. ${mp.match.date}.` : `${mp.match.long}, ${mp.match.time}, ${mp.match.venue}.`, path, data: mp });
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
