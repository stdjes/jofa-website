// Wraps a prepared React page in its document.
import crypto from 'node:crypto';
import { cssOf, fileOf } from './assets.js';
import { details } from './content.js';
import { render } from '../dist/server/entry-server.js';
import { SITE_URL, HTTPS } from './config.js';
import { facts } from './seo.js';
import { WORDS } from './copy.js';
import { surveyList } from './survey.js';
const css = cssOf('src/entry-client.jsx'), script = fileOf('src/entry-client.jsx');
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
// The page's content travels as plain data. "<" is escaped so nothing in it can close the tag.
const data = o => JSON.stringify(o).replace(/[<>&\u2028\u2029]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
const say = (v, k) => v.site.words[`${v.name}.${k}`] ?? WORDS[`${v.name}.${k}`];
// Everything a page shows. "v" is a short mark of it, so an open page can ask whether anything has changed since, and "b" is the version of the website's own files.
// The time and the form's slip are different on every visit, so they do not count as a change.
const BUILD = crypto.createHash('sha256').update(`${script} ${css}`).digest('base64url').slice(0, 10);
export function whole(view) {
  view.site = details(); view.site.survey = surveyList(); if (view.name !== 'home') view.site.notices = []; // the announcement bar is on the home page only
  view.b = BUILD; view.v = crypto.createHash('sha256').update(JSON.stringify(view, (k, x) => k === 'now' || k === 'pass' ? undefined : x)).digest('base64url').slice(0, 16); return view;
}
export function page(view, light) {
  whole(view);
  const tab = say(view, 'tab') || view.title, title = view.name === 'home' ? tab : `${tab} | JOFA`;
  const about = view.about || say(view, 'google') || view.site.words['home.google'] || WORDS['home.google'], path = view.name === 'home' ? '/' : view.path;
  // The picture WhatsApp and others show beside a shared link.
  const pic = view.name === 'story' ? view.data.story.image : '/img/share.png', ld = facts(view);
  return `<!doctype html><html lang="en"${light ? '' : ' class="dark"'}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>${esc(title)}</title><meta name="description" content="${esc(about)}"><meta name="theme-color" content="${light ? '#F7F4EA' : '#24231F'}"><script src="/theme.js"></script>${path && HTTPS && !view.hide ? `<link rel="canonical" href="${esc(SITE_URL + path)}"><meta name="robots" content="max-image-preview:large">` : '<meta name="robots" content="noindex">'}<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(about)}"><meta property="og:type" content="${view.name === 'story' ? 'article' : 'website'}"><meta property="og:site_name" content="Johnny Football Academy"><meta property="og:locale" content="en_NG">${path ? `<meta property="og:url" content="${esc(SITE_URL + path)}">` : ''}<meta property="og:image" content="${esc(SITE_URL + pic)}">${pic === '/img/share.png' ? '<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="The JOFA crest">' : ''}<meta name="twitter:card" content="summary_large_image"><meta name="format-detection" content="telephone=no"><meta name="apple-mobile-web-app-title" content="JOFA"><link rel="manifest" href="/site.webmanifest"><link rel="apple-touch-icon" href="/img/icon-180.png">${ld ? `<script type="application/ld+json">${data(ld)}</script>` : ''}<link rel="icon" type="image/webp" href="/img/crest-icon.webp">${css.map(c => `<link rel="stylesheet" href="/${c}">`).join('')}<noscript><link rel="stylesheet" href="/noscript.css"></noscript>${view.name === 'home' ? '<link rel="preload" as="image" href="/people/hero-cut.webp">' : ''}<script type="module" src="/${script}"></script></head><body><div id="root">${render(view)}</div><script type="application/json" id="view">${data(view)}</script></body></html>`;
}
