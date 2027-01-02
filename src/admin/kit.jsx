// Shared admin parts: talking to the server, icons, fields, pictures and the live preview.
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { css } from '../tools.jsx';
import { I } from './icons.js';
import { time, wat } from '../clock.js';
import { Crop } from './crop.jsx';
export const Ctx = createContext(null), useApp = () => useContext(Ctx);
export const Ico = ({ n }) => <svg viewBox="0 0 24 24" aria-hidden="true">{I[n].map(([T, a], i) => <T key={i} {...a} />)}</svg>;
// A password box with an eye to show or hide what is typed. It starts hidden, and hides again when the form is sent.
export function Secret(props) {
  const [on, set] = useState(false), box = useRef(null);
  useEffect(() => { const f = box.current.form, hide = () => set(false); f?.addEventListener('submit', hide); return () => f?.removeEventListener('submit', hide); }, []);
  return <span className="eye"><input {...props} ref={box} className="in" type={on ? 'text' : 'password'} autoCapitalize="none" autoCorrect="off" spellCheck={false} /><button type="button" aria-label={on ? 'Hide password' : 'Show password'} aria-controls={props.id} onMouseDown={e => e.preventDefault()} onClick={() => set(o => !o)}><Ico n={on ? 'shut' : 'eye'} /></button></span>;
}
// The admin's address is private and different on every site, so it is read from the page's own address.
export const HERE = location.pathname.replace(/\/+$/, '');
let key = ''; export const setKey = k => { key = k || ''; };
// Resolves with the answer, or throws an Error that carries the server's plain sentence.
export async function call(act, body = {}, raw, signal) {
  let r, o; try { r = await fetch(`${HERE}/do/${act}`, { method: 'POST', signal, headers: { 'Content-Type': raw ? raw.type : 'application/json', 'X-Jofa': key, ...(raw && body.part ? { 'X-Part': body.part } : {}) }, body: raw || JSON.stringify(body) }); } catch { throw Object.assign(new Error('No connection. Check your internet and try again.'), { lost: 1 }); }
  try { o = await r.json(); } catch { throw new Error('Something went wrong. Try again.'); } if (!r.ok) throw Object.assign(new Error(o.error), o, { status: r.status }); return o;
}
// A public page, from here: the admin may be on an address of its own.
let site = ''; export const setSite = s => { site = s || ''; }, pub = url => typeof url === 'string' && url.startsWith('/') ? site + url : url;
export const go = to => { location.hash = to; };
export const Btn = ({ to, y, g, r, icon, children, ...p }) => { const c = `btn${y ? ' y' : ''}${g ? ' g' : ''}${r ? ' rd' : ''}${icon === 'back' ? ' bk' : ''}`; return to !== undefined ? <a className={c} href={'#' + to}>{icon && <Ico n={icon} />}{children}</a> : <button type="button" className={c} {...p}>{icon && <Ico n={icon} />}{children}</button>; };
// Where you are, from Home down to this page. Every step but the last opens that page.
const PARTS = { 'register/people': 'Full statistics', 'register/person': 'Full statistics', 'matches/clubs': 'Clubs and badges', 'photos/videos': 'Videos', 'forms/replies': 'Automatic replies', 'info/partners': 'Partners', 'info/questions': 'Common questions', 'settings/people': 'Admins', 'attendance/cards': 'QR cards', 'register/best': 'Best attendance', 'reports/summaries': 'Summaries', 'chats/updates': 'Updates', 'chats/tasks': 'Tasks' };
function Trail({ title }) {
  const app = useApp(), [a, b] = location.hash.slice(1).split('/'), place = app?.places.find(p => p.to === a); if (!a || a === 'home' || (!place && a !== 'find')) return null;
  const list = [['home', 'Home'], ...(place ? [[a, place.name]] : []), ...(PARTS[`${a}/${b}`] ? [[`${a}/${b}`, PARTS[`${a}/${b}`]]] : [])]; if (list.at(-1)[1] !== title) list.push(['', title]);
  return <nav className="trail" aria-label="You are here"><ol>{list.map(([to, name], i) => <li key={i}>{i < list.length - 1 ? <a href={'#' + to}>{i ? name : <><Ico n="h" /><span>{name}</span></>}</a> : <span aria-current="page">{name}</span>}</li>)}</ol></nav>;
}
export const Top = ({ title, sub, children }) => { const a = location.hash.slice(1).split('/')[0], icon = useApp()?.places.find(p => p.to === a)?.icon; return <div className="top"><Trail title={title} /><div className={`topt${icon ? ` ic q-${a}` : ''}`}>{icon && <i aria-hidden="true"><Ico n={icon} /></i>}<div><h1>{title}</h1>{sub && <div className="mut">{sub}</div>}</div></div>{children && <div className="topb">{children}</div>}</div>; };
const D = o => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...o }); // given Nigerian time, already worked out in clock.js
export const day = k => D({ weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(k.slice(0, 10) + 'T12:00:00Z'));
export const clock = t => { const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; };
export const when = iso => { const d = wat(iso), k = x => x.toISOString().slice(0, 10), t = time(iso); return k(d) === k(wat(Date.now())) ? `Today, ${t}` : k(d) === k(wat(Date.now() - 864e5)) ? `Yesterday, ${t}` : `${D({ day: 'numeric', month: 'long' }).format(d)}, ${t}`; };
export const today = () => new Date(Date.now() + 36e5).toISOString().slice(0, 10);
export function useList(of, extra) { const app = useApp(), [d, set] = useState(null), k = JSON.stringify(extra || {}); const load = useCallback(async () => { try { const x = await call('list', { of, ...JSON.parse(k) }); set(x); app.count(x.forms); } catch (e) { app.fail(e); set({ error: e.message }); } }, [of, k]); useEffect(() => { set(null); load(); }, [load]); return [d, load]; }
export const Wait = ({ d }) => <p className="mut wait" role="status">{d?.error || 'Loading'}</p>;
export const Tabs = ({ list, at, pick, label }) => <div className="ch" role="group" aria-label={label}>{list.map(([k, n]) => <button type="button" key={k} className={k === at ? 'on' : ''} aria-pressed={k === at} onClick={() => pick(k)}>{n}</button>)}</div>;
export const Switch = ({ on, set, children, id }) => <label className="sw" htmlFor={id}><input id={id} type="checkbox" role="switch" checked={!!on} onChange={e => set(e.target.checked)} /><i /><span>{children}</span></label>;
// Knows whether anything on the page is unsaved, and asks before it is lost.
export function useGuard() {
  const [ask, setAsk] = useState(null), dirty = useRef(false), marks = useRef(new Set()), lost = () => dirty.current || marks.current.size > 0;
  useEffect(() => { const b = e => { if (lost()) e.preventDefault(); }; addEventListener('beforeunload', b); return () => removeEventListener('beforeunload', b); }, []);
  return { lost, setAsk, dirty: x => { dirty.current = x; }, mark: (k, on) => { marks.current[on ? 'add' : 'delete'](k); }, leave: (then, on = lost()) => on ? setAsk(() => then) : then(),
    pop: ask && <Pop title="Leave without saving?" onClose={() => setAsk(null)}><p>Your changes have not been saved or published. If you leave now, they will be lost.</p><div className="pa"><Btn y onClick={() => setAsk(null)}>Stay here</Btn><Btn r onClick={() => { const to = ask; setAsk(null); if (typeof to === 'function') return to(); dirty.current = false; marks.current.clear(); location.hash = to; }}>Discard changes</Btn></div></Pop> };
}
// Warns before unsaved changes are lost, however the person leaves: a link, the phone's back button, closing a pop-up, signing out or closing the tab.
// Give it what the person can change. It answers a way to close that asks first, and a way to say everything is saved.
export function useUnsaved(now, close) { const app = useApp(), k = JSON.stringify(now), first = useRef(k), me = useRef({}), on = k !== first.current; useEffect(() => { app.mark(me.current, on); return () => app.mark(me.current, false); }, [on]); return [() => app.leave(close, on), () => app.mark(me.current, false)]; }
export function Pop({ title, onClose, children, wide }) { const d = useRef(null); useEffect(() => { const keys = document.activeElement?.matches(':focus-visible'), el = d.current; el.showModal(); if (!keys && !document.activeElement?.matches('input,textarea,select')) el.focus({ preventScroll: true }); }, []); return <dialog ref={d} tabIndex="-1" className={`pop${wide ? ' wd' : ''}`} aria-label={title} onCancel={e => { e.preventDefault(); onClose?.(); }}><h2>{title}</h2>{children}</dialog>; }

// Pictures are made smaller on the device before they are sent. The server checks them again.
// Finds the part that is not see-through and cuts the empty space around it.
function trim(c) {
  const x = c.getContext('2d'), { width: w, height: h } = c, p = x.getImageData(0, 0, w, h).data; let a = w, b = h, e = -1, f = -1, clear = 0;
  for (let i = 0; i < w * h; i++) if (p[i * 4 + 3] > 24) { const u = i % w, v = i / w | 0; if (u < a) a = u; if (u > e) e = u; if (v < b) b = v; if (v > f) f = v; } else clear++;
  if (e < a) throw new Error('That picture is empty. Choose another.'); const o = Object.assign(document.createElement('canvas'), { width: e - a + 1, height: f - b + 1 }); o.getContext('2d').drawImage(c, -a, -b); return { c: o, clear: clear / (w * h) };
}
// A badge saved as a JPG often sits on a white square. White that touches the edge is taken away; white inside the badge stays.
function offWhite(c) {
  const x = c.getContext('2d'), { width: w, height: h } = c, d = x.getImageData(0, 0, w, h), p = d.data, white = i => p[i * 4 + 3] > 250 && Math.min(p[i * 4], p[i * 4 + 1], p[i * 4 + 2]) > 232;
  if (![0, w - 1, (h - 1) * w, h * w - 1].every(white)) return; const go = [], see = i => { if (white(i)) { p[i * 4 + 3] = 0; go.push(i); } };
  for (let i = 0; i < w; i++) { see(i); see((h - 1) * w + i); } for (let i = 0; i < h; i++) { see(i * w); see(i * w + w - 1); }
  while (go.length) { const i = go.pop(), u = i % w; if (u) see(i - 1); if (u < w - 1) see(i + 1); if (i >= w) see(i - w); if (i < (h - 1) * w) see(i + w); } x.putImageData(d, 0, 0);
}
async function shrink(file, use) {
  if (!/^image\//.test(file.type) || file.type === 'image/svg+xml') throw new Error('Choose a picture: JPG, PNG or WebP.'); if (file.size > 40 * 2 ** 20) throw new Error('That picture is over 40 MB. Choose a smaller one.');
  let b; try { b = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { throw new Error('This device cannot open that picture. Try a JPG or PNG.'); }
  if (use) { // a badge or a player with the background removed
    const k = Math.min(1, (use === 'badge' ? 600 : 1600) / Math.max(b.width, b.height)), c = Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(b.width * k)), height: Math.max(1, Math.round(b.height * k)) }); c.getContext('2d', { willReadFrequently: true }).drawImage(b, 0, 0, c.width, c.height); if (use === 'badge') offWhite(c);
    const t = trim(c); if (use === 'cut' && t.clear < .06) throw new Error('This picture still has its background. On an iPhone, open it in Photos, press and hold the player, then tap Share and Save Image. Add that one.'); b = t.c; file = { type: 'image/png' };
  }
  const out = (max, q, tight) => { const k = Math.min(1, max / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); const x = c.getContext('2d'); x.drawImage(b, 0, 0, c.width, c.height); const see = /png|webp/.test(file.type) && (() => { const p = x.getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < p.length; i += 4 * 37) if (p[i] < 250) return true; return false; })(); return new Promise((ok, no) => c.toBlob(r => r ? ok(r) : no(new Error('That picture could not be prepared.')), !see ? 'image/jpeg' : tight ? 'image/webp' : 'image/png', q)); };
  // Photos become JPGs and see-through pictures PNGs, which every phone can open, stepping down until each is under 800 KB.
  // A see-through picture that is still too big becomes a WebP where the browser can make one.
  let r; for (const [max, q, tight] of [[1800, .84], [1600, .78], [1600, .84, 1], [1440, .7, 1], [1200, .66, 1], [900, .62, 1], [700, .6, 1]]) { r = await out(max, q, tight); if (r.size <= 800e3) break; } return r;
}
export const sendPicture = async (file, use) => call('upload', {}, await shrink(file, use));
export function Picture({ id, value, set, wide, contain, use, opt, shape }) {
  const [busy, setBusy] = useState(false), [err, setErr] = useState(''), [over, setOver] = useState(false), [cut, setCut] = useState(null), f = useRef(null);
  // Ordinary photos can be cropped first. Badges and cut-out players are trimmed by themselves.
  const pick = file => { if (!file) return; setErr(''); if (use || !/^image\/(?!svg)/.test(file.type)) take(file); else setCut(file); };
  const again = async () => { try { const r = await fetch(value); if (!r.ok) throw 0; setCut(await r.blob()); } catch { setErr('The picture did not load. Try again.'); } };
  const take = async file => { if (!file) return; setErr(''); setBusy(true); try { const r = await sendPicture(file, use); set(r.file); wide?.(r.wide); } catch (e) { setErr(e.message); } setBusy(false); };
  return <><div className={`drop${over ? ' over' : ''}`} onDragOver={e => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={e => { e.preventDefault(); setOver(false); pick(e.dataTransfer.files[0]); }}>{value ? <img className={contain ? 'fitin' : ''} src={value} alt="" /> : <span className="noimg"><Ico n="i" /></span>}<div><b>{busy ? 'Adding the picture' : value ? 'Picture added' : 'No picture yet'}</b><span className="mut hid">Drag one here, or </span><button type="button" className="lnk" onClick={() => f.current.click()}>{value ? 'choose another' : 'choose one'}</button>{!use && value && <>, <button type="button" className="lnk" onClick={again}>crop it</button></>}{opt && value && <> or <button type="button" className="lnk" onClick={() => set('')}>remove it</button></>}</div><input ref={f} id={id} type="file" accept="image/*" hidden onChange={e => { pick(e.target.files[0]); e.target.value = ''; }} /></div>{err && <p className="er">{err}</p>}{cut && <Crop file={cut} start={shape} onClose={() => setCut(null)} done={b => { setCut(null); take(b); }} />}</>;
}

// The website's own page in a frame, at a phone's or a computer's true width, scaled to fit.
export function Preview({ kind, id, values, live, paused, always, at, was }) {
  const app = useApp(), [size, setSize] = useState('ph'), [note, setNote] = useState(''), [open, setOpen] = useState(false), frame = useRef(null), box = useRef(null), ready = useRef(false), last = useRef(null), n = useRef(0);
  const W = size === 'ph' ? 390 : 1280, H = size === 'ph' ? 720 : 860, k = JSON.stringify(values);
  const post = again => { if (ready.current && last.current) frame.current?.contentWindow.postMessage({ ...last.current, again }, location.origin); };
  useEffect(() => { const t = setTimeout(() => post(true), 120); return () => clearTimeout(t); }, [open, size]); // the changed part may have moved
  useEffect(() => { const f = e => { if (e.source === frame.current?.contentWindow && e.data === 'ready') { ready.current = true; post(); } }; addEventListener('message', f); return () => removeEventListener('message', f); }, []);
  useEffect(() => { if (paused) return; const t = setTimeout(async () => { const me = ++n.current; try { const r = await call('preview', { kind, id, at, was, values: JSON.parse(k) }); if (me !== n.current) return; last.current = r; setNote(r.note); post(); } catch (e) { if (me !== n.current) return; if (e.errors) setNote(Object.values(e.errors)[0]); else app.fail(e); } }, 350); return () => clearTimeout(t); }, [k, kind, id, paused, at]);
  useEffect(() => { const el = box.current, fit = () => { const s = Math.min(1, el.clientWidth / W), h = always ? (size === 'ph' ? 200 : 150) * Math.max(s, .82) : Math.min(Math.max(420, innerHeight - 330), H * s); css({ width: W + 'px', height: h / s + 'px', transform: `scale(${s})`, left: Math.max(0, (el.clientWidth - W * s) / 2) + 'px' })(frame.current); css({ height: h + 'px' })(el); }; fit(); const o = new ResizeObserver(fit); o.observe(el); return () => o.disconnect(); }, [size, open]);
  return <div className={`pv${open || always ? ' open' : ''}`}>{!always && <button type="button" className="btn pvb" onClick={() => setOpen(!open)}>{open ? 'Hide the preview' : 'See it on the website'}</button>}<div className="pvi"><div className="pvh"><h2>{always || 'On the website'}</h2><div className="sg" role="group" aria-label="Preview size">{[['ph', 'Phone'], ['pc', 'Computer']].map(([a, b]) => <button type="button" key={a} className={a === size ? 'on' : ''} aria-pressed={a === size} onClick={() => setSize(a)}>{b}</button>)}</div></div>
    <div className="frm" ref={box}><iframe ref={frame} title="Preview of the website" src={`${HERE}/preview`} tabIndex="-1" /></div><div className="note"><span className={`dot${live ? ' gr' : ''}`} />{live ? 'This is on the website now.' : 'Not published yet. Visitors can\'t see this.'}</div>{note && <p className="mut nt">{note}</p>}</div></div>;
}

function Field({ f, v, set, all, err }) {
  const id = 'e-' + f.k, p = { id, value: v ?? '', onChange: e => set(e.target.value), 'aria-invalid': !!err || undefined, 'aria-describedby': err ? id + '-e' : undefined };
  const in_ = f.type === 'chips' ? <Tabs label={f.label} list={f.opts} at={v} pick={set} /> : f.type === 'select' ? <select className="in" {...p}>{f.opts.map(([a, b]) => <option key={a} value={a}>{b}</option>)}</select>
    : f.type === 'switch' ? <Switch id={id} on={v} set={set}>{f.label}</Switch> : f.type === 'area' ? <textarea className="in ta" rows={f.rows || 4} maxLength={f.max} placeholder={f.hint} {...p} /> : f.type === 'image' ? <Picture id={id} value={v} set={set} contain={f.contain} use={f.use} opt={f.opt} shape={f.shape} wide={f.wide && (w => f.wide(w, all))} />
      : f.type === 'custom' ? f.draw(v, set, all) : <input className={`in${v ? '' : ' ph'}`} type={f.type || 'text'} list={f.list && id + '-l'} inputMode={f.type === 'number' ? 'numeric' : undefined} maxLength={f.max} placeholder={f.hint} autoComplete="off" {...(/^(first|last|name|club|venue|place)$/.test(f.k) ? { autoCorrect: 'off', spellCheck: false } : {})} {...p} />;
  return <div className={`f${f.half ? '' : ' w'}${err ? ' bad' : ''}`}>{f.type !== 'switch' && <label htmlFor={['chips', 'image', 'custom'].includes(f.type) ? undefined : id}>{f.label}{f.opt && <small>optional</small>}</label>}{in_}{f.list && <datalist id={id + '-l'}>{f.list.map(x => <option key={x} value={x} />)}</datalist>}{f.own?.(all.v) && <p className="mut hp"><button type="button" className="lnk" onClick={() => set(f.first)}>Use the original words</button></p>}{f.help && <p className="mut hp">{f.help}</p>}{err && <p className="er" id={id + '-e'}>{err}</p>}</div>;
}
// The buttons on a row: on or off the website, edit, and a short list of everything else that can be done.
export function RowTools({ kind, x, to, load, move, more = [], name = 'this', shows = true }) {
  const app = useApp(), [open, setOpen] = useState(false), [gone, setGone] = useState(false), run = async (act, body, say) => { setOpen(false); try { const r = await call(act, { kind, id: x.id, ...body }); app.say(say, r.change); await load(); } catch (e) { app.fail(e); } };
  const list = [...more.map(m => ({ ...m, do: () => { setOpen(false); m.do ? m.do() : go(m.to); } })), ...(shows ? [{ icon: 'eye', t: x.visible ? 'Take it off the website' : 'Put it on the website', s: x.visible ? 'It stays here, hidden from visitors.' : 'Visitors can see it straight away.', do: () => run('show', { on: !x.visible }, x.visible ? 'Taken off the website.' : 'On the website now.') }] : []), ...(move ? [['up', 'Move up', move[0]], ['down', 'Move down', move[1]]].filter(m => m[2]).map(([i, t]) => ({ icon: i, t, s: i === 'up' ? 'Shows earlier on the website.' : 'Shows later on the website.', do: () => run('move', { up: i === 'up' }, 'Moved.') })) : []), ...(app.me.main ? [{ icon: 'a', t: 'Archive or delete', s: 'You choose which one next.', do: () => { setOpen(false); setGone(true); } }] : [])];
  return <div className="rb">{shows && <label className="sw mini"><input type="checkbox" role="switch" aria-label={`Show ${name} on the website`} checked={!!x.visible} onChange={e => run('show', { on: e.target.checked }, e.target.checked ? 'On the website now.' : 'Taken off the website.')} /><i /></label>}<Btn to={to}>Edit</Btn>{list.length > 0 && <Btn onClick={() => setOpen(true)} aria-label={`More for ${name}`}><Ico n="dots" />More</Btn>}
    {open && <Pop title={name} onClose={() => setOpen(false)}><div className="rmv">{list.map(m => <button type="button" key={m.t} onClick={m.do}><Ico n={m.icon} /><span><b>{m.t}</b>{m.s}</span></button>)}</div><div className="pa"><Btn onClick={() => setOpen(false)}>Close</Btn></div></Pop>}{gone && <Remove kind={kind} id={x.id} what={name} onClose={() => setGone(false)} done={load} />}</div>;
}
// Undoes several changes made together, the last one first.
export const undoAll = l => l?.length > 1 ? async () => { for (const id of [...l].reverse()) await call('undo', { id }); } : l?.[0];
// Owners and admins can put something away or delete it. Everyone else does not see this.
export function Remove({ kind, id, ids = [id], what = 'this', onClose, done }) {
  const app = useApp(), [busy, setBusy] = useState(false);
  const run = async act => { setBusy(true); try { const gone = []; let r; if (act === 'drop') for (const x of ids) { r = await call('drop', { kind, id: x }); gone.push(r.change); } else r = await call(act, { kind, ids }); onClose(); app.say(act === 'drop' ? 'Deleted. It stays in the bin for 30 days.' : 'Moved to the archive.', act === 'drop' ? undoAll(gone) : () => call('restore', { ids: r.ids })); done(); } catch (e) { onClose(); app.fail(e); } };
  return <Pop title={`Remove ${what}?`} onClose={onClose}><div className="rmv"><button type="button" disabled={busy} onClick={() => run('archive')}><Ico n="a" /><span><b>Archive it</b>Off the website, kept for as long as you like. You can bring it back any time.</span></button><button type="button" disabled={busy} onClick={() => run('drop')}><Ico n="x" /><span><b>Delete it</b>Off the website and into the bin. After 30 days it is gone for good.</span></button></div><div className="pa"><Btn onClick={onClose}>Keep it</Btn></div></Pop>;
}
// One form for everything: answers on the left, the real page on the right, publish at the bottom.
export function Editor({ title, sub, kind, id = null, start, fields, publish = 'Publish', done, back, canDrop, said, once, preview = true, always, extra, map = x => x, parts, part = 0, send, ids, what, was }) {
  const app = useApp(), [v, setV] = useState(start), [saved, setSaved] = useState(JSON.stringify(start)), [err, setErr] = useState({}), [busy, setBusy] = useState(false), [ask, setAsk] = useState(false), form = useRef(null), [at, setAt] = useState(part), k = JSON.stringify(v), dirty = k !== saved;
  useEffect(() => { app.dirty(dirty); return () => app.dirty(false); }, [dirty]);
  const set = (f, x) => { setV(o => ({ ...o, [f]: x, ...(fields.find(y => y.k === f)?.also?.(x, o) || {}) })); if (err[f]) setErr(({ [f]: _, ...o }) => o); };
  const one = f => <Field key={f.k} f={f} v={v[f.k]} all={{ v, set }} set={x => set(f.k, x)} err={err[f.k]} />;
  const save = async () => { setBusy(true); setErr({}); try { const r = await (send ? send(map(v)) : call('save', { kind, id, values: map(v) })); app.dirty(false); setSaved(k); app.say(said || 'Published. It is on the website now.', r.change); done?.(r); } catch (e) { if (e.errors) { setErr(e.errors); if (parts) setAt(fields.find(f => e.errors[f.k])?.part ?? at); } app.fail(e); } setBusy(false); };
  return <><Top title={title} sub={sub}><Btn to={back} icon="back">Back</Btn></Top><form className={`ed${preview ? '' : ' solo'}`} ref={form} noValidate onSubmit={e => { e.preventDefault(); save(); }}>{parts ? <div className="prts">{parts.map((p, i) => <section key={p} className={`pn prt${i === at ? ' op' : ''}`}><h2><button type="button" aria-expanded={i === at} onClick={() => setAt(i === at ? -1 : i)}><span>{p}</span>{fields.some(f => f.part === i && f.own?.(v)) && <span className="pill p1">Changed</span>}<Ico n="go" /></button></h2>{i === at && <div className="fs">{fields.filter(f => f.part === i).map(one)}</div>}</section>)}</div> : <div className="pn fs">{fields.filter(f => !f.if || f.if(v)).map(one)}{extra?.(v, set)}</div>}{preview && <Preview at={parts ? Math.max(0, at) : undefined} always={always} kind={kind} id={id} values={map(v)} live={!dirty && !once && id !== null && v.visible !== false} was={was} />}
    <div className="act">{canDrop && app.me.main && id !== null && <Btn r onClick={() => setAsk(true)}>Remove</Btn>}<button className="btn y" disabled={busy || (!dirty && id !== null && !once)}>{busy ? 'Saving' : dirty || id === null || once ? typeof publish === 'function' ? publish(v) : publish : 'Saved'}</button></div></form>
    {ask && <Remove kind={kind} id={id} ids={ids} what={what} onClose={() => setAsk(false)} done={() => { app.dirty(false); go(back); app.fresh(); }} />}</>;
}
