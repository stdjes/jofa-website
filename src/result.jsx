// A match that has been played: the score, who scored, and the story of the game. It never shows a line-up.
import { Crest, Ico, Arrow } from './icons.jsx';
import { Logo } from './tools.jsx';
import { ShareBtn, matchShare } from './share.jsx';
export const goalList = list => list.map(g => g.n > 1 ? `${g.name} (${g.n})` : g.name).join(', ');
export const paras = s => s.split(/\n{2,}/).filter(Boolean).map((p, i) => <p key={i}>{p}</p>);
export const Told = ({ m }) => <>{m.goals.length > 0 && <div className="tld"><h3>JOFA goals</h3><ul>{m.goals.map(g => <li key={g.name}><Ico n="ba" />{g.name}{g.n > 1 && <b>{g.n} goals</b>}</li>)}</ul></div>}{m.best && <div className="tld"><h3>Player of the match</h3><ul><li><Ico n="sta" />{m.best}</li></ul></div>}</>;
export function Result({ m }) {
  return <section className="stage rz" aria-label={`Result, ${m.title}`}><div className="beam b1" /><div className="beam b2" /><div className="beam b3" />
    <div className="rz-in"><img className="rz-p" src={m.face} alt="" loading="lazy" /><div className="rz-t"><span className="tg">Full time</span>
      <div className="rz-s"><div><Logo on="light" /><b>{m.name}</b></div><strong>{m.score}</strong><div><Crest k={m.crest} /><b>{m.club}</b></div></div><p className="mut">{m.date}{m.venue && `, ${m.venue}`}</p>
      <div className="rz-g"><Told m={m} /></div>{m.summary ? <div className="rz-w">{paras(m.summary)}</div> : !m.goals.length && !m.best && <p className="rz-w mut">The match summary shows here once the coach adds it.</p>}{m.extra && <div className="rz-w">{paras(m.extra)}</div>}
      <div className="bt"><ShareBtn {...matchShare(m)} label="Share result" /><a className="btn o" href={`/matches/${m.slug}`}>Match page<Arrow /></a></div></div></div></section>;
}
