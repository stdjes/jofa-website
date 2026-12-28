// The videos, full screen, one under the other. Swipe, scroll or press the arrows to go to the next one.
import { useEffect, useRef, useState } from 'react';
import { Ico, Arrow } from './icons.jsx';
import { Dialog, calm } from './tools.jsx';
// A YouTube video lies under a clear sheet, so a swipe on it moves to the next video instead of being lost inside YouTube.
function Tube({ c, on, quiet }) {
  const f = useRef(null), [going, setGoing] = useState(true), ready = useRef(false), tell = func => ready.current && f.current?.contentWindow.postMessage(JSON.stringify({ event: 'command', func, args: [] }), 'https://www.youtube-nocookie.com');
  useEffect(() => { tell(quiet ? 'mute' : 'unMute'); }, [quiet]); if (!on) return <img src={c.cover} alt="" loading="lazy" />;
  return <><iframe ref={f} src={`https://www.youtube-nocookie.com/embed/${c.youtube}?autoplay=1&rel=0&playsinline=1&controls=0&loop=1&playlist=${c.youtube}&enablejsapi=1&mute=1`} title={c.title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" referrerPolicy="strict-origin-when-cross-origin" onLoad={() => { ready.current = true; setTimeout(() => tell(quiet ? 'mute' : 'unMute'), 600); }} /><button type="button" className="rl-t" aria-label={going ? `Pause ${c.title}` : `Play ${c.title}`} onClick={() => { tell(going ? 'pauseVideo' : 'playVideo'); setGoing(!going); }} /></>;
}
function Clip({ c, on, near, quiet, hush }) {
  const v = useRef(null), [stop, setStop] = useState(false);
  useEffect(() => { const el = v.current; if (!el) return; if (!on) { el.pause(); el.currentTime = 0; setStop(false); return; } el.play().catch(() => { hush(); el.muted = true; el.play().catch(() => setStop(true)); }); }, [on]);
  const flip = () => { const el = v.current; if (el.paused) { el.play().catch(() => {}); setStop(false); } else { el.pause(); setStop(true); } };
  return <><video ref={v} src={near ? c.file : undefined} poster={c.cover} loop playsInline muted={quiet} preload={on ? 'auto' : 'metadata'} /><button type="button" className="rl-t" aria-label={stop ? `Play ${c.title}` : `Pause ${c.title}`} onClick={flip}>{stop && <span className="rl-p"><svg viewBox="0 0 24 24"><path d="M7 4.500l12 7.500-12 7.500z" /></svg></span>}</button></>;
}
function Feed({ list, from, close }) {
  const box = useRef(null), [at, set] = useState(from), [quiet, setQuiet] = useState(false), n = list.length, live = list[at], sound = live && (live.youtube || live.file);
  useEffect(() => { const el = box.current; el.scrollTop = from * el.clientHeight; el.focus({ preventScroll: true }); const io = new IntersectionObserver(es => es.forEach(e => e.isIntersecting && set([...el.children].indexOf(e.target))), { root: el, threshold: .6 }); [...el.children].forEach(x => io.observe(x)); const keep = new ResizeObserver(() => { el.scrollTop = now.current * el.clientHeight; }); keep.observe(el); return () => { io.disconnect(); keep.disconnect(); }; }, []);
  const now = useRef(from); now.current = at; const to = k => box.current.children[k]?.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth' });
  return <div className="rls" onKeyDown={e => { if (e.key === 'ArrowDown') { e.preventDefault(); to(at + 1); } if (e.key === 'ArrowUp') { e.preventDefault(); to(at - 1); } }}><div className="rl-b" ref={box} tabIndex="-1">{list.map((c, i) => { const on = i === at; return <section className="rl" key={c.id} aria-label={c.title}><div className="rl-v"><img className="rl-g" src={c.cover} alt="" loading="lazy" />
    {c.youtube ? <Tube c={c} on={on} quiet={quiet} /> : c.link ? <a className="rl-l" href={c.link} target="_blank" rel="noopener noreferrer"><img src={c.cover} alt="" loading="lazy" /><span className="btn"><Ico n="arr" />Watch on {c.on}</span></a> : <Clip c={c} on={on} near={Math.abs(i - at) < 2} quiet={quiet} hush={() => setQuiet(true)} />}<h3>{c.title}</h3></div></section>; })}</div>
    <button type="button" className="x" aria-label="Close videos" onClick={close}><Ico n="x" /></button>{sound && <button type="button" className="rl-s" aria-pressed={!quiet} aria-label={quiet ? 'Turn the sound on' : 'Turn the sound off'} onClick={() => setQuiet(!quiet)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.500v5h3.500L12 19V5L7.500 9.500z" />{quiet ? <path d="M16 9.500l5 5M21 9.500l-5 5" /> : <path d="M15.500 9a4.200 4.200 0 0 1 0 6M18.200 6.500a8 8 0 0 1 0 11" />}</svg></button>}
    {n > 1 && <div className="rl-n"><button type="button" aria-label="Previous video" disabled={!at} onClick={() => to(at - 1)}><Arrow /></button><button type="button" aria-label="Next video" disabled={at === n - 1} onClick={() => to(at + 1)}><Arrow /></button></div>}<span className="vh" aria-live="polite">{live?.title}, video {at + 1} of {n}</span></div>;
}
export const Reels = ({ list, at, close }) => <Dialog open={at !== null} onClose={close} className="s-rl" label="Videos">{at !== null && <Feed list={list} from={at} close={close} />}</Dialog>;
