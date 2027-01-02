// Shared by the public site and the admin: answers, limits and reading what is sent.
import zlib from 'node:zlib';
import { HTTPS, TRUST_PROXY } from './config.js';
import { Halt } from './halt.js';
const buckets = new Map();
export function limit(key, max, ms) {
  const now = Date.now(); let b = buckets.get(key);
  if (!b || b.until < now) buckets.set(key, b = { n: 0, until: now + ms });
  if (++b.n > max) throw new Halt(429, 'That was a lot at once. Wait a minute and try again.');
  if (buckets.size > 5000) for (const [k, v] of buckets) if (v.until < now) buckets.delete(k);
}
export const calm = () => buckets.clear(); // for the tests
// One home or phone on the newer kind of address (IPv6) can use endless addresses that share the same first half, so that half is what counts.
export const home = ip => {
  if (!ip.includes(':') || ip.includes('.')) return ip;
  const [a, b] = ip.split('%')[0].toLowerCase().split('::'), l = a ? a.split(':') : [], r = b ? b.split(':') : [];
  return [...l, ...(b === undefined ? [] : Array(Math.max(0, 8 - l.length - r.length)).fill('0')), ...r].slice(0, 4).map(x => x.replace(/^0+(?=.)/, '')).join(':');
};
export const ipOf = req => home((TRUST_PROXY && String(req.headers['x-forwarded-for'] || '').split(',').pop().trim().slice(0, 64)) || req.socket.remoteAddress || '?');
export function send(req, res, status, body, type, extra = {}) {
  let b = Buffer.from(body); const h = { 'Content-Type': type, Vary: 'Accept-Encoding, Cookie', ...extra };
  if (b.length > 1200 && !/^image/.test(type) && /\bgzip\b/.test(req.headers['accept-encoding'] || '')) { b = zlib.gzipSync(b); h['Content-Encoding'] = 'gzip'; }
  res.writeHead(status, { ...h, 'Content-Length': b.length }); res.end(req.method === 'HEAD' ? undefined : b);
}
export const json = (req, res, status, o) => send(req, res, status, JSON.stringify(o), 'application/json; charset=utf-8', { 'Cache-Control': 'no-store' });
export async function readBody(req, max) { if (Number(req.headers['content-length']) > max) throw new Halt(413, 'That is too large.'); const parts = []; let n = 0; for await (const c of req) { if ((n += c.length) > max) throw new Halt(413, 'That is too long.'); parts.push(c); } return Buffer.concat(parts); }
// No page of ours ever sends these names. They would change how a value behaves here.
const ODD = new Set(['__proto__', 'constructor', 'prototype', 'toString', 'valueOf', 'toJSON']);
export async function readJson(req, max = 16384) {
  if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] || '')) throw new Halt(415, 'Send the form from its page.');
  const b = await readBody(req, max); try { return JSON.parse(b.toString('utf8'), (k, v) => { if (ODD.has(k)) throw new Error('odd name'); return v; }); } catch { throw new Halt(400, 'The form did not arrive whole. Try again.'); }
}
// True only when one of our own pages sent this.
export const ours = req => req.headers.origin === `${HTTPS ? 'https' : 'http'}://${req.headers.host}` && ['same-origin', undefined].includes(req.headers['sec-fetch-site']);
