// Films the round-up on the player's own phone: the same scenes, words and sound, drawn on one tall picture and recorded.
// Nothing is sent anywhere. The file is made here and handed straight to the person holding the phone.
import { night, boltArt, F } from './night.js';
import { sound } from './sound.js';
const W = 720, H = 1280, LAST = { walk: 5.2, goals: 5.6, run: 5.2, board: 4.8, room: 4.8, score: 6.2, card: 6 }, clamp = x => Math.min(1, Math.max(0, x)), out = x => 1 - (1 - clamp(x)) ** 3;
// WhatsApp and every phone open an MP4, so that comes first. Some older browsers can only make a WebM.
const kinds = ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'];
export const kind = () => typeof MediaRecorder === 'undefined' || !HTMLCanvasElement.prototype.captureStream ? '' : kinds.find(k => MediaRecorder.isTypeSupported(k)) || '';
const rows = (x, s, max) => { const l = ['']; for (const w of s.split(' ')) { const t = l.at(-1) ? `${l.at(-1)} ${w}` : w; if (x.measureText(t).width > max && l.at(-1)) l.push(w); else l[l.length - 1] = t; } return l; };

export function film({ w, shirt, art, list, screen, stage, step }) {
  const type = kind(), x = screen.getContext('2d', { alpha: false }), D = Math.min(devicePixelRatio || 1, 2); screen.width = W; screen.height = H; stage.style.width = `${W / D}px`; stage.style.height = `${H / D}px`;
  let raf = 0, i = -1, from = 0, n = 0, dead = false, rec, end; const total = list.reduce((a, s) => a + LAST[s.id], 0), ear = sound(w, { tape: true }), show = night(stage, { w, shirt, bolt: boltArt(), calm: false, beat: (k, v) => { if (['ball', 'run', 'score'].includes(k)) n = v; } });
  const font = (size, weight) => { x.font = `${weight} ${size}px ${F}`; }, put = (s, X, Y, color, a = 1) => { x.globalAlpha = a; x.fillStyle = color; x.fillText(s, X, Y); x.globalAlpha = 1; };
  function draw(s, t) {
    x.drawImage(stage, 0, 0, W, H); x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.shadowColor = 'rgba(3,5,18,.75)'; x.shadowBlur = 24; let y = 104;
    font(38, 750); put(s.top, 40, y, '#C8F31D', out((t - .1) / .5));
    if (s.id === 'score') { x.textAlign = 'center'; font(200, 900); x.textBaseline = 'middle'; put(String(n), W / 2, H * .5 - 18, '#fff'); x.textBaseline = 'alphabetic'; font(34, 750); put('out of 100', W / 2, H * .5 + 112, '#FFD62E'); x.textAlign = 'left'; y += 14; }
    else if (s.big) { let size = 160; do font(size, 900); while (x.measureText(s.big).width > W - 80 && (size -= 4) > 40); y += size * .92 + 6; let X = 40; [...s.big].forEach((c, k) => { const a = clamp((t - .15 - k * .055) / .4); if (a > 0) put(c, X, y + (1 - out(a)) * 46, '#fff', a); X = 40 + x.measureText(s.big.slice(0, k + 1)).width; }); }
    else { font(188, 900); y += 172; put(String(n), 40, y, '#FFD62E'); if (s.unit) { const a = x.measureText(String(n)).width; font(70, 850); put(s.unit, 40 + a + 26, y, '#fff'); } }
    font(35, 600); rows(x, s.text, W - 100).forEach((l, k) => put(l, 40, y + 60 + k * 47, '#fff', out((t - .55) / .5))); x.shadowBlur = 0; x.shadowColor = 'transparent';
    if (s.id === 'card') { const h = 850, b = h * art.width / art.height, a = clamp(t / 1.15), turn = (1 - out(a)) * Math.PI * 3, lean = Math.cos(turn) * (1 - .05 * (1 - Math.cos(Math.max(0, t - 1.2) * 1.3))), z = .7 + .3 * out(a); x.save(); x.translate(W / 2, 812 + Math.sin(t * 1.4) * 6); x.scale(z * Math.max(.02, Math.abs(lean)), z); x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 50; x.shadowOffsetY = 26; x.drawImage(art, -b / 2, -h / 2, b, h); x.restore(); }
  }
  const stop = () => { dead = true; cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', away); show.stop(); ear?.stop(); }, away = () => { if (document.hidden) end(new Error('Keep this page open while your video is made. Try again.')); };
  const done = new Promise((ok, no) => {
    end = e => { if (dead) return; stop(); try { if (rec?.state !== 'inactive') rec?.stop(); } catch { /* it had already ended */ } no(e); }; document.addEventListener('visibilitychange', away);
    (async () => {
      await ear?.ready; if (dead) return; const pic = screen.captureStream(30), tracks = [...pic.getVideoTracks(), ...(ear?.stream?.getAudioTracks() || [])], bits = []; rec = new MediaRecorder(new MediaStream(tracks), { mimeType: type, videoBitsPerSecond: 24e5, audioBitsPerSecond: 128e3 });
      rec.ondataavailable = e => { if (e.data.size) bits.push(e.data); }; rec.onerror = () => end(new Error('The video could not be made on this phone.')); rec.onstop = () => { if (dead && !done.good) return; tracks.forEach(t => t.stop()); const b = new Blob(bits, { type: type.split(';')[0] }); b.size ? ok(b) : no(new Error('The video could not be made on this phone.')); };
      const t0 = performance.now(), next = now => { i++; from = now; n = 0; show.show(list[i].id); ear?.show(list[i].id); };
      const tick = () => { if (dead) return; const now = performance.now(); if (i < 0 || now - from > LAST[list[i].id] * 1e3) { if (i === list.length - 1) { done.good = true; rec.stop(); stop(); return; } next(now); } draw(list[i], (now - from) / 1e3); step(Math.min(1, (now - t0) / 1e3 / total), Math.max(1, Math.ceil(total - (now - t0) / 1e3))); raf = requestAnimationFrame(tick); };
      next(t0); draw(list[0], 0); rec.start(1000); tick();
    })().catch(e => end(e instanceof Error ? e : new Error('The video could not be made on this phone.')));
  });
  return { done, cancel: () => end(new Error('')) };
}
