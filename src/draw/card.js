// Draws one QR card at the size of a bank card: 1012 by 638, sharp when printed at 85.6 by 54 mm.
import qr from 'qrcode-generator';
import { picture } from './poster.js';
const W = 1012, H = 638, F = '"Urbanist Variable"', LOOK = { Player: ['#FFD21F', '#000'], Staff: ['#C8F31D', '#000'], Admin: ['#C8F31D', '#000'], Owner: ['#C8F31D', '#000'] };
export async function drawCard(p) {
  const [crest] = await Promise.all([picture('/img/crest-light.webp'), document.fonts.load(`800 60px ${F}`)]), c = Object.assign(document.createElement('canvas'), { width: W, height: H }), x = c.getContext('2d'), [ink, on] = LOOK[p.type] || LOOK.Staff;
  const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#2b2a25'); g.addColorStop(1, '#12120f'); x.fillStyle = g; x.fillRect(0, 0, W, H); x.fillStyle = ink; x.fillRect(0, 0, 18, H);
  x.drawImage(crest, 64, 52, 124, 124 * crest.height / crest.width); x.textBaseline = 'alphabetic';
  // Names shrink to fit, then break onto a second line, and are never cut short.
  const wide = 420, fit = (t, size, min, w) => { do x.font = `${w} ${size}px ${F}`; while (x.measureText(t).width > wide && (size -= 2) >= min); return size; };
  let lines = [p.name]; if (fit(p.name, 68, 46, 800) < 46) { const a = p.name.split(' '); let n = 1; while (n < a.length - 1 && x.measureText(a.slice(0, n + 1).join(' ')).width <= wide) n++; lines = a.length > 1 ? [a.slice(0, n).join(' '), a.slice(n).join(' ')] : lines; }
  const size = Math.min(...lines.map(t => fit(t, 68, 26, 800))); x.font = `800 ${size}px ${F}`; x.fillStyle = '#fff'; let y = 372 - (lines.length - 1) * size * .9; for (const t of lines) { x.fillText(t, 64, y); y += size * 1.05; }
  const part = p.kind === 'player' ? `${p.part}${p.number ? `, number ${p.number}` : ''}` : p.part; fit(part, 34, 18, 600); x.fillStyle = '#d9d6c8'; x.fillText(part, 64, 432);
  x.font = `800 30px ${F}`; const w = x.measureText(p.type).width + 52; x.fillStyle = ink; x.beginPath(); x.roundRect(64, 500, w, 62, 31); x.fill(); x.fillStyle = on; x.fillText(p.type, 90, 541);
  const q = qr(0, 'M'); q.addData(p.code); q.make(); const n = q.getModuleCount(), m = Math.floor(400 / n), side = m * n, bx = W - 60 - side - 44, by = Math.round((H - side - 44) / 2); x.fillStyle = '#fff'; x.beginPath(); x.roundRect(bx, by, side + 44, side + 44, 26); x.fill(); x.fillStyle = '#000';
  for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) x.fillRect(bx + 22 + k * m, by + 22 + r * m, m, m);
  return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('The card could not be drawn. Try again.')), 'image/png'));
}
