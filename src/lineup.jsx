// The starting eleven on a pitch seen from above at an angle, with JOFA shirts from behind.
import { useState } from 'react';
import { css, Logo } from './tools.jsx';
import { Crest, Ico, Arrow } from './icons.jsx';
import { Versus } from './art.jsx';
import { ShareBtn, matchShare } from './share.jsx';
import { numberOn } from '../lib/shirts.js';
import { usePlayer } from './pcard.jsx';
// The pitch wears the kit colours. The downloaded image uses the same ones.
export const TURF = { side: ['#B4EC00', '#7FA800'], base: '#18214C', strip: ['#26346F', '#1F2B5F'] };
const { cos, sin, PI } = Math;
export function build({ yaw, el, w, h, S, D, cx, cy, sz }, men) {
  const ya = yaw * PI / 180, e = el * PI / 180;
  const P = ([u, v, z = 0]) => { const x = u - 34, y = v - 52.5, X = x * cos(ya) + y * sin(ya), Y = y * cos(ya) - x * sin(ya), k = S * D / (D + Y * cos(e) - z * sin(e)); return [cx + X * k, cy - (Y * sin(e) + z * cos(e)) * k, k]; };
  const pts = q => q.map(p => P(p).slice(0, 2).map(n => n.toFixed(1)).join()).join(' ');
  const c = [[-4, -4], [72, -4], [72, 109], [-4, 109]];
  const marks = [[[0, 0], [68, 0], [68, 105], [0, 105], [0, 0]], [[0, 52.5], [68, 52.5]]];
  for (const [g, m] of [[0, 1], [105, -1]]) marks.push([[13.8, g], [13.8, g + m * 16.5], [54.2, g + m * 16.5], [54.2, g]], [[24.8, g], [24.8, g + m * 5.5], [43.2, g + m * 5.5], [43.2, g]], Array.from({ length: 13 }, (_, i) => [34 + 9.15 * cos((i + 4) / 20 * PI), g + m * (11 + 9.15 * sin((i + 4) / 20 * PI))]));
  marks.push(Array.from({ length: 49 }, (_, i) => [34 + 9.15 * cos(i / 24 * PI), 52.5 + 9.15 * sin(i / 24 * PI)]));
  const goals = [[105, 1], [0, -1]].map(([g, m]) => { const A = 29.5, B = 38.5, T = 5.4, b = g + m * 4, x = i => A + (B - A) * i / 8; return { net: [...Array.from({ length: 9 }, (_, i) => [[x(i), g, T], [x(i), b, T * .55], [x(i), b]]), ...Array.from({ length: 4 }, (_, i) => [[A, b, T * .55 * i / 3], [B, b, T * .55 * i / 3]])].map(pts), post: pts([[A, g], [A, g, T], [B, g, T], [B, g]]) }; });
  return {
    glow: pts(c.map(p => [...p, -9])), sides: c.map((a, i) => { const b = c[(i + 1) % 4]; return pts([a, b, [...b, -4.5], [...a, -4.5]]); }), base: pts(c),
    strips: Array.from({ length: 10 }, (_, i) => pts([[0, i * 10.5], [68, i * 10.5], [68, i * 10.5 + 10.5], [0, i * 10.5 + 10.5]])), light: pts([[0, 0], [68, 0], [68, 105], [0, 105]]), marks: marks.map(pts), goals,
    men: men.map(p => { const [x, y, k] = P([68 * p.x / 100, 1.5 + (95 - p.y) * 1.27]); return { ...p, X: x, Y: y, W: sz * k / S }; }).sort((a, b) => a.Y - b.Y),
  };
}
export const Star = () => <svg className="cap" viewBox="0 0 24 24" role="img" aria-label="Captain"><path d="M12 2.500l2.900 6.100 6.700.9-4.900 4.600 1.200 6.600-5.900-3.200-5.900 3.200 1.200-6.600-4.900-4.600 6.700-.9z" /></svg>;
// The people on the bench and the coach for this match, in a bar under the pitch or a sheet over it.
const Bench = ({ m, show, children }) => <div className="lu-bn" role="group" aria-label="Substitutes and coach">{children}{m.coach && <p className="lu-co"><Ico n="whi" /><span>Coach for this match<b>{m.coach}</b></span></p>}{m.subs.length > 0 && <div className="lu-su"><b>Substitutes</b><ul>{m.subs.map((p, i) => <li key={i}><img src={`/img/j-${p.shirt}.webp`} alt={numberOn(p.shirt) ? `Number ${numberOn(p.shirt)}` : ''} width="400" height="440" loading="lazy" />{p.name}{p.card && <button type="button" className="hit" aria-label={`${p.name}’s card`} onClick={() => show(p.card)} />}</li>)}</ul></div>}</div>;
const VIEW = { dk: { yaw: 37, el: 47, w: 1000, h: 760, S: 6.9, D: 175, cx: 500, cy: 390, sz: 97 }, mb: { yaw: 24, el: 48, w: 400, h: 560, S: 4.5, D: 190, cx: 196, cy: 300, sz: 64 } };
function Scene({ kind, men, id, show }) {
  const v = VIEW[kind], s = build(v, men), g = `pg-${id}-${kind}`;
  return <div className={`sc3 ${kind}`}><svg viewBox={`0 0 ${v.w} ${v.h}`} aria-hidden="true">
    <defs><radialGradient id={g} cx=".5" cy=".55" r=".6"><stop stopColor="#8FA2FF" stopOpacity=".34" /><stop offset="1" stopColor="#8FA2FF" stopOpacity="0" /></radialGradient></defs>
    <polygon className="lu-glow" points={s.glow} />{s.sides.map((p, i) => <polygon key={i} points={p} fill={TURF.side[i % 2]} />)}<polygon points={s.base} fill={TURF.base} />
    {s.strips.map((p, i) => <polygon key={i} points={p} fill={TURF.strip[i % 2]} />)}<polygon points={s.light} fill={`url(#${g})`} />
    <g className="lu-marks">{s.marks.map((p, i) => <polyline key={i} points={p} />)}</g>
    {s.goals.map((q, i) => <g key={i}><g className="lu-net">{q.net.map((p, j) => <polyline key={j} points={p} />)}</g><polyline className="lu-post" points={q.post} /></g>)}
    {s.men.map((p, i) => <ellipse key={i} className="lu-shade" cx={p.X + p.W * .1} cy={p.Y} rx={p.W * .42} ry={p.W * .15} />)}
  </svg>{s.men.map((p, i) => { const Man = p.card ? 'button' : 'div'; return <Man className="jp" key={i} {...(p.card ? { type: 'button', onClick: () => show(p.card) } : {})} ref={css({ left: p.X / v.w * 100 + '%', top: p.Y / v.h * 100 + '%', width: p.W / v.w * 100 + '%', '--i': i })}><img src={`/img/j-${p.shirt}.webp`} alt={numberOn(p.shirt) ? `Number ${numberOn(p.shirt)}` : ''} width="400" height="440" />{p.pic && <img className="jp-f" src={p.pic} alt="" />}{p.name && <b className={p.captain ? "cp" : undefined}>{p.captain && <Star />}{p.name}</b>}</Man>; })}</div>;
}
export function LineUp({ m, id, home, benchOpen = false }) {
  const on = m.lineup.length > 0, more = on && (m.subs?.length > 0 || !!m.coach), [bench, setBench] = useState(benchOpen), [show, card] = usePlayer();
  return <><section className={`stage${home ? ' home-lu' : ''}${on ? '' : ' none'}`} aria-label={`Line-up, ${m.title}`}>
    <div className="beam b1" /><div className="beam b2" /><div className="beam b3" />
    <div className="w"><img className="big1" src={m.face} alt="" loading="lazy" />
      {on && <><Scene kind="dk" men={m.lineup} id={id} show={show} /><Scene kind="mb" men={m.lineup} id={id} show={show} /></>}
      <div className="ttl">{!home && <div className="cs"><Logo on="light" /><Versus small /><Crest k={m.crest} /></div>}
        <h2>{home ? home === 'match' ? 'The line-up' : m.score ? 'Last starting eleven' : `Next line-up${home === 'team' ? '' : ': ' + m.name}` : m.title.replaceAll('JOFA ', '')}</h2><p className="mut">{home ? `Against ${m.club}, ${m.score ? m.date : m.long}` : m.score ? `${m.score}, ${m.date}` : `${m.long}, ${m.time}`}</p>{!home && <p className="mut">{m.venue}</p>}{!home && id === 'pop' && <a className="lu-more" href={`/matches/${m.slug}`}>Match page<Arrow /></a>}
        {!on && (m.score ? <p className="lu-wait g">No line-up for this match</p> : <div className="lu-wait g go"><Ico n="ba" /><p>Line-up loading</p><i className="ldb" /></div>)}</div>
      {!home && !benchOpen && more && bench && <Bench m={m} show={show}><button type="button" className="lu-x" aria-label="Close substitutes" onClick={() => setBench(false)}><Ico n="x" /></button></Bench>}
      {!home && <div className="lu-sh">{more && <button type="button" className="btn o s" aria-expanded={bench} onClick={() => setBench(!bench)}><Ico n="ppl" />{m.subs.length ? 'Subs' : 'Coach'}</button>}{m.lineup.length === 11 && <ShareBtn {...matchShare(m)} lineup icon="dl" label="Line-up picture" cls="btn s" />}<ShareBtn {...matchShare(m)} label="Share match" cls="btn o s" /></div>}
    </div></section>{(home || benchOpen) && more && <div className={benchOpen ? undefined : `bn-${home}`}><Bench m={m} show={show} /></div>}{card}</>;
}
