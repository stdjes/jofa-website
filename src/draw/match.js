// One picture for one match, 1080 by 1350, made for anyone to post. Before the match it shows when and where;
// afterwards it shows the score and who scored. Each match starts on a different design.
// To adjust a design, change its numbers and colours below. To add one, write a function and list it in LOOKS.
import { picture, badge, colorsOf } from './poster.js';
import { tools, big, bright } from './fixtures.js';
const W = 1080, H = 1350, FONT = '"Urbanist Variable"', LIME = '#C4FA06', NAVY = '#1E2A5E', DEEP = '#141B40', YELLOW = '#FFDF3A', COAL = '#24231F', INK = '#2B2616', CREAM = '#FFFDF4', GREY = '#645F50';
const nums = m => m.score ? m.score.split(' – ') : null, scorers = m => (m.goals || []).map(g => g.n > 1 ? `${g.name} (${g.n})` : g.name).join(', ');
const when = m => m.score ? m.date : `${m.short}, ${m.time}`, line = m => m.score ? scorers(m) && `JOFA goals: ${scorers(m)}` : '';
const best = m => m.best ? `Player of the match: ${m.best}` : '';
// Writes text over up to two lines, so a long list of scorers stays readable.
function lines(t, s, l, y, { max, size, step = size * 1.25, ...o }) {
  if (!s) return y; const x = t.x; x.font = `${o.weight || 650} ${size}px ${FONT}`; if (x.measureText(s).width <= max) { t.text(s, l, y, { max, size, ...o }); return y + step; }
  const w = s.split(' '); let a = ''; while (w.length && x.measureText(a + w[0]).width <= max) a += w.shift() + ' '; t.text(a.trim(), l, y, { max, size, ...o }); if (w.length) t.text(w.join(' '), l, y + step, { max, size, ...o }); return y + step * (w.length ? 2 : 1);
}

