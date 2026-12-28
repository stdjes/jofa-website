// Draws the line-up image people download: 1080 by 1350, the size of a tall social post.
import { build, TURF } from '../lineup.jsx';
const W = 1080, H = 1350, FONT = '"Urbanist Variable"', VIEW = { yaw: 33, el: 47, w: W, h: H, S: 10.2, D: 190, cx: 500, cy: 800, sz: 146 };
const loaded = new Map();
export const picture = src => { if (!loaded.has(src)) loaded.set(src, new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => { loaded.delete(src); no(new Error('A picture for the image did not load. Try again.')); }; i.src = src; })); return loaded.get(src); };
// Takes the drawn badge, or its name. A public page uses names, because its security policy allows no made-up picture addresses.
export async function badge(svg) { const name = typeof svg === 'string', own = name ? svg.startsWith('/media/') && svg : svg.querySelector('image')?.getAttribute('href'); if (name && !own) return picture(`/img/c-${svg}.svg`); if (own) { const i = await picture(own), k = Math.min(400 / i.width, 448 / i.height), c = Object.assign(document.createElement('canvas'), { width: 400, height: 448 }); c.getContext('2d').drawImage(i, (400 - i.width * k) / 2, (448 - i.height * k) / 2, i.width * k, i.height * k); return c; }
  const s = svg.cloneNode(true); s.setAttribute('width', 200); s.setAttribute('height', 224); s.removeAttribute('class'); const u = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(s)], { type: 'image/svg+xml' })); try { return await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('The badge did not load. Try again.')); i.src = u; }); } finally { setTimeout(() => URL.revokeObjectURL(u), 1000); } }
