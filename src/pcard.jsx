// A player's card: their shirt from the front, with their face behind it when it may show, their stronger foot and the coach's scores out of 30. It comes in three looks, and a different one each time.
import { useState } from 'react';
import { Dialog, Logo } from './tools.jsx';
import { Ico } from './icons.jsx';
const LOOKS = ['fl', 'ts', 'nk']; let last = -1; // floodlights, team sheet, new kit
const facts = p => [['Number', p.number], ['Position', p.position === 'Player' ? '' : p.position], ['Foot', p.foot]].filter(f => f[1]);
const SCORES = [['tech', 'Technique'], ['phys', 'Physicality'], ['ment', 'Mentality']];
// The head and the shirt are two pictures of the same size, so they always line up. With no face to show, there is a drawn head.
export const Front = ({ front, face }) => { const [up, set] = useState(false), see = el => { if (el?.complete && el.naturalWidth) set(true); }; return <div className={`plk-s${up ? ' up' : ''}`}><img src={face || '/img/f-d.webp'} alt="" /><img ref={see} onLoad={() => set(true)} src={`/img/f-${front}.webp`} alt="" width="640" height="624" /></div>; };
export const PlayerCard = ({ p, look, onClose }) => { const l = facts(p), n = p.name.length, s = SCORES.filter(([k]) => p[k] !== undefined); return <div className={`plk plk-${look}${s.length ? ' tall' : ''}`}>
  <i className="plk-b" aria-hidden="true">{look !== 'nk' && p.number}</i><Logo on="light" alt="" /><Front front={p.front} face={p.face} />
  <div className={`plk-f${n > 17 ? ' xl' : n > 11 ? ' lg1' : ''}`}><h2>{p.name}</h2><p><span>JOFA {p.team}{p.captain && ', captain'}</span>{p.href && <a href={p.href}>Full profile</a>}</p>{l.length > 0 && <dl>{l.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
    {s.length > 0 && <><h3>Details</h3><dl className="plk-d">{s.map(([k, n]) => <div key={k}><dt>{n}</dt><dd>{p[k]}<small><i aria-hidden="true">/</i><span className="vh"> out of </span>30</small><i className="plk-m" aria-hidden="true" style={{ '--n': p[k] / 30 }} /></dd></div>)}</dl></>}</div>
  {onClose && <button type="button" className="plk-x" aria-label="Close" onClick={onClose}><Ico n="x" /></button>}</div>; };
// Gives a page the action that opens a card, and the card itself to put at its end.
export function usePlayer() {
  const [p, setP] = useState(null), [on, setOn] = useState(false), [look, setLook] = useState(0);
  const open = card => { last = last < 0 ? Math.floor(Math.random() * 3) : (last + 1 + Math.floor(Math.random() * 2)) % 3; setLook(last); setP(card); setOn(true); };
  return [open, <Dialog key="plk" open={on} onClose={() => setOn(false)} className="s-plk" label={p ? `${p.name}, player card` : 'Player card'}>{p && <div className="plkw" data-back="1"><PlayerCard p={p} look={LOOKS[look]} onClose={() => setOn(false)} /></div>}</Dialog>];
}
