// Elections. One link shows who is standing and takes nominations; the other turns a phone or tablet into the place to vote.
import '@fontsource-variable/urbanist/wght.css';
import '@fontsource-variable/hanken-grotesk/wght.css';
import '../card/card.css';
import './vote.css';
import { createRoot } from 'react-dom/client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { beep, read } from '../read-card.js';
const hash = () => location.hash.slice(1), key = () => hash().slice(1);
async function call(act, body = {}) {
  let r, o; try { r = await fetch(`${location.pathname.replace(/\/+$/, '')}/do/${act}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: key(), ...body }) }); } catch { throw new Error('No connection. Check your internet and try again.'); }
  try { o = await r.json(); } catch { throw new Error('Something went wrong. Try again.'); } if (!r.ok) throw Object.assign(new Error(o.error), o, { status: r.status }); return o;
}
const ICONS = { moon: <path d="M20 14.500A8.500 8.500 0 1 1 9.500 4 7 7 0 0 0 20 14.500z" />, sun: <><circle cx="12" cy="12" r="4.500" /><path d="M12 2v2.500M12 19.500V22M2 12h2.500M19.500 12H22M5 5l1.700 1.700M17.300 17.300L19 19M5 19l1.700-1.700M17.300 6.700L19 5" /></>, ok: <path d="M5 12.500l4.600 4.500L19 7.500" />, qr: <path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h-3zM18 18h3v3h-3z" /> };
const Ico = ({ n }) => <svg viewBox="0 0 24 24" aria-hidden="true">{ICONS[n]}</svg>, Crest = () => <><img className="l" src="/img/crest-dark.webp" alt="JOFA" width="61" height="74" /><img className="d" src="/img/crest-light.webp" alt="JOFA" width="61" height="74" /></>;
const day = d => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(d + 'T12:00:00Z')), pc = (a, b) => b ? `${Math.round(a / b * 100)}%` : '0%';
function ThemeBtn() {
  const [dark, set] = useState(() => document.documentElement.classList.contains('dark')); useEffect(() => { const see = () => set(document.documentElement.classList.contains('dark')); addEventListener('jofa-theme', see); return () => removeEventListener('jofa-theme', see); }, []);
  const flip = () => { const d = !dark; set(d); document.documentElement.classList.toggle('dark', d); document.querySelector('meta[name=theme-color]').content = d ? '#24231F' : '#F7F4EA'; document.cookie = `jofa-theme=${d ? 'dark' : 'light'}; Path=/; Max-Age=${d !== matchMedia('(prefers-color-scheme: dark)').matches ? 31536000 : 0}; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`; };
  return <button type="button" className="ib" onClick={flip} aria-label={dark ? 'Use the light theme' : 'Use the dark theme'}><Ico n={dark ? 'sun' : 'moon'} /></button>;
}
const Bar = () => <div className="bar"><Crest /><ThemeBtn /></div>;
const Stop = ({ title, text, again }) => <main className="pin"><Crest /><h1>{title}</h1><p>{text}</p>{again && <button type="button" className="btn" onClick={again}>Try again</button>}</main>;

// Putting a name forward
function Nominate({ d }) {
  const empty = { race: d.races.length === 1 ? d.races[0].id : '', who: '', why: '', name: '', phone: '' }, [v, setV] = useState(empty), [err, setErr] = useState({}), [say, setSay] = useState(''), [busy, setBusy] = useState(false), [done, setDone] = useState(''), [bot, setBot] = useState(''), pass = useRef(d.pass), form = useRef(null);
  const put = (k, x) => { setV(o => ({ ...o, [k]: x })); if (err[k]) setErr(({ [k]: _, ...o }) => o); };
  const send = async e => { e.preventDefault(); if (busy) return; const miss = { ...(v.race ? {} : { race: 'Choose what they should stand for.' }), ...(v.who.trim().length > 1 ? {} : { who: 'Add their name.' }), ...(v.name.trim().length > 1 ? {} : { name: 'Add your name.' }) }; if (Object.keys(miss).length) { setErr(miss); setSay('Some answers need another look.'); return requestAnimationFrame(() => form.current?.querySelector('[aria-invalid=true]')?.focus()); } setBusy(true); setSay(''); try {
    for (let i = 0; i < 3; i++) try { const r = await call('nominate', { ...v, race: +v.race, website: bot, pass: pass.current }); pass.current = r.pass || ''; setDone(v.who.trim()); setV({ ...empty, name: v.name, phone: v.phone }); scrollTo(0, 0); break; } catch (x) { if (x.status !== 409 || !x.pass || i === 2) throw x; pass.current = x.pass; await new Promise(ok => setTimeout(ok, 2800)); }
  } catch (x) { setErr(x.errors || {}); setSay(x.message); requestAnimationFrame(() => form.current?.querySelector('[aria-invalid=true]')?.focus()); } setBusy(false); };
  const p = k => ({ id: 'n-' + k, className: 'in', value: v[k], onChange: e => put(k, e.target.value), 'aria-invalid': !!err[k] || undefined, 'aria-describedby': err[k] ? `n-${k}-e` : undefined }), Er = ({ k }) => err[k] ? <span className="er" id={`n-${k}-e`}>{err[k]}</span> : null;
  if (done) return <section className="card thx" role="status"><i><Ico n="ok" /></i><h2>Thank you</h2><p>JOFA has your nomination for {done}. An owner or admin decides who stands.</p><button type="button" className="btn q" onClick={() => setDone('')}>Put another name forward</button></section>;
  return <form className="card nom" ref={form} noValidate onSubmit={send}><h2>Put a name forward</h2><p className="sum">JOFA reads every nomination and decides who stands.{d.until && ` Send yours by ${day(d.until)}.`}</p>
    <label htmlFor="n-race">What should they stand for?</label><select {...p('race')}><option value="">Choose one</option>{d.races.map(r => <option key={r.id} value={r.id}>{r.title}{r.team && `, ${r.team}`}</option>)}</select><Er k="race" />
    <label htmlFor="n-who">Their name</label><input {...p('who')} maxLength="80" autoComplete="off" /><Er k="who" />
    <label htmlFor="n-why">Why them? <small>optional</small></label><textarea {...p('why')} rows="3" maxLength="400" /><Er k="why" />
    <label htmlFor="n-name">Your name</label><input {...p('name')} maxLength="80" autoComplete="name" /><Er k="name" />
    <label htmlFor="n-phone">Your phone <small>optional</small></label><input {...p('phone')} type="tel" maxLength="24" autoComplete="tel" /><Er k="phone" />
    <div className="hny" aria-hidden="true"><label htmlFor="n-w">Website</label><input id="n-w" tabIndex="-1" autoComplete="off" value={bot} onChange={e => setBot(e.target.value)} /></div>
    <p className="bad" role="alert">{say}</p><button className="btn" disabled={busy}>{busy ? 'Sending' : 'Send nomination'}</button><p className="small">Only owners and admins see this. It is deleted when the results come out.</p></form>;
}
const Who = ({ p }) => <div className="who"><b>{p.name}</b><span>{p.part}</span>{p.words && <p>{p.words}</p>}</div>;
function Result({ r }) {
  const all = r.people.reduce((s, p) => s + p.n, 0), top = Math.max(1, ...r.people.map(p => p.n));
  return <section className="card"><h2>{r.title}{r.team && <small>{r.team}</small>}</h2><p className="sum">{all} {all === 1 ? 'vote' : 'votes'}</p>{[...r.people].sort((a, b) => b.n - a.n).map(p => <div className={`rs${p.won ? ' won' : ''}`} key={p.id}><div><b>{p.name}</b>{p.won && <em>{r.people.filter(x => x.won).length > 1 ? 'Shared' : r.people.some(x => x.id !== p.id && x.n === p.n) ? 'Winner after a tie' : 'Winner'}</em>}<span>{p.n} ({pc(p.n, all)})</span></div><progress max={top} value={p.n} aria-label={`${p.name}, ${p.n} votes`} /></div>)}</section>;
}
function Info() {
  const [d, set] = useState(null), [bad, setBad] = useState(null), load = useCallback(() => { setBad(null); call('look').then(set, setBad); }, []); useEffect(load, []);
  if (bad) return <Stop title={bad.state === 'gone' ? 'This link does not work' : 'It did not load'} text={bad.message} again={bad.state === 'gone' ? null : load} />; if (!d) return <main className="pin"><Crest /><p role="status">Loading</p></main>;
  const text = { names: 'Nominations are open.', wait: 'Nominations have closed. JOFA is choosing who stands.', ready: d.day ? `Voting is at the academy on ${day(d.day)}. Bring your JOFA card.` : 'Voting is at the academy. Bring your JOFA card.', open: 'Voting is open now at the academy. Bring your JOFA card.', closed: 'Voting has closed. The results are coming.', done: `${d.voted} of ${d.able} people voted, ${pc(d.voted, d.able)}.` }[d.stage];
  return <main><Bar /><h1 className="hey">{d.title}<small>{text}</small></h1>{d.about && <p className="abt">{d.about}</p>}
    {d.stage === 'names' ? <Nominate d={d} /> : d.stage === 'done' ? d.races.map(r => <Result key={r.id} r={r} />) : d.stage !== 'wait' && d.races.map(r => <section className="card" key={r.id}><h2>{r.title}{r.team && <small>{r.team}</small>}</h2>{r.people.map(p => <Who key={p.id} p={p} />)}{!r.people.length && <p className="sum">Nobody is standing yet.</p>}</section>)}
    {['ready', 'open'].includes(d.stage) && <p className="small">Your vote is secret. JOFA can see who has voted, never what anyone chose.</p>}</main>;
}

// The voting device. The camera reads one card, that person chooses, and the screen clears for the next.
function Camera({ got, say }) {
  const [on, setOn] = useState(false), [busy, setBusy] = useState(false), [note, setNote] = useState(''), video = useRef(null), photo = useRef(null), lock = useRef(false), live = !!navigator.mediaDevices?.getUserMedia; const send = async code => { if (lock.current) return; lock.current = true; await got(code); setTimeout(() => { lock.current = false; }, 2500); };
  useEffect(() => { if (Camera.on) setOn(true); }, []);
  useEffect(() => {
    if (!on) return; Camera.on = true; let stop = false, stream, timer, wake; const look = async () => { const v = video.current; if (stop) return; try { if (v?.videoWidth && !lock.current && document.visibilityState === 'visible') { const code = await read(v, v.videoWidth, v.videoHeight); if (code && !stop) send(code); } } catch { if (!stop) { setNote('The card reader did not load. Check the internet and start again.'); setOn(false); } return; } timer = setTimeout(look, 130); };
    navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } } }).then(s => { if (stop) return s.getTracks().forEach(t => t.stop()); stream = s; video.current.srcObject = s; video.current.play().catch(() => {}); navigator.wakeLock?.request('screen').then(l => { if (stop) l.release(); else wake = l; }, () => {}); look(); }, e => { if (stop) return; Camera.on = false; setOn(false); setNote(e.name === 'NotAllowedError' ? 'The camera is blocked. Allow it for this site in the browser settings.' : 'The camera did not start. Close other apps that use it and try again.'); });
    return () => { stop = true; clearTimeout(timer); stream?.getTracks().forEach(t => t.stop()); wake?.release?.(); };
  }, [on]);
  const snap = async f => { if (!f) return; setBusy(true); setNote(''); try { const b = await createImageBitmap(f, { imageOrientation: 'from-image' }); let code = ''; for (const m of [720, 1200, 1800]) if (!code) code = await read(b, b.width, b.height, m); if (code) await got(code); else setNote('No card found in that photo. Fill the picture with the card and try again.'); } catch { setNote('That photo did not open. Try again.'); } setBusy(false); };
  return <><div className="vcam">{on ? <><video ref={video} playsInline muted aria-label="Camera view" /><span /></> : <><Ico n="qr" />{live ? <button type="button" className="btn" onClick={() => { setNote(''); beep(true); setOn(true); }}>Start the camera</button> : <><p>Live scanning needs the secure address the site gets when it is hosted.</p><button type="button" className="btn" disabled={busy} onClick={() => photo.current.click()}>{busy ? 'Reading the card' : 'Photograph a card'}</button></>}</>}</div>
    <input ref={photo} type="file" accept="image/*" capture="environment" hidden onChange={e => { snap(e.target.files[0]); e.target.value = ''; }} /><p className="vsay" role="alert">{note || say}</p></>;
}
const IDLE = 90;
function Ballot({ b, done, leave }) {
  const [i, setI] = useState(0), [picks, setPicks] = useState({}), [busy, setBusy] = useState(false), [bad, setBad] = useState(''), top = useRef(null), last = useRef(Date.now()), n = b.races.length, r = b.races[i], any = Object.values(picks).some(Boolean);
  // A ballot left open goes back to the camera by itself, so the next person never sees it.
  useEffect(() => { const f = () => { last.current = Date.now(); }, t = setInterval(() => { if (Date.now() - last.current > IDLE * 1000) leave('That took too long, so nothing was counted. Scan the card again.'); }, 1000); addEventListener('pointerdown', f); addEventListener('keydown', f); return () => { clearInterval(t); removeEventListener('pointerdown', f); removeEventListener('keydown', f); }; }, []);
  useEffect(() => { scrollTo(0, 0); top.current?.focus({ preventScroll: true }); }, [i]); const step = x => { setBad(''); setI(x); };
  const vote = async () => { setBusy(true); setBad(''); try { done(await call('cast', { slip: b.slip, picks })); } catch (e) { if (e.state || [403, 404, 409].includes(e.status)) return leave(e.message, e.state); setBad(e.message); setBusy(false); } };
  if (!r) return <main><h1 className="hey" ref={top} tabIndex="-1">Check your choices<small>You cannot change them after this.</small></h1><section className="card">{b.races.map((x, k) => <div className="chk" key={x.id}><div><span>{x.title}{x.team && `, ${x.team}`}</span><b>{x.people.find(p => p.id === picks[x.id])?.name || 'No choice'}</b></div><button type="button" onClick={() => step(k)}>Change<span className="vh"> {x.title}</span></button></div>)}</section><p className="bad" role="alert">{bad || (!any && 'Choose at least one person to vote.')}</p><button type="button" className="btn big" disabled={busy || !any} onClick={vote}>{busy ? 'Sending your vote' : 'Vote'}</button><button type="button" className="btn q gap" onClick={() => leave('')}>Leave without voting</button></main>;
  return <main><p className="stp">Hello {b.name}{n > 1 && `. Vote ${i + 1} of ${n}`}</p><h1 className="hey" ref={top} tabIndex="-1">{r.title}{r.team && <small>{r.team}</small>}</h1><div className="opt" role="radiogroup" aria-label={r.title}>{r.people.map(p => <label key={p.id} className={picks[r.id] === p.id ? 'on' : ''}><input type="radio" name={`r${r.id}`} checked={picks[r.id] === p.id} onChange={() => setPicks(o => ({ ...o, [r.id]: p.id }))} /><i><Ico n="ok" /></i><Who p={p} /></label>)}</div>
    <button type="button" className="btn big" onClick={() => step(i + 1)} disabled={!picks[r.id]}>Next</button><div className="duo"><button type="button" className="btn q" onClick={() => i ? step(i - 1) : leave('')}>{i ? 'Back' : 'Leave'}</button><button type="button" className="btn q" onClick={() => { setPicks(({ [r.id]: _, ...o }) => o); step(i + 1); }}>Skip this one</button></div></main>;
}
function Booth() {
  const [d, set] = useState(null), [bad, setBad] = useState(null), [b, setB] = useState(null), [thanks, setThanks] = useState(false), [say, setSay] = useState(''), load = useCallback(() => { setBad(null); call('station').then(set, setBad); }, []); useEffect(load, []); useEffect(() => { if (!thanks) return; const t = setTimeout(() => setThanks(false), 4000); return () => clearTimeout(t); }, [thanks]); useEffect(() => { if (!say) return; const t = setTimeout(() => setSay(''), 6000); return () => clearTimeout(t); }, [say]);
  const got = async code => { try { const r = await call('scan', { code }); beep(true); setSay(''); setB(r); } catch (e) { beep(false); if (e.state === 'shut') setBad(e); else setSay(e.message); } };
  if (bad) return <Stop title={bad.state ? 'Voting is closed here' : 'It did not load'} text={bad.message} again={bad.state ? null : load} />; if (!d) return <main className="pin"><Crest /><p role="status">Loading</p></main>;
  if (thanks) return <main className="pin thx" role="status"><i><Ico n="ok" /></i><h1>Your vote is in</h1><p>Thank you. Please hand over to the next person.</p></main>;
  if (b) return <Ballot b={b} done={r => { beep(true); setB(null); set(o => ({ ...o, ...r })); setThanks(true); }} leave={(m, state) => { setB(null); if (state) setBad({ message: m, state }); else setSay(m); }} />;
  return <main><Bar /><h1 className="hey">{d.title}<small>Hold your JOFA card in front of the camera to vote.</small></h1><Camera got={got} say={say} /><p className="cnt"><b>{d.voted}</b> of {d.able} have voted</p><p className="small">Your vote is secret. JOFA can see who has voted, never what anyone chose.</p></main>;
}
function App() { const [h, set] = useState(hash); useEffect(() => { const f = () => set(hash()); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []); return h[0] === 'v' ? <Booth key={h} /> : h[0] === 'e' ? <Info key={h} /> : <Stop title="Open the full link" text="This page opens with the private link JOFA sends." />; }
createRoot(document.getElementById('root')).render(<App />);
