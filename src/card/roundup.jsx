// A player's own quarter or year, told as a match night: their shirt walks out, every training day is a ball in the net,
// and it ends with a card of their own to keep. Nobody else is ever mentioned.
import { useEffect, useRef, useState } from 'react';
import { night, boltArt, playerCard, metal, MON, F } from './night.js';
import { sound, wanted } from './sound.js';
import { film, kind } from './film.js';
const WD = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], month = k => MON[+k.slice(5, 7) - 1], calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const title = w => w.kind === 'year' ? w.key : `${MON[w.key[6] * 3 - 3]} to ${MON[w.key[6] * 3 - 1]}`, days = n => `${n} training day${n === 1 ? '' : 's'}`;
const word = s => s === 100 ? ['Excellent', 'Perfect. It does not get better than this.'] : s >= 70 ? ['Excellent', 'You kept showing up. Be proud of that.'] : s >= 50 ? ['Moderate', 'A solid start. There is more in you.'] : ['Needs work', 'Every new month starts from zero. Make the next one yours.'];
const scenes = (w, name, today) => [
  { id: 'walk', top: `${title(w)} at JOFA`, big: name, text: w.live ? `Lights on. This is your story up to ${+today.slice(8)} ${month(today)}.` : 'Lights on. This one is all about you.' },
  w.came > 0 && { id: 'goals', top: 'One ball per training day', num: w.came, text: `of ${days(w.all)}${w.since ? ` since ${month(w.since)}` : ''}` },
  w.run > 1 && { id: 'run', top: w.run > 4 ? 'You were electric' : 'Your longest run', num: w.run, unit: 'in a row', text: 'Training day after training day, without missing one.' },
  w.top && { id: 'board', top: 'Your best month', big: month(w.top.month), text: w.top.came < w.top.all || w.top.half ? 'This is the month to beat.' : w.perfect > 1 ? `Not one day missed. You had ${w.perfect} perfect months!` : 'Not one day missed. A perfect month!' },
  w.wd > 0 && { id: 'room', top: 'Your favourite day', big: WD[w.wd], text: `You trained on ${w.on} of them, more than any other day.` },
  { id: 'score', top: 'Your attendance score', num: w.score, text: '80 points are for the days you came, and 20 for the months you reached 70%.' + (w.half ? ' A day without your card counts as half.' : '') },
  { id: 'card', top: 'Your player card', big: word(w.score)[0], text: word(w.score)[1] },
].filter(Boolean);
const Letters = ({ s }) => <span className="lt" aria-hidden="true">{[...s].map((c, i) => <i key={i} style={{ '--i': i }}>{c}</i>)}</span>;
const Go = ({ d }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>;

// The card leans towards a finger or the mouse, and its foil catches the light as it moves.
function Foil({ art, label, tone }) {
  const el = useRef(null), hold = useRef(null); useEffect(() => { hold.current.replaceChildren(art); }, [art]);
  const lean = e => { const r = el.current.getBoundingClientRect(), a = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), b = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)), s = el.current.style; s.setProperty('--ry', `${(a - .5) * 26}deg`); s.setProperty('--rx', `${(.5 - b) * 20}deg`); s.setProperty('--sh', `${a * 100}%`); el.current.classList.add('hold'); }, rest = () => el.current.classList.remove('hold');
  return <div className={`pcw ${tone}`} role="img" aria-label={label} onPointerMove={lean} onPointerDown={lean} onPointerUp={rest} onPointerLeave={rest} onPointerCancel={rest} onClick={e => e.stopPropagation()}><div className="pcd" ref={el}><div ref={hold} /><span className="foil" /></div></div>;
}

