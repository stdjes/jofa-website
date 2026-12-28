// What search engines and shared links are told about each page.
import { SITE_URL, HTTPS } from './config.js';
import { teams, news, fixtures, results } from './content.js';
const xml = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const robots = () => HTTPS ? `User-agent: *\nDisallow: /api/\n\nSitemap: ${SITE_URL}/sitemap.xml\n` : 'User-agent: *\nDisallow: /\n';
export const sitemap = pages => `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${['/', ...pages, ...teams().map(t => '/teams/' + t.slug), ...news(200).map(n => '/news/' + n.slug), ...[...fixtures(new Date(), 60), ...results(100)].map(m => '/matches/' + m.slug)].map(p => `<url><loc>${xml(SITE_URL + p)}</loc></url>`).join('')}</urlset>`;
// Facts about the page in the form search engines read. Only what the page itself shows.
export function facts(view) {
  const club = { '@type': 'SportsOrganization', name: 'Johnny Football Academy', alternateName: 'JOFA', sport: 'Football', url: SITE_URL + '/', logo: SITE_URL + '/img/icon-512.png' }, d = view.data, place = name => ({ '@type': 'Place', name, address: { '@type': 'PostalAddress', addressRegion: 'Delta State', addressCountry: 'NG' } });
  const o = view.name === 'home' ? { ...club, telephone: view.site.phone, email: view.site.email, foundingDate: '2024-06-15', address: { '@type': 'PostalAddress', addressLocality: 'Okpanam', addressRegion: 'Delta State', addressCountry: 'NG' }, sameAs: ['facebook', 'instagram', 'tiktok', 'youtube'].map(k => view.site[k]).filter(Boolean) }
    : view.name === 'match' ? { '@type': 'SportsEvent', name: d.match.title, startDate: d.match.iso + ':00+01:00', sport: 'Football', location: place(d.match.venue), competitor: [{ '@type': 'SportsTeam', name: 'JOFA ' + d.match.name }, { '@type': 'SportsTeam', name: d.match.club }], organizer: club }
      : view.name === 'events' ? { '@type': 'ItemList', itemListElement: d.events.map((e, i) => ({ '@type': 'ListItem', position: i + 1, item: { '@type': 'Event', name: e.title, startDate: e.iso, ...(e.state ? { eventStatus: `https://schema.org/Event${e.state === 'Postponed' ? 'Postponed' : 'Rescheduled'}` } : {}), location: place(e.place), organizer: club, ...(e.about ? { description: e.about } : {}) } })) }
        : view.name === 'join' && d.faqs.length ? { '@type': 'FAQPage', mainEntity: d.faqs.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) }
          : view.name === 'story' ? { '@type': 'NewsArticle', headline: d.story.title, description: d.story.intro, image: SITE_URL + d.story.image, publisher: club } : null;
  return o && { '@context': 'https://schema.org', ...o };
}
