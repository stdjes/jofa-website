// Statistics: the club's own records, counted. Owners and admins only.
import { useEffect, useState } from 'react';
import { css } from '../tools.jsx';
import { call, useApp, Ico, Btn, Top, Wait, day, clock } from './kit.jsx';
const FORM = { contact: 'Contact', partner: 'Partner', volunteer: 'Volunteer' }, formOf = (k, teams) => FORM[k] || teams.find(t => t[0] === k)?.[1] || k, HOW = { won: ['W', 'Won'], drawn: ['D', 'Drew'], lost: ['L', 'Lost'] };
export const month = (k, long) => new Intl.DateTimeFormat('en-GB', { month: long ? 'long' : 'short', year: long ? 'numeric' : undefined, timeZone: 'UTC' }).format(new Date(k + '-15T12:00:00Z')), some = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
export const Empty = ({ children }) => <p className="mut st-0">{children}</p>;
export const Card = ({ title, sub, wide, children }) => <section className={`pn st-c${wide ? ' wide' : ''}`}><h2>{title}</h2>{sub && <p className="mut">{sub}</p>}{children}</section>;
// The same numbers as words, for anyone who would rather read than look at a chart.
export const Numbers = ({ head, rows }) => <details className="st-t"><summary>See the numbers</summary><table><thead><tr>{head.map(h => <th key={h} scope="col">{h}</th>)}</tr></thead><tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => j ? <td key={j}>{c}</td> : <th key={j} scope="row">{c}</th>)}</tr>)}</tbody></table></details>;
export const Bars = ({ rows, to, of, unit = '' }) => { const top = of || Math.max(1, ...rows.map(r => r.n)); return <ul className="st-b">{rows.map(r => <li key={r.id || r.name}><span>{to && r.id ? <a href={`#${to}/${r.id}`}>{r.name}</a> : r.name}</span><i><b ref={css({ '--w': r.n / top })} /></i><strong>{r.n}{unit}</strong></li>)}</ul>; };
export function Ring({ part, children }) {
  const r = 52, c = 2 * Math.PI * r;
  return <div className="st-r"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r={r} /><circle className="on" cx="60" cy="60" r={r} pathLength={c} strokeDasharray={`${c * part} ${c}`} strokeOpacity={part ? 1 : 0} /></svg><div>{children}</div></div>;
}
// Columns that say what they are when touched, pointed at or reached with the Tab key.
const sum = x => x.parts.reduce((a, p) => a + p[1], 0);
export const Columns = ({ list, label }) => { const top = Math.max(1, ...list.map(sum)); return <div className="st-g" role="group" aria-label={label}>{list.map((x, i) => <button type="button" key={x.k} className={i >= list.length / 2 ? 'rt' : ''} aria-label={x.say}><span className="st-s">{sum(x) === top && list.findIndex(y => sum(y) === top) === i && <small>{top}</small>}{x.parts.filter(p => p[1]).map(p => <i key={p[0]} className={p[0]} ref={css({ '--h': p[1] / top })} />)}</span><em>{x.name}</em><span className="st-p" aria-hidden="true">{x.say}</span></button>)}</div>; };