// Makes the video, then hands it over. Sharing needs a fresh tap, so it waits with two buttons once it is ready.
function Film({ w, shirt, art, list, close }) {
  const screen = useRef(null), stage = useRef(null), bar = useRef(null), [left, setLeft] = useState(0), [file, setFile] = useState(null), [bad, setBad] = useState(''), [say, setSay] = useState(''), url = useRef('');
  useEffect(() => {
    let off = false, awake; navigator.wakeLock?.request('screen').then(l => { awake = l; if (off) l.release(); }, () => {});
    const f = film({ w, shirt, art, list, screen: screen.current, stage: stage.current, step: (k, s) => { bar.current?.style.setProperty('transform', `scaleX(${k})`); setLeft(s); } }); f.done.then(b => { if (!off) setFile(new File([b], `jofa-round-up-${w.key.toLowerCase()}.${b.type.includes('mp4') ? 'mp4' : 'webm'}`, { type: b.type })); }, e => { if (!off) setBad(e.message || 'The video could not be made. Try again.'); }).finally(() => awake?.release().catch(() => {}));
    return () => { off = true; f.cancel(); if (url.current) URL.revokeObjectURL(url.current); };
  }, []);
  const keep = () => { url.current ||= URL.createObjectURL(file); const a = document.createElement('a'); a.href = url.current; a.download = file.name; a.click(); setSay('Video saved.'); }, can = file && navigator.canShare?.({ files: [file] }), send = () => navigator.share({ files: [file] }).catch(() => {});
  return <div className="fm"><div className="fm-s"><canvas ref={screen} aria-hidden="true" /></div><canvas ref={stage} className="fm-h" aria-hidden="true" />
    <div className="fm-t"><p role="status">{bad || say || (file ? 'Your video is ready.' : 'Making your video. Keep this page open.')}</p>{!file && !bad && <><div className="fm-b"><i ref={bar} /></div><small>{left} second{left === 1 ? '' : 's'} left</small></>}<div className="fm-a">{file && <button type="button" className="go" onClick={keep}>Download</button>}{can && <button type="button" className="go alt" onClick={send}>Share</button>}<button type="button" className="go alt" onClick={close}>{file || bad ? 'Done' : 'Cancel'}</button></div></div></div>;
}

