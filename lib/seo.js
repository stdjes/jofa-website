// What search engines and shared links are told about each page.
import { SITE_URL, HTTPS } from './config.js';
import { teams, news, fixtures, results, newsDays } from './content.js';
const xml = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const robots = () => HTTPS ? `User-agent: *\nDisallow: /api/\n\nSitemap: ${SITE_URL}/sitemap.xml\n` : 'User-agent: *\nDisallow: /\n';
export function sitemap(pages) {
  const day = newsDays(), url = (p, d) => `<url><loc>${xml(SITE_URL + p)}</loc>${d ? `<lastmod>${d}</lastmod>` : ''}</url>`;
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${['/', ...pages, ...teams().map(t => '/teams/' + t.slug)].map(p => url(p)).join('')}${news(200).map(n => url('/news/' + n.slug, day[n.slug])).join('')}${[...fixtures(new Date(), 60), ...results(100)].map(m => url('/matches/' + m.slug)).join('')}</urlset>`;
}
// Asaba leads, as the city people search for. Okpanam, where the academy is, sits beside it.
export const AREA = 'Asaba and Okpanam, Delta State, Nigeria';
// "Under 13" becomes "JOFA Promise: Under 13 Football in Asaba".
export const teamTitle = t => `JOFA ${t.name}: ${`${t.ages.replace(/ team$/i, '').replace(' boys', ' Boys')} Football`.trim()} in Asaba`;
const UP = { fixtures: ['Fixtures', '/fixtures'], results: ['Results', '/results'], news: ['News', '/news'], teams: ['Join JOFA', '/join'] };
// Where the page sits, which search engines can show in place of its address.
function trail(view) {
  const up = UP[view.name === 'match' ? view.data.match.score ? 'results' : 'fixtures' : { story: 'news', team: 'teams' }[view.name]]; if (!up) return null;
  return { '@type': 'BreadcrumbList', itemListElement: [['Home', '/'], up, [view.name === 'team' ? `JOFA ${view.data.team.name}` : view.title, view.path]].map(([name, at], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE_URL + at })) };
}
// Facts about the page in the form search engines read. Only what the page itself shows.
export function facts(view) {
  const club = { '@type': 'SportsOrganization', name: 'Johnny Football Academy', alternateName: 'JOFA', sport: 'Football', url: SITE_URL + '/', logo: SITE_URL + '/img/icon-512.png' }, d = view.data, place = name => ({ '@type': 'Place', name, address: { '@type': 'PostalAddress', addressRegion: 'Delta State', addressCountry: 'NG' } });
  const o = view.name === 'home' ? { ...club, telephone: view.site.phone, email: view.site.email, foundingDate: '2024-06-15', address: { '@type': 'PostalAddress', addressLocality: 'Okpanam', addressRegion: 'Delta State', addressCountry: 'NG' }, areaServed: ['Asaba', 'Okpanam', 'Delta State'].map(name => ({ '@type': 'Place', name: `${name}, Nigeria` })), sameAs: ['facebook', 'instagram', 'tiktok', 'youtube'].map(k => view.site[k]).filter(Boolean) }
    : view.name === 'match' ? { '@type': 'SportsEvent', name: d.match.title, startDate: d.match.iso + ':00+01:00', sport: 'Football', location: place(d.match.venue), competitor: [{ '@type': 'SportsTeam', name: 'JOFA ' + d.match.name }, { '@type': 'SportsTeam', name: d.match.club }], organizer: club }
      : view.name === 'events' ? { '@type': 'ItemList', itemListElement: d.events.map((e, i) => ({ '@type': 'ListItem', position: i + 1, item: { '@type': 'Event', name: e.title, startDate: e.iso, ...(e.state ? { eventStatus: `https://schema.org/Event${e.state === 'Postponed' ? 'Postponed' : 'Rescheduled'}` } : {}), location: place(e.place), organizer: club, ...(e.about ? { description: e.about } : {}) } })) }
        : view.name === 'join' && d.faqs.length ? { '@type': 'FAQPage', mainEntity: d.faqs.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) }
          : view.name === 'story' ? { '@type': 'NewsArticle', headline: d.story.title, description: d.story.intro, image: SITE_URL + d.story.image, datePublished: d.story.day, author: club, publisher: club }
            : view.name === 'team' ? { '@type': 'SportsTeam', name: `JOFA ${d.team.name}`, sport: 'Football', url: SITE_URL + view.path, description: d.team.about, memberOf: club } : null;
  const site = view.name === 'home' && { '@type': 'WebSite', name: 'Johnny Football Academy', alternateName: 'JOFA', url: SITE_URL + '/' }, list = [o, site, trail(view)].filter(Boolean);
  return !list.length ? null : list.length === 1 ? { '@context': 'https://schema.org', ...list[0] } : { '@context': 'https://schema.org', '@graph': list };
}
