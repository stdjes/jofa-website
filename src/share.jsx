// Sharing: a sheet with the picture of a match or a story, a download button and the places people post to.
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Ico, Brand } from './icons.jsx';
import { Dialog } from './tools.jsx';
export const ShareCtx = createContext(() => {}), useShare = () => useContext(ShareCtx);
const save = (blob, name) => { const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 6e4); };
const APPS = [['whatsapp', 'WhatsApp', (t, u) => `https://wa.me/?text=${t}%20${u}`], ['facebook', 'Facebook', (t, u) => `https://www.facebook.com/sharer/sharer.php?u=${u}`], ['instagram', 'Instagram'], ['tiktok', 'TikTok'], ['x', 'X', (t, u) => `https://x.com/intent/post?text=${t}&url=${u}`], ['telegram', 'Telegram', (t, u) => `https://t.me/share/url?url=${u}&text=${t}`]];
// Drawn on a canvas, so nothing on the page needs permission to show a made-up picture address.
function Canvas({ blob, alt }) {
  const c = useRef(null); useEffect(() => { let on = true; createImageBitmap(blob).then(b => { if (!on || !c.current) return; c.current.width = b.width; c.current.height = b.height; c.current.getContext('2d').drawImage(b, 0, 0); }, () => {}); return () => { on = false; }; }, [blob]);
  return <canvas ref={c} role="img" aria-label={alt} />;
}
function Sheet({ s, close }) {
  const m = s.match, eleven = m && !m.score && m.lineup?.length === 11, [kind, setKind] = useState(eleven && s.lineup ? 'eleven' : 'match'), [turn, setTurn] = useState(m ? m.id : 0), [pic, setPic] = useState(null), [say, setSay] = useState(''), [wait, setWait] = useState(!!m || !!s.image);
  const url = location.origin + s.path, name = `jofa-${(m ? m.slug : s.path.split('/').pop() || 'story').slice(0, 60)}${kind === 'eleven' ? '-line-up' : m?.score ? '-result' : ''}`;
  useEffect(() => {
    let on = true; setPic(null); setSay(''); if (!m && !s.image) return; setWait(true);
    (async () => {
      if (!m) { const r = await fetch(s.image); if (!r.ok) throw 0; return r.blob(); }
      const r = await fetch('/api/match?id=' + m.id); if (!r.ok) throw 0; const d = await r.json(), face = d.faces[turn % d.faces.length];
      if (kind === 'eleven') { const { poster } = await import('./draw/poster.js'); return poster({ title: d.name, sub: `v ${d.club}, ${d.long}, ${d.time}`, men: d.lineup, subs: d.subs, coach: d.coach, face, sponsor: d.sponsor, colors: d.colors, crest: d.crest }); }
      const { drawMatch } = await import('./draw/match.js'); return drawMatch(turn, d, face, d.sponsor);
    })().then(b => on && setPic(b), () => on && setSay('The picture did not load. Check your connection and open this again.')).finally(() => on && setWait(false));
    return () => { on = false; };
  }, [kind, turn]);
  const type = pic?.type || 'image/png', full = `${name}.${{ 'image/jpeg': 'jpg', 'image/webp': 'webp' }[type] || 'png'}`, file = pic && typeof File === 'function' ? new File([pic], full, { type }) : null, sends = !!file && !!navigator.canShare?.({ files: [file] });
  const copy = async () => { try { await navigator.clipboard.writeText(url); setSay('Link copied.'); return true; } catch { setSay(`The link is ${url}`); return false; } };
  const send = async () => { try { await navigator.share({ files: [file], title: s.title }); } catch (e) { if (e.name !== 'AbortError') setSay('This phone could not send the picture. Download it, then post it.'); } };
  // Instagram and TikTok only take pictures from the phone itself, so the picture goes to them, not a link.
  const post = app => { if (!pic) return copy(); if (sends) return send(); save(pic, full); setSay(`Picture saved. Open ${app} and choose it from your photos.`); };
  return <div className="shr" data-back="1"><div className="bx g"><button type="button" className="x" aria-label="Close" onClick={close}><Ico n="x" /></button><h2>{s.heading || 'Share'}</h2>
    {(m || s.image) && <div className={`shp${m ? '' : ' st'}`} aria-busy={wait}>{pic ? <Canvas blob={pic} alt={m ? `Picture for ${s.title}` : s.title} /> : <span role="status">{wait ? 'Making the picture' : ''}</span>}</div>}
    <div className="shb"><p className="sht">{s.title}</p>
      {eleven && <div className="tabs" role="group" aria-label="Which picture">{[['match', 'Match'], ['eleven', 'Line-up']].map(([k, t]) => <button type="button" key={k} className={k === kind ? 'on' : ''} aria-pressed={k === kind} onClick={() => setKind(k)}>{t}</button>)}</div>}
      {(m || s.image) && <div className="shd"><button type="button" className="btn" disabled={!pic} onClick={() => { save(pic, full); setSay('Picture saved.'); }}><Ico n="dl" />Download picture</button>{sends && <button type="button" className="btn o" onClick={send}><Ico n="shr" />Send picture</button>}{m && <button type="button" className="lnk" disabled={wait} onClick={() => setTurn(turn + 1)}>{kind === 'eleven' ? 'Try another player' : 'Try another design'}</button>}</div>}
      <div className="sha" role="group" aria-label="Share on">{APPS.map(([k, t, to]) => to ? <a key={k} href={to(encodeURIComponent(s.title), encodeURIComponent(url))} target="_blank" rel="noopener noreferrer"><Brand n={k} />{t}</a> : <button type="button" key={k} onClick={() => post(t)}><Brand n={k} />{t}</button>)}<button type="button" onClick={copy}><span className="brd"><Ico n="lnk" /></span>Copy link</button></div>
      <p role="status" className="shy">{say}</p></div></div></div>;
}
export function ShareBox({ children }) {
  const [s, set] = useState(null), [open, setOpen] = useState(false), show = x => { set(x); setOpen(true); }, close = () => setOpen(false);
  return <ShareCtx value={show}>{children}<Dialog open={open} onClose={close} className="s-shr" label="Share">{s && <Sheet key={s.path + (s.lineup ? 'l' : '')} s={s} close={close} />}</Dialog></ShareCtx>;
}
export const ShareBtn = ({ label = 'Share', cls = 'btn', icon = 'shr', ...s }) => { const show = useShare(); return <button type="button" className={cls} onClick={() => show(s)}><Ico n={icon} />{label}</button>; };
export const matchShare = m => ({ title: m.score ? `Full time: JOFA ${m.name} ${m.score} ${m.club}` : `${m.title}, ${m.long}, ${m.time}`, path: `/matches/${m.slug}`, match: m, heading: m.score ? 'Share this result' : 'Share this match' });
