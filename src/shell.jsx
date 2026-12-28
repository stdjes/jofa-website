// The frame around every page: menu, search, footer and the phone's bottom bar.
import { useEffect, useRef, useState } from 'react';
import { Ico, Brand, Crest, Arrow, Chev } from './icons.jsx';
import { Dialog, Logo, useSite, tel, maps, calm } from './tools.jsx';
import { LineUp } from './lineup.jsx';
import { Result } from './result.jsx';
import { ShareBox } from './share.jsx';
import { spread } from './lively.js';
import { flushSync } from 'react-dom';
const FIX = [['ba', 'Fixtures', 'Who we play next', '/fixtures'], ['nw', 'Results', 'Scores and reports', '/results'], ['ca', 'Training days', 'The weekly timetable', '/training'], ['tar', 'Events', 'Trials, JOFA Day and more', '/events']];
const PLAYERS = ['ppl', 'Player profiles', 'Meet some of our players', '/players'], ABOUT = [['sta', 'Our story', 'How it began and what is next', '/about'], ['eye', 'Photos', 'Matches, training and events', '/photos'], ['cam', 'Videos', 'Clips you can swipe through', '/videos'], ['med', 'Volunteer', 'Coach, scout or medical help', '/volunteer'], ['saf', 'Keeping players safe', 'How we look after children', '/safety'], ['tel', 'Contact', 'Call, email or visit', '/contact']];

