// Runs the site on Cloudflare. Files go straight to the visitor; everything else is answered by one
// Durable Object, which holds the database and runs the same code as server.js.
import { DurableObject } from 'cloudflare:workers';
import http from 'node:http';
import { handleAsNodeRequest } from 'cloudflare:node';
import { connect, ring } from './platform.js';
import { headers } from '../lib/headers.js';

const PORT = 8080, MAX = 2 * 2 ** 20;
let server; // one per running copy, shared if the site wakes up again in it
export class Site extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); connect(ctx.storage, env.AI);
    ctx.blockConcurrencyWhile(async () => { const { listener } = await import('../lib/app.js'); if (!server) server = http.createServer(listener).listen(PORT); });
  }
  fetch(request) { return handleAsNodeRequest(PORT, request); }
  async alarm() { await import('../lib/app.js'); await ring({ mail: (await import('../lib/send.js')).deliver, push: (await import('../lib/push.js')).tick, chat: (await import('../lib/admin/chat.js')).deliver }); } // emails and notifications waiting to go
  async remind() { await import('../lib/app.js'); await (await import('../lib/push.js')).tick(); } // matches, training and events that are close
  async listen() { await import('../lib/app.js'); return (await import('../lib/admin/reports.js')).listen(); } // voice notes waiting for their words
  async morning() { await import('../lib/app.js'); return (await import('../lib/admin/reports.js')).morning(); } // writes the summaries that are due
  // Content from the owner's computer. Only before the first owner has signed up, and only with the setup code.
  async load(code, part) { return (await import('./load.js')).load(code, part); }
}
const site = env => env.SITE.get(env.SITE.idFromName('jofa'));
const text = (status, s) => new Response(s, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
// The site sets its own headers on each page. This fills in whatever an answer from here has not set.
const protect = (r, env) => {
  const h = new Headers(r.headers); for (const [k, v] of Object.entries(headers(env.SITE_URL.startsWith('https:')))) if (!h.has(k)) h.set(k, v);
  if (new URL(env.SITE_URL).hostname.endsWith('.workers.dev')) h.set('X-Robots-Tag', 'noindex, nofollow'); // a test address stays out of search
  return new Response(r.body, { status: r.status, headers: h });
};
export default {
  async scheduled(event, env) {
    if (event.cron !== '*/10 * * * *') return site(env).morning(); const r = await Promise.allSettled([site(env).remind(), site(env).listen()]); for (const x of r) if (x.status === 'rejected') console.error('clock', x.reason?.name);
  },
  async fetch(request, env) {
    const url = new URL(request.url), main = new URL(env.SITE_URL), own = env.ADMIN_SITE ? new URL(env.ADMIN_SITE) : null, read = ['GET', 'HEAD'].includes(request.method);
    try {
      // One public address: www and plain http both lead to it.
      if (main.protocol === 'https:' && read && (url.host === 'www.' + main.host || (url.host === main.host && url.protocol === 'http:'))) return protect(new Response(null, { status: 301, headers: { Location: main.origin + url.pathname + url.search } }), env);
      if (own && url.host === own.host && own.protocol === 'https:' && url.protocol === 'http:') return read ? protect(new Response(null, { status: 301, headers: { Location: own.origin + url.pathname + url.search } }), env) : protect(text(421, 'Unknown address.'), env);
      if (url.host !== main.host && url.host !== own?.host) return protect(text(421, 'Unknown address.'), env);
      if (read && /^\/people\/[a-z0-9-]+\.webp$/.test(url.pathname)) return protect(await env.ASSETS.fetch(new URL('/img/placeholder.svg', url)), env); // a photo that is not here
      if (request.method === 'POST' && env.ADMIN_PATH && url.pathname === env.ADMIN_PATH + '/load') {
        if (!(Number(request.headers.get('content-length')) <= MAX)) return protect(text(413, 'That is too large.'), env);
        return protect(Response.json(await site(env).load(request.headers.get('x-setup-code') || '', await request.json())), env);
      }
      // The visitor's address comes from Cloudflare, never from the visitor. Cloudflare does the squeezing on the way out.
      const h = new Headers(request.headers); h.set('x-forwarded-for', request.headers.get('cf-connecting-ip') || '?'); h.delete('accept-encoding');
      return protect(await site(env).fetch(new Request(request, { headers: h, redirect: 'manual' })), env);
    } catch (e) { console.error(request.method, e); return protect(text(500, 'Something went wrong. Try again.'), env); } // never the address: some are private
  },
};