export function Roundup({ w, name, part, today }) {
  const box = useRef(null), cv = useRef(null), show = useRef(null), num = useRef(null), art = useRef(null), top = useRef(null), [movie, setMovie] = useState(false), ear = useRef(null), [loud, setLoud] = useState(true), [on, setOn] = useState(false), [ready, setReady] = useState(false), [i, setI] = useState(0), [say, setSay] = useState(''), l = scenes(w, name, today), s = l[Math.min(i, l.length - 1)], end = i >= l.length - 1;
  useEffect(() => { if (on && !box.current.open) box.current.showModal(); document.documentElement.classList.toggle('held', on); return () => document.documentElement.classList.remove('held'); }, [on]);
  useEffect(() => {
    if (!on) return; let off = false; const pic = async src => { const p = new Image(); p.src = src; await p.decode(); return p; };
    Promise.all([pic(`/img/j-${w.shirt}.webp`), pic('/img/crest-light.webp'), ...[500, 700, 900].map(n => document.fonts.load(`${n} 60px ${F}`))]).then(([shirt, crest]) => { if (off) return; top.current = shirt; art.current = playerCard({ w, name, part, title: title(w), shirt, crest });
      const buzz = v => { if (!calm()) try { navigator.vibrate?.(v); } catch { /* not every phone can */ } }; let last = 0;
      show.current = night(cv.current, { w, shirt, bolt: boltArt(), calm: calm(), beat: (kind, n) => { if (num.current && ['ball', 'run', 'score'].includes(kind)) { num.current.textContent = n; if (kind !== 'score') { num.current.classList.remove('pop'); void num.current.offsetWidth; num.current.classList.add('pop'); } } if (n && performance.now() - last > 90) { last = performance.now(); buzz(kind === 'room' || kind === 'board' ? 40 : 12); } } }); setReady(true);
    }, () => { if (!off) box.current.close(); }); return () => { off = true; show.current?.stop(); show.current = null; ear.current?.stop(); ear.current = null; setReady(false); };
  }, [on]);
  useEffect(() => { if (ready) { show.current.show(s.id); ear.current?.show(s.id); } }, [ready, s.id]);
  const next = () => ready && !end && setI(i + 1), prev = () => ready && i > 0 && setI(i - 1), close = () => box.current.close();
  const save = async () => { setSay('Making your picture'); try { const b = await new Promise((ok, no) => { const c = document.createElement('canvas'), W = 1080, H = 1350; c.width = W; c.height = H; const x = c.getContext('2d'), g = x.createRadialGradient(W / 2, H * .45, 40, W / 2, H * .45, 900); g.addColorStop(0, '#33479E'); g.addColorStop(1, '#070B1E'); x.fillStyle = g; x.fillRect(0, 0, W, H); x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 60; x.shadowOffsetY = 24; const h = 1250, k = h * art.current.width / art.current.height; x.drawImage(art.current, (W - k) / 2, (H - h) / 2, k, h); c.toBlob(q => q ? ok(q) : no(new Error('blank')), 'image/png'); }), a = document.createElement('a'), u = URL.createObjectURL(b); a.href = u; a.download = `jofa-round-up-${w.key.toLowerCase()}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 5e3); setSay('Picture saved.'); } catch { setSay('The picture could not be made. Try again.'); } };
  const plain = `${s.top}. ${s.big || `${s.num}${s.unit ? ` ${s.unit}` : ''}`}${s.id === 'score' ? ' out of 100' : ''}. ${s.text}`;
  return <><button type="button" className="rub" onClick={() => { ear.current = sound(w, { calm: calm() }); setLoud(wanted()); setI(0); setSay(''); setOn(true); }}><img src={`/img/j-${w.shirt}.webp`} alt="" width="400" height="440" /><span><b>Your {title(w)} round-up</b><small>The lights are on. Walk out and see your score.</small></span><Go d="M9 5l7 7-7 7" /></button>
    <dialog ref={box} className={`ru s-${s.id}`} aria-label={`${title(w)} round-up`} onClose={() => { setMovie(false); setOn(false); }} onKeyDown={e => { if (movie) return; if (e.key === 'ArrowRight') next(); if (e.key === 'ArrowLeft') prev(); }}>{on && <>
      <canvas ref={cv} className="ruc" aria-hidden="true" /><div className="rtap" onClick={e => e.clientX < innerWidth * .3 ? prev() : next()} />
      <div className="rp" aria-hidden="true">{l.map((_, n) => <i key={n} className={n <= i ? 'f' : ''} />)}</div><button type="button" className="rx" onClick={close} aria-label="Close"><Go d="M6 6l12 12M18 6L6 18" /></button>{ear.current && <button type="button" className="rx rm" onClick={() => { ear.current.on = !loud; setLoud(!loud); }} aria-pressed={!loud} aria-label="Mute the sound"><Go d={loud ? 'M4 9.500v5h3.500L12.500 19V5L7.500 9.500zM16 9a4.200 4.200 0 0 1 0 6M18.500 6.500a8 8 0 0 1 0 11' : 'M4 9.500v5h3.500L12.500 19V5L7.500 9.500zM16.500 9.500l5 5M21.500 9.500l-5 5'} /></button>}<p className="vh" aria-live="polite">{ready && plain}</p>
      {ready && <div className="rs" key={s.id} aria-hidden="true"><p className="rt">{s.top}</p>{s.id !== 'score' && <p className={`rn${s.big ? ' wd' : ''}`} style={{ '--n': s.big ? Math.max(5, s.big.length) : 5 }}>{s.big ? <Letters s={s.big} /> : <><b ref={num}>0</b>{s.unit && <small>{s.unit}</small>}</>}</p>}<p className="rl">{s.text}</p></div>}
      {ready && s.id === 'score' && <p className="rsc" aria-hidden="true"><b ref={num}>0</b><small>out of 100</small></p>}
      {ready && end && art.current && <Foil art={art.current} tone={metal(w.score)} label={`${name}, ${part}. Score ${w.score} out of 100.`} />}
      <div className="rf">{i > 0 && <button type="button" className="bk" onClick={prev} aria-label="Back"><Go d="M15 5l-7 7 7 7" /></button>}{end ? <><button type="button" className="go" onClick={save}>Save my card</button>{kind() && <button type="button" className="go alt" onClick={() => { ear.current?.stop(); ear.current = null; show.current?.stop(); setSay(''); setMovie(true); }}>Save my video</button>}</> : <button type="button" className="go" onClick={next}>{i ? 'Next' : 'Walk out'}</button>}</div><p className="rq" role="status">{say}</p>{movie && <Film w={w} shirt={top.current} art={art.current} list={l} close={() => box.current.close()} />}</>}</dialog></>;
}
