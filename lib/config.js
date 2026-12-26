const env = process.env;
export const PORT = Number(env.PORT || 4400);
export const HOST = env.HOST || '127.0.0.1'; // only this computer can reach the site unless changed on purpose
export const SITE_URL = (env.SITE_URL || `http://localhost:${PORT}`).replace(/\/$/, '');
const site = new URL(SITE_URL);
export const HTTPS = site.protocol === 'https:';
// Only behind a proxy we trust may the visitor's address be read from a header.
export const TRUST_PROXY = env.TRUST_PROXY === '1';
export const ALLOWED_HOSTS = new Set([site.host, ...(HTTPS ? [] : [`127.0.0.1:${PORT}`])]);
// Made-up entries can never show on a public https address.
export const SAMPLES = !HTTPS;
if (HOST !== '127.0.0.1' && !HTTPS) throw new Error('Refusing to start: a public HOST needs SITE_URL to begin with https://');
