// Cutting a picture to shape before it is added. Everything happens on the person's own device.
import { useEffect, useRef, useState } from 'react';
import { Btn, Pop, Tabs } from './kit.jsx';
const SHAPES = [['whole', 'Whole picture'], ['free', 'Any shape'], ['1', 'Square'], ['0.5625', 'Tall, 9:16'], ['0.8', 'Tall, 4:5'], ['1.7778', 'Wide, 16:9']];
const lim = (n, a, b) => Math.min(Math.max(n, a), b), HANDS = ['nw', 'ne', 'sw', 'se'];
export function Crop({ file, start = 'whole', round, done, onClose }) {
  const c = useRef(null), pic = useRef(null), grab = useRef(null), [size, setSize] = useState(null), [shape, setShape] = useState(round ? '1' : start), [box, setBox] = useState([0, 0, 1, 1]), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  // box is x, y, width and height as parts of the whole picture
  const fit = (k, w, h) => { if (k === 'whole') return [0, 0, 1, 1]; if (k === 'free') return [.08, .08, .84, .84]; const r = +k * h / w, a = Math.min(1, r), b = Math.min(1, 1 / r); return [(1 - a) / 2, (1 - b) / 2, a, b]; };
  useEffect(() => { let on = true; createImageBitmap(file, { imageOrientation: 'from-image' }).then(b => { if (!on) return; pic.current = b; setSize([b.width, b.height]); setBox(fit(shape, b.width, b.height)); }, () => on && setErr('This device cannot open that picture. Try a JPG or PNG.')); return () => { on = false; }; }, [file]);
  useEffect(() => {
    const el = c.current, b = pic.current; if (!el || !b) return; const k = Math.min(1, 1100 / Math.max(b.width, b.height)), w = el.width = Math.round(b.width * k), h = el.height = Math.round(b.height * k), x = el.getContext('2d'), [l, t, a, d] = [box[0] * w, box[1] * h, box[2] * w, box[3] * h];
    x.drawImage(b, 0, 0, w, h); if (shape === 'whole') return; x.fillStyle = 'rgba(20,19,15,.62)'; x.beginPath(); x.rect(0, 0, w, h); if (round) x.ellipse(l + a / 2, t + d / 2, a / 2, d / 2, 0, 0, 7); else x.rect(l, t, a, d); x.fill('evenodd'); const u = w / el.clientWidth; x.strokeStyle = '#fff'; x.lineWidth = 2 * u; x.strokeRect(l, t, a, d); x.fillStyle = '#FFDF3A'; for (const [p, q] of [[l, t], [l + a, t], [l, t + d], [l + a, t + d]]) { x.beginPath(); x.arc(p, q, 10 * u, 0, 7); x.fill(); x.stroke(); }
  }, [box, shape, size]);
  const spot = e => { const r = c.current.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height, 26 / r.width, 26 / r.height]; };
  const down = e => { if (shape === 'whole') return; const [x, y, a, b] = spot(e), [l, t, w, h] = box, hand = [[l, t], [l + w, t], [l, t + h], [l + w, t + h]].findIndex(p => Math.abs(p[0] - x) < a && Math.abs(p[1] - y) < b); grab.current = { hand, x, y, box }; e.currentTarget.setPointerCapture(e.pointerId); };
  const move = e => {
    const g = grab.current; if (!g) return; const [x, y] = spot(e), dx = x - g.x, dy = y - g.y, [l, t, w, h] = g.box; if (g.hand < 0) return setBox([lim(l + dx, 0, 1 - w), lim(t + dy, 0, 1 - h), w, h]);
    const west = HANDS[g.hand][1] === 'w', north = HANDS[g.hand][0] === 'n', px = west ? l + w : l, py = north ? t + h : t, roomX = west ? px : 1 - px, roomY = north ? py : 1 - py; let a = lim(west ? w - dx : w + dx, .08, roomX), b = lim(north ? h - dy : h + dy, .08, roomY);
    if (shape !== 'free') { const r = +shape * size[1] / size[0]; a = Math.min(a, roomX, roomY * r); b = a / r; } setBox([west ? px - a : px, north ? py - b : py, a, b]);
  };
  const keys = e => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d || shape === 'whole') return; e.preventDefault(); setBox(([l, t, w, h]) => e.shiftKey ? [l, t, lim(w + d[0] * .02, .08, 1 - l), shape === 'free' ? lim(h + d[1] * .02, .08, 1 - t) : h] : [lim(l + d[0] * .02, 0, 1 - w), lim(t + d[1] * .02, 0, 1 - h), w, h]); };
  const use = async () => {
    if (shape === 'whole') return done(file); setBusy(true); const b = pic.current, [l, t, w, h] = [box[0] * b.width, box[1] * b.height, box[2] * b.width, box[3] * b.height].map(Math.round), o = Object.assign(document.createElement('canvas'), { width: Math.max(1, w), height: Math.max(1, h) }); o.getContext('2d').drawImage(b, l, t, w, h, 0, 0, w, h);
    const clear = /png|webp/.test(file.type); o.toBlob(r => { setBusy(false); if (r) done(r); else setErr('That picture could not be cut. Try another.'); }, clear ? 'image/png' : 'image/jpeg', .94);
  };
  return <Pop title={round ? 'Profile picture' : 'Crop the picture'} onClose={onClose} wide>{!round && <Tabs label="Shape" at={shape} pick={k => { setShape(k); if (size) setBox(fit(k, ...size)); }} list={SHAPES} />}<p className="mut hp">{shape === 'whole' ? 'Choose a shape to cut away what you do not need.' : round ? 'Put the face inside the circle. Drag to move it, or drag a corner to change its size.' : 'Drag the box to move it. Drag a corner to change its size.'}</p><div className="crp">{err ? <p className="er" role="alert">{err}</p> : <canvas ref={c} tabIndex="0" role="img" aria-label="Picture to crop. Use the arrow keys to move the box." className={shape === 'whole' ? '' : 'on'} onPointerDown={down} onPointerMove={move} onPointerUp={() => { grab.current = null; }} onPointerCancel={() => { grab.current = null; }} onKeyDown={keys} />}</div><div className="pa"><Btn onClick={onClose}>Cancel</Btn><Btn y disabled={!size || busy} onClick={use}>{shape === 'whole' ? 'Use the whole picture' : round ? 'Save picture' : 'Use this part'}</Btn></div></Pop>;
}