export function Stats() {
  const app = useApp(), [team, setTeam] = useState(''), [year, setYear] = useState(''), [d, set] = useState(null), [busy, setBusy] = useState(true);
  useEffect(() => { let live = true; setBusy(true); call('stats', { team, year }).then(x => { if (live) { set(x); setBusy(false); } }, e => { if (live) { app.fail(e); setBusy(false); } }); return () => { live = false; }; }, [team, year]);
  if (!d) return <><Top title="Statistics" sub="Your players, matches, training and forms in numbers." /><Wait /></>;
  const rate = d.played ? Math.round(d.won / d.played * 100) : 0, who = team ? d.teams.find(t => t[0] === team)[1] : 'All teams', games = d.byMonth.some(m => m.won + m.drawn + m.lost), todo = [['number', 'have no shirt number'], ['position', 'have no position'], ['photo', 'have no picture']].filter(([k]) => d.todo[k]);
  const tiles = [['players', 'p', d.players, d.players === 1 ? 'Player' : 'Players', 'players'], ['matches', 'm', d.played, 'Matches played', 'matches'], ['news', 'v', d.won, 'Matches won', 'matches'], ['training', 't', d.ahead, 'Upcoming matches', 'matches'], ['lineups', 'ball', d.scored, 'Goals scored', 'matches'], ['forms', 'f', d.formsAll, 'Forms received', 'forms']];
  return <><Top title="Statistics" sub="Your players, matches, training and forms in numbers." />
    <div className="st-f"><div className="f"><label htmlFor="st-team">Team</label><select id="st-team" className="in" value={team} onChange={e => setTeam(e.target.value)}><option value="">All teams</option>{d.teams.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></div><div className="f"><label htmlFor="st-year">When</label><select id="st-year" className="in" value={year} onChange={e => setYear(e.target.value)}><option value="">All time</option>{d.years.map(y => <option key={y}>{y}</option>)}</select></div></div>
    <div className={`st${busy ? ' busy' : ''}`} aria-busy={busy}>
      <section className="st-h" aria-label="Results"><Ring part={rate / 100}><b>{d.played ? `${rate}%` : '–'}</b><span>won</span></Ring><div className="st-w"><h2>{who}{year && `, ${year}`}</h2><p>{d.played ? <>{some(d.won, 'win')}, {some(d.drawn, 'draw')} and {d.lost} {d.lost === 1 ? 'loss' : 'losses'} from {d.played === 1 ? '1 match' : `${d.played} matches`}.</> : 'No scores have been added yet.'}</p>{d.form.length > 0 && <div className="st-l"><span>Latest results</span><ol>{d.form.map((f, i) => <li key={i} className={f.how} title={f.what}><span aria-hidden="true">{HOW[f.how][0]}</span><span className="vh">{HOW[f.how][1]}: {f.what}</span></li>)}</ol></div>}</div>
        <dl><div><dt>Goals scored</dt><dd>{d.scored}</dd></div><div><dt>Goals let in</dt><dd>{d.against}</dd></div><div><dt>Clean sheets</dt><dd>{d.clean}</dd></div></dl></section>
      <div className="st-k">{tiles.map(([k, icon, n, name, to]) => <a key={name} className={`q-${k}`} href={'#' + to}><i><Ico n={icon} /></i><b>{n}</b><span>{name}</span></a>)}</div>
      {d.next && <a className="pn st-n" href={`#lineups/${d.next.id}`}><Ico n="t" /><span><b>Next match: {d.next.what}</b><span className="mut">{day(d.next.at)}, {clock(d.next.at.slice(11, 16))}</span></span><Ico n="go" /></a>}
      <div className="st-2">
        <Card wide title="Matches by month" sub={year ? `January to December ${year}` : 'The last 12 months'}>{games ? <><ul className="st-key"><li className="won">Won</li><li className="drawn">Drawn</li><li className="lost">Lost</li></ul><Columns label="Matches by month" list={d.byMonth.map(m => ({ k: m.k, name: month(m.k), say: `${month(m.k, 1)}: ${m.won} won, ${m.drawn} drawn, ${m.lost} lost`, parts: [['lost', m.lost], ['drawn', m.drawn], ['won', m.won]] }))} /><Numbers head={['Month', 'Won', 'Drawn', 'Lost']} rows={d.byMonth.map(m => [month(m.k, 1), m.won, m.drawn, m.lost])} /></> : <Empty>No scores in these months.</Empty>}</Card>
        <Card title="Players in each team" sub={`${some(d.players, 'player')} on the list today`}><Bars rows={d.squads} /></Card>
        <Card title="Top scorers" sub="From the scorers named on each result">{d.scorers.length ? <Bars rows={d.scorers} to="players" /> : <Empty>Name the scorers when you add a score and they show here.</Empty>}</Card>
        <Card wide title="Players at training" sub={d.days.length ? `${some(d.sessions, 'training day')} marked. ${d.average} came on average.` : ''}>{d.days.length ? <><Columns label="Players at training" list={d.days.map(x => ({ k: x.day, name: `${+x.day.slice(8)} ${month(x.day.slice(0, 7))}`, say: `${day(x.day)}: ${some(x.n, 'player')}`, parts: [['one', x.n]] }))} /><Numbers head={['Day', 'Players']} rows={d.days.map(x => [day(x.day), x.n])} /></> : <Empty>The numbers show here once players sign in at training.</Empty>}</Card>
        <Card title="Most starts" sub="From published line-ups in matches already played">{d.apps.length ? <Bars rows={d.apps} to="players" /> : <Empty>Publish line-ups and the players who start most show here.</Empty>}</Card>
        <Card title="Forms received" sub={d.formsAll ? d.fresh ? `${d.fresh} not read yet` : 'All of them have been read' : ''}>{d.forms.length ? <Bars rows={d.forms.map(f => ({ name: formOf(f.kind, d.teams), n: f.n }))} /> : <Empty>Forms sent through the website are counted here.</Empty>}</Card>
        <Card wide={!d.site} title="Player details to finish" sub="Line-ups and profiles look best with these filled in">{todo.length ? <ul className="st-d">{todo.map(([k, t]) => <li key={k}><b>{d.todo[k]}</b><span>{t}</span></li>)}</ul> : <Empty>{d.players ? 'Every player is complete.' : 'No players yet.'}</Empty>}{todo.length > 0 && <Btn to="players">Open players</Btn>}</Card>
        {d.site && <Card title="On the website now"><ul className="st-o">{[['stories', 'News stories'], ['photos', 'Photos'], ['videos', 'Videos'], ['events', 'Upcoming events'], ['coaches', 'Coaches and staff']].map(([k, n]) => <li key={k}><b>{d.site[k]}</b><span>{n}</span></li>)}</ul></Card>}
      </div>
    </div></>;
}
