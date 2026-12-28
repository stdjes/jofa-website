// The fixtures images a coach downloads, 1080 by 1350. Every design fills itself in from the matches it is given.
// To adjust a design, change its numbers and colours below. To add one, write a function and list it in DESIGNS.
import { picture, badge, bounds, colorsOf } from './poster.js';
const W = 1080, H = 1350, FONT = '"Urbanist Variable"';
const LIME = '#C4FA06', NAVY = '#1E2A5E', DEEP = '#141B40', YELLOW = '#FFDF3A', COAL = '#24231F', INK = '#2B2616', CREAM = '#FFFDF4', GREY = '#645F50';
const BOLT = new Path2D('M62 1L33 53h15L36 99l32-57H52z');

// Small tools every design shares.
export function tools(x, pics) {
  const t = {
    x, ...pics,
    fill(f, ...p) { x.beginPath(); p.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.closePath(); x.fillStyle = f; x.fill(); },
    card(l, top, w, h, r, f) { x.beginPath(); x.roundRect(l, top, w, h, r); x.fillStyle = f; x.fill(); },
    blend(stops, a = [0, 0, W, H]) { const g = x.createLinearGradient(...a); stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c)); return g; },
    glow(cx, cy, r, rgb, a) { const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`); x.fillStyle = g; x.fillRect(0, 0, W, H); },
    beams(f) { x.fillStyle = f; x.fill(new Path2D('M180 0h110L60 1350h-420zM500 0h90l130 1350H370zM800 0h110l520 1350h-420z')); },
    shadow(draw, ...a) { x.save(); [x.shadowColor, x.shadowBlur, x.shadowOffsetY = 0] = a; draw(); x.restore(); },
    // Writes text, made smaller when it would run past max. Gives back its width.
    text(s, l, y, { max = 900, size, weight = 650, color = '#fff', align = 'left', tight = 0 }) { x.save(); x.textAlign = align; x.fillStyle = color; x.letterSpacing = tight + 'px'; do x.font = `${weight} ${size}px ${FONT}`; while (x.measureText(s).width > max && --size > 14); x.fillText(s, l, y); const w = x.measureText(s).width; x.restore(); return w; },
    crest(dark, l, y, h) { const i = dark ? t.crestDark : t.crestLight, w = h * i.width / i.height; x.drawImage(i, l, y, w, h); return w; },
    club(i, l, y, h) { x.drawImage(t.clubs[i], l, y, h * 100 / 112, h); return h * 100 / 112; },
    // The other club's one or two colours, as a slim band.
    band(m, l, y, w, h, r = 0) { x.save(); x.beginPath(); x.roundRect(l, y, w, h, r); x.clip(); m.own.forEach((c, k) => { x.fillStyle = c; x.fillRect(l, y + k * h / 2, w, h); }); x.restore(); x.strokeStyle = 'rgba(43,38,22,.18)'; x.lineWidth = 1; x.beginPath(); x.roundRect(l, y, w, h, r); x.stroke(); },
    bolt(l, y, h, f = YELLOW) { x.save(); x.translate(l, y); x.scale(h / 100, h / 100); t.shadow(() => { x.fillStyle = f; x.fill(BOLT); }, 'rgba(255,214,48,.8)', 40); x.restore(); },
    // Stands the player with feet at bottom, filling the height. An ordinary photo goes in a frame instead.
    player(cx, bottom, h, { max = 560, edge = YELLOW, rgb = '255,214,48' } = {}) {
      const b = bounds(t.who);
      if (b.cut) { const k = Math.min(h / b.h, max / b.w), w = b.w * k, l = Math.min(cx - w / 2, W - w + 10); for (const a of [[`rgba(${rgb},.5)`, 60], ['rgba(0,0,0,.45)', 24, 16]]) t.shadow(() => x.drawImage(t.who, b.x, b.y, b.w, b.h, l, bottom - b.h * k, w, b.h * k), ...a); return; }
      const w = Math.min(max * .8, h * .8), fh = h - 40, l = Math.min(cx - w / 2, W - w - 50), y = bottom - h, k = Math.max(w / t.who.width, fh / t.who.height);
      t.shadow(() => t.card(l, y, w, fh, 30, COAL), `rgba(${rgb},.5)`, 50); x.save(); x.beginPath(); x.roundRect(l, y, w, fh, 30); x.clip(); x.drawImage(t.who, (t.who.width - w / k) / 2, (t.who.height - fh / k) * .2, w / k, fh / k, l, y, w, fh); x.restore(); x.beginPath(); x.roundRect(l, y, w, fh, 30); x.strokeStyle = edge; x.lineWidth = 7; x.stroke();
    },
    // Tilts whatever draw does around a point.
    tilt(cx, cy, deg, draw) { x.save(); x.translate(cx, cy); x.rotate(deg * Math.PI / 180); draw(); x.restore(); },
    // The player as a sticker: a thick paper edge around the cut-out. An ordinary photo becomes a print with a border.
    sticker(cx, bottom, h, { max = 600, edge = '#fff', thick = 14, deg = 0 } = {}) {
      const b = bounds(t.who), k = b.cut ? Math.min(h / b.h, max / b.w) : Math.min(h / b.h, max / b.w, 1e9), w = b.w * k, d = b.h * k;
      t.tilt(cx, bottom - d / 2, deg, () => {
        if (!b.cut) { const pw = Math.min(max * .8, h * .74), ph = pw * 1.2, s = Math.max(pw / t.who.width, ph / t.who.height), y = d / 2 - ph - 60; t.shadow(() => t.card(-pw / 2 - thick, y - thick, pw + 2 * thick, ph + 2 * thick + 34, 12, edge), 'rgba(0,0,0,.4)', 34, 16); x.save(); x.beginPath(); x.rect(-pw / 2, y, pw, ph); x.clip(); x.drawImage(t.who, (t.who.width - pw / s) / 2, (t.who.height - ph / s) * .2, pw / s, ph / s, -pw / 2, y, pw, ph); x.restore(); return; }
        const c = Object.assign(document.createElement('canvas'), { width: Math.ceil(w + thick * 4), height: Math.ceil(d + thick * 4) }), q = c.getContext('2d'), o = thick * 2; for (let i = 0; i < 32; i++) q.drawImage(t.who, b.x, b.y, b.w, b.h, o + Math.cos(i / 16 * Math.PI) * thick, o + Math.sin(i / 16 * Math.PI) * thick, w, d);
        q.globalCompositeOperation = 'source-in'; q.fillStyle = edge; q.fillRect(0, 0, c.width, c.height); t.shadow(() => x.drawImage(c, -w / 2 - o, -d / 2 - o), 'rgba(0,0,0,.4)', 30, 16); x.drawImage(t.who, b.x, b.y, b.w, b.h, -w / 2, -d / 2, w, d);
      });
    },
    dots(rgbf, from, to, step = 26, big = 11) { for (let y = 0; y < H + step; y += step * .866) for (let l = (Math.round(y / (step * .866)) % 2) * step / 2; l < W + step; l += step) { const p = Math.min(1, Math.max(0, ((l - from[0]) * (to[0] - from[0]) + (y - from[1]) * (to[1] - from[1])) / ((to[0] - from[0]) ** 2 + (to[1] - from[1]) ** 2))); if (p > .04) { x.beginPath(); x.arc(l, y, big * p, 0, 7); x.fillStyle = rgbf; x.fill(); } } },
    foot(color = '#fff') { t.text('johnnyfootballacademy.com', 60, 1304, { size: 27, weight: 700, color }); if (!t.logo) return; const k = Math.min(36 / t.logo.height, 150 / t.logo.width), w = t.logo.width * k, h = t.logo.height * k; t.card(W - 60 - w - 40, 1267, w + 40, 54, 18, '#fff'); x.drawImage(t.logo, W - 60 - w - 20, 1294 - h / 2, w, h); },
  };
  return t;
}
export const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), mix = (a, b, k) => { const p = rgb(a), q = rgb(b); return `#${p.map((v, i) => Math.round(v + (q[i] - v) * k).toString(16).padStart(2, '0')).join('')}`; };
export const bright = c => { const [r, g, b] = rgb(c).map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b > .3; }, near = (a, b) => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i])) < 110;
const plain = m => m.title.replaceAll('JOFA ', ''), day = m => m.short.slice(0, 3);
const span = rows => { const a = rows[0], b = rows.at(-1); return a.date === b.date ? a.date : a.date.slice(-4) === b.date.slice(-4) ? `${a.short.slice(4)} to ${b.date}` : `${a.date} to ${b.date}`; };

