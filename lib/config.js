const env = process.env;
export const PORT = Number(env.PORT || 4400);
export const HOST = env.HOST || '127.0.0.1'; // only this computer can reach the site unless changed on purpose
export const SITE_URL = (env.SITE_URL || `http://localhost:${PORT}`).replace(/\/$/, '');
const site = new URL(SITE_URL);
export const HTTPS = site.protocol === 'https:';
// Where a fingerprint or face may be used: this address, and any others the site is also reached by (PASSKEY_SITES, with
// PASSKEY_RP the domain they share), so that one set-up works on all of them. Each address goes with the name its keys are made for.
export const KEY_SITES = new Map([[site.origin, site.hostname]]);
// The admin can have an address of its own under the same name, such as https://something.example.org, so that phones see two separate apps.
// It comes from ADMIN_SITE and is never written here. Keys made on the main address work there too. Without it, the admin stays on the main address.
export const ADMIN_SITE = (env.ADMIN_SITE || '').trim(), adminHost = ADMIN_SITE && new URL(ADMIN_SITE).host;
if (ADMIN_SITE) { const u = new URL(ADMIN_SITE); if (u.origin !== ADMIN_SITE || u.protocol !== site.protocol || u.port !== site.port || !u.hostname.endsWith('.' + site.hostname) || u.hostname === 'www.' + site.hostname) throw new Error('ADMIN_SITE must be a full address under SITE_URL, without a path.'); KEY_SITES.set(u.origin, site.hostname); }
for (const o of (env.PASSKEY_SITES || '').split(/\s+/).filter(Boolean)) { const u = new URL(o), rp = env.PASSKEY_RP || u.hostname; if (u.protocol !== 'https:' || u.origin !== o || (u.hostname !== rp && !u.hostname.endsWith('.' + rp)) || !rp.includes('.')) throw new Error('PASSKEY_SITES needs full https:// addresses under PASSKEY_RP.'); KEY_SITES.set(o, rp); }
// Only behind a proxy we trust may the visitor's address be read from a header.
export const TRUST_PROXY = env.TRUST_PROXY === '1';
export const ALLOWED_HOSTS = new Set([site.host, ...(ADMIN_SITE ? [adminHost] : []), ...(HTTPS ? [] : [`127.0.0.1:${PORT}`])]);
// Made-up entries never show on a public https address, except a workers.dev test address that asks for them.
export const SAMPLES = !HTTPS || (env.SHOW_SAMPLES === '1' && site.hostname.endsWith('.workers.dev'));
if (HOST !== '127.0.0.1' && !HTTPS) throw new Error('Refusing to start: a public HOST needs SITE_URL to begin with https://');