function Drop({ label, id, open, set, wide, here, children }) {
  const box = useRef(null);
  return <div ref={box} className={open === id ? 'op1' : ''} onPointerEnter={e => e.pointerType === 'mouse' && set(id)} onPointerLeave={e => e.pointerType === 'mouse' && set('')} onBlur={e => !box.current.contains(e.relatedTarget) && set('')} onKeyDown={e => { if (e.key === 'Escape') { set(''); box.current.querySelector('button').focus(); } }}>
    <button type="button" className={`it${open === id ? ' op' : here ? ' here' : ''}`} aria-expanded={open === id} onClick={e => set(e.detail === 0 || open !== id ? (open === id ? '' : id) : id)}>{label}<Chev /></button>
    <div className={`dd1${wide ? ' wide' : ''}`}>{children}</div></div>;
}
export function Theme() {
  const [light, set] = useState(null);
  useEffect(() => { const see = () => set(!document.documentElement.classList.contains('dark')); see(); addEventListener('jofa-theme', see); return () => removeEventListener('jofa-theme', see); }, []);
  // Going back to the device's own setting forgets the choice, so the site follows the device again.
  const flip = e => { const l = !light, root = document.documentElement, change = () => { flushSync(() => set(l)); root.classList.toggle('dark', !l); }; if (!spread(e.currentTarget, change)) { root.classList.add('fading'); change(); setTimeout(() => root.classList.remove('fading'), 450); } document.querySelector('meta[name=theme-color]').content = l ? '#F7F4EA' : '#24231F'; document.cookie = `jofa-theme=${l ? 'light' : 'dark'}; Path=/; Max-Age=${l === matchMedia('(prefers-color-scheme: dark)').matches ? 31536000 : 0}; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`; };
  return <button type="button" className="tog" role="switch" aria-checked={!!light} aria-label="Light theme" onClick={flip}><i><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><circle cx="12" cy="12" r="4.5" /><path d="M12 2v2.5M12 19.500V22M2 12h2.500M19.500 12H22M5 5l1.700 1.700M17.300 17.300L19 19M5 19l1.700-1.700M17.300 6.700L19 5" /></svg></i><i><svg viewBox="0 0 24 24" fill="currentColor"><path d="M20 14.500A8.500 8.500 0 0 1 9.500 4 8.500 8.500 0 1 0 20 14.500z" /></svg></i></button>;
}
// A short message from the academy, under the menu bar until the visitor scrolls.
function Notice() {
  const list = useSite().notices, el = useRef(null), [i, set] = useState(0), [open, setOpen] = useState(false), n = list[i % list.length], next = () => set(x => (x + 1) % list.length);
  // Several announcements take turns. They wait while someone is reading or using the bar.
  useEffect(() => { if (list.length < 2 || open) return; const t = setInterval(() => { if (!document.hidden && !el.current?.matches(':hover,:focus-within')) next(); }, 5000); return () => clearInterval(t); }, [list.length, open]);
  useEffect(() => { if (!open) return; const f = e => { if (e.type === 'scroll' ? scrollY > 60 : e.type === 'keydown' ? e.key === 'Escape' : !el.current?.contains(e.target)) setOpen(false); }, all = ['pointerdown', 'keydown', 'scroll']; all.forEach(k => addEventListener(k, f)); return () => all.forEach(k => removeEventListener(k, f)); }, [open]);
  if (!n) return null; const more = !!(n.details || n.link);
  return <div className={`nt${open ? ' open' : ''}`} ref={el}><button type="button" className="nt-b" aria-expanded={more ? open : undefined} aria-controls={more ? 'nt-d' : undefined} disabled={!more && list.length < 2} onClick={() => more ? setOpen(!open) : next()}><svg className="nt-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.500v5h3L17 19V5L7 9.500zM7 14.500l1.500 5H11l-1.200-4M20 10v4" /></svg><span className="nt-t"><span key={n.id}>{n.text}</span></span>{more && <svg className="nt-v" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9.500l6 6 6-6" /></svg>}</button>
    {open && more && <div className="nt-d" id="nt-d">{n.details && <p>{n.details}</p>}<div>{n.link && <a href={n.link}>{n.link.startsWith('/news/') ? 'Read the full story' : 'Open the page'}</a>}{list.length > 1 && <button type="button" onClick={next}>Next, {i % list.length + 1} of {list.length}</button>}</div></div>}</div>;
}
const useAbout = () => useSite().profiles ? [ABOUT[0], PLAYERS, ...ABOUT.slice(1)] : ABOUT;
export function Header({ teams, find, menu, setMenu, at = '' }) {
  const about = useAbout();
  const [open, set] = useState(''), [away, hide] = useState(false), [low, setLow] = useState(false);
  useEffect(() => { let y = scrollY; const f = () => { const n = scrollY; setLow(n > 60); if (Math.abs(n - y) > 8) { hide(n > y && n > 260); if (n > y) set(''); y = n; } }; addEventListener('scroll', f, { passive: true }); return () => removeEventListener('scroll', f); }, []);
  return <header className={`${away && !menu ? 'away' : ''}${low || menu ? ' low' : ''}`}><div className="w g"><a href="/" aria-label="JOFA home"><Logo className="cl" alt="" /></a>
    <nav aria-label="Main"><Drop id="t" label="Teams" open={open} set={set} wide here={at.startsWith('/teams')}>{teams.map(t => <a key={t.slug} href={`/teams/${t.slug}`}><div className={`mi mi-${t.slug}`}><img src={t.image} alt="" loading="lazy" /></div>JOFA {t.name}<small>{t.ages}</small></a>)}</Drop>
      <Drop id="f" label="Fixtures" open={open} set={set} here={FIX.some(f => f[3] === at)}>{FIX.map(([i, t, s, h]) => <a key={t} href={h}><span className="ics"><Ico n={i} /></span><span>{t}<small>{s}</small></span></a>)}</Drop>
      <div><a className={`it${at.startsWith('/meet-the-team') ? ' here' : ''}`} aria-current={at === '/meet-the-team' ? 'page' : undefined} href="/meet-the-team">Coaches & staff</a></div><div><a className={`it${at.startsWith('/news') ? ' here' : ''}`} aria-current={at === '/news' ? 'page' : undefined} href="/news">News</a></div><div><a className={`it${at.startsWith('/partners') ? ' here' : ''}`} aria-current={at === '/partners' ? 'page' : undefined} href="/partners">Partners</a></div>
      <Drop id="a" label="About" open={open} set={set} here={about.some(f => f[3] === at)}>{about.map(([i, t, s, h]) => <a key={t} href={h}><span className="ics"><Ico n={i} /></span><span>{t}<small>{s}</small></span></a>)}</Drop></nav>
    <button type="button" className="sbt" aria-label="Search" onClick={find}><Ico n="sea" /></button><Theme /><a className="btn run" href="/join">Join JOFA</a>
    <button type="button" className="burger" aria-label={menu ? 'Close menu' : 'Open menu'} aria-expanded={menu} onClick={() => setMenu(!menu)}><i /><i /></button></div>{at === '/' && <Notice />}</header>;
}
export function PhoneMenu({ teams, find, open, close }) {
  const box = useRef(null), about = useAbout();
  useEffect(() => { document.body.classList.toggle('locked', open); if (!open) return; const k = e => { if (e.key === 'Escape') close(); }, m = matchMedia('(min-width:981px)'), w = () => m.matches && close(); addEventListener('keydown', k); m.addEventListener('change', w); return () => { removeEventListener('keydown', k); m.removeEventListener('change', w); }; }, [open]);
  return <div className="mm" ref={box} inert={!open}><button type="button" className="ms" onClick={find}><Ico n="sea" />Search JOFA</button>
    <div className="g"><div className="r1">Teams</div><div className="mt">{teams.map(t => <a key={t.slug} className={`mt-${t.slug}`} href={`/teams/${t.slug}`}>{t.name}<small>{t.ages}</small><img src={t.image} alt="" loading="lazy" /></a>)}</div></div>
    <div className="g"><div className="r1">Fixtures</div><div className="sb">{FIX.map(([i, t, , h]) => <a key={t} href={h}><Ico n={i} />{{ 'Training days': 'Training' }[t] || t}</a>)}</div></div>
    <div className="two">{[['ppl', 'Coaches & staff', '/meet-the-team'], ['nw', 'News', '/news'], ['cas', 'Partners', '/partners'], ...about.map(([i, t, , h]) => [i, t, h])].map(([i, t, h]) => <a className="g r1" key={t} href={h}><Ico n={i} />{t}</a>)}</div>
    <a className="btn run" href="/join">Join JOFA</a></div>;
}
// Shows which part of a result matched, as plain text pieces.
function Mark({ text, q }) {
  const w = q.trim().split(/\s+/).filter(x => x.length > 1).map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')); if (!w.length) return text;
  return text.split(new RegExp(`(${w.join('|')})`, 'i')).map((s, i) => i % 2 ? <u key={i}>{s}</u> : s);
}
const GROUPS = ['All', 'People', 'Teams', 'Matches', 'Events', 'Training', 'News', 'Pages', 'Photos'];
export function Search({ open, close, showMatch }) {
  const [q, setQ] = useState(''), [r, setR] = useState([]), [tab, setTab] = useState('All'), [state, setState] = useState('');
  useEffect(() => {
    if (q.trim().length < 2) { setR([]); setState(''); return; }
    const c = new AbortController(), t = setTimeout(async () => { try { const a = await fetch('/api/search?q=' + encodeURIComponent(q.trim().slice(0, 60)), { signal: c.signal }), o = await a.json(); if (!a.ok) throw Error(o.error); setR(o.results); setState(o.results.length ? '' : 'Nothing found. Try a name, a team or an opponent.'); } catch (e) { if (e.name !== 'AbortError') { setR([]); setState('Search did not answer. Check your connection and try again.'); } } }, 180);
    return () => { clearTimeout(t); c.abort(); };
  }, [q]);
  const has = GROUPS.filter(g => g === 'All' || r.some(x => x.group === g)), now = has.includes(tab) ? tab : 'All';
  return <Dialog open={open} onClose={close} className="s-find" label="Search JOFA"><div className="fnd" data-back="1"><div className="bx3">
    <form className="q" role="search" onSubmit={e => e.preventDefault()}><Ico n="sea" /><input autoCorrect="off" autoFocus type="search" value={q} maxLength="60" placeholder="Search JOFA" aria-label="Search JOFA" autoComplete="off" spellCheck="false" enterKeyHint="search" onChange={e => setQ(e.target.value)} /><button type="button" className="x" aria-label="Close search" onClick={close}><Ico n="x" /></button></form>
    {r.length > 0 && <div className="tbs">{has.map(g => <button type="button" key={g} className={g === now ? 'on' : ''} aria-pressed={g === now} onClick={() => setTab(g)}>{g}</button>)}</div>}
    <div className="fnd-list" aria-live="polite">{!r.length && <p className="fnd-say">{state || 'Look for a player, coach, team, match or story.'}</p>}
      {has.slice(1).filter(g => now === 'All' || g === now).map(g => <div key={g}><h4>{g}</h4>{r.filter(x => x.group === g).map((x, i) => <a className="rr" key={i} href={x.href} onClick={e => { if (x.match) { e.preventDefault(); showMatch(x.match); } }}><div className="im">{x.crest ? <Crest k={x.crest} /> : x.image ? <img src={x.image} alt="" /> : <Ico n={x.icon} />}</div><div><b><Mark text={x.title} q={q} /></b><span className="mut"><Mark text={x.sub} q={q} /></span></div><Ico n="arr" /></a>)}</div>)}</div>
  </div></div></Dialog>;
}
export const Footer = ({ teams }) => { const c = useSite(), [who, host] = c.email.split('@'); return <footer className="w g"><div><Logo className="cl" /></div><div><b>Teams</b>{teams.map(t => <a key={t.slug} href={`/teams/${t.slug}`}>{t.name}</a>)}</div>
  <div><b>Academy</b>{[['Fixtures', '/fixtures'], ['Results', '/results'], ['Training days', '/training'], ['Events', '/events'], ['Coaches & staff', '/meet-the-team'], ['News', '/news'], ['Photos', '/photos'], ['Videos', '/videos'], ['Our story', '/about'], ['Keeping players safe', '/safety']].map(([t, h]) => <a key={t} href={h}>{t}</a>)}</div>
  <div className="gi"><b>Get involved</b>{[['Join JOFA', '/join'], ['Volunteer', '/volunteer'], ['Partner with us', '/partners'], ['Contact us', '/contact']].map(([t, h]) => <a key={t} href={h}>{t}</a>)}</div>
  <div className="fcn"><b>Contact</b><a href={tel(c.phone)}><Ico n="tel" />{c.phone}</a><a href={'mailto:' + c.email}><Ico n="ml" /><span>{who}@<wbr />{host}</span></a><a href={maps(c.address || 'Okpanam')} rel="noopener"><Ico n="pin" />{c.address || 'Okpanam, Delta State'}</a><span className="so">{[['Facebook', c.facebook], ['Instagram', c.instagram], ['TikTok', c.tiktok], ['YouTube', c.youtube]].filter(x => x[1]).map(([t, h]) => <a key={t} href={h} rel="noopener" aria-label={`JOFA on ${t}`}><Brand n={t.toLowerCase()} /></a>)}</span></div><p className="ft"><span suppressHydrationWarning>© {new Date().getFullYear()} Johnny Football Academy</span><a href="/privacy">Privacy policy</a><span suppressHydrationWarning>Developed by Zuch Interactive Limited, {new Date().getFullYear()}</span></p></footer>; };
export const TabBar = ({ at }) => <nav className="tb g" aria-label="Quick links">{[['ho', 'Home', '/'], ['ba', 'Fixtures', '/fixtures'], ['', 'Join', '/join'], ['ca', 'Training', '/training'], ['nw', 'News', '/news']].map(([i, t, h]) => <a key={t} href={h} className={i ? '' : 'j'} aria-current={at === h ? 'page' : undefined}>{i ? <><Ico n={i} />{t}</> : <b>{t}</b>}</a>)}</nav>;
// The way into a team, just above the footer. Team pages have their own form, and Coaches & staff asks for helpers instead.
const NoJoin = at => !at || at === '/' || at === '/join' || at === '/meet-the-team' || at.startsWith('/teams/');
const JoinCard = () => <section className="jc-s" aria-label="Join a team"><div className="w"><div className="jc"><i className="jc-a" /><i className="jc-b" /><img src="/people/sempres-5.webp" alt="" loading="lazy" /><div><h2>Want to join a team?</h2><p>Fill in the team's form and a coach calls you.</p></div><a className="btn k" href="/join">Join JOFA</a></div></div></section>;
// Children may be a function: it is given the action that opens a match's line-up.
export function Shell({ teams, at, children }) {
  const [menu, setMenu] = useState(false), [find, setFind] = useState(false), [m, setM] = useState(null), [match, setMatch] = useState(false);
  const show = x => { setM(x); setMatch(true); }, close = () => setMatch(false);
  const popup = async id => { try { const r = await fetch('/api/match?id=' + id); if (r.ok) show(await r.json()); } catch { /* the search stays usable */ } };
  const look = () => { setMenu(false); setFind(true); };
  useEffect(() => { const k = e => { if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) && !document.querySelector('dialog[open]')) { e.preventDefault(); look(); } }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, []);
  // The phone's Back button can bring a page back exactly as it was left. Close whatever was open.
  useEffect(() => { const b = e => { if (e.persisted) { setMenu(false); setFind(false); setMatch(false); } }; addEventListener('pageshow', b); return () => removeEventListener('pageshow', b); }, []);
  const note = at === '/' && useSite().notices.length > 0; // announcements show on the home page only
  return <ShareBox><div className={`${menu ? 'm-open' : ''}${note ? ' has-nt' : ''}`}><a className="skip" href="#main">Skip to content</a><div className="amb" aria-hidden="true"><i /><i /></div><div className="scrim" />
    <Header at={at} teams={teams} find={look} menu={menu} setMenu={setMenu} /><PhoneMenu teams={teams} find={look} open={menu} close={() => setMenu(false)} />
    <main id="main">{typeof children === 'function' ? children(show) : children}{!NoJoin(at) && <JoinCard />}</main><Footer teams={teams} /><TabBar at={at} />
    <Search open={find} close={() => setFind(false)} showMatch={id => { setFind(false); setTimeout(() => popup(id), 320); }} />
    <Dialog open={match} onClose={close} className="s-lu" label={m ? m.title : 'Match'}>{m && <div className="lup" data-back="1"><div className="bx2"><button type="button" className="x" aria-label="Close" onClick={close}><Ico n="x" /></button>{m.score ? <Result m={m} /> : <LineUp m={m} id="pop" />}</div></div>}</Dialog></div></ShareBox>;
}
export const Loader = () => <div className="ld" role="status" aria-label="Loading"><div className="g"><Logo className="ldc" alt="" /><div className="bar"><i /></div></div></div>;
