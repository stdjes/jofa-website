// Cuts a player's face out of their passport and sets it behind their shirt, for the player card. Everything happens on the person's own device.
import { useEffect, useRef, useState } from 'react';
import { sendPicture, Btn, Pop } from './kit.jsx';
const W = 640, H = 624, U = 1.6; // the same size as the shirt pictures: 400 by 390, times 1.6
// Takes away the wall behind them. It starts at the top and the sides and stops where the picture changes. "far" says how different a colour may be.
function clearWall(b, far) {
  const k = Math.min(1, 720 / Math.max(b.width, b.height)), w = Math.round(b.width * k), h = Math.round(b.height * k), c = Object.assign(document.createElement('canvas'), { width: w, height: h }), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(b, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h), p = d.data; let open = 0; for (let i = 3; i < p.length; i += 4) if (p[i] < 200) open++; if (open > w * h * .06) return { c, w, h, p };
  const gone = new Uint8Array(w * h), go = [], low = Math.round(h * .55), edge = []; for (let i = 0; i < w; i++) edge.push(i); for (let y = 0; y < low; y++) edge.push(y * w, y * w + w - 1);
  // Each part of the wall is compared with the wall near it, so a shadow across it does not stop the cut.
  const wall = new Float32Array(w * h * 3), put = (i, r, g, e) => { gone[i] = 1; wall[i * 3] = r; wall[i * 3 + 1] = g; wall[i * 3 + 2] = e; go.push(i); };
  const mid = [0, 1, 2].map(n => edge.map(i => p[i * 4 + n]).sort((a, z) => a - z)[edge.length >> 1]), off = (i, r, g, e) => Math.hypot(p[i * 4] - r, p[i * 4 + 1] - g, p[i * 4 + 2] - e);
  for (const i of edge) if (!gone[i] && off(i, ...mid) < far * 2.2) put(i, p[i * 4], p[i * 4 + 1], p[i * 4 + 2]);
  for (let n = 0; n < go.length; n++) { const i = go[n], u = i % w, r = wall[i * 3], g = wall[i * 3 + 1], e = wall[i * 3 + 2]; for (const j of [u ? i - 1 : -1, u < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < w * h && !gone[j] && off(j, r, g, e) < far) put(j, r * .94 + p[j * 4] * .06, g * .94 + p[j * 4 + 1] * .06, e * .94 + p[j * 4 + 2] * .06); }
  // The edge is pulled in by a hair and softened, so no line of wall is left around them.
  const a = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let u = 0; u < w; u++) { let s = 0, n = 0; for (let q = -2; q <= 2; q++) for (let v = -2; v <= 2; v++) { const X = u + v, Y = y + q; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; n++; if (!gone[Y * w + X]) s++; } a[y * w + u] = s / n; }
  for (let i = 0; i < w * h; i++) p[i * 4 + 3] = Math.min(p[i * 4 + 3], 255 * Math.min(1, Math.max(0, (a[i] - .55) / .4))); x.putImageData(d, 0, 0); return { c, w, h, p };
}
// Finds the head by its outline: the widest part from the top, then the neck, where it is narrowest before the shoulders.
function place({ w, h, p }) {
  const rows = []; for (let y = 0; y < h; y++) { let a = -1, b = -1, from = -1; for (let x = 0; x <= w; x++) { const on = x < w && p[(y * w + x) * 4 + 3] > 128; if (on && from < 0) from = x; if (!on && from >= 0) { if (x - from > b - a) { a = from; b = x; } from = -1; } } rows.push(b - a > w * .04 ? [a, b] : null); }
  const top = rows.findIndex((r, i) => r && rows.slice(i, i + 8).every(Boolean)); if (top < 0) return null; const wide = y => rows[y] ? rows[y][1] - rows[y][0] : 0;
  let head = 0, at = top, neck = 0; for (let y = top; y < h; y++) { const n = wide(y); if (!n) break; if (head && n > head * 1.35 && y > at + 4 && neck) break; if (!neck && n >= head) { head = n; at = y; } else if (n < head * .86) { if (!neck || n < wide(neck)) neck = y; } }
  const r = rows[at], tall = neck ? neck - top : head * 1.32, size = Math.min(1.9, Math.max(.2, 134 / tall)), fit = size * head > 138 || size * head < 78 ? 106 / head : size; return { size: fit, x: 200 - (r[0] + r[1]) / 2 * fit, y: 22 - top * fit };
}
// Only the head, and the neck down into the collar, stay. Shoulders and clothes are hidden.
function draw(x, cut, at) {
  x.clearRect(0, 0, W, H); x.save(); x.scale(U, U); x.beginPath(); x.moveTo(40, 0); x.lineTo(360, 0); x.lineTo(360, 96); x.bezierCurveTo(330, 130, 268, 132, 251, 152); x.bezierCurveTo(250, 200, 228, 212, 200, 212); x.bezierCurveTo(172, 212, 150, 200, 149, 152); x.bezierCurveTo(132, 132, 70, 130, 40, 96); x.closePath(); x.clip(); x.imageSmoothingQuality = 'high'; x.drawImage(cut.c, at.x, at.y, cut.w * at.size, cut.h * at.size); x.restore();
}
const lim = (n, a, b) => Math.min(Math.max(n, a), b);
function Fit({ src, front, done, onClose }) {
  const stage = useRef(null), pic = useRef(null), cut = useRef(null), grab = useRef(null), [at, setAt] = useState(null), [far, setFar] = useState(26), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const redo = (n, keep) => { cut.current = clearWall(pic.current, n); const t = place(cut.current); setAt(a => keep && a ? { ...a } : t || { size: .5, x: 100, y: 20 }); };
  useEffect(() => { let on = true; (async () => { try { const b = await createImageBitmap(src instanceof Blob ? src : await (await fetch(src)).blob(), { imageOrientation: 'from-image' }); if (!on) return; pic.current = b; redo(26); } catch { if (on) setErr('The picture did not open. Choose another.'); } })(); return () => { on = false; }; }, [src]);
  useEffect(() => { if (at && stage.current) draw(stage.current.getContext('2d'), cut.current, at); }, [at]);
  const spot = e => { const r = stage.current.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 400, (e.clientY - r.top) / r.height * 390]; }, grow = size => setAt(a => { const mx = 200, my = 95, k = size / a.size; return { size, x: mx - (mx - a.x) * k, y: my - (my - a.y) * k }; }), move = (dx, dy) => setAt(a => ({ ...a, x: lim(a.x + dx, -900, 380), y: lim(a.y + dy, -900, 370) }));
  const keys = e => { const d = { ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -2], ArrowDown: [0, 2] }[e.key]; if (d) { e.preventDefault(); move(...d); } };
  const save = () => { setBusy(true); setErr(''); stage.current.toBlob(async b => { try { done((await sendPicture(b)).file); } catch (e) { setErr(e.message); setBusy(false); } }, 'image/png'); };
  return <Pop title="Fit the face to the shirt" onClose={onClose}><p className="mut">Drag the face until the neck sits inside the collar.</p>
    <div className="fc-s"><canvas ref={stage} width={W} height={H} tabIndex="0" role="img" aria-label="The face behind the shirt. Use the arrow keys to move it." onKeyDown={keys} onPointerDown={e => { if (!at) return; grab.current = spot(e); e.currentTarget.setPointerCapture(e.pointerId); }} onPointerMove={e => { if (!grab.current) return; const n = spot(e), g = grab.current; grab.current = n; move(n[0] - g[0], n[1] - g[1]); }} onPointerUp={() => { grab.current = null; }} onPointerCancel={() => { grab.current = null; }} /><img src={`/img/f-${front}.webp`} alt="" /></div>
    {at && <div className="fc-r"><label>Size<input type="range" min="-3.2" max="1.4" step=".01" value={Math.log(at.size)} onChange={e => grow(Math.exp(+e.target.value))} /></label><label>Background to remove<input type="range" min="6" max="70" value={far} onChange={e => { const n = +e.target.value; setFar(n); redo(n, true); }} /></label></div>}
    <p className="mut hp">If part of the face goes missing, slide the background left. If some wall is left, slide it right.</p>{err && <p className="er" role="alert">{err}</p>}
    <div className="pa"><Btn onClick={onClose}>Cancel</Btn><Btn disabled={!at} onClick={() => { setFar(26); redo(26); }}>Start again</Btn><Btn y disabled={!at || busy} onClick={save}>{busy ? 'Saving' : 'Use this'}</Btn></div></Pop>;
}
export function Face({ value, set, photo, front }) {
  const [src, setSrc] = useState(null), was = useRef(photo), f = useRef(null); useEffect(() => { if (was.current !== photo) { was.current = photo; if (value) set(''); } }, [photo]);
  return <div className="fc">{value && <div className="fc-s sm"><img src={value} alt="The face on the card" /><img src={`/img/f-${front}.webp`} alt="" /></div>}<div className="pcs"><Btn onClick={() => setSrc(photo)}>{value ? 'Fit it again' : 'Fit the face to the shirt'}</Btn><Btn onClick={() => f.current.click()}>Use another picture</Btn>{value && <Btn onClick={() => set('')}>Show the drawn head</Btn>}</div><input ref={f} type="file" accept="image/*" hidden onChange={e => { const x = e.target.files[0]; e.target.value = ''; if (x) setSrc(x); }} />{src && <Fit src={src} front={front} onClose={() => setSrc(null)} done={x => { set(x); setSrc(null); }} />}</div>;
}
