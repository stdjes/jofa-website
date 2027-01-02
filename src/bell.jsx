// Notifications for visitors: a small card that offers them once, and the sheet to choose, change or stop them.
import { useEffect, useRef, useState } from 'react';
import { Ico } from './icons.jsx';
import { Dialog, useSite } from './tools.jsx';
import { able, addable, addHome, android, ask, heal, inApp, installed, lostResting, mine, phone, rest, resting, restLost, seen, system, test, turnOff, turnOn } from './push.js';
const TOPICS = [['matches', 'ba', 'Matches', 'New matches, changes and reminders'], ['training', 'ca', 'Training', 'Reminders, and days with no training'], ['news', 'nw', 'News', 'Stories and announcements'], ['events', 'tar', 'Events', 'Trials, JOFA Day and elections']];
const OPEN = 'jofa-bell', list = l => l.length < 2 ? l[0] || '' : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`;
// For example: matches and training for Elites, news and events.
const told = (w, teams) => { const own = w.topics.filter(k => k === 'matches' || k === 'training'), rest = w.topics.filter(k => !own.includes(k)), names = list(teams.filter(x => w.teams.includes(x.slug)).map(x => x.name)); return names && own.length ? list([`${list(own)} for ${names}`, ...rest]).replace(/^(.*) and (\w+)$/, rest.length === 1 ? '$1, and $2' : '$1 and $2') : list(w.topics); };
// Offered once notifications are on. On an iPhone it is there already, because notifications need it.
function Home({ thing, close }) {
  const [how] = useState(addable), [is, setIs] = useState(''), where = thing === 'phone' ? 'your Home Screen' : 'this computer'; if (!how) return <button type="button" className="btn" onClick={close}>Done</button>;
  const add = async () => { setIs('busy'); try { setIs(await addHome() ? 'yes' : 'no'); } catch { setIs('no'); } };
  return <><div className="bhm"><img src="/img/icon-192.png" alt="" width="56" height="56" /><div role="status"><b>{is === 'yes' ? 'JOFA is being added' : `Add JOFA to ${where}`}</b><p>{is === 'yes' ? `Look for the icon on ${where} in a moment.` : how === 'menu' ? 'Open your browser menu and tap Add to Home screen.' : 'Open it in one tap, like an app.'}</p></div></div>
    <div className="bla">{how === 'ask' && (is === '' || is === 'busy') && <button type="button" className="btn" disabled={is === 'busy'} onClick={add}>Add JOFA</button>}<button type="button" className={`btn${how === 'ask' && (is === '' || is === 'busy') ? ' o' : ''}`} onClick={close}>{how === 'ask' && (is === '' || is === 'busy') ? 'Not now' : 'Done'}</button></div></>;
}
// The bell beside the menu bar. It lists what went out in the last 14 days, so nobody has to sign up to read it, and its number is how many are new here.
const READ = 'jofa-bell-read', readTo = () => { try { return Number(localStorage.getItem(READ) || 0); } catch { return Infinity; } }, NEW = 48 * 36e5;
const SIGN = { 1: 'ba', 2: 'ca', 4: 'nw', 8: 'tar' }, ago = ms => { const m = Math.max(0, Date.now() - ms) / 6e4; return m < 2 ? 'Just now' : m < 60 ? `${Math.floor(m)} minutes ago` : m < 120 ? '1 hour ago' : m < 1440 ? `${Math.floor(m / 60)} hours ago` : m < 2880 ? 'Yesterday' : `${Math.floor(m / 1440)} days ago`; };
// The bell sits inside the menu bar and its list hangs under the bar, so this gives the two apart: [the button, the list].
export function useBell(shut) {
  const list = useSite().bell || [], box = useRef(null), btn = useRef(null), [at, setAt] = useState(0), [open, setOpen] = useState(false), [to, setTo] = useState(Infinity), fresh = x => x.id > to && (to > 0 || Date.now() - x.made < NEW), n = list.filter(fresh).length, [was, setWas] = useState([]), [on, setOn] = useState(false);
  useEffect(() => setTo(readTo()), []);
  // One that arrives while the list is open is marked new there, and counts as read.
  useEffect(() => { if (!open) return; const l = list.filter(fresh).map(x => x.id); if (!l.length) return; setWas(w => [...new Set([...w, ...l])]); const top = list[0].id; setTo(top); try { localStorage.setItem(READ, top); } catch { /* it counts them again next time */ } }, [open, list[0]?.id]);
  const flip = () => { if (open) return setOpen(false); shut(); const r = btn.current.getBoundingClientRect(); setAt(box.current.getBoundingClientRect().right - r.left - r.width / 2); mine().then(m => setOn(!!m), () => {}); setWas(list.filter(fresh).map(x => x.id)); setOpen(true); const top = list[0]?.id; if (top) { setTo(top); try { localStorage.setItem(READ, top); } catch { /* it counts them again next time */ } } };
  useEffect(() => {
    if (!open) return; const y = scrollY, f = e => { if (e.type === 'scroll' ? Math.abs(scrollY - y) > 50 : e.type === 'keydown' ? e.key === 'Escape' : ![box, btn].some(x => x.current?.contains(e.target))) { setOpen(false); if (e.type === 'keydown') btn.current?.focus(); } }, l = ['pointerdown', 'keydown', 'scroll'];
    l.forEach(k => addEventListener(k, f)); return () => l.forEach(k => removeEventListener(k, f));
  }, [open]);
  useEffect(() => { if (!open) return; const f = () => setOpen(false); addEventListener('resize', f); return () => removeEventListener('resize', f); }, [open]);
  return [<button type="button" className="bb-b" ref={btn} key="b" aria-expanded={open} aria-controls="bb-p" aria-label={n ? `Notifications, ${n} new` : 'Notifications'} onClick={flip}><Ico n="bel" />{n > 0 && <b key={n} aria-hidden="true">{n}</b>}</button>, <div className={`bb${open ? ' on' : ''}`} ref={box} key="l" style={at ? { '--x': `${at}px` } : undefined}><svg className="bb-a" viewBox="0 0 22 12" aria-hidden="true"><path d="M0 12 9.400 1.300a2.200 2.200 0 0 1 3.200 0L22 12" /></svg>
    <section className="bb-p" id="bb-p" aria-label="Notifications" inert={!open}><h2>Notifications</h2>
      {list.length ? <ul>{list.map(x => <li key={x.id}><a href={x.url} onClick={() => setOpen(false)}><span><Ico n={SIGN[x.topic] || 'bel'} /></span><div><b>{x.title}</b>{x.body && <p>{x.body}</p>}<small>{open ? ago(x.made) : ''}</small></div>{was.includes(x.id) && <i><span className="vh">New</span></i>}</a></li>)}</ul> : <p className="bb-n">Nothing yet. New matches, training, news and events will show here.</p>}
      <button type="button" className="btn" onClick={() => { setOpen(false); openBell(); }}><Ico n="bel" />{on ? 'Change what you get' : 'Turn on notifications'}</button></section></div>];
}
export const openBell = () => dispatchEvent(new Event(OPEN));
// The two steps on an iPhone, drawn simply.
const Screen = ({ children }) => <svg viewBox="0 0 150 190" aria-hidden="true"><rect className="d-ph" x="9" y="4" width="132" height="200" rx="24" /><path className="d-nc" d="M58 14h34" />{children}</svg>;
const StepOne = () => <Screen><rect className="d-ln" x="26" y="32" width="98" height="9" rx="4.500" /><rect className="d-ln" x="26" y="48" width="66" height="9" rx="4.500" /><rect className="d-sh" x="17" y="78" width="116" height="104" rx="16" /><rect className="d-hi" x="25" y="122" width="100" height="26" rx="9" /><text x="34" y="138.500">Add to Home Screen</text><rect className="d-pl" x="111" y="130" width="10" height="10" rx="2.500" /><path className="d-ps" d="M116 132.500v5M113.500 135h5" /><rect className="d-ln" x="34" y="160" width="56" height="7" rx="3.500" /><g className="d-up"><circle cx="75" cy="99" r="14" /><path d="M75 104.500V91.500M70.500 95.500L75 91l4.500 4.500M70 98.500h-2v8.500h14v-8.500h-2" /></g></Screen>;
const StepTwo = () => <Screen>{[[24, 34], [64, 34], [104, 34], [24, 78], [104, 78], [24, 122], [64, 122], [104, 122]].map(([x, y]) => <rect className="d-ap" key={`${x}${y}`} x={x} y={y} width="24" height="24" rx="7" />)}<circle className="d-ring" cx="76" cy="92" r="23" /><image href="/img/icon-192.png" x="61" y="75" width="30" height="30" /><text className="d-nm" x="76" y="128">JOFA</text></Screen>;
const Steps = () => <><p className="bls">On an iPhone, notifications work once JOFA is on your Home Screen. It takes two steps.</p>{inApp() && <p className="bln">You are inside another app. Open this page in Safari first.</p>}
  <ol className="bst"><li><StepOne /><div><b>Add JOFA to your Home Screen</b><p>Tap the Share button <span className="shi"><Ico n="up" /></span>. If you cannot see it, tap the menu beside the website address first. Then tap <strong>Add to Home Screen</strong>, lower down or under View More.</p></div></li><li><StepTwo /><div><b>Open JOFA from there</b><p>Tap the JOFA icon on your Home Screen, then turn on notifications when it offers.</p></div></li></ol><p className="blf">This needs iOS 16.4 or newer.</p></>;
const Blocked = () => <><p className="bls">This {phone() ? 'phone' : 'browser'} is set to block notifications from JOFA, so we cannot ask again. You can change that:</p>
  <ol className="bbl">{(phone() && !android() ? ['Open the Settings app on your phone.', 'Tap Notifications, then JOFA.', 'Turn on Allow Notifications.'] : android() ? installed() ? ['Hold your finger on the JOFA icon and tap App info.', 'Tap Notifications.', 'Turn them on, then come back here.'] : ['Tap the small icon beside the website address, at the top.', 'Tap Permissions, then Notifications.', 'Choose Allow, then open this again.'] : ['Click the small icon beside the website address, at the top.', 'Find Notifications and choose Allow.', 'Load the page again.']).map(s => <li key={s}>{s}</li>)}</ol></>;

// One to this phone, and what to check when it does not show. The phone or computer itself can hide them, and a website is never told.
const APP = 'Johnny Football Academy', CHECK = {
  mac: ['Open System Settings on your Mac, then Notifications.', `Turn on Google Chrome, or the browser you use. If it is listed twice, turn on both. If ${APP} is listed, turn that on too.`, 'Check that Focus, or Do Not Disturb, is off.'],
  windows: ['Open Settings, then System, then Notifications.', 'Turn notifications on, and turn on your browser in the list.', 'Check that Do not disturb is off.'],
  android: ['Open Settings, then Notifications, then App notifications.', 'Turn on Chrome, or the browser you use, and JOFA if it is on your Home Screen.', 'In Settings, Apps, open the same ones, tap Battery and choose Unrestricted.', 'Check that Do not disturb is off.'],
  iphone: ['Open Settings, then Notifications, then JOFA.', 'Turn on Allow Notifications, Sounds and Banners.', 'Check that Focus is off.'],
  other: ['Open the notification settings on this computer.', 'Allow notifications from your browser.'],
};
function Try({ lost }) {
  const [is, setIs] = useState(''), [say, setSay] = useState(''), [here, setHere] = useState(false), thing = { iphone: 'iPhone', android: 'phone', mac: 'Mac' }[system()] || 'computer';
  // The website's own helper says when the test has arrived. If nothing showed after that, the phone or computer is hiding it.
  useEffect(() => { const sw = navigator.serviceWorker, f = e => { if (e.data?.jofa === 'push' && e.data.tag === 'test') setHere(true); }; sw?.addEventListener('message', f); return () => sw?.removeEventListener('message', f); }, []);
  const send = async () => { setIs('busy'); setSay(''); setHere(false); try { const r = await test(); if (r === 'gone') return lost(); setIs(r === 'sent' ? 'sent' : ''); if (r !== 'sent') setSay('It could not be sent just now. Try again in a minute.'); } catch (e) { setIs(''); setSay(e.message); } };
  return <div className="bty"><button type="button" className="btn o" disabled={is === 'busy'} onClick={send}>{is === 'busy' ? 'Sending' : is === 'sent' ? 'Send another test' : 'Send me a test'}</button><div role="status">{say && <p className="bls er">{say}</p>}{is === 'sent' && <p className="bls">{here ? `It reached this ${thing}. If you did not see it, your ${thing} is hiding it.` : 'Sent. It should show within a few seconds.'}</p>}</div>
    {is === 'sent' && <details><summary>I did not see it</summary><ol className="bbl">{CHECK[system()].map(s => <li key={s}>{s}</li>)}</ol></details>}</div>;
}

function Sheet({ close }) {
  const [is, setIs] = useState('wait'), [key, setKey] = useState(null), [teams, setTeams] = useState([]), [want, setWant] = useState(TOPICS.map(t => t[0])), [only, setOnly] = useState([]), [was, setWas] = useState(null), [busy, setBusy] = useState(''), [say, setSay] = useState(''), head = useRef(null), thing = phone() ? 'phone' : 'computer';
  const load = async () => {
    const a = able(); if (a !== 'ok') return setIs(a); setSay('');
    try { const [k, m] = await Promise.all([ask('key'), mine()]); if (!k.on) return setIs('off'); setKey(k.key); setTeams(k.teams); if (m) { setWas(m); setWant(m.topics); setOnly(m.teams); } setIs('choose'); } catch (e) { setSay(e.message); setIs('failed'); }
  };
  useEffect(() => { load(); }, []);
  useEffect(() => { if (is === 'done' || is === 'stopped' || is === 'blocked') head.current?.focus({ preventScroll: true }); }, [is]);
  const save = async () => { setBusy('save'); setSay(''); try { const r = await turnOn(key, want, sided ? only : []); if (r === 'on') { rest(); setWas({ topics: want, teams: sided ? only : [] }); setIs('done'); } else if (r === 'blocked') setIs('blocked'); else setSay('Your browser closed the question without an answer. Try once more, and choose Allow.'); } catch (e) { setSay(e.message); } setBusy(''); };
  const stop = async () => { setBusy('stop'); setSay(''); try { await turnOff(); rest(); setWas(null); setIs('stopped'); } catch (e) { setSay(e.message); } setBusy(''); };
  const lost = () => { setWas(null); setIs('choose'); setSay('The sign-up on this ' + thing + ' had ended. Turn notifications on again.'); };
  const flip = k => setWant(want.includes(k) ? want.filter(x => x !== k) : TOPICS.map(t => t[0]).filter(x => x === k || want.includes(x))), sided = want.includes('matches') || want.includes('training');
  const pick = s => { const n = only.includes(s) ? only.filter(x => x !== s) : [...only, s]; setOnly(n.length === teams.length ? [] : n); };
  const title = { iphone: 'Get JOFA updates on your iPhone', blocked: 'Notifications are blocked', no: 'This browser cannot do it', off: 'Notifications are off', done: 'You are all set', stopped: 'Notifications are stopped' }[is] || (was ? 'Your notifications' : `Get JOFA updates on your ${thing}`);
  return <div className="bel" data-back="1"><div className="bp"><button type="button" className="x" aria-label="Close" onClick={close}><Ico n="x" /></button>
    <span className={`bli${is === 'done' ? ' ok' : ''}`}><Ico n={is === 'done' ? 'chk' : 'bel'} /></span><h2 ref={head} tabIndex="-1">{title}</h2>
    {is === 'wait' && <p className="bls" role="status">One moment</p>}
    {is === 'failed' && <><p className="bls" role="alert">{say}</p><button type="button" className="btn" onClick={() => { setIs('wait'); load(); }}>Try again</button></>}
    {is === 'iphone' && <Steps />}{is === 'blocked' && <Blocked />}
    {is === 'no' && <p className="bls">{inApp() ? 'You are inside another app. Open this page in Chrome or Safari, then try again.' : 'Try Chrome, Edge, Firefox or Safari, and keep it up to date. A private window cannot do it either.'}</p>}
    {is === 'off' && <p className="bls">JOFA is not sending any right now. Please look again another day.</p>}
    {is === 'choose' && <>
      <p className="bls">{was ? `They are on for this ${thing}. Change what you hear about, or stop them.` : 'Choose what you want to hear about. You can change it at any time.'}</p>
      <fieldset className="blt"><legend className="vh">What you hear about</legend>{TOPICS.map(([k, i, n, d]) => <label key={k}><Ico n={i} /><span><b>{n}</b><small>{d}</small></span><input type="checkbox" role="switch" checked={want.includes(k)} onChange={() => flip(k)} /><i aria-hidden="true" /></label>)}</fieldset>
      {sided && <fieldset className="blc"><legend>Matches and training for</legend><div><button type="button" aria-pressed={!only.length} onClick={() => setOnly([])}>All teams</button>{teams.map(x => <button type="button" key={x.slug} aria-pressed={only.includes(x.slug)} onClick={() => pick(x.slug)}>{x.name}</button>)}</div></fieldset>}
      <div className="bla"><button type="button" className="btn" disabled={!!busy || !want.length} onClick={save}>{busy === 'save' ? 'One moment' : was ? 'Save' : 'Turn on notifications'}</button>{was && <button type="button" className="btn o" disabled={!!busy} onClick={stop}>{busy === 'stop' ? 'Stopping' : 'Stop them all'}</button>}</div>
      <p className="bls er" role="alert">{say || (!want.length ? was ? 'Choose at least one, or stop them all.' : 'Choose at least one.' : '')}</p>
      <p className="blf">We keep only what you choose here, and not your name. <a href="/privacy">Privacy policy</a></p></>}
    {is === 'done' && <><p className="bls">We will tell you about {told(was, teams)}. To change this, tap the bell at the top of any page.</p><Try lost={lost} /><Home thing={thing} close={close} /></>}
    {is === 'stopped' && <><p className="bls">This {thing} will get no more from JOFA. To start again, tap the bell at the top of any page.</p><button type="button" className="btn" onClick={close}>Done</button></>}
  </div></div>;
}
// Shown once someone has had a moment to look around, never on top of a form, a menu or another window.
const FORMS = /^\/(join|teams|contact|volunteer|partners|privacy|safety)(\/|$)/;
export function Bell() {
  const { push: on, bell = [] } = useSite(), top = bell[0], known = useRef(top?.id || 0), said = useRef(''), timer = useRef(0), [open, setOpen] = useState(false), [n, setN] = useState(0), [card, setCard] = useState(''), [thing, setThing] = useState('phone'), [lost, setLost] = useState(false), [pop, setPop] = useState(null);
  useEffect(() => { seen(); document.addEventListener('visibilitychange', seen); return () => document.removeEventListener('visibilitychange', seen); }, []);
  useEffect(() => { const f = () => { setCard(c => c && 'bye'); setN(x => x + 1); setOpen(true); }; addEventListener(OPEN, f); return () => removeEventListener(OPEN, f); }, []);
  useEffect(() => {
    if (!on || self !== window.top) return; let t, over = false; setThing(phone() ? 'phone' : 'computer');
    const offer = () => { if (over) return; t = setInterval(() => { if (document.hidden || document.querySelector('dialog[open], .m-open') || document.activeElement?.matches('input,textarea,select') || document.body.classList.contains('locked')) return; clearInterval(t); setCard('here'); }, 7000); };
    // JOFA opened from the Home Screen asks again even if the card was closed in the browser, because the phone counts it as a separate app.
    heal().then(r => { if (r === 'on' || over || FORMS.test(location.pathname)) return; if (r === 'lost') { if (!lostResting()) { setLost(true); offer(); } return; } const a = able(); if (a === 'iphone' ? !resting() : a === 'ok' && Notification.permission === 'default' && !(installed() ? lostResting() : resting())) offer(); });
    return () => { over = true; clearInterval(t); };
  }, [on]);
  // One that arrives while this page is in view, from the phone's own notifications or from the page asking by itself. Each shows once.
  const show = m => { if (said.current === m.title) return; said.current = m.title; clearTimeout(timer.current); setPop({ ...m, k: Date.now() }); timer.current = setTimeout(() => setPop(null), 12e3); };
  useEffect(() => { if (!top || top.id <= known.current) return; known.current = top.id; if (!document.hidden && self === window.top && Date.now() - top.made < 3e5 && !document.querySelector('dialog[open], .bb.on')) show({ title: top.title, body: top.body, url: top.url }); }, [top?.id]);
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    const sw = navigator.serviceWorker; if (!sw || self !== window.top) return; const f = e => { const m = e.data; if (m?.jofa !== 'push' || m.tag === 'test' || typeof m.title !== 'string' || typeof m.url !== 'string' || !m.url.startsWith(location.origin + '/')) return; show(m); };
    sw.addEventListener('message', f); return () => { sw.removeEventListener('message', f); };
  }, []);
  const shut = () => { rest(); restLost(); setCard('bye'); };
  return <>{pop && <section key={pop.k} className="bcd pop here" role="status"><span className="bli"><Ico n="bel" /></span><div><b>{pop.title}</b>{pop.body && <p>{pop.body}</p>}<a className="btn s" href={pop.url} onClick={() => setPop(null)}>Open</a></div><button type="button" className="x" aria-label="Close" onClick={() => setPop(null)}><Ico n="x" /></button></section>}{card && !pop && <section className={`bcd ${card}`} aria-label="Notifications" inert={card === 'bye'} onAnimationEnd={() => card === 'bye' && setCard('')}><span className="bli"><Ico n="bel" /></span><div><b>{lost ? 'Your notifications have stopped' : `Get JOFA updates on your ${thing}`}</b><p>{lost ? `This ${thing} is no longer getting them. It takes one tap to fix.` : 'Matches, training, news and events. You choose which.'}</p><button type="button" className="btn s" onClick={openBell}>{lost ? 'Turn them back on' : 'Choose updates'}</button></div><button type="button" className="x" aria-label="Close, and do not show this again for a while" onClick={shut}><Ico n="x" /></button></section>}
    <Dialog open={open} onClose={() => setOpen(false)} className="s-bel" label="Notifications"><Sheet key={n} close={() => setOpen(false)} /></Dialog></>;
}