// Floodlights and cream cards.
function stadium(t, { team, rows }) {
  t.x.fillStyle = t.blend(['#4A4636', COAL], [160, 0, 760, H]); t.x.fillRect(0, 0, W, H); t.glow(830, 330, 560, '255,206,40', .5); t.glow(60, 1150, 620, '255,206,40', .22); t.beams('rgba(255,233,138,.09)');
  const gap = 14, n = rows.length, h = Math.min(152, Math.floor((848 - gap * (n - 1)) / n)), top = 1238 - n * h - gap * (n - 1), room = Math.min(top - 24, 760);
  t.x.save(); t.x.beginPath(); t.x.rect(0, 0, W, top + 60); t.x.clip(); t.player(830, top + Math.max(6, 640 - room), Math.max(room, 640), { max: 480 }); t.x.restore();
  t.crest(false, 60, 44, 92); const c = t.blend(['#fff', YELLOW], [60, 0, 560, 60]); for (const [s, y] of [[team || 'Upcoming', 238], ['fixtures', 324]]) t.text(s, 58, y, { max: 520, size: 100, weight: 900, color: c, tight: -4 }); t.text(span(rows), 60, 368, { max: 500, size: 29 });
  rows.forEach((m, i) => {
    const y = top + i * (h + gap), mid = y + h / 2, e = Math.min(88, h - 34); t.shadow(() => t.card(48, y, W - 96, h, 28, i % 2 ? '#FFF6D3' : CREAM), 'rgba(0,0,0,.35)', 26, 12); t.band(m, W - 60, y, 12, h, [0, 28, 28, 0]);
    t.card(62, y + 14, 104, h - 28, 20, NAVY); t.text(m.day, 114, mid + 8, { size: 50, weight: 900, color: LIME, align: 'center' }); t.text(m.mon, 114, mid + 38, { size: 25, align: 'center' });
    const a = t.crest(true, 188, mid - e / 2, e), l = 188 + a + 12 + t.club(i, 200 + a, mid - e / 2, e) + 26, w = t.text(m.time, W - 76, mid + 11, { max: 170, size: 32, weight: 800, color: NAVY, align: 'right' }), max = W - 102 - w - l;
    t.text(plain(m), l, mid - 2, { max, size: 36, weight: 800, color: INK }); t.text(`${day(m)}, ${m.venue}`, l, mid + 33, { max, size: 25, color: GREY });
  }); t.foot();
}
// Navy, lime and yellow with a tall player down the side.
function kit(t, { team, rows }) {
  t.x.fillStyle = t.blend(['#2F3F8C', NAVY, DEEP]); t.x.fillRect(0, 0, W, H); t.fill('#FFDC3C', [760, 0], [W, 0], [W, H], [520, H]); t.fill('#F8C81E', [930, 0], [W, 0], [W, H], [690, H]); t.fill(LIME, [738, 0], [752, 0], [512, H], [498, H]);
  t.player(850, H, 1130, { max: 620, edge: '#fff', rgb: '20,27,64' });
  t.crest(false, 60, 50, 104); t.text(team || 'Match', 56, 268, { max: 560, size: 124, weight: 900, tight: -5 }); t.text('fixtures', 56, 374, { max: 560, size: 124, weight: 900, color: LIME, tight: -5 }); t.text(span(rows), 60, 424, { max: 540, size: 30, color: '#DCE3FF' });
  const n = rows.length, gap = 16, h = Math.min(176, Math.floor((770 - gap * (n - 1)) / n)), top = 470;
  rows.forEach((m, i) => {
    const y = top + i * (h + gap), mid = y + h / 2; t.shadow(() => t.card(48, y, 620, h, 26, 'rgba(20,27,64,.93)'), 'rgba(10,14,40,.55)', 24, 10); t.card(48, y, 10, h, [26, 0, 0, 26], LIME); t.band(m, 658, y, 10, h, [0, 26, 26, 0]);
    t.text(m.day, 128, mid + 10, { size: 62, weight: 900, color: LIME, align: 'center' }); t.text(m.mon, 128, mid + 42, { size: 25, align: 'center' });
    t.club(i, 196, mid - 38, 76); t.text(plain(m), 286, mid - 6, { max: 362, size: 35, weight: 800 }); t.text(`${day(m)}, ${m.time}`, 286, mid + 26, { max: 362, size: 25, weight: 750, color: LIME }); t.text(m.venue, 286, mid + 55, { max: 362, size: 22, color: '#C6CDEA' });
  });
  t.x.fillStyle = t.blend(['rgba(20,27,64,0)', 'rgba(20,27,64,.96)'], [0, 1210, 0, 1290]); t.x.fillRect(0, 1210, W, 140); t.foot();
}
// One match, as a big face-off.
export function big(t, { rows: [m] }) {
  t.x.fillStyle = t.blend(['#FFF0A0', '#FFD62E', '#F2B60E']); t.x.fillRect(0, 0, W, H);
  // the other club's side is in its own colour; JOFA's yellow never meets another yellow
  const own = m.home ? m.own.find(c => !near(c, '#FFD62E')) || COAL : m.own[0], other = m.own.find(c => c !== own), tone = t.blend([mix(own, '#ffffff', .12), own, mix(own, '#000000', .28)], m.home ? [W, 0, 500, H] : [0, 0, 600, H]);
  if (!m.home) { t.x.fillStyle = tone; t.x.fillRect(0, 0, W, H); } const right = m.home ? tone : t.blend(['#45423A', COAL], [W, 0, 500, H]), ink = m.home && bright(own) ? INK : '#fff';
  t.fill(right, [700, 0], [W, 0], [W, H], [330, H]); t.fill(other || '#fff', [664, 0], [702, 0], [332, H], [294, H]); t.fill('#fff', [684, 0], [702, 0], [332, H], [314, H]); t.glow(560, 560, 520, '255,248,205', .5);
  t.crest(m.home || bright(own), 60, 50, 112); t.text('Next match', W - 60, 116, { size: 46, weight: 850, color: m.home ? ink : YELLOW, align: 'right', tight: -1 }); t.text(m.long, W - 60, 156, { size: 28, color: ink, align: 'right' });
  t.player(540, 1010, 800, { max: 760 });
  t.shadow(() => t.card(48, 850, W - 96, 380, 40, NAVY), 'rgba(0,0,0,.45)', 50, 20); t.x.save(); t.x.beginPath(); t.x.roundRect(48, 850, W - 96, 380, 40); t.x.clip(); t.card(48, 850, W - 96, 10, 0, LIME); m.own.forEach((c, k) => t.card((m.home ? W / 2 : 48) + k * (W / 2 - 48) / 2, 850, (W / 2 - 48) / m.own.length, 10, 0, c)); t.x.restore();
  const [a, b] = m.home ? [0, 1] : [1, 0], side = [[`JOFA ${m.name}`, l => t.crest(false, l - 72, 885, 144)], [m.club, l => t.club(0, l - 64, 885, 144)]];
  for (const [k, l] of [[a, 236], [b, W - 236]]) { side[k][1](l); t.text(side[k][0], l, 1086, { max: 350, size: 42, weight: 850, align: 'center' }); } t.bolt(465, 885, 150);
  t.card(84, 1122, W - 168, 78, 24, LIME); t.text(`${m.time}, ${m.short}`, 116, 1173, { max: 450, size: 36, weight: 900, color: DEEP }); t.text(m.venue, W - 116, 1172, { max: 380, size: 30, weight: 750, color: DEEP, align: 'right' });
  t.x.fillStyle = t.blend(['rgba(36,35,31,0)', COAL], [0, 1215, 0, 1270]); t.x.fillRect(0, 1215, W, 135); t.foot();
}
// A light, simple timetable that holds the most matches.
function table(t, { team, rows }) {
  t.x.fillStyle = t.blend([CREAM, '#F8EFCB']); t.x.fillRect(0, 0, W, H); const h = Math.min(170, 860 / rows.length), band = Math.max(360, Math.min(800, 1212 - rows.length * h)); t.card(0, -60, W, band + 60, 70, t.blend(['#FFEE8C', '#FFD62E', '#F6C21C'], [0, 0, W, band]));
  t.x.save(); t.x.beginPath(); t.x.roundRect(0, -60, W, band + 60, 70); t.x.clip(); t.player(850, Math.max(660, band + 60), Math.max(630, band + 10), { max: 440 + (band - 360) * .4, edge: NAVY }); t.x.restore();
  t.crest(true, 60, 40, 84); t.text(team || 'Coming up', 57, 226, { max: 600, size: 98, weight: 900, color: INK, tight: -4 }); t.text(team ? `Fixtures, ${span(rows)}` : span(rows), 60, 288, { max: 600, size: 32, weight: 700, color: '#5C4F1C' });
  rows.forEach((m, i) => {
    const y = band + 22 + i * h, mid = y + h / 2; if (i) { t.x.fillStyle = 'rgba(43,38,22,.16)'; t.x.fillRect(60, y, W - 120, 2); }
    t.text(m.day, 60, mid + 20, { size: 60, weight: 900, color: NAVY, tight: -2 }); t.text(m.mon, 146, mid - 2, { size: 25, weight: 800, color: NAVY }); t.text(day(m), 146, mid + 25, { size: 23, color: GREY }); t.club(i, 222, mid - 34, 68); t.band(m, 208, mid - 32, 7, 64, 3);
    t.card(W - 60 - 168, mid - 27, 168, 54, 18, NAVY); t.text(m.time, W - 144, mid + 10, { max: 150, size: 28, weight: 800, color: LIME, align: 'center' }); t.text(plain(m), 306, mid, { max: 522, size: 36, weight: 850, color: INK }); t.text(m.venue, 306, mid + 31, { max: 522, size: 24, color: GREY });
  }); t.foot(INK);
}
// JOFA's own group chat. Every match is a message with a reply under it.
function chat(t, { team, rows }) {
  t.x.fillStyle = t.blend(['#24305F', DEEP]); t.x.fillRect(0, 0, W, H); t.x.save(); t.x.globalAlpha = .05; for (let i = 0; i < 9; i++) for (let k = 0; k < 7; k++) t.x.drawImage(t.crestLight, k * 170 - (i % 2) * 85, 190 + i * 140, 62, 62 * t.crestLight.height / t.crestLight.width); t.x.restore();
  t.card(0, 0, W, 196, [0, 0, 44, 44], '#0F1533'); t.card(56, 46, 104, 104, 52, '#fff'); t.crest(true, 72, 62, 74); t.text(`JOFA ${team || 'fixtures'}`, 186, 96, { max: 600, size: 50, weight: 900 }); t.text(`${rows.length === 1 ? 'One match' : rows.length + ' matches'} coming up`, 186, 138, { size: 29, color: LIME, weight: 700 });
  const n = rows.length, gap = 24, h = Math.min(232, Math.floor((1010 - gap * (n - 1)) / n)); let y = 232;
  t.player(880, H - 60, 660, { max: 380, edge: LIME, rgb: '196,250,6' });
  rows.forEach((m, i) => {
    const c = Math.min(92, h * .42), max = i > 1 && n < 4 || i === 3 ? 560 : 780, w = max + 90; t.shadow(() => t.card(48, y, w, h, [10, 38, 38, 38], '#fff'), 'rgba(6,9,28,.5)', 24, 10); t.crest(true, 78, y + 22, c); t.club(i, 78 + c * .95, y + 22, c); const l = 78 + c * 1.95;
    t.text(plain(m), l, y + 62, { max: w - l + 20, size: 38, weight: 900, color: INK }); t.text(m.venue, l, y + 98, { max: w - l + 20, size: 26, color: GREY });
    t.card(78, y + h - 74, w - 60, 52, 26, LIME); t.text(`${day(m)} ${m.day} ${m.mon}, ${m.time}`, 104, y + h - 38, { max: w - 120, size: 28, weight: 850, color: DEEP }); t.band(m, 48 + w - 22, y + 40, 8, h - 80, 4); y += h + gap;
  });
  if (y < 1170) { t.card(48, 1180, 330, 74, 37, 'rgba(255,255,255,.14)'); t.text('Who is coming?', 80, 1228, { size: 32, weight: 800 }); } t.foot();
}
// Match tickets, with a stub that tears off.
function ticket(t, { team, rows }) {
  t.x.fillStyle = LIME; t.x.fillRect(0, 0, W, H); t.dots('rgba(30,42,94,.13)', [0, 0], [W, H], 30, 13);
  t.sticker(850, 760, 700, { max: 470, deg: 4 }); t.crest(true, 60, 50, 104); const big = team || 'Match'; t.text(big, 54, 296, { max: 540, size: 150, weight: 900, color: NAVY, tight: -7 }); t.text('tickets', 54, 414, { max: 540, size: 150, weight: 900, color: NAVY, tight: -7 }); t.text(span(rows), 60, 474, { max: 500, size: 32, weight: 750, color: DEEP });
  const n = rows.length, h = n === 1 ? 320 : 216, gap = 26, top = 1240 - n * h - (n - 1) * gap;
  rows.forEach((m, i) => t.tilt(W / 2, top + i * (h + gap) + h / 2, i % 2 ? 1.3 : -1.3, () => {
    const w = 972, l = -w / 2, y = -h / 2, cut = l + 700, b = Math.min(110, h * .46); t.shadow(() => { t.x.beginPath(); t.x.roundRect(l, y, w, h, 26); t.x.moveTo(cut + 20, y); t.x.arc(cut, y, 20, 0, 7); t.x.moveTo(cut + 20, -y); t.x.arc(cut, -y, 20, 0, 7); t.x.fillStyle = '#fff'; t.x.fill('evenodd'); }, 'rgba(20,27,64,.4)', 26, 14);
    t.x.save(); t.x.beginPath(); t.x.roundRect(l, y, w, h, 26); t.x.clip(); t.x.fillStyle = NAVY; t.x.fillRect(cut, y, 300, h); t.x.fillStyle = LIME; t.x.beginPath(); t.x.arc(cut, y, 20, 0, 7); t.x.arc(cut, -y, 20, 0, 7); t.x.fill(); t.x.restore(); t.x.strokeStyle = LIME; t.x.lineWidth = 4; t.x.setLineDash([10, 12]); t.x.beginPath(); t.x.moveTo(cut, y + 30); t.x.lineTo(cut, -y - 30); t.x.stroke(); t.x.setLineDash([]);
    const a = t.crest(true, l + 32, -b / 2 - 14, b), c = l + 32 + a + 10 + t.club(i, l + 42 + a, -b / 2 - 14, b) + 26, max = cut - c - 30; t.text(`JOFA ${m.name}`, c, -22, { max, size: 40, weight: 900, color: NAVY }); t.text(`v ${m.club}`, c, 22, { max, size: 36, weight: 800, color: INK }); t.text(m.venue, c, 60, { max, size: 26, color: GREY }); t.band(m, l + 32, -y - 24, cut - l - 64, 8, 4);
    const s = cut + (w / 2 - cut) / 2; t.text(m.day, s, -8, { size: 98, weight: 900, color: LIME, align: 'center', tight: -4 }); t.text(`${day(m)}, ${m.mon}`, s, 32, { max: 230, size: 30, weight: 800, align: 'center' }); t.text(m.time, s, 72, { max: 230, size: 32, weight: 850, align: 'center', color: YELLOW });
  })); t.foot(DEEP);
}
// A scrapbook page: paper cards, tape and a player cut out like a sticker.
function collage(t, { team, rows }) {
  t.x.fillStyle = YELLOW; t.x.fillRect(0, 0, W, H); t.fill('#FFF3B0', [0, 0], [W, 0], [W, 330], [0, 560]); t.fill(NAVY, [0, 900], [W, 720], [W, H], [0, H]); t.fill(LIME, [0, 870], [W, 690], [W, 726], [0, 906]);
  t.tilt(330, 250, -5, () => { t.shadow(() => t.card(-300, -118, 600, 142, 8, INK), 'rgba(43,38,22,.35)', 20, 10); t.text(team || 'Match', 0, -8, { max: 540, size: 128, weight: 900, color: YELLOW, align: 'center', tight: -5 }); }); t.tilt(400, 398, 2, () => { t.shadow(() => t.card(-300, -92, 600, 126, 8, '#fff'), 'rgba(43,38,22,.35)', 20, 10); t.text('days', 0, 8, { size: 122, weight: 900, color: NAVY, align: 'center', tight: -5 }); });
  t.crest(true, 60, 40, 84); t.sticker(830, 900, 800, { max: 480, thick: 16, deg: 3 });
  const n = rows.length, h = n === 1 ? 300 : n === 2 ? 236 : 196, top = n === 1 ? 880 : n === 2 ? 700 : 570, w = n > 2 ? 610 : 660;
  rows.forEach((m, i) => { const cx = i % 2 ? W - 60 - w / 2 : 56 + w / 2, cy = top + h / 2 + i * (h + 22), b = 92; t.tilt(cx, cy, i % 2 ? 1.8 : -2.2, () => {
    t.shadow(() => t.card(-w / 2, -h / 2, w, h, 10, CREAM), 'rgba(0,0,0,.42)', 28, 14); t.card(-70, -h / 2 - 20, 140, 40, 3, 'rgba(196,250,6,.88)'); t.band(m, -w / 2 + 22, h / 2 - 22, w - 44, 8, 4);
    t.crest(true, -w / 2 + 28, -b / 2 - 4, b); t.club(i, -w / 2 + 116, -b / 2 - 4, b); const l = -w / 2 + 222, max = w - 250; t.text(plain(m), l, -26, { max, size: 38, weight: 900, color: INK }); t.text(`${day(m)} ${m.day} ${m.mon}, ${m.time}`, l, 16, { max, size: 31, weight: 850, color: NAVY }); t.text(m.venue, l, 52, { max, size: 25, color: GREY });
  }); }); t.foot();
}
// A game's select screen.
function level(t, { team, rows }) {
  t.x.fillStyle = t.blend(['#2C3A86', '#151C49', '#0C1130'], [W, 0, 200, H]); t.x.fillRect(0, 0, W, H); t.x.strokeStyle = 'rgba(196,250,6,.13)'; t.x.lineWidth = 2; for (let i = -6; i < 19; i++) { t.x.beginPath(); t.x.moveTo(540 + (i - 6) * 60, 620); t.x.lineTo(540 + (i - 6) * 330, H); t.x.stroke(); } for (let i = 0, y = 620; y < H; i++, y += 16 + i * 9) { t.x.beginPath(); t.x.moveTo(0, y); t.x.lineTo(W, y); t.x.stroke(); }
  t.glow(790, 470, 460, '196,250,6', .34); t.fill(LIME, [640, 690], [1030, 690], [990, 730], [600, 730]); t.player(815, 710, 640, { max: 460, edge: LIME, rgb: '196,250,6' });
  t.crest(false, 60, 48, 100); t.text('Next', 54, 272, { max: 520, size: 132, weight: 900, tight: -6 }); t.text('level', 54, 384, { max: 520, size: 132, weight: 900, color: LIME, tight: -6 }); t.text(team ? `JOFA ${team}` : 'All JOFA teams', 60, 444, { max: 480, size: 34, weight: 800 }); t.text(span(rows), 60, 486, { max: 480, size: 28, color: '#C6CDEA' });
  const n = rows.length, two = n > 2, w = two ? 474 : 972, h = two ? 232 : n === 1 ? 330 : 232, top = 770; rows.forEach((m, i) => {
    const l = 54 + (two ? i % 2 * 498 : 0), y = top + (two ? Math.floor(i / 2) : i) * (h + 22), c = 26, hot = i === 0, shape = (g, f, line) => { t.x.beginPath(); t.x.moveTo(l + c - g, y - g); t.x.lineTo(l + w + g, y - g); t.x.lineTo(l + w + g, y + h - c + g); t.x.lineTo(l + w - c + g, y + h + g); t.x.lineTo(l - g, y + h + g); t.x.lineTo(l - g, y + c - g); t.x.closePath(); if (f) { t.x.fillStyle = f; t.x.fill(); } if (line) { t.x.strokeStyle = line; t.x.lineWidth = 4; t.x.stroke(); } };
    t.shadow(() => shape(0, hot ? LIME : 'rgba(20,27,64,.94)'), hot ? 'rgba(196,250,6,.6)' : 'rgba(0,0,0,.4)', hot ? 40 : 18); if (!hot) shape(0, null, 'rgba(196,250,6,.55)'); const b = two ? 74 : 100, a = t.crest(!hot ? false : true, l + 28, y + 26, b); t.club(i, l + 38 + a, y + 26, b); const ink = hot ? DEEP : '#fff', q = two ? l + 28 : l + 62 + a + b, max = two ? w - 56 : w - 330;
    t.text(m.time, l + w - 28, y + 58, { max: two ? 180 : 250, size: two ? 30 : 38, weight: 900, color: hot ? DEEP : LIME, align: 'right' }); t.text(`${day(m)} ${m.day} ${m.mon}`, l + w - 28, y + 92, { max: 200, size: 26, weight: 750, color: ink, align: 'right' });
    const by = two ? y + 146 : y + 160; t.text(plain(m), two ? q : l + 28, by + 6, { max: w - 56, size: two ? 33 : 44, weight: 900, color: ink }); t.text(m.venue, two ? q : l + 28, by + 40, { max: w - 56, size: 24, color: hot ? '#2E3A1A' : '#C6CDEA' }); t.band(m, l + 28, y + h - 24, w - 80, 7, 3);
  }); t.foot();
}
// A comic cover: halftone dots, a burst and very big words.
function comic(t, { team, rows }) {
  t.x.fillStyle = t.blend([YELLOW, '#FFC21A']); t.x.fillRect(0, 0, W, H); t.dots('rgba(196,120,0,.4)', [W, 0], [150, 1000], 30, 14);
  t.x.save(); t.x.translate(700, 520); t.x.beginPath(); for (let i = 0; i < 36; i++) { const r = i % 2 ? 330 : 470 + (i % 4) * 40, a = i / 18 * Math.PI; t.x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } t.x.closePath(); t.x.fillStyle = '#fff'; t.x.strokeStyle = INK; t.x.lineWidth = 9; t.x.lineJoin = 'round'; t.x.fill(); t.x.stroke(); t.x.restore();
  t.sticker(730, 900, 770, { max: 540, edge: INK, thick: 9 });
  const bang = (s, l, y, size, deg) => t.tilt(l, y, deg, () => { t.x.save(); t.x.font = `900 ${size}px ${FONT}`; t.x.letterSpacing = '-6px'; while (t.x.measureText(s).width > 620) t.x.font = `900 ${--size}px ${FONT}`; t.x.lineJoin = 'round'; for (const [o, c, w] of [[12, INK, 26], [0, INK, 26]]) { t.x.strokeStyle = c; t.x.lineWidth = w; t.x.strokeText(s, o, o); } t.x.fillStyle = LIME; t.x.fillText(s, 0, 0); t.x.restore(); });
  bang(team || 'JOFA', 60, 246, 168, -5); bang('plays!', 70, 408, 168, -5); t.crest(true, W - 60 - 96, 46, 108);
  const n = rows.length, h = n === 1 ? 290 : 196, gap = 24, top = 1240 - n * h - (n - 1) * gap; rows.forEach((m, i) => {
    const y = top + i * (h + gap), b = Math.min(124, h - 66), f = i % 2 ? '#fff' : CREAM; t.card(64, y + 12, W - 108, h, 10, INK); t.card(52, y, W - 108, h, 10, f); t.x.strokeStyle = INK; t.x.lineWidth = 8; t.x.beginPath(); t.x.roundRect(52, y, W - 108, h, 10); t.x.stroke(); t.band(m, 80, y + h - 34, 580, 10, 5);
    t.card(W - 56 - 262, y, 262, h, [0, 10, 10, 0], NAVY); t.x.stroke(); t.text(`${m.day} ${m.mon}`, W - 187, y + h / 2 - 6, { max: 220, size: 56, weight: 900, color: LIME, align: 'center', tight: -2 }); t.text(`${day(m)}, ${m.time}`, W - 187, y + h / 2 + 36, { max: 226, size: 29, weight: 800, align: 'center' });
    const a = t.crest(true, 82, y + 22, b), l = 82 + a + 8 + t.club(i, 90 + a, y + 22, b) + 24, max = W - 56 - 262 - l - 22; t.text(`JOFA ${m.name}`, l, y + b / 2 + 4, { max, size: 38, weight: 900, color: INK }); t.text(`v ${m.club}`, l, y + b / 2 + 42, { max, size: 32, weight: 850, color: NAVY }); t.text(m.venue, l, y + b / 2 + 74, { max, size: 24, color: GREY });
  }); t.foot(INK);
}
export const DESIGNS = [{ id: 'stadium', name: 'Stadium', per: 6, draw: stadium }, { id: 'kit', name: 'New kit', per: 4, draw: kit }, { id: 'big', name: 'Big match', per: 1, draw: big }, { id: 'table', name: 'Timetable', per: 8, draw: table }, { id: 'chat', name: 'Group chat', per: 4, draw: chat }, { id: 'ticket', name: 'Tickets', per: 3, draw: ticket }, { id: 'collage', name: 'Scrapbook', per: 3, draw: collage }, { id: 'level', name: 'Next level', per: 4, draw: level }, { id: 'comic', name: 'Comic', per: 2, draw: comic }];
export async function drawFixtures(id, { face, sponsor, crests, ...d }) {
  await Promise.all([900, 850, 800, 650].map(w => document.fonts.load(`${w} 40px ${FONT}`)));
  const [who, crestLight, crestDark, logo, ...clubs] = await Promise.all([picture(face), picture('/img/crest-light.webp'), picture('/img/crest-dark.webp'), sponsor ? picture(sponsor).catch(() => null) : null, ...crests.map(badge)]);
  const c = Object.assign(document.createElement('canvas'), { width: W, height: H }); DESIGNS.find(x => x.id === id).draw(tools(c.getContext('2d'), { who, crestLight, crestDark, logo, clubs }), { ...d, rows: d.rows.map((m, i) => ({ ...m, own: m.colors.length ? m.colors : colorsOf(clubs[i]) })) });
  return new Promise((ok, no) => c.toBlob(r => r ? ok(r) : no(new Error('The image could not be made on this device.')), 'image/png'));
}
