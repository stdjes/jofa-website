// Accepts only real pictures, judged by their contents. Everything that is not the picture itself
// (place, camera, comments, hidden extras) is left behind.
import { Halt } from '../halt.js';
const no = () => { throw new Halt(400, 'That file is not a picture we can use. Choose a JPG, PNG or WebP.'); };
function jpg(b) {
  const out = [b.subarray(0, 2)]; let i = 2, size;
  while (i + 4 <= b.length) {
    if (b[i] !== 0xff) no(); const m = b[i + 1]; if (m === 0xff) { i++; continue; } const n = b.readUInt16BE(i + 2); if (n < 2 || i + 2 + n > b.length) no();
    if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) { if (n < 8) no(); size = [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]; }
    if (!((m >= 0xe1 && m <= 0xef && m !== 0xee) || m === 0xfe)) out.push(b.subarray(i, i + 2 + n));
    i += 2 + n;
    if (m === 0xda) { const e = b.lastIndexOf(Buffer.from([0xff, 0xd9])); if (e < i || !size) no(); // drop any later comment blocks and anything after the end
      let k = i, from = i; while (k < e) { if (b[k] !== 0xff || b[k + 1] === 0 || (b[k + 1] >= 0xd0 && b[k + 1] <= 0xd7) || b[k + 1] === 0xff) { k++; continue; } if (b[k + 1] === 0xd9) { out.push(b.subarray(from, k)); from = k = e; break; } if (k + 4 > e) no(); const x = b[k + 1], l = b.readUInt16BE(k + 2); if ((x >= 0xe0 && x <= 0xef) || x === 0xfe) { out.push(b.subarray(from, k)); from = k + 2 + l; } k += 2 + l; }
      out.push(b.subarray(from, e), Buffer.from([0xff, 0xd9])); return { ext: 'jpg', size, buf: Buffer.concat(out) }; }
  }
  no();
}
function png(b) {
  const out = [b.subarray(0, 8)]; let i = 8, size, data = false;
  while (i + 12 <= b.length) { const n = b.readUInt32BE(i), t = b.toString('latin1', i + 4, i + 8); if (i + 12 + n > b.length) no(); if (i === 8) { if (t !== 'IHDR' || n !== 13) no(); size = [b.readUInt32BE(16), b.readUInt32BE(20)]; } if (['IHDR', 'PLTE', 'IDAT', 'IEND', 'tRNS', 'gAMA', 'sRGB'].includes(t)) out.push(b.subarray(i, i + 12 + n)); data ||= t === 'IDAT'; i += 12 + n; if (t === 'IEND') return data ? { ext: 'png', size, buf: Buffer.concat(out) } : no(); }
  no();
}
function webp(b) {
  const out = []; let i = 12, size; const end = Math.min(b.length, 8 + b.readUInt32LE(4));
  while (i + 8 <= end) {
    const t = b.toString('latin1', i, i + 4), n = b.readUInt32LE(i + 4), len = 8 + n + (n & 1); if (i + 8 + n > end) no(); const c = Buffer.from(b.subarray(i, Math.min(i + len, b.length)));
    if (t === 'VP8X') { if (n !== 10 || c[8] & 2) no(); c[8] &= 0x10; size = [1 + c.readUIntLE(12, 3), 1 + c.readUIntLE(15, 3)]; }
    if (t === 'VP8 ') { if (n < 10 || c[11] !== 0x9d || c[12] !== 1 || c[13] !== 0x2a) no(); size ||= [c.readUInt16LE(14) & 0x3fff, c.readUInt16LE(16) & 0x3fff]; }
    if (t === 'VP8L') { if (n < 5 || c[8] !== 0x2f) no(); const v = c.readUInt32LE(9); size ||= [1 + (v & 0x3fff), 1 + ((v >>> 14) & 0x3fff)]; }
    if (['VP8X', 'VP8 ', 'VP8L', 'ALPH'].includes(t)) out.push(c.length === len ? c : Buffer.concat([c, Buffer.alloc(len - c.length)])); i += len;
  }
  if (!size || !out.some(c => /^VP8[ L]/.test(c.toString('latin1', 0, 4)))) no();
  const body = Buffer.concat(out), h = Buffer.alloc(12); h.write('RIFF'); h.writeUInt32LE(body.length + 4, 4); h.write('WEBP', 8); return { ext: 'webp', size, buf: Buffer.concat([h, body]) };
}
export function cleanImage(b) {
  if (b.length < 30) no();
  const r = b[0] === 0xff && b[1] === 0xd8 ? jpg(b) : b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) ? png(b) : b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP' ? webp(b) : no();
  if (r.size.some(n => n < 40)) throw new Halt(400, 'That picture is too small.'); if (r.size.some(n => n > 6000)) throw new Halt(400, 'That picture is too large.'); return r;
}
