// Web push, written from its standards: RFC 8291 and 8188 lock the message so only the phone can read it, and RFC 8292 signs it so the push service knows
// who sent it. It uses WebCrypto, which a computer and Cloudflare both have.
const S = globalThis.crypto.subtle, EC = { name: 'ECDH', namedCurve: 'P-256' }, SIGN = { name: 'ECDSA', namedCurve: 'P-256' }, u = b => Buffer.from(b).toString('base64url'), bin = s => Buffer.from(s, 'base64url');
const derive = async (salt, from, info, n) => Buffer.from(await S.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, await S.importKey('raw', from, 'HKDF', false, ['deriveBits']), n * 8));
const point = k => S.importKey('raw', k, EC, true, []);
// The address a browser gives is one this server will call, so only the real push services are accepted: Google (Chrome, Edge on Android, Samsung), Mozilla, Apple and Windows.
const PLACES = /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)+push\.apple\.com|([a-z0-9-]+\.)+notify\.windows\.com)$/;
export function goodPlace(s) {
  if (typeof s !== 'string' || s.length > 1000 || !/^https:\/\/[\x21-\x7e]+$/.test(s)) return false; try { const x = new URL(s); return x.protocol === 'https:' && !x.port && !x.username && !x.password && !x.hash && (x.pathname + x.search).length > 8 && PLACES.test(x.hostname) && x.href === s; } catch { return false; }
}
// What a browser hands over, checked piece by piece. Answers null for anything else.
export async function readSub(o) {
  const k = o?.keys; if (!goodPlace(o?.endpoint) || typeof k?.p256dh !== 'string' || typeof k.auth !== 'string' || k.p256dh.length > 100 || k.auth.length > 40) return null;
  const p = bin(k.p256dh), a = bin(k.auth); if (p.length !== 65 || p[0] !== 4 || a.length !== 16) return null; try { await point(p); } catch { return null; } return { endpoint: o.endpoint, p256dh: u(p), auth: u(a) };
}
// The site's own key pair. The public half goes to browsers, and the private half never leaves the server.
export async function newKeys() { const k = await S.generateKey(SIGN, true, ['sign', 'verify']); return { pub: u(await S.exportKey('raw', k.publicKey)), jwk: await S.exportKey('jwk', k.privateKey) }; }
export async function encrypt(text, sub, test) {
  const to = bin(sub.p256dh), pair = test?.pair || await S.generateKey(EC, true, ['deriveBits']), salt = test?.salt || globalThis.crypto.getRandomValues(new Uint8Array(16)), from = Buffer.from(await S.exportKey('raw', pair.publicKey));
  const shared = Buffer.from(await S.deriveBits({ name: 'ECDH', public: await point(to) }, pair.privateKey, 256)), ikm = await derive(bin(sub.auth), shared, Buffer.concat([Buffer.from('WebPush: info\0'), to, from]), 32);
  const key = await S.importKey('raw', await derive(salt, ikm, Buffer.from('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['encrypt']), iv = await derive(salt, ikm, Buffer.from('Content-Encoding: nonce\0'), 12);
  const body = Buffer.from(text); if (body.length > 3993) throw new Error('That message is too long to send'); const size = Buffer.alloc(4); size.writeUInt32BE(4096); // one record, ended by a 2
  return Buffer.concat([salt, size, Buffer.from([65]), from, Buffer.from(await S.encrypt({ name: 'AES-GCM', iv, tagLength: 128 }, key, Buffer.concat([body, Buffer.from([2])])))]);
}
// A signed pass for one push service, used again until an hour before it ends. Apple and Google refuse one that lasts over a day.
const passes = new Map();
export async function passFor(place, keys, about, now = Date.now()) {
  const aud = new URL(place).origin, id = `${keys.pub} ${aud}`, had = passes.get(id); if (had && had.until > now + 36e5) return had.pass; const until = now + 12 * 36e5, part = o => u(JSON.stringify(o));
  const head = `${part({ typ: 'JWT', alg: 'ES256' })}.${part({ aud, exp: Math.floor(until / 1000), sub: about })}`, key = await S.importKey('jwk', keys.jwk, SIGN, false, ['sign']), pass = `vapid t=${head}.${u(await S.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, Buffer.from(head)))}, k=${keys.pub}`;
  if (passes.size > 50) passes.clear(); passes.set(id, { until, pass }); return pass;
}
// One message to one phone. Answers "sent", "gone" (the phone no longer wants it), "lost", or "later" when the push service asked to wait.
// A message that got no answer may still have arrived, so it is never tried again: nobody gets the same one twice.
export async function sendOne(sub, text, { keys, about, ttl = 86400, urgent = false, topic = '', now }) {
  if (!goodPlace(sub.endpoint)) return { is: 'gone' }; const to = process.env.PUSH_URL ? process.env.PUSH_URL + encodeURIComponent(sub.endpoint) : sub.endpoint; // PUSH_URL is a stand-in push service, for the tests
  let r; try {
    const body = await encrypt(text, sub), pass = await passFor(sub.endpoint, keys, about, now);
    r = await fetch(to, { method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(10e3), headers: { Authorization: pass, 'Content-Type': 'application/octet-stream', 'Content-Encoding': 'aes128gcm', TTL: String(Math.max(0, Math.round(ttl))), Urgency: urgent ? 'high' : 'normal', ...(topic ? { Topic: topic } : {}) }, body });
  } catch (e) { return { is: 'lost', why: e.name }; }
  await r.body?.cancel().catch(() => {}); if (r.status >= 200 && r.status < 300) return { is: 'sent' }; if (r.status === 404 || r.status === 410) return { is: 'gone' };
  const s = Number(r.headers.get('retry-after')); return r.status === 429 || r.status >= 500 ? { is: 'later', wait: s > 0 ? Math.min(s, 21600) * 1000 : 0, why: r.status } : { is: 'lost', why: r.status };
}
