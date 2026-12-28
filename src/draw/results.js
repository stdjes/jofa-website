// Draws the results of an election as pictures to download: 1080 by 1350, with as many votes on each as fit.
import { picture } from './poster.js';
const W = 1080, H = 1350, F = '"Urbanist Variable"', M = 72, TOP = 372, END = H - 104, INK = '#FBF8EC', SOFT = '#BDB7A3', TRACK = '#3E3A30', BAR = '#8F8973', WIN = '#FFD62E';
const row = n => n > 8 ? 66 : 82, tall = r => 78 + r.people.length * row(r.people.length) + 34;
const pct = (n, all) => all ? `${Math.round(n / all * 100)}%` : '0%';
export function pagesOf(races, first = 0) { const out = [[]]; let y = TOP + first; for (const r of races) { if (y + tall(r) > END && out.at(-1).length) { out.push([]); y = TOP; } out.at(-1).push(r); y += tall(r); } return out; }
export async function drawResults(e) {
  const [crest] = await Promise.all([picture('/img/crest-light.webp'), ...[800, 700, 600].map(w => document.fonts.load(`${w} 40px ${F}`))]), parts = e.parts.length > 1 ? e.parts : [], extra = parts.length ? 62 + Math.ceil(parts.length / 2) * 58 + 26 : 0, pages = pagesOf(e.races, extra);
  return Promise.all(pages.map((races, i) => new Promise((ok, no) => {
    const c = Object.assign(document.createElement('canvas'), { width: W, height: H }), x = c.getContext('2d'); x.textBaseline = 'alphabetic';
    const g = x.createLinearGradient(0, 0, W * .5, H); g.addColorStop(0, '#36332A'); g.addColorStop(1, '#211F1A'); x.fillStyle = g; x.fillRect(0, 0, W, H); x.fillStyle = WIN; x.fillRect(0, 0, W, 12);
    const say = (t, a, b, size, w, color, { max = W - M * 2, right } = {}) => { do x.font = `${w} ${size}px ${F}`; while (x.measureText(t).width > max && --size > 20); if (x.measureText(t).width > max) { while (t.length > 1 && x.measureText(t + '…').width > max) t = t.slice(0, -1).trimEnd(); t += '…'; } x.fillStyle = color; x.textAlign = right ? 'right' : 'left'; x.fillText(t, a, b); return x.measureText(t).width; };
    const box = (a, b, w, h, r, color) => { x.fillStyle = color; x.beginPath(); x.roundRect(a, b, w, h, r); x.fill(); };
    x.drawImage(crest, W - M - 104, 62, 104, 104 * crest.height / crest.width); say(e.title, M, 126, 66, 800, INK, { max: W - M * 2 - 140 }); say(`Results, ${e.date}`, M, 176, 32, 600, SOFT, { max: W - M * 2 - 140 });
    // Turnout leads, because it is the one number about the whole election.
    const big = say(pct(e.voted, e.able), M, 316, 96, 800, WIN); say(`${e.voted} of ${e.able} people voted`, M + big + 26, 312, 38, 700, INK, { max: W - M * 2 - big - 26 }); let y = TOP;
    if (!i && parts.length) { say('Who came to vote', M, y + 28, 32, 700, SOFT); y += 62; parts.forEach(([name, n, all], k) => { const a = M + k % 2 * 486, b = y + (k >> 1) * 58; say(name, a, b + 24, 30, 600, INK, { max: 270 }); say(`${n} of ${all}`, a + 450, b + 24, 30, 700, INK, { right: 1 }); }); y += Math.ceil(parts.length / 2) * 58 + 26; }
    // Rows open up a little when there is room, so a short list does not sit at the top of an empty picture.
    const used = races.reduce((s, r) => s + tall(r), y), room = Math.max(0, Math.min(30, (END - used) / Math.max(1, races.reduce((s, r) => s + r.people.length, 0))));
    for (const r of races) {
      const all = r.people.reduce((s, p) => s + p.n, 0), h = row(r.people.length) + room, top = Math.max(1, ...r.people.map(p => p.n)); x.fillStyle = TRACK; x.fillRect(M, y - 4, W - M * 2, 2);
      const v = `${all} ${all === 1 ? 'vote' : 'votes'}`, vw = (x.font = `600 28px ${F}`, x.measureText(v).width); say(r.title + (r.team ? `, ${r.team}` : ''), M, y + 50, 42, 800, INK, { max: W - M * 2 - vw - 30 }); say(v, W - M, y + 48, 28, 600, SOFT, { right: 1 }); y += 78;
      for (const p of [...r.people].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name))) {
        const won = r.won.includes(p.id), note = won ? r.won.length > 1 ? 'Shared' : r.people.some(q => q.id !== p.id && q.n === p.n) ? 'Winner after a tie' : 'Winner' : '', num = `${p.n} (${pct(p.n, all)})`; x.font = `700 32px ${F}`; const nw = x.measureText(num).width; say(num, W - M, y + 30, 32, 700, won ? INK : SOFT, { right: 1 });
        let tag = 0; if (note) { x.font = `800 24px ${F}`; tag = x.measureText(note).width + 28; } const w = say(p.name, M, y + 30, 32, 700, INK, { max: W - M * 2 - nw - tag - 50 }); if (note) { box(M + w + 16, y + 3, tag, 34, 17, WIN); say(note, M + w + 30, y + 29, 24, 800, '#24231F'); }
        box(M, y + 44, W - M * 2, 12, 6, TRACK); if (p.n) box(M, y + 44, Math.max(12, (W - M * 2) * p.n / top), 12, 6, won ? WIN : BAR); y += h; }
      y += 34;
    }
    say('Johnny Football Academy. Every vote was secret.', M, H - 48, 26, 600, SOFT); if (pages.length > 1) say(`${i + 1} of ${pages.length}`, W - M, H - 48, 26, 600, SOFT, { right: 1 });
    c.toBlob(b => b ? ok(b) : no(new Error('The picture did not draw. Try again.')), 'image/png');
  })));
}