// The one or two colours a badge is mostly made of. Black and white count only when there is nothing brighter, or as the second colour.
export function colorsOf(img) {
  const w = 80, h = 90, c = Object.assign(document.createElement('canvas'), { width: w, height: h }), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h).data, bins = new Map(); let all = 0;
  for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 200) continue; all++; const [r, g, b] = [d[i], d[i + 1], d[i + 2]], hi = Math.max(r, g, b), lo = Math.min(r, g, b), s = hi - lo;
    const k = s < 48 || hi < 60 ? hi < 95 ? 'dark' : lo > 200 ? 'light' : 'grey' : Math.round((hi === r ? ((g - b) / s + 6) % 6 : hi === g ? (b - r) / s + 2 : (r - g) / s + 4) * 2) % 12 + (hi < 130 ? 12 : 0);
    const o = bins.get(k) || [0, 0, 0, 0]; o[0]++; o[1] += r; o[2] += g; o[3] += b; bins.set(k, o); }
  const hex = o => '#' + [1, 2, 3].map(i => Math.round(o[i] / o[0]).toString(16).padStart(2, '0')).join(''), far = (a, b) => Math.hypot(...[1, 2, 3].map(i => a[i] / a[0] - b[i] / b[0])) > 90;
  const list = [...bins].filter(([, o]) => o[0] > all * .05).sort((a, b) => b[1][0] - a[1][0]), bright = list.filter(([k]) => typeof k === 'number').map(x => x[1]), plain = list.filter(([k]) => typeof k !== 'number').map(x => x[1]);
  const one = bright[0] || plain[0]; if (!one) return ['#24231f']; const two = [...bright, ...plain].find(o => o !== one && o[0] > all * .08 && far(o, one)); return two ? [hex(one), hex(two)] : [hex(one)];
}
// Finds the part of a cut-out that is not see-through. An ordinary photo has no see-through corners.
export function bounds(img) {
  const k = Math.min(1, 300 / Math.max(img.width, img.height)), w = Math.max(1, Math.round(img.width * k)), h = Math.max(1, Math.round(img.height * k)), c = Object.assign(document.createElement('canvas'), { width: w, height: h }), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h).data; let a = w, b = h, e = 0, f = 0, clear = 0; for (let i = 0; i < w * h; i++) if (d[i * 4 + 3] > 24) { const p = i % w, q = i / w | 0; a = Math.min(a, p); e = Math.max(e, p); b = Math.min(b, q); f = Math.max(f, q); } else clear++;
  return { cut: clear > w * h * .06, x: a / k, y: b / k, w: (e - a + 1) / k, h: (f - b + 1) / k };
}
const STAR = 'M12 2.500l2.900 6.100 6.700.9-4.900 4.600 1.200 6.600-5.900-3.200-5.900 3.200 1.200-6.600-4.900-4.600 6.700-.9z';
export async function poster({ title, sub, men: eleven, subs = [], coach = '', face, sponsor, crest, colors = [] }) {
  // with substitutes or a coach to name, the pitch moves up to leave a panel under it
  const foot = subs.length > 0 || !!coach, view = foot ? { ...VIEW, S: 9.7, cy: 752, sz: 140 } : VIEW, men = await Promise.all(eleven.map(async m => ({ ...m, face: m.pic ? await picture(m.pic).catch(() => null) : null })));
  await Promise.all([900, 800, 650].map(w => document.fonts.load(`${w} 40px ${FONT}`)));
  const [shirts, who, jofa, club, logo] = await Promise.all([Promise.all(men.map(m => picture(`/img/j-${m.shirt}.webp`))), picture(face), picture('/img/crest-light.webp'), badge(crest), sponsor ? picture(sponsor).catch(() => null) : null]);
  const c = Object.assign(document.createElement('canvas'), { width: W, height: H }), x = c.getContext('2d'), s = build(view, men.map((m, i) => ({ ...m, img: shirts[i] })));
  const line = (p, shut) => { x.beginPath(); p.split(' ').forEach((q, i) => { const [a, b] = q.split(',').map(Number); if (i) x.lineTo(a, b); else x.moveTo(a, b); }); if (shut) x.closePath(); }, fill = (p, f) => { line(p, 1); x.fillStyle = f; x.fill(); };
  const soft = (cx, cy, rx, ry, a, rgb = '255,206,40') => { x.save(); x.translate(cx, cy); x.scale(rx, ry); const g = x.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`); x.fillStyle = g; x.fillRect(-1, -1, 2, 2); x.restore(); };
  const shade = (color, blur, y = 0) => { x.shadowColor = color; x.shadowBlur = blur; x.shadowOffsetY = y; };
  const bg = x.createLinearGradient(160, 0, 760, H * .7); bg.addColorStop(0, '#4A4636'); bg.addColorStop(1, '#24231F'); x.fillStyle = bg; x.fillRect(0, 0, W, H); soft(734, 810, 620, 460, .32); soft(194, 972, 520, 620, .6);
  x.fillStyle = 'rgba(255,233,138,.1)'; x.fill(new Path2D('M180 0h110L60 1350h-420zM500 0h90l130 1350H370zM800 0h110l520 1350h-420z'));
  // the pitch
  x.save(); shade('rgba(255,223,58,.55)', 70); fill(s.glow, '#7d6c22'); x.restore(); s.sides.forEach((p, i) => fill(p, TURF.side[i % 2])); fill(s.base, TURF.base); s.strips.forEach((p, i) => fill(p, TURF.strip[i % 2]));
  x.save(); line(s.light, 1); x.clip(); soft(560, 850, 640, 620, .34, '143,162,255'); x.restore();
  x.lineJoin = x.lineCap = 'round'; x.save(); shade('#FFCE28', 16); x.strokeStyle = '#FFDF3A'; x.lineWidth = 3.4; s.marks.forEach(p => { line(p); x.stroke(); }); x.restore();
  for (const g of s.goals) { x.strokeStyle = 'rgba(255,255,255,.4)'; x.lineWidth = 1; g.net.forEach(p => { line(p); x.stroke(); }); x.strokeStyle = '#fff'; x.lineWidth = 4; line(g.post); x.stroke(); }
  for (const m of s.men) { x.save(); x.translate(m.X + m.W * .1, m.Y); x.scale(m.W * .52, m.W * .2); const g = x.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(.3, 'rgba(13,12,8,.6)'); g.addColorStop(1, 'rgba(13,12,8,0)'); x.fillStyle = g; x.fillRect(-1, -1, 2, 2); x.restore(); }
  for (const m of s.men) { const h = m.W * 1.1; x.save(); shade('rgba(0,0,0,.5)', 10, 9); x.drawImage(m.img, m.X - m.W / 2, m.Y - h * .92, m.W, h); x.restore(); }
  // the player who fronts the image: a cut-out stands at the side, an ordinary photo gets a frame
  const b = bounds(who);
  if (b.cut) {
    const full = b.h / b.w > 1.75, k = Math.min((full ? 600 : 560) / b.h, 370 / b.w), w = b.w * k, h = b.h * k, y = (foot ? 1186 : full ? 1284 : H) - h, l = W - w + (full ? -4 : 14);
    for (const a of [['rgba(255,214,48,.55)', 60, 0], ['rgba(0,0,0,.5)', 24, 20]]) { x.save(); shade(...a); x.drawImage(who, b.x, b.y, b.w, b.h, l, y, w, h); x.restore(); }
  } else {
    const w = 310, h = 400, k = Math.max(w / who.width, h / who.height); x.save(); x.translate(888, foot ? 960 : 1040); x.rotate(.045); x.beginPath(); x.roundRect(-w / 2, -h / 2, w, h, 30); x.save(); shade('rgba(255,214,48,.5)', 60); x.fillStyle = '#2B2923'; x.fill(); x.restore(); x.save(); x.clip(); x.drawImage(who, (who.width - w / k) / 2, (who.height - h / k) * .25, w / k, h / k, -w / 2, -h / 2, w, h); x.restore(); x.strokeStyle = '#FFDF3A'; x.lineWidth = 7; x.stroke(); x.restore();
  }
  // a player's own photo, in a round frame of its own above the shirt
  for (const m of s.men) if (m.face) { const r = m.W * .27, cx = m.X + m.W * .4, cy = m.Y - m.W * .92, k = Math.max(2 * r / m.face.width, 2 * r / m.face.height); x.save(); shade('rgba(0,0,0,.5)', 10, 4); x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fillStyle = '#2B2923'; x.fill(); x.restore(); x.save(); x.beginPath(); x.arc(cx, cy, r, 0, 7); x.clip(); x.drawImage(m.face, cx - m.face.width * k / 2, cy - r - (m.face.height * k - 2 * r) * .15, m.face.width * k, m.face.height * k); x.restore(); x.beginPath(); x.arc(cx, cy, r, 0, 7); x.strokeStyle = '#FFDF3A'; x.lineWidth = 3.5; x.stroke(); }
  // names go above everything on the pitch, so they can always be read
  x.textAlign = 'center'; x.textBaseline = 'middle';
  for (const m of s.men) { x.font = `800 23px ${FONT}`; const star = m.captain ? 27 : 0, w = x.measureText(m.name).width + 34 + star, y = m.Y + m.W * 1.1 * .08 + 8; x.beginPath(); x.roundRect(m.X - w / 2, y - 17, w, 35, 18); x.fillStyle = m.captain ? '#FFDF3A' : '#2B2923'; x.fill(); x.strokeStyle = 'rgba(255,223,58,.7)'; x.lineWidth = 1.5; x.stroke(); x.fillStyle = m.captain ? '#24231F' : '#fff'; x.fillText(m.name, m.X + star / 2, y + 1.5); if (star) { x.save(); x.translate(m.X - w / 2 + 12, y - 12.5); x.fill(new Path2D(STAR)); x.restore(); } }
  const f = x.createLinearGradient(0, 1215, 0, H); f.addColorStop(0, 'rgba(30,28,22,0)'); f.addColorStop(.62, 'rgba(30,28,22,.94)'); x.fillStyle = f; x.fillRect(0, 1215, W, H - 1215);
  if (foot) { // the bench and the coach
    x.beginPath(); x.roundRect(44, 1150, W - 88, 106, 30); x.fillStyle = '#FFFDF4'; x.fill(); let l = 74; const max = W - 74;
    if (coach) { x.font = `650 21px ${FONT}`; x.fillStyle = '#645F50'; x.textAlign = 'left'; const right = subs.length === 0, name = coach; let z = 28; x.font = `850 ${z}px ${FONT}`; while (x.measureText(name).width > 250 && --z > 17) x.font = `850 ${z}px ${FONT}`; const cw = Math.max(x.measureText(name).width, 60); x.fillStyle = '#24231F'; x.fillText(name, l, 1217); x.font = `650 21px ${FONT}`; x.fillStyle = '#645F50'; x.fillText('Coach', l, 1183); l += cw + 34; if (!right) { x.fillStyle = 'rgba(43,38,22,.18)'; x.fillRect(l - 18, 1170, 2, 66); } }
    if (subs.length) { x.textAlign = 'left'; x.font = `650 21px ${FONT}`; x.fillStyle = '#645F50'; x.fillText('Substitutes', l, 1183);
      const num = p => (p.shirt.match(/\d+/) || [''])[0]; let size = 27, rows; do { x.font = `800 ${size}px ${FONT}`; rows = [[]]; let at = l; for (const p of subs) { const a = num(p) ? x.measureText(num(p) + ' ').width : 0, w = a + x.measureText(p.name).width + 20; if (at + w - 20 > max && rows.at(-1).length) { rows.push([]); at = l; } rows.at(-1).push([p, at, a]); at += w; } } while (rows.length > (size > 21 ? 1 : 2) && --size > 13);
      rows.forEach((r, i) => r.forEach(([p, a, n]) => { const y = rows.length > 1 ? 1210 + i * (size + 6) : 1218; if (n) { x.fillStyle = '#8A6A00'; x.fillText(num(p), a, y); } x.fillStyle = '#24231F'; x.fillText(p.name, a + n, y); })); }
  }
  // the words
  x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.letterSpacing = '-5px'; x.font = `900 112px ${FONT}`; const g = x.createLinearGradient(200, 0, 570, 60); g.addColorStop(0, '#fff'); g.addColorStop(1, '#FFDF3A'); x.fillStyle = g; x.fillText(title, 58, 140); x.fillText('starting XI', 58, 236);
  x.letterSpacing = '0px'; x.fillStyle = '#fff'; let z = 32; do x.font = `650 ${z}px ${FONT}`; while (x.measureText(sub).width > 960 && --z > 18); x.fillText(sub, 60, 302);
  const jw = 128 * jofa.width / jofa.height; x.drawImage(club, W - 60 - 114, 54, 114, 128); x.drawImage(jofa, W - 60 - 114 - 18 - jw, 54, jw, 128);
  const own = colors.length ? colors : colorsOf(club); own.forEach((k, i) => { x.fillStyle = k; x.fillRect(W - 60 - 114 + i * 57, 196, 114 / own.length, 9); }); x.fillStyle = '#fff';
  x.font = `700 27px ${FONT}`; x.fillText('johnnyfootballacademy.com', 60, 1304);
  if (logo) { const k = Math.min(36 / logo.height, 150 / logo.width), w = logo.width * k, h = logo.height * k; x.beginPath(); x.roundRect(W - 60 - w - 40, 1267, w + 40, 54, 18); x.fillStyle = '#fff'; x.fill(); x.drawImage(logo, W - 60 - w - 20, 1294 - h / 2, w, h); }
  return new Promise((ok, no) => c.toBlob(r => r ? ok(r) : no(new Error('The image could not be made on this device.')), 'image/png'));
}
