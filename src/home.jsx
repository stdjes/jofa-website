import { t } from './words.jsx';
import { useEffect, useRef, useState } from 'react';
import { Ico, Crest, Arrow } from './icons.jsx';
import { Pitch, Run, Trail, Ribbon, Versus } from './art.jsx';
import { own, useTurn, Pips, Logo, Dialog, css, calm, maps, useSite, Partners } from './tools.jsx';
import { LineUp } from './lineup.jsx';
import { Shell } from './shell.jsx';
import { Reels } from './reels.jsx';

const Sides = ({ m }) => <div className="vs"><div><div className="bd"><Logo /></div>{m.name}</div><Versus /><div><div className="bd club"><Crest k={m.crest} /></div>{m.club.replace(/ FC$/, '')}</div></div>;
// Several fixtures take turns in this card, one at a time. It can also be swiped.
function MatchCard({ list, open }) {
  const [i, go, box] = useTurn(list.length, 5500), x = useRef(null), m = list[i];
  if (!m) return <div className="c1 g"><b>{t('home.next')}</b><p className="mut">{t('home.nonext')}</p><a className="btn s" href="/fixtures">{t('home.see')}</a></div>;
  const drop = e => { const d = e.clientX - (x.current ?? e.clientX); x.current = null; if (Math.abs(d) > 40) go((i + (d < 0 ? 1 : list.length - 1)) % list.length); };
  return <div className="c1 g" ref={box} role="group" aria-label="Next matches" onPointerDown={e => { x.current = e.clientX; }} onPointerUp={drop} onPointerCancel={() => { x.current = null; }}>
    <div className="mc-in" key={m.id}><div className="big">{m.short}</div><div className="mut">{m.time}, {m.venue}</div><Sides m={m} /></div>
    <button type="button" className="btn s" aria-label={`Match details, ${m.title}`} onClick={() => open(m)}>Match details</button><Pips n={list.length} at={i} go={go} label="Match" /></div>;
}
function Results({ list }) {
  const [i, go, box] = useTurn(list.length, 6500), m = list[i]; if (!m) return null;
  const rest = [1, 2, 3].map(k => list[(i + k) % list.length]).filter((r, k, a) => r !== m && a.indexOf(r) === k);
  return <div className="c2" ref={box} role="group" aria-label="Recent results"><div className="top">{t('home.recent')}</div>
    <div className="c2-in" key={m.id}><div className="now"><div><Logo />{m.name}</div><div><div className="big">{m.score}</div><small>{m.date}</small></div><div><Crest k={m.crest} />{m.club}</div></div>
      {rest.map(r => <div className="rl" key={r.id}><Crest k={r.crest} /><span>{r.name} v {r.club}<small>{r.date}</small></span><b>{r.score}</b></div>)}</div>
    <Pips n={list.length} at={i} go={go} label="Result" /></div>;
}
// The time now, starting from the server's so both draw the same page, then kept up to date.
// The visitor's clock can be wrong, so time runs on from the server's. It ticks on the whole second and rests while the page is hidden.
function useNow(start, every = 6e4) {
  const [now, set] = useState(start);
  useEffect(() => {
    const gap = start - Date.now(); let t;
    const tick = () => { clearTimeout(t); const n = Date.now() + gap; set(n); if (!document.hidden) t = setTimeout(tick, every - n % every + 5); };
    tick(); document.addEventListener('visibilitychange', tick); return () => { clearTimeout(t); document.removeEventListener('visibilitychange', tick); };
  }, [start, every]);
  return now;
}
const names = a => a.length < 2 ? a[0] : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`;
const dayOf = ms => Math.floor((ms + 36e5) / 864e5); // Lagos is one hour ahead all year
function Today({ next, start }) {
  const now = useNow(start), n = next.find(x => x.end > now); if (!n) return null;
  const gap = dayOf(n.at) - dayOf(now);
  return <a className="c3 gy" href="#training"><div className="ic"><Ico n="ca" /></div><div><b>{n.at <= now ? t('training.now') : gap === 0 ? 'Training today' : gap === 1 ? 'Training tomorrow' : `Next training, ${gap < 7 ? n.date.split(' ')[0] : n.date.split(' ').slice(1).join(' ')}`}</b><br />{names(n.titles)}, {n.time}</div></a>;
}
// Only a digit that changes moves: the old one drifts up and fades while the next one rises in behind it.
function Digit({ v }) {
  const [[now, old], set] = useState([v, null]); if (now !== v) set([v, now]);
  return <i><u key={'n' + now} className={old === null ? undefined : 'dg-in'}>{now}</u>{old !== null && <u key={'o' + old} className="dg-out">{old}</u>}</i>;
}
const digits = s => [...s].map((c, i) => <Digit key={s.length - i} v={c} />);
export function NextTraining({ next, start }) {
  const now = useNow(start, 1000), n = next.find(x => x.end > now); if (!n) return null;
  const left = Math.max(0, Math.ceil((n.at - now) / 1000)), parts = [[Math.floor(left / 86400), 'day'], [Math.floor(left / 3600) % 24, 'hour'], [Math.floor(left / 60) % 60, 'min'], [left % 60, 'sec']];
  return <div className="nx"><div><span className="nx-l">{n.at <= now ? t('training.now') : t('training.next')}</span><h3>{n.date}</h3><div className="mut">{names(n.titles)}, {n.time}{n.place && `, ${n.place}`}</div></div>
    {n.at > now && <div className="nx-c" role="timer" aria-label={`Starts in ${parts.slice(0, 3).map(([v, u]) => `${v} ${u}${v === 1 ? '' : 's'}`).join(', ')}`}>{parts.map(([v, u]) => <span key={u} aria-hidden="true"><b>{digits(u === 'sec' ? String(v).padStart(2, '0') : String(v))}</b>{u}{v === 1 ? '' : 's'}</span>)}</div>}</div>;
}
const Hero = ({ d, open }) => <div className="hero"><div className="halo" /><Ribbon /><Trail /><div className="plw"><img className="pl" src="/people/hero-cut.webp" alt="" width="760" height="1069" fetchPriority="high" /></div>
  <div className="w"><div className="txt"><h1>{t('home.title')}</h1><p>{t('home.text')}</p><div className="bt"><a className="btn run" href="/join">{t('home.join')}</a><a className="btn o" href="/fixtures">{t('home.see')}</a></div></div>
    <MatchCard list={d.fixtures.slice(0, 5)} open={open} /><Results list={d.results} /><Today next={d.next} start={d.now} /></div></div>;

export const Fixture = ({ m, open }) => <div className="fr" data-m={m.id}><div className="dd"><b>{m.day}</b>{m.mon}</div><div className="cs"><Logo /><Crest k={m.crest} /></div><div><h3>{m.title}</h3><div className="mut"><b className="tm-s">{m.time}</b><span>{m.venue}</span><span className={`lu${m.lineup.length ? '' : ' off'}`}><Ico n={m.lineup.length ? 'kit' : 'ba'} />{m.lineup.length ? t('fixtures.see') : t('fixtures.wait')}</span></div></div><div className="tm">{m.time}</div><button type="button" className="hit" aria-label={`${m.lineup.length ? 'See line-up' : 'Match details'}, ${m.title}, ${m.long}, ${m.time}`} onClick={() => open(m)} /></div>;
export const TeamTabs = ({ teams, team, pick }) => <div className="tabs" role="group" aria-label="Choose a team">{[{ slug: '', name: 'All' }, ...teams].map(t => <button type="button" key={t.slug} aria-pressed={team === t.slug} className={team === t.slug ? 'on' : ''} onClick={() => pick(t.slug)}>{t.name}</button>)}</div>;
function Fixtures({ d, open }) {
  const [team, pick] = useState(''), list = d.fixtures.filter(m => !team || m.team === team).slice(0, 4);
  return <div className="pn g" id="fixtures"><div className="hd"><h2>{t('home.fix')}</h2><TeamTabs teams={d.teams.filter(t => d.fixtures.some(m => m.team === t.slug))} team={team} pick={pick} /></div>
    <div className="fx">{list.map(m => <Fixture key={m.id} m={m} open={open} />)}
      {!list.length && <p className="mut">{t('home.nofix')}</p>}</div><a className="btn o wide" href="/fixtures">{t('home.fixall')}</a></div>;
}
// Teams that train at the same time on the same field share one line.
const together = l => { const out = []; for (const { title, ...s } of l) { const k = JSON.stringify(s), x = out.find(o => o.k === k); if (x) x.titles.push(title); else out.push({ ...s, k, titles: [title] }); } return out; };
function Training({ week, next, start }) {
  const [i, set] = useState(week.findIndex(d => d.today)), d = week[i];
  return <div className="pn g" id="training"><div className="hd"><h2>{t('home.tr')}</h2></div><NextTraining next={next} start={start} /><div className="days">{week.map((x, k) => <button type="button" key={x.label} className={k === i ? 'on' : ''} aria-pressed={k === i} aria-label={`${x.long} ${x.day}`} onClick={() => set(k)}>{x.label}<b>{x.day}</b></button>)}</div>
    <div className="day-in" key={i}>{together(d.sessions).map(s => <div className="ss" key={s.titles[0] + s.time}><div className="ic"><Ico n={s.titles[0] === 'Goalkeepers' && s.titles.length === 1 ? 'tar' : 'ba'} /></div><div><h3>{names(s.titles)}</h3><div className="mut">{s.place}</div></div>{s.off ? <div><b>Cancelled</b><div className="mut">{s.off}</div></div> : <div><b>{s.time}</b><div className="mut">{s.length}</div></div>}</div>)}
      {!d.sessions.length && <div className="ss"><div className="ic"><Ico n="ca" /></div><div><h3>{t('home.rest')}</h3><div className="mut">{t('home.restl', { day: d.long })}</div></div></div>}</div>
    <a className="btn o wide" href="/training">{t('home.trall')}</a></div>;
}
export const Tiles = ({ teams, on, form }) => <div className="tms">{teams.map(t => <a className={`t t-${t.slug}${own(t.image, ' t-own')}${on === t.slug ? ' h' : on ? ' dim' : ''}`} key={t.slug} href={`/teams/${t.slug}${form ? '#form' : ''}`}><div className="im"><img src={t.image} alt="" loading="lazy" /></div><div className={`lb ${on === t.slug ? 'gy' : 'g'}`}><div><h3>{t.name}</h3>{t.ages}</div><Arrow /></div></a>)}</div>;
const Teams = ({ teams }) => <section id="teams" className="slab coal find-t"><Pitch c="p-teams" /><div className="w"><div className="hd col"><div><h2>{t('home.teams')}</h2><p className="mut">{t('home.teamst')}</p></div><a className="btn o s" href="/join">{t('home.teamsb')}</a></div>
  <Tiles teams={teams} /></div></section>;
function Sempres({ m, open }) {
  return <section id="sempres" className="slab kit elx"><Run c="r-sempres" /><div className="cut"><img src="/people/sempres-ball-cut.webp" alt="" loading="lazy" /></div><div className="w"><div className="tx"><h2>{t('home.sem').split(/ (?=\S+$)/).map((x, i, a) => i === a.length - 1 && i ? <em key={i}>{x}</em> : `${x} `)}</h2><p>{t('home.semt')}</p><a className="btn k" href="/teams/sempres">{t('home.semb')}</a></div>
    {m && <div className="f gw"><div className="cs"><Logo on="dark" /><Versus small /><Crest k={m.crest} /></div><b>{t('home.semn')}</b><div className="big">{m.name} v {m.club.replace(/ FC$/, '')}</div><span className="mut">{m.long}, {m.time}</span><button type="button" className="hit" aria-label={`Match details, ${m.title}`} onClick={() => open(m)} /></div>}</div></section>;
}
export function NewsBlock({ list }) {
  const [i, go, box] = useTurn(list.length, 7000), n = list[i]; if (!n) return null;
  const rest = Array.from({ length: Math.min(4, list.length - 1) }, (_, k) => list[(i + k + 1) % list.length]);
  return <div className="ng" ref={box}>
    <div className="ld1"><Pitch c="p-lead" /><div className="ld-in" key={n.slug}>{n.score && <div className="sc" aria-hidden="true">{n.score}</div>}<div className={`cl2${n.score ? '' : ' one'}`}><img src={n.cutout || n.image} className={n.cutout ? undefined : 'full'} alt="" loading="lazy" /></div><div className="bo"><span className="tg">{n.tag}</span><h3>{n.title}</h3><p>{n.intro}</p><a className="btn" href={n.href}>{n.tag === 'Match report' ? t('home.report') : t('home.story')}</a></div></div><Pips n={list.length} at={i} go={go} label="Story" /></div>
    <div className="st">{rest.map((s, k) => <div className={`sr${k ? '' : ' h'}`} key={k}><div className="sr-in" key={s.slug}><img className={s.auto ? "cutp" : undefined} src={s.image} alt="" loading="lazy" /><div><span className="tg">{s.tag}</span><span className="mut">{s.published}</span><h3>{s.title}</h3><p className="ex">{s.intro}</p></div></div><a className="hit" href={s.href} aria-label={s.title} /></div>)}</div></div>;
}
const News = ({ list }) => list.length > 0 && <section id="news" className="slab lite"><Run c="r-news" /><div className="w"><div className="hd"><h2>{t('home.news')}</h2><a className="btn o s" href="/news">{t('home.newsall')}</a></div><NewsBlock list={list} /></div></section>;
// The middle clip plays its first five seconds while a line runs round its edge, then the next moves in.
const SPOT = ['c0', 'b1', 'b2', 'a2', 'a1'], TURN = 5000;
export function Watch({ list, more = true }) {
  const yt = useSite().youtube, [i, set] = useState(0), [near, setNear] = useState(false), [run, setRun] = useState(false), [at, setAt] = useState(null), play = at !== null, box = useRef(null), vids = useRef([]), last = useRef(0);
  const n = list.length, step = d => set(x => (x + d + n) % n);
  useEffect(() => { if (!box.current) return; const a = new IntersectionObserver(e => e[0].isIntersecting && setNear(true), { rootMargin: '600px' }), b = new IntersectionObserver(e => setRun(e[0].isIntersecting && !calm()), { threshold: .35 }); a.observe(box.current); b.observe(box.current); return () => { a.disconnect(); b.disconnect(); }; }, []);
  useEffect(() => { vids.current.forEach((v, k) => { if (!v) return; if (k === i && run && !play && near) { if (last.current !== i || v.currentTime > 5) v.currentTime = 0; v.play().catch(() => {}); } else v.pause(); }); last.current = i; }, [i, run, play, near]);
  if (!n) return null;
  return <section id="watch" className="slab coal"><Pitch c="p-watch" /><div className="w"><div className="hd"><h2>{t('home.watch')}</h2>{more && n > 1 && <a className="btn o s" href="/videos">{t('home.watchall')}</a>}{yt && <a className="btn o s yt" href={yt} rel="noopener"><svg viewBox="0 0 28 20" aria-hidden="true"><rect width="28" height="20" rx="5.5" fill="#fff" /><path d="M11.2 5.700v8.600l7.400-4.300z" fill="#D90B0B" /></svg>{t('home.yt')}</a>}</div>
    <div className="fan" ref={box} role="group" aria-label="JOFA videos">{list.map((c, k) => { const p = (k - i + n) % n, mid = !p, spot = n === 5 ? SPOT[p] : p === 0 ? 'c0' : p === 1 ? 'b1' : p === n - 1 ? 'a1' : p < n / 2 ? 'b2' : 'a2';
      return <div className={`fc1 ${spot}`} key={c.id}><img src={c.cover} alt="" loading="lazy" />{near && c.file && <video ref={v => { vids.current[k] = v; }} src={c.file} muted playsInline preload={mid || p === 1 ? 'auto' : 'none'} aria-hidden="true" tabIndex="-1" className={mid && run ? 'on' : ''} />}
        {mid && <svg className="rg" viewBox="0 0 316 540" preserveAspectRatio="none" aria-hidden="true"><rect x="4" y="4" width="308" height="532" rx="31" /><rect key={i} className={`rg-run${run && !play ? '' : ' wait'}`} x="4" y="4" width="308" height="532" rx="31" pathLength="100" onAnimationEnd={() => step(1)} /></svg>}
        <div className="pb"><svg width="24" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5l12 7.5-12 7.5z" /></svg></div><h3>{c.title}</h3><button type="button" className="hit" aria-label={mid ? `Play ${c.title}` : `Show ${c.title}`} onClick={() => mid ? setAt(k) : set(k)} /></div>; })}</div></div>
    <Reels list={list} at={at} close={() => setAt(null)} /></section>;
}
// Columns drift up and down, and the bright frame moves from photo to photo.
function Photos({ list }) {
  const [i, , box] = useTurn(5, 3200), cols = Array.from({ length: 5 }, (_, c) => Array.from({ length: 4 }, (_, r) => list[(c * 3 + r) % list.length])); if (!list.length) return null;
  return <section id="photos" className="slab lite"><div className="w"><div className="hd"><h2>{t('home.photos')}</h2><a className="btn o s" href="/photos">{t('home.photosall')}</a></div><a className="wall" ref={box} href="/photos" aria-label="Open the photo gallery">{cols.map((c, k) => <div key={k}>{c.map((p, r) => <img key={r} className={`${p.wide ? 'w1' : ''}${r === 1 && k === [1, 0, 2, 3, 4][i] ? ' z' : ''}`} src={p.file} alt="" loading="lazy" />)}</div>)}</a></div></section>;
}
export const EventCard = ({ e, pic }) => <div className={`g ev${e.state === 'Postponed' ? ' off' : ''}`} data-e={e.id} id={`event-${e.id}`}><div className="dd">{e.state === 'Postponed' ? <Ico n="ca" /> : <><b>{e.day}</b>{e.mon}</>}</div><div className="ev-t"><span className="tg">{e.kind}</span>{e.state && <span className="tg stt">{e.state}</span>}<h3>{e.title}</h3><p className="mut">{e.state === 'Postponed' ? `It was planned for ${e.long}. The new date shows here first.` : `${e.long}${e.time && `, ${e.time}`}`}{e.ages && <><br />{e.ages}</>}</p>{e.about && <p>{e.about}</p>}{pic && e.image && <img className="ev-i" src={e.image} alt={`Flyer for ${e.title}`} loading="lazy" />}{pic && e.pics.length > 0 && <div className="ev-p">{e.pics.map(s => <img key={s} src={s} alt="" loading="lazy" />)}</div>}<a className="dir" href={maps(e.place)} rel="noopener"><Ico n="pin" />{e.place}</a></div></div>;
const Soon = ({ list }) => list.length > 0 && <section id="events" className="slab coal"><div className="w"><div className="hd"><h2>{t('home.ev')}</h2><a className="btn o s" href="/events">{t('home.evall')}</a></div><div className={`evs${list.length > 1 ? ' two2' : ''}`}>{list.map(e => <EventCard key={e.id} e={e} />)}</div></div></section>;
export const Join = ({ teams }) => <section id="join" className="js"><div className="w"><div className="jn"><Pitch c="p-join" /><div className="tx"><h2>{t('home.jn')}</h2><p>{t('home.jnt')}</p><a className="btn k" href="/join">{t('home.jnb')}</a></div><div className="cl2"><img src="/people/group.webp" alt="" loading="lazy" /></div><div className="f gw"><b>{t('home.jnc')}</b>{teams.map(t => <a className="pk" key={t.slug} href={`/teams/${t.slug}#form`}>{t.name}<span>{t.ages}</span></a>)}</div></div></div></section>;

