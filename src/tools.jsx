import { createContext, useContext, useEffect, useRef, useState } from 'react';
// Phone numbers and email, which a main admin can change.
export const Site = createContext({ phone: '', phone2: '', whatsapp: '', email: '' });
// Pictures an admin uploads get their own neutral place; the site's first ones each have a fitted one.
export const own = (src, name) => src?.startsWith('/media/') ? name : '';
export const useSite = () => useContext(Site);
export const tel = s => 'tel:' + s.replace(/[^\d+]/g, '');
// The security policy refuses styles written in the page itself, so changing values are set from code.
export const css = o => el => { if (el) for (const k in o) el.style.setProperty(k, o[k]); };
export const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
// Moves on to the next item by itself, but only while it is on screen and nobody is using it.
export function useTurn(n, ms) {
  const [i, set] = useState(0), box = useRef(null), hold = useRef(false), seen = useRef(false);
  useEffect(() => {
    const el = box.current; if (!el || n < 2 || calm()) return;
    const io = new IntersectionObserver(e => { seen.current = e[0].isIntersecting; }, { threshold: .15 }); io.observe(el);
    const on = () => { hold.current = true; }, off = () => { hold.current = el.matches(':hover') || !!el.querySelector(':focus-visible'); };
    el.addEventListener('pointerenter', on); el.addEventListener('pointerleave', off); el.addEventListener('focusin', off); el.addEventListener('focusout', () => setTimeout(off));
    const t = setInterval(() => { if (seen.current && !hold.current && !document.hidden && !document.body.classList.contains('locked')) set(x => (x + 1) % n); }, ms);
    return () => { clearInterval(t); io.disconnect(); el.removeEventListener('pointerenter', on); el.removeEventListener('pointerleave', off); };
  }, [n, ms]);
  return [n ? i % n : 0, set, box];
}
export const Pips = ({ n, at, go, label }) => n < 2 ? null : <div className="pp">{Array.from({ length: n }, (_, i) => <button key={i} type="button" className={i === at ? 'pp-now' : i < at ? 'pp-done' : ''} aria-label={`${label} ${i + 1} of ${n}`} aria-current={i === at || undefined} onClick={() => go(i)}><i /></button>)}</div>;
// JOFA's crest in the version that reads best on its background.
export const Logo = ({ on = 'auto', className = 'cj', alt = 'JOFA' }) => on === 'auto'
  ? <span className={`lg ${className}`}><img className="l-d" src="/img/crest-light.webp" alt={alt} width="320" height="365" /><img className="l-l" src="/img/crest-dark.webp" alt="" width="320" height="365" /></span>
  : <span className={`lg ${className}`}><img src={`/img/crest-${on}.webp`} alt={alt} width="320" height="365" /></span>;
// A partner's logo on a white tile. Many logo files have a wide white border, so once the picture is in, the border is measured and the logo itself fills the tile.
function frame(img) {
  const box = img?.parentElement; if (!img?.complete || !img.naturalWidth || !box) return; const k = Math.min(1, 200 / Math.max(img.naturalWidth, img.naturalHeight)), w = Math.max(1, Math.round(img.naturalWidth * k)), h = Math.max(1, Math.round(img.naturalHeight * k)), c = Object.assign(document.createElement('canvas'), { width: w, height: h }), x = c.getContext('2d', { willReadFrequently: true }); let l = w, t = h, r = -1, b = -1;
  try { x.drawImage(img, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data; for (let i = 0; i < w * h; i++) if (d[i * 4 + 3] > 24 && Math.min(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]) < 232) { const u = i % w, v = (i - u) / w; l = Math.min(l, u); r = Math.max(r, u); t = Math.min(t, v); b = Math.max(b, v); } } catch { return; } if (r < 0) return;
  const W = box.clientWidth, H = box.clientHeight, pad = Math.round(H * .18), s = Math.min((W - pad * 2) / (r - l + 1), (H - pad * 2) / (b - t + 1)); css({ position: 'absolute', 'max-width': 'none', 'max-height': 'none', width: `${w * s}px`, height: `${h * s}px`, left: `${W / 2 - (l + r + 1) / 2 * s}px`, top: `${H / 2 - (t + b + 1) / 2 * s}px` })(img);
}
export const Partners = ({ className }) => { const l = useSite().partners || [], el = useRef(null); useEffect(() => { const all = () => el.current?.querySelectorAll('img').forEach(frame); all(); const o = new ResizeObserver(all); if (el.current) o.observe(el.current); return () => o.disconnect(); }, [l]);
  return <div className={`pls3 ${className}`} ref={el}>{l.map(p => <a key={p.name} href={p.url || '/partners'} rel={p.url ? 'noopener' : undefined} aria-label={p.name}>{p.logo ? <img src={p.logo} alt="" loading="lazy" onLoad={e => frame(e.currentTarget)} /> : <b>{p.name}</b>}</a>)}</div>; };
// A pop-up with the browser's own focus handling: Escape closes it and the page behind cannot be used.
// Opened by touch or mouse, the pop-up itself takes focus, so Safari draws no ring round the first button.
export function Dialog({ open, onClose, className, label, children }) {
  const d = useRef(null), [shown, setShown] = useState(false);
  useEffect(() => {
    const el = d.current;
    if (open) { setShown(true); if (!el.open) { const keys = document.activeElement?.matches(':focus-visible'); el.showModal(); if (!keys && !el.contains(document.activeElement?.closest('input'))) el.focus({ preventScroll: true }); } el.classList.remove('bye'); document.body.classList.add('locked'); return; }
    if (!el.open) return;
    el.classList.add('bye'); const t = setTimeout(() => { el.close(); el.classList.remove('bye'); if (!document.querySelector('dialog[open]')) document.body.classList.remove('locked'); setShown(false); }, calm() ? 0 : 290);
    return () => clearTimeout(t);
  }, [open]);
  return <dialog ref={d} tabIndex="-1" className={`dlg ${className}`} aria-label={label} onCancel={e => { e.preventDefault(); onClose(); }} onClick={e => { if (e.target.dataset.back && e.target.closest('dialog') === d.current) onClose(); }}>{(open || shown) && children}</dialog>;
}
// Opens a place in the phone's own maps app, or on the web.
export const maps = place => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(`${place}, Delta State, Nigeria`);
