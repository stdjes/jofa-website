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
export const DESIGNS = [{ id: 'stadium', name: 'Stadium', per: 6, draw: stadium }, { id: 'kit', name: 'New kit', per: 4, draw: kit }, { id: 'big', name: 'Big match', per: 1, draw: big }, { id: 'table', name: 'Timetable', per: 8, draw: table }];
export async function drawFixtures(id, { face, sponsor, crests, ...d }) {
  await Promise.all([900, 850, 800, 650].map(w => document.fonts.load(`${w} 40px ${FONT}`)));
  const [who, crestLight, crestDark, logo, ...clubs] = await Promise.all([picture(face), picture('/img/crest-light.webp'), picture('/img/crest-dark.webp'), sponsor ? picture(sponsor).catch(() => null) : null, ...crests.map(badge)]);
  const c = Object.assign(document.createElement('canvas'), { width: W, height: H }); DESIGNS.find(x => x.id === id).draw(tools(c.getContext('2d'), { who, crestLight, crestDark, logo, clubs }), { ...d, rows: d.rows.map((m, i) => ({ ...m, own: m.colors.length ? m.colors : colorsOf(clubs[i]) })) });
  return new Promise((ok, no) => c.toBlob(r => r ? ok(r) : no(new Error('The image could not be made on this device.')), 'image/png'));
}
