// A survey. It first asks who is answering, then shows the questions written for them, and always ends with a message box.
import '@fontsource-variable/urbanist/wght.css';
import '@fontsource-variable/hanken-grotesk/wght.css';
import '../card/card.css';
import '../vote/vote.css';
import './survey.css';
import { startNudge } from '../nudge.js';
import { createRoot } from 'react-dom/client';
import { useEffect, useRef, useState } from 'react';
async function call(act, body = {}) {
  let r, o; try { r = await fetch(`${location.pathname.replace(/\/+$/, '')}/do/${act}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: location.hash.slice(2), ...body }) }); } catch { throw new Error('No connection. Check your internet and try again.'); }
  try { o = await r.json(); } catch { throw new Error('Something went wrong. Try again.'); } if (!r.ok) throw Object.assign(new Error(o.error), o, { status: r.status }); return o;
}
const Crest = () => <><img className="l" src="/img/crest-dark.webp" alt="JOFA" width="61" height="74" /><img className="d" src="/img/crest-light.webp" alt="JOFA" width="61" height="74" /></>, Tick = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.500l4.600 4.500L19 7.500" /></svg>;
const MOOD = ['🤩', '😄', '😐', '😕', '😢'];
const Star = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.800l2.800 5.900 6.400.9-4.700 4.500 1.200 6.400-5.700-3.100-5.700 3.100 1.200-6.400-4.700-4.500 6.400-.9z" /></svg>;
const clock = t => { const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')}\u00a0${h < 12 ? 'am' : 'pm'}`; }, at = t => `${day(t.slice(0, 10))}, ${clock(t.slice(11, 16))}`;
const day = d => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(d + 'T12:00:00Z'));
// How long is left, in words. On the last day it counts the hours, then the minutes. A survey closes by itself, so this is the only time a page gives.
const mins = t => Math.ceil((Date.parse(t + ':00+01:00') - Date.now()) / 6e4), soon = t => !!t && mins(t) < 360;
const left = t => { const m = mins(t), h = Math.floor(m / 60), n = (k, w) => `${k} ${w}${k === 1 ? '' : 's'}`; return m < 1 ? 'This survey is closing now' : m < 60 ? `This survey will close in ${n(m, 'minute')}` : h < 24 ? `This survey will close in ${n(h, 'hour')}` : `${n(Math.floor(h / 24), 'day')} left`; };
const Stop = ({ title, text, again }) => <main className="pin"><Crest /><h1>{title}</h1><p>{text}</p>{again && <button type="button" className="btn" onClick={again}>Try again</button>}<More /></main>;
const WHO = [['player', 'Player'], ['staff', 'Coach or staff'], ['parent', 'Parent'], ['observer', 'Observer']];
const Pick = ({ id, q, list, v, set, kind = 'sv-row', draw }) => <fieldset className="card in-up" id={id}><legend>{q}</legend><div className={kind}>{list.map(([k, t], i) => <label key={k} className={`o${v === k ? ' on' : ''}`}><input type="radio" name={id} checked={v === k} onChange={() => set(k)} />{draw?.(i)}{t}</label>)}</div></fieldset>;
// One question, drawn for how it is answered.
function Question({ q, v, set }) {
  const id = 'q' + q.id, legend = <legend>{q.text}{!q.must && <small>optional</small>}</legend>;
  if (q.type === 'faces') return <Pick id={id} q={legend.props.children} list={['Great', 'Good', 'Okay', 'Not good', 'Bad'].map((t, i) => [i, t])} v={v} set={set} kind="sv-feel" draw={i => <i className="mo" aria-hidden="true">{MOOD[i]}</i>} />;
  if (q.type === 'stars') return <fieldset className="card in-up" id={id}>{legend}<div><div className="sv-st">{[0, 1, 2, 3, 4].map(n => <label key={n} className={v !== null && v >= n ? 'on' : ''}><input type="radio" name={id} checked={v === n} aria-label={`${n + 1} out of 5`} onChange={() => set(n)} /><Star /></label>)}</div><p className="sv-sl" aria-hidden="true"><span>Poor</span><span>Excellent</span></p></div></fieldset>;
  if (q.type === 'one') return <Pick id={id} q={legend.props.children} list={q.opts.map((t, i) => [i, t])} v={v} set={set} kind={q.opts.some(t => t.length > 12) ? 'sv-one' : 'sv-row'} />;
  if (q.type === 'many') { const on = v || []; return <fieldset className="card in-up" id={id}><legend>{q.text}<small>{q.must ? 'Choose all that fit' : 'Choose all that fit, optional'}</small></legend><div className="sv-one">{q.opts.map((t, i) => <label key={i} className={`o m${on.includes(i) ? ' on' : ''}`}><input type="checkbox" checked={on.includes(i)} onChange={() => set(on.includes(i) ? on.filter(x => x !== i) : [...on, i])} /><i className="tk"><Tick /></i>{t}</label>)}</div></fieldset>; }
  return <div className="card in-up" id={id}><label className="wl" htmlFor={id + 'i'}>{q.text}{!q.must && <small>optional</small>}</label>{q.type === 'list' ? <select id={id + 'i'} className="in" value={v ?? ''} onChange={e => set(e.target.value === '' ? null : Number(e.target.value))}><option value="">Choose one</option>{q.opts.map((t, i) => <option key={i} value={i}>{t}</option>)}</select> : <textarea id={id + 'i'} className="in" rows="2" maxLength="300" value={v || ''} onChange={e => set(e.target.value)} />}</div>;
}
function Ask({ d, done, shut }) {
  const who = WHO.filter(([k]) => d.roles.includes(k)), [v, setV] = useState({ role: d.role || (who.length === 1 ? who[0][0] : ''), team: d.teams.length === 1 ? d.teams[0].id : null, picks: {}, words: '', name: '' }), [bad, setBad] = useState(''), [busy, setBusy] = useState(false), [bot, setBot] = useState(''), pass = useRef(d.pass), put = k => x => { setBad(''); setV(o => ({ ...o, [k]: x })); }, player = v.role === 'player', team = d.teams.find(t => t.id === v.team), list = d.questions.filter(q => q.who.includes(v.role));
  useEffect(() => { if (d.role) setV(o => ({ ...o, role: d.role })); }, [d.role]);
  const none = q => { const x = v.picks[q.id]; return x === undefined || x === null || (typeof x === 'string' && !x.trim()) || (Array.isArray(x) && !x.length); };
  const send = async e => {
    e.preventDefault(); if (busy || d.role) return; const q = list.find(q => q.must && none(q)), miss = !v.role ? ['who', 'Choose who you are.'] : player && v.team === null ? ['team', 'Choose your team.'] : q ? ['q' + q.id, `Answer “${q.text}” first.`] : list.every(none) && v.words.trim().length < 2 ? ['note', 'Write your message first.'] : null;
    if (miss) { setBad(miss[1]); document.getElementById(miss[0])?.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; } setBusy(true); setBad('');
    try { for (let i = 0; i < 3; i++) try { await call('send', { ...v, seen: list.map(q => q.id), website: bot, pass: pass.current }); return done(); } catch (x) { if (!x.pass || i === 2) throw x; pass.current = x.pass; await new Promise(ok => setTimeout(ok, 2700)); } } catch (x) { if (x.state === 'shut') return shut(x.message); if (x.state === 'done') return done(x.message); setBad(x.message); setBusy(false); }
  };
  return <main><div className="bar"><Crest /></div><h1 className="hey">{d.title}<small>{d.auto ? `${day(team && player ? team.day : d.day)}. Closes ${at(d.until)}.` : d.until ? `Closes ${at(d.until)}.` : ''}{d.until && mins(d.until) < 1440 && <b className="svo-l">{left(d.until)}.</b>}</small></h1>{d.note && <p className="sv-n">{d.note}</p>}<form className="sv" onSubmit={send}>
    {who.length > 1 && <Pick id="who" q="Who are you?" list={who} v={v.role} set={put('role')} kind="sv-two" />}
    {player && d.teams.length > 1 && <Pick id="team" q="Which team do you play in?" list={d.teams.map(t => [t.id, t.name])} v={v.team} set={put('team')} />}
    {list.map(q => <Question key={`${v.role}${q.id}${q.type}`} q={q} v={v.picks[q.id] ?? null} set={x => { setBad(''); setV(o => ({ ...o, picks: { ...o.picks, [q.id]: x } })); }} />)}
    {v.role && <><div className="card in-up" key={v.role} id="note"><label className="wl" htmlFor="words">{list.length ? <>Anything else?<small>optional</small></> : 'What would you like to tell JOFA?'}</label><p className="tip">Please leave out other people’s names and phone numbers.{player && ' If something is worrying you, talk to an adult you trust.'}</p><textarea id="words" className="in" rows={list.length ? 3 : 6} maxLength="600" value={v.words} onChange={e => put('words')(e.target.value)} /></div>{d.names && <div className="card in-up"><label className="wl" htmlFor="nm">Your name<small>optional</small></label><p className="tip">Leave it empty to stay anonymous.</p><input id="nm" className="in" maxLength="60" autoComplete="name" autoCorrect="off" spellCheck={false} value={v.name} onChange={e => put('name')(e.target.value)} /></div>}
      <div className="hny" aria-hidden="true"><label htmlFor="w">Website</label><input id="w" tabIndex="-1" autoComplete="off" value={bot} onChange={e => setBot(e.target.value)} /></div><p className="bad" role="alert">{bad}</p><button className="btn big" disabled={busy}>{busy ? 'Sending' : 'Send'}</button></>}{!d.names && <p className="small">We do not ask for your name.</p>}</form></main>;
}
// Inside the admin, this page shows the questions as they are being written. Nothing can be sent from there.
function Trial() {
  const [d, set] = useState(null); useEffect(() => { const f = e => { if (e.origin === location.origin && e.source === parent && e.data?.questions) set(e.data); }; addEventListener('message', f); parent.postMessage('ready', location.origin); return () => removeEventListener('message', f); }, []);
  return d && <Ask d={d} />;
}
// "Take a survey" in the website's menu leads here: what is open now, or how to hear about the next one.
let listed = false; const ALL = '#all', FOR = { player: 'players', staff: 'coaches and staff', parent: 'parents', observer: 'observers' };
const forWho = l => { const w = l.map(r => FOR[r]); return w.length === 4 ? 'For everyone' : `For ${w.length > 1 ? `${w.slice(0, -1).join(', ')} and ${w.at(-1)}` : w[0]}`; };
const Clock = () => <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.500" /><path d="M12 7.300V12l3 2" /></svg>;
const Sheet = () => <svg className="svo-s" viewBox="0 0 120 110" aria-hidden="true"><rect x="28" y="16" width="64" height="82" rx="12" /><path className="f" d="M46 10h28a5 5 0 0 1 5 5v5a5 5 0 0 1-5 5H46a5 5 0 0 1-5-5v-5a5 5 0 0 1 5-5z" /><circle cx="44" cy="45" r="5" /><circle cx="44" cy="63" r="5" /><circle cx="44" cy="81" r="5" /><path d="M58 45h22M58 63h16M58 81h20" /></svg>;
// The top of the page: the crest and a corner of the pitch.
const Pitch = () => <header className="svo-h"><svg viewBox="0 0 400 220" preserveAspectRatio="xMaxYMid slice" aria-hidden="true"><path d="M250 -20v260M400 40h-70v140h70M400 75h-32v70h32" /><circle cx="250" cy="110" r="58" /><circle className="f" cx="250" cy="110" r="3.500" /><path d="M330 82a34 34 0 0 0 0 56" /></svg><img src="/img/crest-dark.webp" alt="JOFA" width="61" height="74" /><h1>Have your say</h1><p>Your answers help JOFA get better. Each device can answer a survey once.</p></header>;
function Open() {
  const [d, set] = useState(null), load = () => call('open').then(set, e => set(o => o?.rows ? o : { error: e.message }));
  useEffect(() => { listed = true; document.title = 'Surveys | JOFA'; load(); const see = () => document.visibilityState === 'visible' && load(), t = setInterval(see, 60e3); document.addEventListener('visibilitychange', see); return () => { clearInterval(t); document.removeEventListener('visibilitychange', see); }; }, []);
  if (!d) return <main className="pin"><Crest /><p role="status">Loading</p></main>; if (d.error) return <Stop title="It did not load" text={d.error} again={() => { set(null); load(); }} />;
  return <main className="svo"><Pitch />
    {d.rows.length ? <ul>{d.rows.map((x, i) => <li key={x.key} className={`card${x.done ? ' dn' : ''}`} style={{ '--i': Math.min(i, 5) }}>
      <p className={`svo-t${x.done ? ' ok' : ''}`}><i />{x.done ? 'Answered' : 'Open now'}</p><h2>{x.title}</h2><p className="svo-w">{forWho(x.roles)}</p>
      {!x.done && <p className={`svo-c${soon(x.until) ? ' soon' : ''}`}><Clock /><span>{x.until ? <>Closes {at(x.until)}<b>{left(x.until)}</b></> : <><b>Closing time not disclosed</b>This survey can close at any moment.</>}</span></p>}
      {x.done ? <p className="svo-d"><Tick />You have answered this survey. Thank you.</p> : <a className="btn" href={x.key ? '#s' + x.key : '#'} aria-label={`Take this survey now: ${x.title}`}>Take this survey now</a>}</li>)}</ul>
      : <div className="card svo-n"><Sheet /><h2>No survey is open</h2><p>Please check back later, or contact the JOFA administrators to know when a survey link is available.</p><a className="btn" href="/contact">Contact JOFA</a></div>}
    <a className="btn q" href="/">Back to the website</a></main>;
}
function App() {
  const [all, setAll] = useState(location.hash === ALL); useEffect(() => { const f = () => { scrollTo(0, 0); setAll(location.hash === ALL); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  return all ? <Open /> : <One />;
}
const More = () => listed && <a className="btn q gap" href={ALL}>See all open surveys</a>;
function One() {
  const [d, set] = useState(null), load = () => { if (location.hash === ALL) return; set(null); call('look').then(x => { document.title = `${x.title} | JOFA`; set(x); }, e => set({ error: e.message, none: e.state === 'none' })); }; useEffect(() => { load(); addEventListener('hashchange', load); return () => removeEventListener('hashchange', load); }, []); const go = x => { scrollTo(0, 0); set(x); };
  if (!d) return <main className="pin"><Crest /><p role="status">Loading</p></main>; if (d.error) return d.none ? <Stop title="No survey here" text={d.error} /> : <Stop title="It did not load" text={d.error} again={load} />;
  if (d.done) return <main className="pin thx" role="status"><i><Tick /></i><h1>{d.say ? 'Already sent' : 'Your survey has been received'}</h1><p>{d.say || 'Thank you for your feedback. It is important to us, and we use it to help improve the academy.'}</p><More /></main>;
  if (!d.open) return <Stop title="The survey is closed" text={d.say || 'It is no longer taking answers. Please check back later.'} />;
  return <Ask d={d} done={say => go({ done: 1, say })} shut={say => go({ say })} />;
}
startNudge({ fields: true });
createRoot(document.getElementById('root')).render(parent !== window ? <Trial /> : <App />);