// Night match: the player under floodlights, the score below.
function night(t, m) {
  t.x.fillStyle = t.blend(['#4A4636', COAL], [160, 0, 760, H]); t.x.fillRect(0, 0, W, H); t.glow(540, 420, 640, '255,206,40', .55); t.beams('rgba(255,233,138,.1)'); t.player(540, 940, 830, { max: 720 });
  t.x.fillStyle = t.blend(['rgba(30,28,22,0)', 'rgba(30,28,22,.96)', '#1E1C16'], [0, 640, 0, 1000]); t.x.fillRect(0, 640, W, H - 640);
  t.crest(false, 60, 50, 108); t.text(m.score ? 'Full time' : 'Next match', W - 60, 108, { size: 46, weight: 850, color: YELLOW, align: 'right', tight: -1 }); t.text(when(m), W - 60, 148, { size: 28, align: 'right' });
  const n = nums(m); t.crest(false, 84, 800, 150); t.club(0, W - 84 - 134, 800, 150);
  if (n) { t.text(n[0], 456, 986, { size: 270, weight: 900, align: 'right', tight: -8 }); t.text(n[1], 640, 986, { size: 270, weight: 900, color: YELLOW, tight: -8, max: 260 }); t.card(512, 886, 62, 14, 7, 'rgba(255,255,255,.75)'); } else t.bolt(455, 800, 190);
  t.text(`JOFA ${m.name}`, 60, 1056, { max: 440, size: 44, weight: 850 }); t.text(m.club, W - 60, 1056, { max: 440, size: 44, weight: 850, align: 'right' }); t.card(60, 1084, W - 120, 3, 2, 'rgba(255,223,58,.5)');
  if (n) { const y = lines(t, line(m), 60, 1138, { max: W - 120, size: 34, weight: 700 }); lines(t, best(m) || (line(m) ? '' : m.venue), 60, y, { max: W - 120, size: 29, color: '#E4DDC8' }); } else { t.text(`${m.long}, ${m.time}`, 60, 1144, { max: W - 120, size: 42, weight: 850, color: YELLOW }); t.text(m.venue, 60, 1192, { max: W - 120, size: 32 }); }
  t.foot();
}
// The kit colours: navy, lime and yellow, with the player down the side.
function kit(t, m) {
  t.x.fillStyle = t.blend(['#2F3F8C', NAVY, DEEP]); t.x.fillRect(0, 0, W, H); t.fill('#FFDC3C', [760, 0], [W, 0], [W, H], [520, H]); t.fill('#F8C81E', [930, 0], [W, 0], [W, H], [690, H]); t.fill(LIME, [738, 0], [752, 0], [512, H], [498, H]); t.player(840, H, 1130, { max: 640, edge: '#fff', rgb: '20,27,64' });
  t.crest(false, 60, 50, 104); const [a, b] = m.score ? ['Full', 'time'] : ['Match', 'day']; t.text(a, 54, 266, { max: 560, size: 122, weight: 900, tight: -6 }); t.text(b, 54, 366, { max: 560, size: 122, weight: 900, color: LIME, tight: -6 }); t.text(when(m), 60, 450, { max: 540, size: 31, color: '#DCE3FF' });
  const n = nums(m); [[`JOFA ${m.name}`, (l, y) => t.crest(false, l, y, 104)], [m.club, (l, y) => t.club(0, l, y, 104)]].forEach(([name, badge_], i) => { const y = 500 + i * 172; t.shadow(() => t.card(48, y, 640, 156, 30, i ? 'rgba(255,253,244,.97)' : 'rgba(20,27,64,.95)'), 'rgba(10,14,40,.55)', 24, 10); i ? t.card(100, y + 20, 120, 116, 26, NAVY) : 0; badge_(i ? 113 : 104, y + 26); t.text(name, 240, y + 92, { max: n ? 290 : 420, size: 40, weight: 850, color: i ? INK : '#fff' }); if (n) t.text(n[i], 652, y + 118, { max: 130, size: 118, weight: 900, color: i ? NAVY : LIME, align: 'right', tight: -4 }); });
  t.shadow(() => t.card(48, 856, 560, 300, 30, 'rgba(20,27,64,.93)'), 'rgba(10,14,40,.55)', 24, 10); t.card(48, 856, 10, 300, [30, 0, 0, 30], LIME);
  if (n) { t.text(scorers(m) ? 'JOFA goals' : 'Played at', 92, 916, { size: 28, color: '#C6CDEA' }); const y = lines(t, scorers(m) || m.venue, 92, 964, { max: 480, size: 40, weight: 850 }); if (m.best) { t.text('Player of the match', 92, y + 24, { size: 28, color: '#C6CDEA' }); t.text(m.best, 92, y + 70, { max: 480, size: 40, weight: 850, color: LIME }); } } else { t.text('Kick-off', 92, 916, { size: 28, color: '#C6CDEA' }); t.text(m.time, 92, 984, { max: 480, size: 72, weight: 900, color: LIME, tight: -2 }); lines(t, m.venue, 92, 1052, { max: 480, size: 36, weight: 750 }); }
  t.x.fillStyle = t.blend(['rgba(20,27,64,0)', 'rgba(20,27,64,.96)'], [0, 1210, 0, 1290]); t.x.fillRect(0, 1210, W, 140); t.foot();
}
// Yellow against the other club's colour, meeting behind the player.
function split(t, m) {
  if (!m.score) return big(t, { rows: [m] });
  const own = m.own.find(c => c !== '#FFD62E') || COAL, ink = bright(own) ? INK : '#fff', n = nums(m); t.x.fillStyle = t.blend(['#FFF0A0', '#FFD62E', '#F2B60E']); t.x.fillRect(0, 0, W, H); t.fill(own, [700, 0], [W, 0], [W, H], [330, H]); t.fill('#fff', [684, 0], [702, 0], [332, H], [314, H]); t.glow(560, 560, 520, '255,248,205', .5);
  t.crest(true, 60, 50, 112); t.text('Full time', W - 60, 116, { size: 50, weight: 900, color: ink, align: 'right', tight: -1 }); t.text(m.date, W - 60, 156, { size: 28, color: ink, align: 'right' }); t.player(540, 920, 720, { max: 720 });
  t.shadow(() => t.card(48, 790, W - 96, 440, 40, NAVY), 'rgba(0,0,0,.45)', 50, 20); t.x.save(); t.x.beginPath(); t.x.roundRect(48, 790, W - 96, 440, 40); t.x.clip(); t.card(48, 790, W / 2 - 48, 12, 0, LIME); m.own.forEach((c, k) => t.card(W / 2 + k * (W / 2 - 48) / m.own.length, 790, (W / 2 - 48) / m.own.length, 12, 0, c)); t.x.restore();
  t.crest(false, 100, 838, 130); t.club(0, W - 100 - 116, 838, 130); t.text(n[0], 480, 968, { size: 200, weight: 900, color: LIME, align: 'right', tight: -6 }); t.text(n[1], 606, 968, { max: 220, size: 200, weight: 900, tight: -6 }); t.card(516, 894, 50, 12, 6, '#fff');
  t.text(`JOFA ${m.name}`, 96, 1034, { max: 420, size: 40, weight: 850 }); t.text(m.club, W - 96, 1034, { max: 420, size: 40, weight: 850, align: 'right' }); t.card(76, 1064, W - 152, 142, 26, LIME);
  if (line(m)) { const y = lines(t, line(m), 106, m.best ? 1112 : 1128, { max: W - 212, size: 31, weight: 800, color: DEEP, step: 38 }); if (m.best && y < 1180) t.text(best(m), 106, y + 8, { max: W - 212, size: 29, weight: 700, color: DEEP }); } else t.text(best(m) || m.venue, 106, 1146, { max: W - 212, size: 36, weight: 800, color: DEEP });
  t.x.fillStyle = t.blend(['rgba(36,35,31,0)', COAL], [0, 1215, 0, 1270]); t.x.fillRect(0, 1215, W, 135); t.foot();
}
// A light poster with one very large score.
function paper(t, m) {
  t.x.fillStyle = t.blend([CREAM, '#F6EBC0']); t.x.fillRect(0, 0, W, H); t.x.beginPath(); t.x.arc(770, 560, 430, 0, 7); t.x.fillStyle = t.blend(['#FFEE8C', '#FFD62E', '#F6C21C'], [400, 200, 1100, 1000]); t.x.fill(); t.x.save(); t.x.beginPath(); t.x.rect(0, 0, W, 890); t.x.clip(); t.player(770, 910, 790, { max: 640, edge: NAVY }); t.x.restore();
  t.crest(true, 60, 48, 96); const n = nums(m); t.text(m.score ? 'Full' : 'Next', 56, 262, { max: 420, size: 104, weight: 900, color: INK, tight: -5 }); t.text(m.score ? 'time' : 'match', 56, 354, { max: 420, size: 104, weight: 900, color: INK, tight: -5 }); lines(t, m.score ? m.date : m.long, 60, 408, { max: 330, size: 32, weight: 700, color: GREY });
  t.x.fillStyle = NAVY; t.x.fillRect(0, 880, W, H - 880); t.x.fillStyle = LIME; t.x.fillRect(0, 880, W, 10);
  if (n) { t.x.save(); t.x.shadowColor = 'rgba(255,253,244,.9)'; t.x.shadowBlur = 30; t.text(n.join('–'), 50, 800, { max: 480, size: 250, weight: 900, color: NAVY, tight: -10 }); t.x.restore(); }
  [[`JOFA ${m.name}`, (l, y) => t.crest(false, l, y, 96), 60], [m.club, (l, y) => t.club(0, l, y, 96), 560]].forEach(([name, draw, l], i) => { draw(l, 926); t.text(name, l + 104, 988, { max: 350, size: 38, weight: 850 }); });
  t.card(60, 1050, W - 120, 2, 1, 'rgba(255,255,255,.25)'); if (n) { const y = lines(t, line(m) || m.venue, 60, 1108, { max: W - 120, size: 35, weight: 800, color: LIME }); lines(t, best(m), 60, y, { max: W - 120, size: 30 }); } else { t.text(`Kick-off ${m.time}`, 60, 1124, { max: W - 120, size: 52, weight: 900, color: LIME, tight: -1 }); t.text(m.venue, 60, 1176, { max: W - 120, size: 34, weight: 700 }); } t.foot();
}
export const LOOKS = [night, split, kit, paper];
export async function drawMatch(look, m, face, sponsor) {
  await Promise.all([900, 850, 800, 700, 650].map(w => document.fonts.load(`${w} 40px ${FONT}`)));
  const [who, crestLight, crestDark, club, logo] = await Promise.all([picture(face), picture('/img/crest-light.webp'), picture('/img/crest-dark.webp'), badge(m.crest), sponsor ? picture(sponsor).catch(() => null) : null]);
  const c = Object.assign(document.createElement('canvas'), { width: W, height: H }); LOOKS[look % LOOKS.length](tools(c.getContext('2d'), { who, crestLight, crestDark, logo, clubs: [club] }), { ...m, own: m.colors.length ? m.colors : colorsOf(club) });
  return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('The image could not be made on this device.')), 'image/png'));
}
