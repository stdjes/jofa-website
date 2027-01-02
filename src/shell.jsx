// The frame around every page: menu, search, footer and the phone's bottom bar.
import { Bell, useBell, openBell } from './bell.jsx';
import { socialOf } from '../lib/socials.js';
import { t } from './words.jsx';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Ico, Brand, Crest, Arrow, Chev } from './icons.jsx';
import { Dialog, Logo, Partners, useSite, tel, maps, calm } from './tools.jsx';
import { LineUp } from './lineup.jsx';
import { Result } from './result.jsx';
import { ShareBox } from './share.jsx';
import { spread } from './lively.js';
import { flushSync } from 'react-dom';
// Named by the academy, so they are read each time a page is drawn.
const FIX = () => [['ba', '/fixtures'], ['nw', '/results'], ['ca', '/training'], ['tar', '/events']].map(([i, h], k) => [i, t(`head.fix${k + 1}`), t(`head.fix${k + 1}s`), h]);
const ABOUT = () => [['sta', '/about'], ['ppl', '/players'], ['eye', '/photos'], ['cam', '/videos'], ['med', '/volunteer'], ['saf', '/safety'], ['tel', '/contact']].map(([i, h], k) => [i, t(`head.ab${k + 1}`), t(`head.ab${k + 1}s`), h]);

