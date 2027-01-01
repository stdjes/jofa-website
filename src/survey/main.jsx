// The survey after training. It first asks who is answering: players get a few quick taps, everyone else goes straight to writing.
import '@fontsource-variable/urbanist/wght.css';
import '@fontsource-variable/hanken-grotesk/wght.css';
import '../card/card.css';
import '../vote/vote.css';
import './survey.css';
import { startNudge } from '../nudge.js';
import { createRoot } from 'react-dom/client';
import { useEffect, useRef, useState } from 'react';
async function call(act, body = {}) {
  let r, o; try { r = await fetch(`${location.pathname.replace(/\/+$/, '')}/do/${act}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); } catch { throw new Error('No connection. Check your internet and try again.'); }
  try { o = await r.json(); } catch { throw new Error('Something went wrong. Try again.'); } if (!r.ok) throw Object.assign(new Error(o.error), o, { status: r.status }); return o;
}
const Crest = () => <><img className="l" src="/img/crest-dark.webp" alt="JOFA" width="61" height="74" /><img className="d" src="/img/crest-light.webp" alt="JOFA" width="61" height="74" /></>, Tick = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.500l4.600 4.500L19 7.500" /></svg>;
const MOOD = ['🤩', '😄', '😐', '😕', '😢'];
const Star = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.800l2.800 5.900 6.400.9-4.700 4.500 1.200 6.400-5.700-3.100-5.700 3.100 1.200-6.400-4.700-4.500 6.400-.9z" /></svg>;
const clock = t => { const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; }, at = t => `${day(t.slice(0, 10))}, ${clock(t.slice(11, 16))}`;
const day = d => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(d + 'T12:00:00Z'));
const Stop = ({ title, text, again }) => <main className="pin"><Crest /><h1>{title}</h1><p>{text}</p>{again && <button type="button" className="btn" onClick={again}>Try again</button>}</main>;
const WHO = [['player', 'Player'], ['staff', 'Coach or staff'], ['parent', 'Parent'], ['observer', 'Observer']];
const Pick = ({ id, q, list, v, set, kind = 'sv-row', draw }) => <fieldset className="card in-up" id={id}><legend>{q}</legend><div className={kind}>{list.map(([k, t], i) => <label key={k} className={`o${v === k ? ' on' : ''}`}><input type="radio" name={id} checked={v === k} onChange={() => set(k)} />{draw?.(i)}{t}</label>)}</div></fieldset>;
function Ask({ d, done, shut }) {
  const [v, setV] = useState({ role: '', team: d.teams.length === 1 ? d.teams[0].id : null, feel: null, learn: null, rate: 0, words: '' }), [bad, setBad] = useState(''), [busy, setBusy] = useState(false), [bot, setBot] = useState(''), pass = useRef(d.pass), put = k => x => { setBad(''); setV(o => ({ ...o, [k]: x })); }, player = v.role === 'player', team = d.teams.find(t => t.id === v.team), when = player && team ? team.day : d.day, now = when === d.day && d.today;
  const send = async e => {
    e.preventDefault(); if (busy) return; const miss = !v.role ? ['who', 'Choose who you are.'] : player ? v.team === null ? ['team', 'Choose your team.'] : v.feel === null ? ['feel', 'Say how training was.'] : v.learn === null ? ['learn', 'Say if you learned anything new.'] : !v.rate ? ['rate', 'Rate the coach.'] : null : v.words.trim().length < 2 ? ['note', 'Write your message first.'] : null;
    if (miss) { setBad(miss[1]); document.getElementById(miss[0])?.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; } setBusy(true); setBad('');
    try { for (let i = 0; i < 3; i++) try { await call('send', { ...v, website: bot, pass: pass.current }); return done(); } catch (x) { if (!x.pass || i === 2) throw x; pass.current = x.pass; await new Promise(ok => setTimeout(ok, 2700)); } } catch (x) { if (x.state === 'shut') return shut(x.message); if (x.state === 'done') return done(x.message); setBad(x.message); setBusy(false); }
  };
  return <main><div className="bar"><Crest /></div><h1 className="hey">Training survey<small>{day(when)}. Open until {at(d.until)}.</small></h1><form className="sv" onSubmit={send}>
    <Pick id="who" q="Who are you?" list={WHO} v={v.role} set={put('role')} kind="sv-two" />
    {player && <>{d.teams.length > 1 && <Pick id="team" q="Which team do you play in?" list={d.teams.map(t => [t.id, t.name])} v={v.team} set={put('team')} />}<Pick id="feel" q={now ? 'How was today’s training?' : 'How was training?'} list={d.feel.map((t, i) => [i, t])} v={v.feel} set={put('feel')} kind="sv-feel" draw={i => <i className="mo" aria-hidden="true">{MOOD[i]}</i>} /><Pick id="learn" q={now ? 'Did you learn anything new today?' : 'Did you learn anything new?'} list={d.learn.map((t, i) => [i, t])} v={v.learn} set={put('learn')} />
      <fieldset className="card in-up" id="rate"><legend>How did the coach do?</legend><div><div className="sv-st">{[1, 2, 3, 4, 5].map(n => <label key={n} className={v.rate >= n ? 'on' : ''}><input type="radio" name="rate" checked={v.rate === n} aria-label={`${n} out of 5`} onChange={() => put('rate')(n)} /><Star /></label>)}</div><p className="sv-sl" aria-hidden="true"><span>Poor</span><span>Excellent</span></p></div></fieldset></>}
    {v.role && <><div className="card in-up" key={player ? 'p' : 'o'} id="note"><label className="wl" htmlFor="words">{player ? <>Anything else?<small>optional</small></> : 'What would you like to tell JOFA?'}</label><p className="tip">Please leave out names and phone numbers.{player && ' If something is worrying you, talk to an adult you trust.'}</p><textarea id="words" className="in" rows={player ? 3 : 6} maxLength="600" value={v.words} onChange={e => put('words')(e.target.value)} /></div>
      <div className="hny" aria-hidden="true"><label htmlFor="w">Website</label><input id="w" tabIndex="-1" autoComplete="off" value={bot} onChange={e => setBot(e.target.value)} /></div><p className="bad" role="alert">{bad}</p><button className="btn big" disabled={busy}>{busy ? 'Sending' : 'Send'}</button></>}<p className="small">We do not ask for your name.</p></form></main>;
}
function App() {
  const [d, set] = useState(null), load = () => { set(null); call('look').then(set, e => set({ error: e.message })); }; useEffect(load, []); const go = x => { scrollTo(0, 0); set(x); };
  if (!d) return <main className="pin"><Crest /><p role="status">Loading</p></main>; if (d.error) return <Stop title="It did not load" text={d.error} again={load} />;
  if (d.done) return <main className="pin thx" role="status"><i><Tick /></i><h1>{d.say ? 'Already sent' : 'Your survey has been received'}</h1><p>{d.say || 'Thank you for your feedback. It is important to us, and we use it to help improve the academy.'}</p></main>;
  if (!d.open) return <Stop title="The survey is closed" text={d.say || (d.next ? `It opens for 24 hours after each training. The next time is ${at(d.next)}.` : 'It opens for 24 hours after each training.')} />;
  return <Ask d={d} done={say => go({ done: 1, say })} shut={say => go({ say })} />;
}
startNudge({ fields: true });
createRoot(document.getElementById('root')).render(<App />);
