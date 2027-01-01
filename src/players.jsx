// Every player on the website, by first name, team by team. Each opens their card. Some Elites have a page of their own too.
import { t } from './words.jsx';
import { useEffect, useState } from 'react';
import { Ico } from './icons.jsx';
import { Pitch, Run } from './art.jsx';
import { Logo } from './tools.jsx';
import { TeamTabs } from './home.jsx';
import { Shell } from './shell.jsx';
import { usePlayer } from './pcard.jsx';
// The player's photo beside their shirt. The two are always separate pictures, never blended into one.
export const Card3 = ({ p, look = 'kit', big }) => <div className={`k3 k3-${look}${p.photo ? '' : ' bare'}${big ? ' big3' : ''}`}><i className="k3-n" aria-hidden="true">{p.number || ''}</i>{p.photo && <img className="k3-p" src={p.photo} alt={big ? '' : p.name} loading="lazy" />}<img className="k3-s" src={`/img/j-${p.shirt}.webp`} alt="" loading="lazy" width="400" height="440" /><Logo on={look === 'sun' ? 'dark' : 'light'} alt="" /><b>{p.name}</b><span>{p.position}{p.captain && ', captain'}</span></div>;
const LOOKS = [['kit', 'New kit'], ['sun', 'Matchday'], ['night', 'Floodlights']];
const Tile = ({ p, i }) => <a className="pp-t" href={`/players/${p.slug}`} aria-label={`${p.name}, ${p.position}, JOFA ${p.teamName}`}><Card3 p={p} look={LOOKS[i % 3][0]} /></a>;
export function PlayersPage({ data: d, at, Top }) {
  const has = d.teams.filter(t => d.players.some(p => p.slug === t.slug)), [team, pick] = useState(''), [show, card] = usePlayer(); useEffect(() => { const q = new URLSearchParams(location.search).get('team'); if (has.some(t => t.slug === q)) pick(q); }, []);
  return <Shell teams={d.teams} at={at}><Top title={t('players.title')} text={t('players.text')} />
    <section className="slab coal"><Pitch c="p-mid" /><div className="w">{has.length > 1 && <div className="phb"><TeamTabs teams={has} team={team} pick={pick} /></div>}{has.filter(t => !team || t.slug === team).map(t => <div className="shf" key={t.slug}><h2>JOFA {t.name}</h2><div className="pp-g">{d.players.filter(p => p.slug === t.slug).map((p, i) => <button type="button" className="pp-t" key={i} aria-label={`${p.card.name}’s card, ${p.card.position}, JOFA ${t.name}`} onClick={() => show(p.card)}><Card3 p={{ ...p.card, photo: p.photo, shirt: p.shirt }} look={LOOKS[i % 3][0]} /></button>)}</div></div>)}{!has.length && <p className="mut none">{t('players.none')}</p>}</div></section>{card}</Shell>;
}
export function PlayerPage({ data: { teams, player: p, more }, at }) {
  const [look, set] = useState('kit'), facts = [['whi', 'Position', p.position], ['ppl', 'Team', `JOFA ${p.teamName}`], ...(p.number ? [['kit', 'Shirt number', p.number]] : []), ...(p.starts ? [['ba', 'Matches started', p.starts]] : []), ...(p.goals ? [['tar', 'Goals', p.goals]] : [])];
  return <Shell teams={teams} at={at}><section className="slab coal pp-c"><Pitch c="p-mid" /><div className="w pp-w"><div className="pp-m"><Card3 p={p} look={look} big /><div className="tabs" role="group" aria-label="Choose a look">{LOOKS.map(([k, n]) => <button type="button" key={k} className={k === look ? 'on' : ''} aria-pressed={k === look} onClick={() => set(k)}>{n}</button>)}</div></div>
    <div className="pp-i"><a className="lnk" href={`/players?team=${p.team}`}>All {p.teamName} profiles</a><h1>{p.name}</h1>{p.captain && <span className="tg">Captain</span>}<div className="fa pp-f">{facts.map(([i, a, b]) => <div className="g" key={a}><span className="ic"><Ico n={i} /></span><span>{a}<b>{b}</b></span></div>)}</div><a className="btn" href={`/teams/${p.team}`}>See the {p.teamName} team</a></div></div></section>
    {more.length > 0 && <section className="slab lite"><Run c="r-news" /><div className="w"><div className="hd"><h2>More {p.teamName} players</h2></div><div className="pp-g">{more.map((x, i) => <Tile key={x.slug} p={x} i={i} />)}</div></div></section>}</Shell>;
}