// Opens WhatsApp once the academy has added its number; until then, the contact page.
function Fab() { const n = useSite().whatsapp.replace(/\D/g, ''); return <a className="fab gy" href={n ? 'https://wa.me/' + n : '/contact'} rel="noopener" aria-label={n ? 'Message JOFA on WhatsApp' : 'Contact JOFA'}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"><path d="M4 20l1.3-4A8.500 8.500 0 1 1 8.500 19z" /></svg></a>; }
// Right after the first screen, so partners are seen early without crowding the top.
function Backers() { return useSite().partners?.length > 0 && <section className="pst" aria-label={t('home.par')}><div className="w"><h2>{t('home.par')}</h2><Partners /></div></section>; }
export function Home({ data: d }) {
  const next = d.fixtures.find(x => x.lineup.length);
  return <Shell teams={d.teams} at="/">{open => <>
    <Hero d={d} open={open} /><Backers /><section className="slab lite fxs"><Pitch c="p-fix" /><div className="w ben"><Fixtures d={d} open={open} /><Training week={d.week} next={d.next} start={d.now} /></div></section>
    {next && <LineUp m={next} id="home" home />}<Soon list={d.events} /><Teams teams={d.teams} /><Sempres m={d.fixtures.find(x => x.team === 'sempres')} open={open} /><News list={d.news} /><Watch list={d.clips} /><Photos list={d.photos} /><Join teams={d.teams} />
    <Fab /></>}</Shell>;
}
export const Plain = ({ view }) => <Shell teams={view.data.teams}><div className="soon"><Trail /><div className="w"><h1>{t('missing.title')}</h1><p>{t('missing.text')}</p><a className="btn" href="/">{t('missing.btn')}</a></div></div></Shell>;