function Drop({ label, id, open, set, wide, two, here, children }) {
  const box = useRef(null);
  return <div ref={box} className={open === id ? 'op1' : ''} onPointerEnter={e => e.pointerType === 'mouse' && set(id)} onPointerLeave={e => e.pointerType === 'mouse' && set('')} onBlur={e => !box.current.contains(e.relatedTarget) && set('')} onKeyDown={e => { if (e.key === 'Escape') { set(''); box.current.querySelector('button').focus(); } }}>
    <button type="button" className={`it${open === id ? ' op' : here ? ' here' : ''}`} aria-expanded={open === id} onClick={e => set(e.detail === 0 || open !== id ? (open === id ? '' : id) : id)}>{label}<Chev /></button>
    <div className={`dd1${wide ? ' wide' : two ? ' duo' : ''}`}>{children}</div></div>;
}
// One sign: the sun while the site is dark, the moon while it is light. A tap changes over.
export function Theme() {
  const [light, set] = useState(null);
  useEffect(() => { const see = () => set(!document.documentElement.classList.contains('dark')); see(); addEventListener('jofa-theme', see); return () => removeEventListener('jofa-theme', see); }, []);
  // Going back to the device's own setting forgets the choice, so the site follows the device again.
  const flip = e => { const l = !light, root = document.documentElement, change = () => { flushSync(() => set(l)); root.classList.toggle('dark', !l); }; if (!spread(e.currentTarget, change)) { root.classList.add('fading'); change(); setTimeout(() => root.classList.remove('fading'), 450); } document.querySelector('meta[name=theme-color]').content = l ? '#F7F4EA' : '#24231F'; document.cookie = `jofa-theme=${l ? 'light' : 'dark'}; Path=/; Max-Age=${l === matchMedia('(prefers-color-scheme: dark)').matches ? 31536000 : 0}; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`; };
  return <button type="button" className="tog" role="switch" aria-checked={!!light} aria-label="Light theme" onClick={flip}><i><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><circle cx="12" cy="12" r="4.5" /><path d="M12 2v2.5M12 19.500V22M2 12h2.500M19.500 12H22M5 5l1.700 1.700M17.300 17.300L19 19M5 19l1.700-1.700M17.300 6.700L19 5" /></svg></i><i><svg viewBox="0 0 24 24" fill="currentColor"><path d="M20 14.500A8.500 8.500 0 0 1 9.500 4 8.500 8.500 0 1 0 20 14.500z" /></svg></i></button>;
}
// Updates from the academy, under the menu bar until the visitor scrolls. They roll up one after the other, and a tap opens the details.
// The one leaving keeps its key, so it is the same words on the screen that drift off and never a fresh copy that could jump.
// An update keeps to two lines. A long one shrinks a little at a time until it fits, never below 11px so that it stays readable.
function Update({ n, ...x }) {
  const el = useRef(null);
  useLayoutEffect(() => {
    const e = el.current, fit = () => { e.style.fontSize = ''; const full = parseFloat(getComputedStyle(e).fontSize); for (let s = full - .5; e.scrollHeight > e.clientHeight + 1 && s >= 11; s -= .5) e.style.fontSize = s + 'px'; };
    fit(); document.fonts?.ready.then(() => el.current && fit()); addEventListener('resize', fit); return () => removeEventListener('resize', fit);
  }, [n]);
  return <span {...x}><span ref={el}>{n.title || n.text}{n.date && <small> {n.date}</small>}</span></span>;
}
function Notice() {
  const list = useSite().notices, el = useRef(null), [[i, was, turn], set] = useState([0, 0, 0]), [open, setOpen] = useState(false), [cut, setCut] = useState(false), n = list[i % list.length], old = list[was % list.length], next = () => set(([x, , t]) => [(x + 1) % list.length, x, t + 1]);
  // The tab keeps to two lines. A headline that is still too long ends in dots there, and is written out in full once the tab is open.
  useEffect(() => { if (!open) return; const f = () => { const e = el.current?.querySelector('.nt-t>span:last-child>span'); setCut(!!e && e.scrollHeight > e.clientHeight + 1); }; f(); addEventListener('resize', f); return () => removeEventListener('resize', f); }, [open, i]);
  // They wait while someone is reading, pointing at the bar or moving through it with a keyboard.
  useEffect(() => { if (list.length < 2 || open) return; const t = setInterval(() => { if (!document.hidden && !(matchMedia('(hover:hover)').matches && el.current?.matches(':hover')) && !el.current?.querySelector(':focus-visible')) next(); }, 3600); return () => clearInterval(t); }, [list.length, open]);
  useEffect(() => { if (!open) return; const f = e => { if (e.type === 'scroll' ? scrollY > 60 : e.type === 'keydown' ? e.key === 'Escape' : !el.current?.contains(e.target)) setOpen(false); }, all = ['pointerdown', 'keydown', 'scroll']; all.forEach(k => addEventListener(k, f)); return () => all.forEach(k => removeEventListener(k, f)); }, [open]);
  if (!n) return null; const more = !!(n.details || n.link);
  return <div className={`nt${open ? ' open' : ''}`} ref={el}><button type="button" className="nt-b" aria-expanded={more ? open : undefined} aria-controls={more ? 'nt-d' : undefined} disabled={!more && list.length < 2} onClick={() => more ? setOpen(!open) : next()}><span className="nt-l"><i />Updates</span><span className="nt-t">{turn > 0 && old !== n && <Update key={turn - 1} n={old} className="nt-o" aria-hidden="true" />}<Update key={turn} n={n} className={turn ? 'nt-n' : undefined} /></span>{more && <svg className="nt-v" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9.500l6 6 6-6" /></svg>}</button>
    <div className="nt-d" id="nt-d" inert={!open}><div><div className="nt-w">{cut && <b>{n.title || n.text}</b>}{n.details && <p>{n.details}</p>}<div>{n.link && <a href={n.link}>{n.go || (n.link.startsWith('/news/') ? 'Read the full story' : String(n.id).startsWith('event') ? 'See the event' : 'Open the page')}</a>}{list.length > 1 && <><button type="button" onClick={next}>Next</button><small>{i % list.length + 1} of {list.length}</small></>}</div></div></div></div></div>;
}
const useAbout = () => useSite().profiles ? ABOUT() : ABOUT().filter(x => x[3] !== '/players');
export function Header({ teams, find, menu, setMenu, at = '' }) {
  const about = useAbout(), fix = FIX(), { push: bell, survey } = useSite();
  const [open, set] = useState(''), [away, hide] = useState(false), [low, setLow] = useState(false), [ring, heard] = useBell(() => { setMenu(false); set(''); });
  useEffect(() => { let y = scrollY; const f = () => { const n = scrollY; setLow(n > 60); if (Math.abs(n - y) > 8) { hide(n > y && n > 260); if (n > y) set(''); y = n; } }; addEventListener('scroll', f, { passive: true }); return () => removeEventListener('scroll', f); }, []);
  return <header className={`${away && !menu ? 'away' : ''}${low || menu ? ' low' : ''}`}><div className={`w hw${bell ? ' hb' : ''}`}><div className="g"><a href="/" aria-label="JOFA home"><Logo className="cl" alt="" /></a>
    <nav aria-label="Main"><Drop id="t" label={t('head.teams')} open={open} set={set} wide here={at.startsWith('/teams')}>{teams.map(x => <a key={x.slug} href={`/teams/${x.slug}`}><div className={`mi mi-${x.slug}`}><img src={x.image} alt="" loading="lazy" /></div>JOFA {x.name}<small>{x.ages}</small></a>)}</Drop>
      <Drop id="f" label={t('head.fixtures')} open={open} set={set} here={fix.some(f => f[3] === at)}>{fix.map(([i, a, s, h]) => <a key={h} href={h}><span className="ics"><Ico n={i} /></span><span>{a}<small>{s}</small></span></a>)}</Drop>
      <div><a className={`it${at.startsWith('/meet-the-team') ? ' here' : ''}`} aria-current={at === '/meet-the-team' ? 'page' : undefined} href="/meet-the-team">{t('head.people')}</a></div><div><a className={`it${at.startsWith('/news') ? ' here' : ''}`} aria-current={at === '/news' ? 'page' : undefined} href="/news">{t('head.news')}</a></div><div><a className={`it${at.startsWith('/partners') ? ' here' : ''}`} aria-current={at === '/partners' ? 'page' : undefined} href="/partners">{t('head.partners')}</a></div>
      <Drop id="a" label={t('head.about')} open={open} set={set} two here={about.some(f => f[3] === at)}>{about.map(([i, a, s, h]) => <a key={h} href={h}><span className="ics"><Ico n={i} /></span><span>{a}<small>{s}</small></span></a>)}{survey && <a href={survey} rel="nofollow"><span className="ics"><Ico n="frm" /></span><span>Take a survey<small>Tell us what you think</small></span></a>}</Drop></nav>
    <button type="button" className="sbt" aria-label="Search" onClick={find}><Ico n="sea" /></button><Theme />{bell && ring}<a className="btn run" href="/join">{t('head.join')}</a>
    <button type="button" className="burger" aria-label={menu ? 'Close menu' : 'Open menu'} aria-expanded={menu} onClick={() => setMenu(!menu)}><i /><i /></button></div>{bell && heard}{at === '/' && <Notice />}</div></header>;
}
export function PhoneMenu({ teams, find, open, close }) {
  const box = useRef(null), about = useAbout(), { survey } = useSite();
  useEffect(() => { document.body.classList.toggle('locked', open); if (!open) return; const k = e => { if (e.key === 'Escape') close(); }, m = matchMedia('(min-width:981px)'), w = () => m.matches && close(); addEventListener('keydown', k); m.addEventListener('change', w); return () => { removeEventListener('keydown', k); m.removeEventListener('change', w); }; }, [open]);
  return <div className="mm" ref={box} inert={!open}><button type="button" className="ms" onClick={find}><Ico n="sea" />Search JOFA</button>
    <div className="g"><div className="r1">{t('head.teams')}</div><div className="mt">{teams.map(x => <a key={x.slug} className={`mt-${x.slug}`} href={`/teams/${x.slug}`}>{x.name}<small>{x.ages}</small><img src={x.image} alt="" loading="lazy" /></a>)}</div></div>
    <div className="g"><div className="r1">{t('head.fixtures')}</div><div className="sb">{FIX().map(([i, a, , h]) => <a key={h} href={h}><Ico n={i} />{a === 'Training days' ? 'Training' : a}</a>)}</div></div>
    <div className="two">{[['ppl', t('head.people'), '/meet-the-team'], ['nw', t('head.news'), '/news'], ['cas', t('head.partners'), '/partners'], ...about.map(([i, a, , h]) => [i, a, h])].map(([i, a, h]) => <a className="g r1" key={h} href={h}><Ico n={i} />{a}</a>)}</div>
    {survey && <a className="btn o" href={survey} rel="nofollow">Take a survey</a>}<a className="btn run" href="/join">{t('head.join')}</a></div>;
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
const Links = ({ list }) => list.map(([a, h], i) => <a key={i} href={h} rel={h[0] === '/' ? undefined : 'noopener'}>{a}</a>);
export const Footer = ({ teams }) => { const c = useSite(), [who, host] = c.email.split('@'); return <footer className="w g"><div><Logo className="cl" /></div><div><b>{t('foot.teams')}</b>{teams.map(x => <a key={x.slug} href={`/teams/${x.slug}`}>{x.name}</a>)}</div>
  <div><b>{t('foot.one')}</b><Links list={t('foot.list1')} /></div><div className="gi"><b>{t('foot.two')}</b><Links list={t('foot.list2')} /></div>
  <div className="fcn"><b>{t('foot.contact')}</b><a href={tel(c.phone)}><Ico n="tel" />{c.phone}</a><a href={'mailto:' + c.email}><Ico n="ml" /><span>{who}@<wbr />{host}</span></a><a href={maps(c.address || 'Okpanam')} rel="noopener"><Ico n="pin" />{c.address || 'Okpanam, Delta State'}</a><span className="so">{(c.socials || []).map(([k, h]) => <a key={h} href={h} rel="noopener" aria-label={`JOFA on ${socialOf(k).name}`}><Brand n={k} /></a>)}</span></div>{c.partners?.length > 0 && <section className="pfl" aria-label={t('foot.par')}><b>{t('foot.par')}</b><Partners className="sm" /></section>}<p className="ft"><span suppressHydrationWarning>© {new Date(Date.now() + 36e5).getUTCFullYear()} {t('foot.own')}</span><a href="/privacy">{t('foot.privacy')}</a>{c.push && <button type="button" className="ftb" onClick={openBell}><Ico n="bel" />Notifications</button>}<span suppressHydrationWarning>Dev. by Zeuch Interactive Ltd. ({new Date(Date.now() + 36e5).getUTCFullYear()})</span></p></footer>; };
export const TabBar = ({ at }) => <nav className="tb g" aria-label="Quick links">{[['ho', t('head.tab1'), '/'], ['ba', t('head.tab2'), '/fixtures'], ['', t('head.tab3'), '/join'], ['ca', t('head.tab4'), '/training'], ['nw', t('head.tab5'), '/news']].map(([i, a, h]) => <a key={h} href={h} className={i ? '' : 'j'} aria-current={at === h ? 'page' : undefined}>{i ? <><Ico n={i} />{a}</> : <b>{a}</b>}</a>)}</nav>;
// The way into a team, just above the footer. Team pages have their own form, and Coaches & staff asks for helpers instead.
const NoJoin = at => !at || at === '/' || at === '/join' || at === '/meet-the-team' || at.startsWith('/teams/');
const JoinCard = () => <section className="jc-s" aria-label="Join a team"><div className="w"><div className="jc"><i className="jc-a" /><i className="jc-b" /><img src="/people/sempres-5.webp" alt="" loading="lazy" /><div><h2>{t('foot.join')}</h2><p>{t('foot.jtext')}</p></div><a className="btn k" href="/join">{t('foot.jbtn')}</a></div></div></section>;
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
    <Dialog open={match} onClose={close} className="s-lu" label={m ? m.title : 'Match'}>{m && <div className="lup" data-back="1"><div className="bx2"><button type="button" className="x" aria-label="Close" onClick={close}><Ico n="x" /></button>{m.score ? <Result m={m} /> : <LineUp m={m} id="pop" />}</div></div>}</Dialog><Bell /></div></ShareBox>;
}
export const Loader = () => <div className="ld" role="status" aria-label="Loading"><div className="g"><Logo className="ldc" alt="" /><div className="bar"><i /></div></div></div>;
