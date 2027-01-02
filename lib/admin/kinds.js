// Every kind of thing an admin can change: who may, what is checked, and how it is stored.
// All changes go through "apply", which records what was there before so it can be undone.
import { emailWrong, phoneWrong } from '../valid.js';
import crypto from 'node:crypto';
import { db, tx } from '#platform';
import { Halt } from '../halt.js';
import { shirtOf } from '../shirts.js';
import { ageOn } from '../fields.js';
import { MOST, socialLink } from '../socials.js';
import { lock, unlock } from '../box.js';
import { queue } from '../mail.js';
import { soon, hush, PUSHED } from '../push.js';
import { poke } from './live.js';
import * as site from '../content.js';
import { PHOTOS, NOTICE_MS, STORY_MS, takenOff } from '../content.js';
import { COPY, WORDS, LABELS, INSIDE, swap, renamed } from '../copy.js';
export { PHOTOS };
const row = (sql, ...a) => { const r = db.prepare(sql).get(...a); return r ? { ...r } : null; };
const today = () => new Date(Date.now() + 36e5).toISOString().slice(0, 10);
// The dates a weekday falls on, from one date to another.
const daysIn = (wd, from, to) => { const out = [], a = Date.parse(from + 'T12:00:00Z'), end = Date.parse(to + 'T12:00:00Z'); for (let t = a + (wd - (new Date(a).getUTCDay() || 7) + 7) % 7 * 864e5; t <= end; t += 7 * 864e5) out.push(new Date(t).toISOString().slice(0, 10)); return out; };
const BAD = /[\u0000-\u0009\u000b-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g;
export const CRESTS = ['lead', 'roy', 'riv', 'que', 'nor', 'uni', 'vis'], tags = () => ['Match report', 'Club news', 'Player of the month', 'Events', 'Training', ...['talents', 'elites', 'sempres', 'promise', 'starters'].map(teamCalled), 'Matchday'];

// One small checker for each kind of answer. Errors are collected so the form can show them all at once.
function reader(v, old, errors, demo) {
  const say = (k, m) => { errors[k] ??= m; return null; };
  const text = (k, max, { req = 1, lines, say: m = 'Please fill this in.' } = {}) => { let s = v[k] ?? ''; if (typeof s !== 'string') return say(k, 'Check this answer.'); s = s.normalize('NFC').replace(/\r\n?/g, '\n').replace(BAD, ' '); s = (lines ? s : s.replace(/\s+/g, ' ')).trim(); if (!s && req) return say(k, m); return s.length > max ? say(k, `Keep this under ${max} characters.`) : s; };
  return {
    text,
    num: (k, lo, hi, { req = 1 } = {}) => { const x = v[k]; if (x === '' || x === null || x === undefined) return req ? say(k, 'Add a number.') : null; const n = Number(x); return typeof x === 'object' || !Number.isInteger(n) || n < lo || n > hi ? say(k, `Use a number from ${lo} to ${hi}.`) : n; },
    pick: (k, list, m = 'Choose one.') => list.includes(v[k]) ? v[k] : say(k, m),
    day: k => { const s = v[k]; const d = /^\d{4}-\d\d-\d\d$/.test(s || '') ? new Date(s + 'T00:00:00Z') : null; return d && !isNaN(d) && d.toISOString().slice(0, 10) === s && s > '2020' && s < '2100' ? s : say(k, 'Choose the date.'); },
    born: k => { const s = v[k] || ''; if (!s) return ''; const n = typeof s === 'string' ? ageOn(s, today()) : null; return n !== null && n >= 3 && n < 80 ? s : say(k, 'Check the date of birth.'); },
    time: k => /^([01]\d|2[0-3]):[0-5]\d$/.test(v[k] || '') ? v[k] : say(k, 'Choose the time.'),
    yes: k => v[k] === true ? 1 : 0,
    img: (k, { req = 1 } = {}) => { const s = v[k] || ''; if (!s) return demo && req ? '/img/placeholder.svg' : req ? say(k, 'Add a picture.') : ''; return typeof s === 'string' && (s === old?.[k] || (/^\/media\/[a-f0-9]{32}\.(webp|jpg|png)$/.test(s) && row('SELECT 1 x FROM uploads WHERE name=?', s.slice(7)))) ? s : say(k, 'Add the picture again.'); },
    link: (k, { req = 0 } = {}) => { const s = text(k, 300, { req }); if (!s) return s; try { const u = new URL(s); if (u.protocol === 'https:' && u.hostname.includes('.') && !u.username) return u.href; } catch { /* said below */ } return say(k, 'Paste the full link. It starts with https://'); },
    // Up to six more pictures.
    imgs: k => { const l = v[k] ?? []; if (!Array.isArray(l) || l.length > 6) return say(k, 'Add up to six pictures.'); const was = JSON.parse(old?.[k] || '[]'); return l.every(s => typeof s === 'string' && (was.includes(s) || (/^\/media\/[a-f0-9]{32}\.(webp|jpg|png)$/.test(s) && row('SELECT 1 x FROM uploads WHERE name=?', s.slice(7))))) ? JSON.stringify([...new Set(l)]) : say(k, 'Add the pictures again.'); },
    say, demo,
  };
}
const team = (r, v) => { const t = typeof v.team === 'string' && row('SELECT id, name, slug FROM teams WHERE slug=?', v.team); return t || (r.say('team', 'Choose a team.'), { id: 0 }); };
// A ready-made badge, or a picture an admin uploaded.
const badge = (r, v) => typeof v.crest === 'string' && v.crest.startsWith('/media/') ? r.img('crest') : r.pick('crest', CRESTS, 'Choose a badge.');
// One or two colours chosen by hand. None means the images take them from the badge.
const colors = (r, v) => { const c = v.colors ?? []; return Array.isArray(c) && c.length < 3 && c.every(x => typeof x === 'string' && /^#[0-9a-f]{6}$/.test(x)) ? JSON.stringify(c) : r.say('colors', 'Choose the colours again.'); };
function club(r, v) {
  const name = r.text('club', 60, { say: 'Who are they playing?' }); if (!name) return null; const c = row('SELECT id, name, crest, colors FROM clubs WHERE name=? COLLATE NOCASE', name), crest = badge(r, v), own = v.colors === undefined ? c?.colors ?? '[]' : colors(r, v); if (!crest || !own) return null;
  if (c) { if (c.crest !== crest || c.colors !== own) db.prepare('UPDATE clubs SET crest=?, colors=?, sample=0 WHERE id=?').run(crest, own, c.id); return c.id; } return Number(db.prepare('INSERT INTO clubs(name, crest, colors) VALUES(?,?,?)').run(name, crest, own).lastInsertRowid);
}
const vs = m => { const x = row('SELECT t.name, c.name club FROM teams t, clubs c WHERE t.id=? AND c.id=?', m.team_id, m.club_id); return `${x?.name} v ${x?.club}`; };
// Takes a video's link from the places people post videos. For YouTube only the video's own code is kept, so it can play on the page.
const VIDEO = ['tiktok.com', 'instagram.com', 'facebook.com', 'fb.watch', 'vimeo.com', 'x.com', 'twitter.com'];
function video(r) {
  const none = { youtube: '', link: '' }, s = r.link('link'); if (!s) return none; const u = new URL(s), h = u.hostname.replace(/^(www|m)\./, '');
  if (h === 'youtu.be' || h === 'youtube.com') { const id = h === 'youtu.be' ? u.pathname.slice(1) : u.searchParams.get('v') || u.pathname.match(/^\/(?:shorts|embed|live)\/([^/]+)/)?.[1]; if (/^[\w-]{11}$/.test(id || '')) return { youtube: id, link: '' }; r.say('link', 'Paste the link of one video, not a whole channel.'); return none; }
  if (VIDEO.some(d => h === d || h.endsWith('.' + d)) && u.pathname.length > 1) return { youtube: '', link: s }; r.say('link', 'Paste a video link from YouTube, TikTok, Instagram, Facebook, Vimeo or X.'); return none;
}
// The social media accounts, as a list of [place, link]. A name such as @jofa becomes its link here, and a link must lead to the place it is listed under.
function socials(r, v, old) {
  const l = v.socials === undefined ? JSON.parse(old.socials) : v.socials; if (!Array.isArray(l) || l.length > MOST || !l.every(x => Array.isArray(x) && x.length === 2)) return r.say('socials', `Keep this to ${MOST} accounts.`); const out = [];
  for (const [k, t] of l) { const x = socialLink(k, t); if (!x.url) return r.say('socials', x.why); if (!out.some(o => o[1] === x.url)) out.push([k, x.url]); } return JSON.stringify(out);
}
const DAYS = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const slugOf = s => s.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80).replace(/-+$/, '');

export const EVENTS = ['Trials', 'JOFA Day', "Children's Day", 'Camp', 'Tournament', 'Gym day', 'Health awareness', 'Community day', 'Awards', "Parents' meeting", 'Other'], LINKS = ['', '/events', '/fixtures', '/results', '/training', '/join', '/news', '/players', '/photos', '/videos', '/partners', '/volunteer', '/contact'];
const spot = (r, v) => typeof v.link === 'string' && (LINKS.includes(v.link) || /^\/(matches|news|teams)\/[a-z0-9-]{1,150}$/.test(v.link)) ? v.link : r.say('link', 'Choose where it leads.');
// One of the ready-made photo groups, or a new one in the admin's own words.
const photoGroup = (r, v) => { if (PHOTOS.some(p => p[0] === v.category)) return v.category; const s = r.text('category', 30, { say: 'Choose a category, or name a new one.' }), same = s && (PHOTOS.find(p => p[1].toLowerCase() === s.toLowerCase())?.[0] || row('SELECT category c FROM photos WHERE category=? COLLATE NOCASE', s)?.c); return same || s; };
const running = n => !!n.visible && (n.until ? n.until >= today() : n.began > Date.now() - NOTICE_MS);
// A story comes off the bar 48 hours after people could first read it. A draft waits, and its time starts when it is shown.
export const barring = n => !!n.bar && (!n.barred || n.barred > Date.now() - STORY_MS) && !takenOff('news' + n.id);
const brief = t => t.length <= 60 ? t : t.slice(0, 59).replace(/\s+\S*$/, '') + '…';
const onBar = (r, v, old) => v.announce === undefined ? { bar: old?.bar || '', barred: old?.barred || 0 } : v.announce === true ? (() => { const t = r.text('bar', 60, { req: 0 }); return { bar: !t || (old && t === brief(old.title)) ? brief(String(v.title ?? '').trim()) : t, barred: old && barring(old) && old.barred ? old.barred : v.visible === true ? Date.now() : 0 }; })() : { bar: '', barred: 0 };
const teamCalled = slug => row('SELECT name FROM teams WHERE slug=?', slug)?.name || slug;
export const FORM = k => ({ partner: 'Partner', volunteer: 'Volunteer', contact: 'Contact' })[k] || teamCalled(k);
export const KINDS = {
  event: { perm: 'events', tbl: 'events', name: e => e.title, read: (r, v, old) => { const start = r.time('start'), finish = v.finish ? r.time('finish') : ''; if (start && finish && finish <= start) r.say('finish', 'The end comes after the start.'); return { title: r.text('title', 70, { say: 'Give it a name.' }), kind: r.pick('kind', EVENTS), day: r.day('day'), start, finish, place: r.text('place', 80, { say: 'Where is it?' }), ages: r.text('ages', 40, { req: 0 }), about: r.text('about', 500, { req: 0, lines: 1 }), image: r.img('image', { req: 0 }), pics: v.pics === undefined ? old?.pics || '[]' : r.imgs('pics'), postponed: old && old.day === v.day ? old.postponed : 0, onbar: v.onbar === undefined ? old?.onbar ?? 1 : r.yes('onbar'), visible: r.yes('visible'), sample: 0 }; } },
  // Puts an event off, to a new date or until one is known.
  postpone: { perm: 'events', tbl: 'events', name: e => e.title, noNew: 1, noDrop: 1, word: 'Date', read: (r, v, old) => { if (v.back === true) return { postponed: 0 }; if (!v.day) return { postponed: 1 }; const day = r.day('day'); if (day && day < today()) r.say('day', 'Choose a date that has not passed.'); if (day === old.day) r.say('day', 'That is the date it already has.'); return { day, postponed: 2 }; } },
  faq: { perm: 'news', tbl: 'faqs', name: f => `Question: ${f.q}`, read: (r, v, old) => ({ q: r.text('q', 120, { say: 'Write the question.' }), a: r.text('a', 700, { lines: 1, say: 'Write the answer.' }), visible: r.yes('visible'), sort: old ? old.sort : (row('SELECT max(sort) n FROM faqs').n ?? -1) + 1 }) },
  notice: { perm: 'news', tbl: 'notices', name: n => `Announcement: ${n.text}`, read: (r, v, old) => ({ text: r.text('text', 60, { say: 'Write a short summary.' }), details: r.text('details', 400, { req: 0, lines: 1 }), link: spot(r, v), until: v.until ? r.day('until') : '', visible: r.yes('visible'), began: v.visible === true ? (old && running(old) ? old.began : Date.now()) : 0, sample: 0, sort: old ? old.sort : (row('SELECT min(sort) n FROM notices').n ?? 1) - 1 }) },
  // The words of an automatic email. Empty means the standard ones.
  words: { perm: 'main', tbl: 'words', name: w => `${FORM(w.form)} email`, noNew: 1, noDrop: 1, read: (r, v) => { if (v.standard === true) return { subject: '', body: '' }; return { subject: r.text('subject', 120, { say: 'Write a subject.' }), body: r.text('body', 3000, { lines: 1, say: 'Write the email.' }) }; } },
  // Who came to training. It follows the scanning page and nobody writes in it here. Names stay in the admin; the website never reads this.
  register: { perm: 'register', tbl: 'register', name: x => `${row('SELECT name FROM teams WHERE id=?', x.team_id)?.name} register`, noSave: 1 },
  match: { perm: 'fixtures', tbl: 'matches', name: vs, read: (r, v, old) => { const t = team(r, v), c = club(r, v), d = r.day('date'), k = r.time('time'); return { ...(old && t.id !== old.team_id ? { goals: '[]', best: null, coach: '', _lineup: [] } : {}), team_id: t.id, club_id: c, kickoff: `${d}T${k}`, home: r.yes('home'), venue: r.text('venue', 80, { req: v.home === true, say: 'Where is it?' }), sample: 0 }; } },
  club: { perm: 'fixtures', tbl: 'clubs', name: c => c.name, read: (r, v, old) => { const name = r.text('name', 60, { say: 'What is the club called?' }), twin = name && row('SELECT id FROM clubs WHERE name=? COLLATE NOCASE', name); if (twin && twin.id !== old?.id) r.say('name', 'This club is already in the list.'); return { name, crest: badge(r, v), colors: v.colors === undefined && old ? old.colors : colors(r, v), sample: 0 }; } },
  score: { perm: 'results', tbl: 'matches', name: vs, noNew: 1, noDrop: 1, word: 'Score', read: (r, v, old) => { if (v.clear === true) return { jofa: null, theirs: null, goals: '[]', best: null, summary: '', extra: '' }; if (old.kickoff.slice(0, 10) > today()) r.say('jofa', 'This match has not been played yet.'); 
    const jofa = r.num('jofa', 0, 99), theirs = r.num('theirs', 0, 99), mine = id => Number.isSafeInteger(id) && row('SELECT 1 x FROM players WHERE id=? AND team_id=? AND visible=1', id, old.team_id), list = v.goals === undefined ? JSON.parse(old.goals) : v.goals, kept = id => JSON.parse(old.goals).some(g => g[0] === id);
    if (!Array.isArray(list) || list.length > 30 || !list.every(g => Array.isArray(g) && (mine(g[0]) || kept(g[0])) && Number.isInteger(g[1]) && g[1] > 0 && g[1] < 100) || new Set(list.map(g => g[0])).size !== list.length) { r.say('goals', 'Check the scorers.'); return {}; }
    if (list.reduce((n, g) => n + g[1], 0) > jofa) r.say('goals', `That is more goals than JOFA scored (${jofa ?? 0}).`);
    const best = v.best === undefined ? old.best : v.best || null; if (best !== null && !mine(best) && best !== old.best) r.say('best', 'Choose a player from this team.'); return { jofa, theirs, goals: JSON.stringify(list.map(g => [g[0], g[1]])), best, summary: v.summary === undefined ? old.summary : r.text('summary', 1500, { req: 0, lines: 1 }), extra: v.extra === undefined ? old.extra : r.text('extra', 400, { req: 0, lines: 1 }), sample: 0 }; } },
  lineup: { perm: 'lineups', tbl: 'matches', name: vs, noNew: 1, noDrop: 1, word: 'Line-up', read: (r, v, old) => {
    const bench = v.subs ?? []; if (!Array.isArray(v.men) || v.men.length > 11) { r.say('men', 'Pick up to eleven players.'); return {}; } if (!Array.isArray(bench) || bench.length > 12) { r.say('men', 'Pick up to twelve substitutes.'); return {}; } const seen = new Set(), keepers = row("SELECT 1 x FROM players WHERE team_id=? AND position='GK' AND visible=1", old.team_id);
    if (v.men.filter(m => m?.captain === true).length > 1) r.say('men', 'Choose one captain.');
    const men = [...v.men.map(m => ({ ...m, sub: 0 })), ...bench.map(m => ({ ...m, x: 0, y: 0, sub: 1, captain: false }))].map(m => {
      const x = Number(m.x), y = Number(m.y), more = { sub: m.sub, captain: +(m.captain === true) }; if (!(x >= 0 && x <= 100 && y >= 0 && y <= 100)) { r.say('men', 'Check the places on the pitch.'); return null; }
      const p = Number.isInteger(m.id) ? row('SELECT * FROM players WHERE id=? AND team_id=?', m.id, old.team_id) : null, was = !p && old._lineup.find(o => o.name === m.name);
      if (!p && !was) { r.say('men', 'One of these players is not in this team.'); return null; } if (p && !p.visible) { r.say('men', `${p.first} is hidden from the website. Show the player first, in Players.`); return null; }
      const key = p ? p.id : was.name; if (seen.has(key)) r.say('men', 'A player is picked twice.'); seen.add(key);
      // y 88 and over is the goal area: only goalkeepers stand there, and they stand nowhere else.
      if (p && !m.sub && p.position === 'GK' && y < 88) r.say('men', `${p.first} is a goalkeeper, so they play in goal.`); if (p && !m.sub && p.position !== 'GK' && y >= 88 && keepers) r.say('men', `${p.first} is not a goalkeeper. Pick a goalkeeper for the goal.`);
      return p ? { player_id: p.id, name: p.first, shirt: shirtOf(p), x, y, ...more } : { player_id: was.player_id, name: was.name, shirt: was.shirt, x, y, ...more };
    }).filter(Boolean); const n = {}; for (const m of men) n[m.name] = (n[m.name] || 0) + 1; const at = {}; // two players may share a first name
    for (const m of men) if (n[m.name] > 1) { at[m.name] = (at[m.name] || 0) + 1; m.name += ' ' + at[m.name]; } return { _lineup: men, coach: v.coach === undefined ? old.coach : r.text('coach', 60, { req: 0 }) };
  } },
  face: { perm: 'lineups', tbl: 'faces', name: f => `Line-up picture for ${row('SELECT name FROM teams WHERE id=?', f.team_id)?.name}`, read: (r, v) => ({ team_id: team(r, v).id, file: r.img('file') }) },
  // A training day that is added or moved during a break joins that break, so it does not start before the others.
  session: { perm: 'training', tbl: 'sessions', name: s => `${s.title} training on ${DAYS[s.weekday]}`, read: (r, v, old) => ({ ...(() => {
    const wd = Number(v.weekday); if (!(wd >= 1 && wd <= 7) || (old && old.weekday === wd)) return {}; const now = today(), was = old?._cancels || [], kept = was.filter(c => !c.span || c.day < now), from = old ? was.filter(c => c.span) : db.prepare("SELECT c.span, c.reason FROM cancels c JOIN sessions s ON s.id=c.session_id WHERE c.span<>'' AND lower(s.title)=lower(?)").all(String(v.title ?? ''));
    for (const [span, reason] of new Map(from.filter(c => c.span.slice(11) >= now).map(c => [c.span, c.reason]))) for (const day of daysIn(wd, ...span.split('/'))) if (day >= now && !kept.some(c => c.day === day)) kept.push({ day, reason, span }); return { _cancels: kept.sort((a, b) => a.day < b.day ? -1 : 1) };
  })(), title: r.text('title', 40, { say: 'Who is training?' }), weekday: r.num('weekday', 1, 7), start: r.time('start'), minutes: r.num('minutes', 15, 360), place: r.text('place', 60, { req: 0 }), sample: 0 }) },
  cancel: { perm: 'training', tbl: 'sessions', name: s => `${s.title} training on ${DAYS[s.weekday]}`, noNew: 1, noDrop: 1, word: 'One day of', read: (r, v, old) => {
    if (v.to !== undefined) { // a break: every one of its days between two dates, and "was" is the break it replaces
      const from = r.day('from'), to = r.day('to'), reason = r.text('reason', 120, { req: 0 }); if (!from || !to) return {}; if (to < from) { r.say('to', 'The last day is before the first day.'); return {}; } if (Date.parse(to) - Date.parse(from) > 184 * 864e5) { r.say('to', 'A break can be six months at most.'); return {}; }
      const span = from === to ? '' : `${from}/${to}`, left = old._cancels.filter(c => !c.span || (c.span !== v.was && c.span !== span)); if (v.back === true) return { _cancels: left };
      const kept = left.filter(c => !c.span || c.day < from || c.day > to); return { _cancels: [...kept, ...daysIn(old.weekday, from, to).filter(d => !kept.some(c => c.day === d)).map(day => ({ day, reason, span }))].sort((a, b) => a.day < b.day ? -1 : 1) };
    }
    const day = r.day('day'); if (day && (new Date(day + 'T12:00:00Z').getUTCDay() || 7) !== old.weekday) r.say('day', `Choose a ${DAYS[old.weekday]}.`); const rest = old._cancels.filter(c => c.day !== day); return { _cancels: v.back === true ? rest : [...rest, { day, reason: r.text('reason', 120, { req: 0 }), span: '' }].sort((a, b) => a.day < b.day ? -1 : 1) }; } },
  player: { perm: 'players', tbl: 'players', name: p => p.first, read: (r, v, old) => ({ ...(() => { const born = v.born === undefined ? old?.born || '' : r.born('born'), age = ageOn(born, today()); return { born, face: age === null || age < 18 ? '' : v.face === undefined ? old?.face || '' : r.img('face', { req: 0 }) }; })(), ...(() => { const keep = k => v[k] === undefined ? old?.[k] || 0 : r.yes(k), profile = v.team === 'elites' ? keep('profile') : 0, agreed = keep('agreed'); if (profile && !agreed && !r.demo) r.say('agreed', 'The player, or a parent if they are under 18, must agree before a profile shows.'); return { profile, agreed }; })(), photo: v.photo === undefined ? old?.photo || '' : r.img('photo', { req: 0 }), foot: v.foot === undefined ? old?.foot || '' : r.pick('foot', ['Right', 'Left', 'Both', '']) ?? '', ...Object.fromEntries(['tech', 'phys', 'ment'].map(k => [k, v[k] === undefined ? old?.[k] ?? null : r.num(k, 0, 30, { req: 0 })])), team_id: team(r, v).id, first: r.text('first', 30), last: r.text('last', 40, { req: 0 }), number: r.num('number', 1, 99, { req: 0 }), position: r.pick('position', ['GK', 'DF', 'MF', 'FW', 'CB', '']) ?? '', captain: r.yes('captain'), visible: r.yes('visible'), sample: 0 }) },
  staff: { perm: 'coaches', tbl: 'staff', name: s => s.name, read: r => { const cutout = r.img('cutout'); return { name: r.text('name', 60), role: r.text('role', 60), area: r.pick('area', ['founder', 'coach', 'management']), bio: r.text('bio', 400, { req: 0, lines: 1 }), cutout, image: cutout, visible: r.yes('visible') }; } },
  team: { perm: 'coaches', tbl: 'teams', name: t => `JOFA ${t.name}`, noNew: 1, noDrop: 1, read: (r, v, old) => {
    const clean = s => typeof s === 'string' ? s.normalize('NFC').replace(BAD, ' ').replace(/\s+/g, ' ').trim() : '', list = v.coaches === undefined ? JSON.parse(old.coaches) : Array.isArray(v.coaches) && v.coaches.length <= 8 && v.coaches.every(Array.isArray) ? v.coaches.map(c => [clean(c[0]), clean(c[1])]).filter(c => c[0]) : r.say('coaches', 'Check the coaches.') || []; if (list.some(c => c[0].length > 60 || c[1].length > 40)) r.say('coaches', 'Keep each name under 60 characters and each role under 40.');
    // Training days and the register find a team by its name, so no two may share one.
    let name = v.name === undefined ? old.name : r.text('name', 24, { say: 'Give the team a name.' }); if (typeof name === 'string') name = name.replace(/^JOFA\s+(?=\S)/i, '');
    if (name && name !== old.name) { const low = name.toLowerCase(); if (!/^[\p{L}\p{N}][\p{L}\p{M}\p{N}'’&. -]*$/u.test(name)) r.say('name', 'Use letters and numbers.'); else if (/^(jofa|academy|football|team|teams|all teams|johnny football academy)$/.test(low)) r.say('name', 'Choose a name that is only for this team.'); else if (db.prepare('SELECT name FROM teams WHERE id<>?').all(old.id).some(t => t.name.toLowerCase() === low)) r.say('name', 'Another team already has this name.'); else if (low !== old.name.toLowerCase() && db.prepare('SELECT title FROM sessions').all().some(s => s.title.toLowerCase() === low)) r.say('name', 'A training group already has this name.'); }
    const age = k => v[k] === undefined ? old[k] : r.num(k, 4, 90, { req: 0 }), young = age('young'), oldest = age('old'); if (young !== null && oldest !== null && young > oldest) r.say('old', 'The oldest age comes after the youngest.');
    return { name, young, old: oldest, image: r.img('image'), face: r.img('face'), about: r.text('about', 220), ages: r.text('ages', 30), coaches: JSON.stringify(list), coach: list[0]?.[0] || '', ground: r.text('ground', 60, { req: 0 }) }; } },
  story: { perm: 'news', tbl: 'news', name: n => n.title, read: (r, v, old) => {
    const title = r.text('title', 110, { say: 'Write a headline.' }), facts = []; for (const f of Array.isArray(v.facts) ? v.facts.slice(0, 6) : []) if (Array.isArray(f) && f.every(x => typeof x === 'string') && f[0]?.trim() && f[1]?.trim()) facts.push([f[0].replace(BAD, ' ').trim().slice(0, 40), f[1].replace(BAD, ' ').trim().slice(0, 90)]);
    let slug = old?.slug; if (!slug && title) { const base = slugOf(title) || 'story'; slug = base; while (row('SELECT 1 x FROM news WHERE slug=?', slug)) slug = `${base}-${crypto.randomBytes(2).toString('hex')}`; }
    const image = r.img('image'), cutout = v.cutout === undefined ? (old && old.image === image ? old.cutout : '') : r.img('cutout', { req: 0 }); return { slug, title, tag: r.pick('tag', old?.tag && !tags().includes(old.tag) ? [...tags(), old.tag] : tags()), intro: r.text('intro', 220, { say: 'Write one or two sentences.' }), body: r.text('body', 20000, { lines: 1, say: 'Write the story.' }), facts: JSON.stringify(facts), image, image2: v.image2 === undefined ? old?.image2 || '' : r.img('image2', { req: 0 }), image3: v.image3 === undefined ? old?.image3 || '' : r.img('image3', { req: 0 }), cutout, score: r.text('score', 12, { req: 0 }), published: r.day('published'), visible: r.yes('visible'), lead: r.yes('lead'), ...onBar(r, v, old) };
  } },
  photo: { perm: 'photos', tbl: 'photos', name: p => `Photo: ${p.alt}`, read: (r, v, old) => ({ file: r.img('file'), alt: r.text('alt', 120, { say: 'Say what the photo shows.' }), wide: r.yes('wide'), category: v.category === undefined ? old?.category || 'other' : photoGroup(r, v), event: r.text('event', 60, { req: 0 }), added: old ? old.added : new Date().toISOString(), sort: old ? old.sort : (row('SELECT min(sort) n FROM photos').n ?? 1) - 1 }) },
  clip: { perm: 'photos', tbl: 'clips', name: c => `Video: ${c.title}`, read: (r, v, old) => { const at = video(r); if (!at.youtube && !at.link && !old?.file) r.say('link', 'Paste the link of the video.'); return { title: r.text('title', 80, { say: 'Give the video a title.' }), ...at, cover: r.img('cover'), file: old?.file || '', visible: r.yes('visible'), sort: old ? old.sort : (row('SELECT min(sort) n FROM clips').n ?? 1) - 1 }; } },
  partner: { perm: 'partners', tbl: 'partners', name: p => p.name, read: (r, v, old) => ({ name: r.text('name', 60), about: r.text('about', 300), logo: r.img('logo', { req: 0 }), url: r.link('url'), visible: r.yes('visible'), sort: old ? old.sort : (row('SELECT max(sort) n FROM partners').n ?? -1) + 1 }) },
  details: { perm: 'main', tbl: 'details', name: () => 'Contact details', noNew: 1, noDrop: 1, read: (r, v, old) => { const tel = (k, req) => { const s = r.text(k, 24, { req }); return s && phoneWrong(s) ? r.say(k, phoneWrong(s)) : s; }, email = r.text('email', 120); if (email && emailWrong(email)) r.say('email', emailWrong(email)); return { phone: tel('phone', 1), phone2: tel('phone2', 0), whatsapp: tel('whatsapp', 0), email, address: r.text('address', 120, { req: 0 }), socials: socials(r, v, old) }; } },
  copy: { perm: 'main', tbl: 'copy', name: c => `${COPY[c.page]?.[0] || 'Page'} texts`, noNew: 1, noDrop: 1, read: copy },
  entry: { perm: 'forms', tbl: 'entries', name: e => `A ${({ partner: 'partner', volunteer: 'volunteer', contact: 'contact' })[e.kind] || FORM(e.kind)} form`, noNew: 1, read: (r, v, old) => { const out = { status: r.pick('status', ['new', 'read', 'called', 'accepted', 'closed']) }; if (v.note !== undefined) { const s = r.text('note', 600, { req: 0, lines: 1 }); if (s !== null && s !== noteOf(old)) out.note = s ? Buffer.from(lock(s, `note ${old.once}`)).toString('base64') : null; } return out; } },
};
export const noteOf = e => { if (!e.note) return ''; try { return unlock(typeof e.note === 'string' ? Buffer.from(e.note, 'base64') : e.note, `note ${e.once}`); } catch { return ''; } };
// The words of one page. A box left empty, or holding the original words, goes back to the original.
function copy(r, v, old) {
  const own = JSON.parse(old.words), out = {}, now = renamed(db.prepare('SELECT slug, name FROM teams').all()); for (const [k, l] of Object.entries(LABELS)) { if (l.page !== old.page) continue; if (!Object.hasOwn(v, k)) { if (Object.hasOwn(own, k)) out[k] = own[k]; continue; }
    const s = Array.isArray(WORDS[k]) ? links(r, k, v[k]) : r.text(k, l.max, { req: 0, lines: l.size === 2 }); if (!s || !s.length) continue; if (typeof s === 'string') { const known = [...`${WORDS[k]}${l.size === 2 ? '{phone}{email}{message}{privacy}' : ''}`.matchAll(/\{(\w+)\}/g)].map(m => m[1]), odd = [...s.matchAll(/\{([^{}]*)\}/g)].map(m => m[1]).find(x => !known.includes(x)); if (odd !== undefined) { r.say(k, known.length ? `Only ${known.map(x => `{${x}}`).join(', ')} can be in curly brackets here.` : 'Take out the curly brackets.'); continue; } }
    if (JSON.stringify(s) !== JSON.stringify(WORDS[k]) && JSON.stringify(s) !== JSON.stringify(now[k])) out[k] = s; } return { words: JSON.stringify(out) };
}
// Footer links lead to a page of this site or to a full https address, never to anything that could run.
function links(r, k, list) {
  if (!Array.isArray(list) || list.length > 14) return r.say(k, 'Keep this to 14 links.'); const out = [];
  for (const x of list) { const [a, h] = Array.isArray(x) ? x : [], name = typeof a === 'string' ? a.normalize('NFC').replace(BAD, ' ').replace(/\s+/g, ' ').trim() : ''; if (!name || name.length > 40) return r.say(k, 'Give every link a name, under 40 characters.'); let to = INSIDE.some(i => i[0] === h) ? h : null; if (!to && typeof h === 'string' && h.length <= 300 && /^https:\/\//i.test(h.trim())) try { const u = new URL(h.trim()); if (u.protocol === 'https:' && !u.username && !u.password && u.hostname.includes('.')) to = u.href; } catch { /* said below */ } if (!to) return r.say(k, `Choose a page for "${name}", or paste a full link that starts with https://`); out.push([name, to]); }
  return out;
}
const TABLES = new Set(Object.values(KINDS).map(k => k.tbl));
export const canDo = (who, perm) => perm === 'owner' ? who.owner : perm === 'main' ? who.main : who.can(perm);

// A complete copy of one record, with the parts that belong to it.
export function snap(tbl, id) {
  if (!TABLES.has(tbl)) throw new Error('unknown table'); const r = row(`SELECT * FROM ${tbl} WHERE id=?`, id); if (!r) return null;
  if (tbl === 'matches') r._lineup = db.prepare('SELECT player_id, name, shirt, x, y, sub, captain FROM lineup WHERE match_id=? ORDER BY rowid').all(id).map(x => ({ ...x }));
  if (tbl === 'sessions') r._cancels = db.prepare('SELECT day, reason, span FROM cancels WHERE session_id=? ORDER BY day').all(id).map(x => ({ ...x }));
  for (const k of ['box', 'note']) if (r[k]) r[k] = Buffer.from(r[k]).toString('base64'); return r;
}
function store(tbl, id, r) {
  const { _lineup, _cancels, _texts, ...c } = r; for (const k of ['box', 'note']) if (typeof c[k] === 'string') c[k] = Buffer.from(c[k], 'base64'); delete c.id; const k = Object.keys(c);
  if (k.some(x => !/^[a-z_0-9]+$/.test(x))) throw new Error('bad column');
  if (k.length) { if (row(`SELECT 1 x FROM ${tbl} WHERE id=?`, id)) db.prepare(`UPDATE ${tbl} SET ${k.map(x => x + '=?').join()} WHERE id=?`).run(...Object.values(c), id); else db.prepare(`INSERT INTO ${tbl}(id,${k.join()}) VALUES(?,${k.map(() => '?').join()})`).run(id, ...Object.values(c)); }
  for (const [t, key, col, to, from] of _texts || []) put(t, key, col, from, to);
  if (_lineup) { db.prepare('DELETE FROM lineup WHERE match_id=?').run(id); for (const m of _lineup) db.prepare('INSERT INTO lineup(match_id, player_id, name, shirt, x, y, sub, captain) VALUES(?,?,?,?,?,?,?,?)').run(id, m.player_id ?? null, m.name, m.shirt, m.x, m.y, m.sub ?? 0, m.captain ?? 0); }
  if (_cancels) { db.prepare('DELETE FROM cancels WHERE session_id=?').run(id); for (const x of _cancels) db.prepare('INSERT INTO cancels(session_id, day, reason, span) VALUES(?,?,?,?)').run(id, x.day, x.reason, x.span ?? ''); }
}
// A team's new name goes wherever its old one was written: its training days, the register, job titles, story labels, the questions, the
// emails and any page text an admin has changed. Stories and announcements stay as they were written. The list it gives back lets undo
// put every one of them back exactly.
const PLACES = { sessions: ['title'], news: ['tag'], attendance: ['part'], staff: ['role', 'bio'], teams: ['about'], faqs: ['q', 'a'], words: ['subject', 'body'], copy: ['words'] };
const put = (t, key, col, from, to) => { if (!(PLACES[t]?.includes(col) || (t === 'archive' && col === 'data') || (t === 'changes' && col === 'before'))) throw new Error('bad place'); db.prepare(`UPDATE ${t} SET ${col}=? WHERE ${t === 'attendance' ? 'kind' : 'id'}=? AND ${col}=?`).run(to, key, from); };
function carry(from, to) {
  const done = [], set = (t, key, col, a, b) => { if (a !== b) { put(t, key, col, a, b); done.push([t, key, col, a, b]); } }, whole = s => s.toLowerCase() === from.toLowerCase() ? to : s;
  const every = o => typeof o === 'string' ? swap(o, from, to) : Array.isArray(o) ? o.map((x, i) => i === 1 && typeof o[1] === 'string' && /^(\/|https:)/.test(o[1]) ? x : every(x)) : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).map(([k, x]) => [k, every(x)])) : o;
  const change = (t, col, s) => t === 'sessions' || t === 'news' ? whole(s) : t === 'copy' ? JSON.stringify(every(JSON.parse(s))) : swap(s, from, to);
  for (const [t, cols] of Object.entries(PLACES)) for (const col of cols) for (const x of db.prepare(t === 'attendance' ? 'SELECT DISTINCT kind id, part FROM attendance' : `SELECT id, ${col} FROM ${t}`).all()) set(t, x.id, col, x[col], change(t, col, x[col]));
  // What sits in the archive or the bin comes back with the new name as well.
  const kept = (t, s) => { const o = JSON.parse(s); for (const col of PLACES[t] || []) if (typeof o[col] === 'string') o[col] = change(t, col, o[col]); return JSON.stringify(o); };
  for (const x of db.prepare("SELECT id, tbl, data FROM archive WHERE tbl IN ('sessions','news','staff','faqs')").all()) set('archive', x.id, 'data', x.data, kept(x.tbl, x.data));
  for (const x of db.prepare("SELECT id, tbl, before FROM changes WHERE after IS NULL AND before IS NOT NULL AND undone=0 AND tbl IN ('sessions','news','staff','faqs')").all()) set('changes', x.id, 'before', x.before, kept(x.tbl, x.before));
  return done;
}
export const log = (who, area, what, tbl = '', id = null, before = null, after = null) => { soon(); queueMicrotask(poke); return Number(db.prepare('INSERT INTO changes(at, admin_id, who, area, what, tbl, row_id, before, after) VALUES(?,?,?,?,?,?,?,?,?)').run(new Date().toISOString(), who.id, who.name, area, what, tbl, id, before && JSON.stringify(before), after && JSON.stringify(after)).lastInsertRowid); }; // every change passes here, so this is where notifications look again

// In a preview, answers that are still empty borrow these words, so the page shows from the start.
const DEMO = { club: { name: 'The other club' }, clip: { title: 'The title of the video', link: 'https://youtu.be/00000000000' }, event: { title: 'The name of the event', place: 'The place', start: '09:00' }, faq: { q: 'Your question', a: 'Your answer shows here.' }, notice: { text: 'Your announcement shows here' }, match: { team: 'elites', club: 'The other club', venue: 'The ground', time: '16:00' }, score: { jofa: 0, theirs: 0 }, session: { title: 'Elites' }, player: { team: 'elites', first: 'First name' }, staff: { name: 'Their name', role: 'Their role' }, team: { name: 'Team name', about: 'About the team', ages: 'Ages' }, story: { title: 'Your headline', intro: 'Your opening sentences show here.', body: 'Your story shows here.', bar: 'Your summary' }, photo: { alt: 'What the photo shows' }, partner: { name: 'Partner name', about: 'About them' } };
export function edit(who, kind, id, values, demo = false) {
  const K = Object.hasOwn(KINDS, kind) && KINDS[kind]; if (!K) throw new Halt(404, 'That is not here.'); if (!canDo(who, K.perm)) throw new Halt(403, 'You do not have permission for this. Ask an owner or admin.');
  if (K.noSave) throw new Halt(409, 'People are signed in on the scanning page, not here.');
  if (id !== null && !Number.isSafeInteger(id)) throw new Halt(400, 'That is not here.'); if (!values || typeof values !== 'object' || Array.isArray(values)) throw new Halt(400, 'Nothing to save.');
  const old = id === null ? null : snap(K.tbl, id); if (id !== null ? !old : K.noNew) throw new Halt(404, 'That is no longer here.');
  if (demo) { values = { ...values }; for (const [k, x] of Object.entries(DEMO[kind] || {})) if (values[k] === '' || values[k] == null) values[k] = x; if ('date' in values && !values.date) values.date = new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10); if ('published' in values && !values.published) values.published = today(); if (kind === 'event' && !values.day) values.day = new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10); }
  const errors = {}, cols = K.read(reader(values, old, errors, demo), values, old); if (Object.keys(errors).length) throw Object.assign(new Halt(422, 'Some answers need another look.'), { errors });
  // A new record never takes the number of a deleted one, so an old undo cannot land on it.
  const at = id ?? Math.max(row(`SELECT max(id) n FROM ${K.tbl}`).n || 0, row('SELECT max(row_id) n FROM changes WHERE tbl=?', K.tbl).n || 0) + 1;
  if (kind === 'player' && cols.captain) db.prepare('UPDATE players SET captain=0 WHERE team_id=? AND id<>?').run(cols.team_id, at);
  if (kind === 'story' && cols.lead) db.prepare('UPDATE news SET lead=0 WHERE id<>?').run(at);
  // Choosing to show a story or an event in Updates again puts back one that was taken out.
  if ((kind === 'story' && values.announce === true) || (kind === 'event' && values.onbar === true)) db.prepare('DELETE FROM switches WHERE name=?').run(`barhide:${kind === 'story' ? 'news' : 'event'}${at}`);
  store(K.tbl, at, cols); const _texts = kind === 'team' && cols.name !== old.name ? carry(old.name, cols.name) : null, now = snap(K.tbl, at); if (kind === 'entry' && cols.status === 'accepted' && old.status !== 'accepted') queue({ ...now, box: Buffer.from(now.box, 'base64') }, 'accepted'); if (JSON.stringify(old) === JSON.stringify(now) || (kind === 'entry' && old.status === 'new' && cols.status === 'read')) return { id: at, change: null };
  return { id: at, change: log(who, K.perm, `${kind === 'cancel' && values.to !== undefined ? 'A break for ' : K.word ? K.word + ' ' : ''}${K.word ? (kind === 'cancel' ? K.name(now) : 'for ' + K.name(now)) : K.name(now)} ${old ? 'changed' : 'added'}`, K.tbl, at, _texts ? { ...old, _texts } : old, now) };
}
const mainOnly = who => { if (!who.main) throw new Halt(403, 'Only an owner or admin can archive or delete.'); };
export const mayTakeBack = (who, c) => who.main || (c.admin_id === who.id && Date.now() - Date.parse(c.at) < 36e5);
const freeClub = (id, archived) => { if (row('SELECT 1 x FROM matches WHERE club_id=?', id)) throw new Halt(409, 'This club has matches. Archive or delete the matches first.'); if (archived && row("SELECT 1 x FROM archive WHERE tbl='matches' AND json_extract(data, '$.club_id')=?", id)) throw new Halt(409, 'Matches in the archive need this club. Archive the club instead, or delete those matches first.'); };
// What a list says about each thing: its name, a few words more, and its date.
const teamOf = id => row('SELECT name FROM teams WHERE id=?', id)?.name || '';
const LABEL = {
  match: m => [vs(m), m.jofa === null ? 'No score' : `${m.jofa} – ${m.theirs}`, m.kickoff.slice(0, 10)], club: c => [c.name, 'Club'], session: s => [`${s.title} training`, `${DAYS[s.weekday]}, ${s.start}`], player: p => [`${p.first} ${p.last}`.trim(), `${teamOf(p.team_id)}${p.number ? `, number ${p.number}` : ''}`],
  notice: n => [n.text, 'Announcement'], staff: s => [s.name, s.role], event: e => [e.title, e.kind, e.day], story: n => [n.title, n.tag, n.published], photo: p => [p.alt, 'Photo'], clip: c => [c.title, 'Video'], partner: p => [p.name, 'Partner'], faq: f => [f.q, 'Question'], face: f => [`Picture for ${teamOf(f.team_id)}`, 'Line-up picture'], entry: e => [KINDS.entry.name(e), '', e.sent.slice(0, 10)],
};
export const ARCHIVES = Object.keys(LABEL);
const kindOf = k => { if (!ARCHIVES.includes(k)) throw new Halt(404, 'That is not here.'); return KINDS[k]; };
const idList = v => { if (!Array.isArray(v) || !v.length || v.length > 1000 || !v.every(Number.isSafeInteger)) throw new Halt(400, 'Choose at least one thing.'); return [...new Set(v)]; };
export const label = (kind, r) => { const [name, sub, day = ''] = LABEL[kind](r); return { name, sub, day }; };
export const pile = (who, kind) => { mainOnly(who); return db.prepare(`SELECT * FROM ${kindOf(kind).tbl} ORDER BY id DESC LIMIT 1000`).all(); };
export const archive = (who, kind, list) => tx(() => {
  mainOnly(who); const K = kindOf(kind), ids = [];
  for (const id of idList(list)) {
    const r = snap(K.tbl, id); if (!r) throw new Halt(404, 'One of these is no longer here. Open the page again.'); if (kind === 'club') freeClub(id); const l = label(kind, r);
    ids.push(Number(db.prepare('INSERT INTO archive(at, who, kind, tbl, row_id, name, sub, day, data) VALUES(?,?,?,?,?,?,?,?,?)').run(new Date().toISOString(), who.name, kind, K.tbl, id, l.name, l.sub, l.day, JSON.stringify(r)).lastInsertRowid));
    db.prepare(`DELETE FROM ${K.tbl} WHERE id=?`).run(id); log(who, K.perm, `${K.name(r)} archived`, K.tbl, id);
  } return { ids };
});
const stored = id => row('SELECT * FROM archive WHERE id=?', id);
function bring(who, a) {
  const K = KINDS[a.kind], r = JSON.parse(a.data);
  if (a.kind === 'match' && !row('SELECT 1 x FROM clubs WHERE id=?', r.club_id)) { const c = row("SELECT * FROM archive WHERE tbl='clubs' AND row_id=?", r.club_id); if (!c) throw new Halt(409, `${a.name}: the other club is gone. Bring it back from the bin first.`); bring(who, c); }
  if (a.kind === 'player' && r.captain && row('SELECT 1 x FROM players WHERE team_id=? AND captain=1', r.team_id)) r.captain = 0;
  if (a.kind === 'story') { if (r.lead && row('SELECT 1 x FROM news WHERE lead=1')) r.lead = 0; if (row('SELECT 1 x FROM news WHERE slug=?', r.slug)) r.slug += '-' + crypto.randomBytes(2).toString('hex'); }
  try { store(a.tbl, a.row_id, r); } catch (e) { if (/constraint/i.test(e.message)) throw new Halt(409, `${a.name} cannot come back, because there is already one with that name.`); throw e; }
  db.prepare('DELETE FROM archive WHERE id=?').run(a.id); log(who, K.perm, `${K.name(r)} brought back from the archive`, a.tbl, a.row_id);
}
export const restore = (who, list) => tx(() => { mainOnly(who); let n = 0; for (const id of idList(list)) { const a = stored(id); if (a) { bring(who, a); n++; } } if (!n) throw new Halt(404, 'That is no longer in the archive.'); return { ok: true }; });
// Permanent. Every copy kept for undoing goes too. Gives back the pictures it used, so they can be erased as well.
export const wipe = (who, list) => tx(() => {
  const pics = new Set(); let n = 0;
  for (const id of idList(list)) {
    const a = stored(id); if (!a) continue; if (a.kind === 'club') freeClub(a.row_id, true); n++; for (const x of picsIn(a.tbl, a.row_id, a.data)) pics.add(x);
    db.prepare('DELETE FROM archive WHERE id=?').run(id); db.prepare('UPDATE changes SET before=NULL, after=NULL WHERE tbl=? AND row_id=?').run(a.tbl, a.row_id);
  } if (!n) throw new Halt(404, 'That is no longer in the archive.'); log(who, 'main', `${n} thing${n > 1 ? 's' : ''} in the archive deleted for good`); return pics;
});
export const picsIn = (tbl, id, data = '') => [data, ...db.prepare('SELECT before, after FROM changes WHERE tbl=? AND row_id=?').all(tbl, id).flatMap(c => [c.before, c.after])].join(' ').match(/(?<=\/media\/)[a-f0-9]{32}\.(?:webp|jpg|png)/g) || [];
// Shows or hides something from its row in the list.
const SHOWS = ['event', 'clip', 'player', 'staff', 'story', 'partner', 'faq', 'notice'], ORDER = { clip: 'sort, id DESC', faq: 'sort, id', partner: 'sort, id', notice: 'sort, id', staff: 'sort, id' };
const mine = (who, kind, list, id) => { if (!list.includes(kind)) throw new Halt(404, 'That is not here.'); const K = KINDS[kind]; if (!canDo(who, K.perm)) throw new Halt(403, 'You do not have permission for this. Ask an owner or admin.'); const old = Number.isSafeInteger(id) && snap(K.tbl, id); if (!old) throw new Halt(404, 'That is no longer here.'); return [K, old]; };
export const show = (who, kind, id, on) => tx(() => { const [K, old] = mine(who, kind, SHOWS, id); const now = kind === 'notice' ? running(old) : !!old.visible; if (now === (on === true)) return { change: null }; store(K.tbl, id, { visible: +(on === true), ...(kind === 'story' && on === true && old.bar && !old.barred ? { barred: Date.now() } : {}), ...(kind === 'notice' ? { sample: 0, began: on === true ? Date.now() : 0, ...(old.until && old.until < today() ? { until: '' } : {}) } : {}) }); return { change: log(who, K.perm, `${K.name(old)} ${on === true ? 'put on' : 'taken off'} the website`, K.tbl, id, old, snap(K.tbl, id)) }; });
// Moves something one place up or down its list.
export const move = (who, kind, id, up) => tx(() => { const [K, old] = mine(who, kind, Object.keys(ORDER), id), ids = db.prepare(`SELECT id FROM ${K.tbl}${kind === 'staff' ? ' WHERE area=?' : ''} ORDER BY ${ORDER[kind]}`).all(...(kind === 'staff' ? [old.area] : [])).map(r => r.id), i = ids.indexOf(id), j = i + (up === true ? -1 : 1); if (j < 0 || j >= ids.length) return { ok: true }; [ids[i], ids[j]] = [ids[j], ids[i]]; ids.forEach((x, n) => db.prepare(`UPDATE ${K.tbl} SET sort=? WHERE id=?`).run(n, x)); log(who, K.perm, `${K.name(old)} moved ${up === true ? 'up' : 'down'} its list`); return { ok: true }; });
export { running };
// Whether new matches, results, photos and the like go on the updates bar by themselves.
export const freshSet = (who, on) => { if (!who.main) throw new Halt(403, 'Only an owner or admin can change this.'); if (typeof on !== 'boolean') throw new Halt(422, 'Choose on or off.'); db.prepare("INSERT INTO switches(name, value) VALUES('freshbar', ?) ON CONFLICT(name) DO UPDATE SET value=excluded.value").run(+on); log(who, 'news', `New things on the website ${on ? 'now go' : 'no longer go'} in Updates by themselves`); return { on }; };
// Takes one thing out of Updates, or puts it back. The match, photo or event itself stays on the website. Only what is there now can be named.
export const canBar = (who, key) => key.startsWith('eventvote') ? !!who.main : canDo(who, key.startsWith('event') ? 'events' : 'news');
export function barPut(who, { keys, on }) {
  if (!canDo(who, 'news')) throw new Halt(403, 'You do not have permission for this. Ask an owner or admin.'); if (typeof on !== 'boolean' || !Array.isArray(keys) || !keys.length || keys.length > 2000 || keys.some(k => typeof k !== 'string')) throw new Halt(422, 'Choose an update.');
  const now = new Date(), item = [...site.fresh(now, on), ...site.barNews(now, on), ...site.barEvents(now, on)].find(x => x.keys.includes(keys[0])), mine = new Set(keys.filter(k => item?.keys.includes(k))); if (!mine.size) throw new Halt(404, 'That update is no longer here.');
  if ([...mine].some(k => !canBar(who, k))) throw new Halt(403, 'You do not have permission for this. Ask an owner or admin.');
  for (const k of mine) if (on) db.prepare('DELETE FROM switches WHERE name=?').run('barhide:' + k); else db.prepare('INSERT INTO switches(name, value) VALUES(?,?) ON CONFLICT(name) DO UPDATE SET value=excluded.value').run('barhide:' + k, +now);
  db.prepare("DELETE FROM switches WHERE name LIKE 'barhide:%' AND value < CASE WHEN name LIKE 'barhide:event%' OR name LIKE 'barhide:break%' THEN ? ELSE ? END").run(+now - 400 * 864e5, +now - 9 * 864e5);
  log(who, 'news', on ? `Put “${item.text}” back in Updates` : `Took “${item.text}” out of Updates`); return { ok: true };
}
// Teams that train together: the same day, time and field. Each team keeps a record of its own, because the register, the team pages and
// attendance look training up by team. Here they are added, changed and called off as one.
const group = ids => { if (!Array.isArray(ids) || ids.length > 12 || new Set(ids).size !== ids.length) throw new Halt(400, 'That is not here.'); return ids.map(id => (Number.isSafeInteger(id) && snap('sessions', id)) || (() => { throw new Halt(404, 'This training was changed by someone else. Open it again.'); })()); };
export function trainIn(who, v, demo = false) {
  if (!canDo(who, 'training')) throw new Halt(403, 'You do not have permission for this. Ask an owner or admin.'); const bad = m => { throw Object.assign(new Halt(422, 'Some answers need another look.'), { errors: { titles: m } }); }; if (!v || typeof v !== 'object') throw new Halt(400, 'Nothing to save.');
  const rows = group(v.ids ?? []), want = Array.isArray(v.titles) && v.titles.length <= 12 && v.titles.every(t => typeof t === 'string') ? [...new Set(v.titles)] : bad('Choose who is training.'); if (!want.length) { if (!demo) bad('Choose at least one team.'); want.push('Team'); }
  const { weekday, start, minutes, place } = v, busy = db.prepare('SELECT id, title FROM sessions WHERE weekday=? AND start=?').all(Number(weekday) || 0, String(start)).find(s => !rows.some(r => r.id === s.id) && want.some(t => t.toLowerCase() === s.title.toLowerCase())); if (busy && !demo) bad(`${busy.title} already have training at that time. Open that training to add more teams to it, or take ${busy.title} out here.`);
  // A team swapped for another keeps the same record. Only a team that is taken out with none in its place is deleted.
  const fresh = want.filter(t => !rows.some(r => r.title === t)), plan = rows.map(r => [r, want.includes(r.title) ? r.title : fresh.shift()]), out = { ids: [], changes: [] };
  for (const [r, title] of plan) { if (!title) { if (!demo && !who.main) throw new Halt(403, 'Only an owner or admin can take a team out of a training day.'); if (demo) db.prepare('DELETE FROM sessions WHERE id=?').run(r.id); else out.changes.push(dropIn(who, 'session', r.id).change); continue; } const x = edit(who, 'session', r.id, { title, weekday, start, minutes, place }, demo); out.ids.push(x.id); out.changes.push(x.change); }
  for (const title of fresh) { const x = edit(who, 'session', null, { title, weekday, start, minutes, place }, demo); out.ids.push(x.id); out.changes.push(x.change); }
  return { id: out.ids[0], ids: out.ids, changes: out.changes.filter(Boolean) };
}
export function callOffIn(who, v, demo = false) { const rows = group(v?.ids); if (!rows.length) throw Object.assign(new Halt(422, 'Some answers need another look.'), { errors: { ids: 'Choose at least one team.' } }); const l = rows.map(r => edit(who, 'cancel', r.id, { day: v.day, reason: v.reason, back: v.back }, demo)); return { id: l[0].id, ids: l.map(x => x.id), changes: l.map(x => x.change).filter(Boolean) }; }
export const train = (who, b) => tx(() => trainIn(who, b.values)), callOff = (who, b) => tx(() => callOffIn(who, b.values));
// A break: every training day of the chosen teams between two dates is called off in one go, changed in one go, or put back in one go.
export function breakIn(who, v, demo = false) {
  if (!canDo(who, 'training')) throw new Halt(403, 'You do not have permission for this. Ask an owner or admin.'); if (!v || typeof v !== 'object' || v.to === undefined) throw new Halt(400, 'Nothing to save.');
  const bad = errors => { throw Object.assign(new Halt(422, 'Some answers need another look.'), { errors }); }, { from, to, reason, back } = v, was = typeof v.was === 'string' && v.was ? v.was : null, want = Array.isArray(v.titles) ? v.titles.filter(t => typeof t === 'string').map(t => t.toLowerCase()) : [];
  const rows = db.prepare('SELECT id, title FROM sessions ORDER BY id').all(), mine = rows.filter(r => want.includes(r.title.toLowerCase())), others = was ? rows.filter(r => !mine.includes(r) && db.prepare('SELECT 1 FROM cancels WHERE session_id=? AND span=?').get(r.id, was)) : []; if (!mine.length) bad({ titles: 'Choose at least one team.' });
  const l = [...mine.map(r => edit(who, 'cancel', r.id, { from, to, reason, back, was }, demo)), ...others.map(r => edit(who, 'cancel', r.id, { from, to, back: true, was }, demo))];
  if (back !== true && !mine.some(r => db.prepare('SELECT 1 FROM cancels WHERE session_id=? AND day BETWEEN ? AND ?').get(r.id, from, to))) bad({ to: 'No training falls between these dates.' });
  return { id: mine[0].id, changes: l.map(x => x.change).filter(Boolean) };
}
export const takeBreak = (who, b) => tx(() => breakIn(who, b.values));
// "tell" is the switch "Tell people on their phones".
export const save = (who, kind, id, values) => tx(() => { const r = edit(who, kind, id, values); if (PUSHED[kind] && typeof values?.tell === 'boolean') hush(kind, r.id, !values.tell); return r; });
export const drop = (who, kind, id) => tx(() => dropIn(who, kind, id));
function dropIn(who, kind, id) {
  const K = Object.hasOwn(KINDS, kind) && KINDS[kind]; if (!K || K.noDrop) throw new Halt(404, 'That is not here.'); mainOnly(who);
  const old = Number.isSafeInteger(id) && snap(K.tbl, id); if (!old) throw new Halt(404, 'That is no longer here.'); if (kind === 'club') freeClub(id, true); db.prepare(`DELETE FROM ${K.tbl} WHERE id=?`).run(id); return { change: log(who, K.perm, `${K.name(old)} deleted`, K.tbl, id, old, null) };
}
// An announcement whose time is over is deleted by itself. For 30 days it can be brought back from the bin, switched off, to be used again.
export const clearNotices = () => { const old = db.prepare('SELECT * FROM notices WHERE visible=1').all().filter(n => !running(n)); if (old.length) tx(() => { for (const n of old) { db.prepare('DELETE FROM notices WHERE id=?').run(n.id); log({ id: null, name: 'The website' }, 'news', `${KINDS.notice.name(n)} deleted, as its time was over`, 'notices', n.id, { ...n, visible: 0, began: 0 }, null); } }); return old.length; };
export const undo = (who, id) => tx(() => {
  const c = Number.isSafeInteger(id) && row('SELECT * FROM changes WHERE id=?', id); if (!c || !c.tbl || !canDo(who, c.area)) throw new Halt(404, 'That change is not here.'); if (c.undone) throw new Halt(409, 'That was already undone.');
  // Staff may take back what they have just added. Anything else that removes or returns a record is for owners and admins.
  if (c.before && !c.after) mainOnly(who); if (c.after && !c.before && !mayTakeBack(who, c)) mainOnly(who); if (!c.before && !c.after) throw new Halt(409, 'That change is more than 30 days old, so it can no longer be undone.');
  const now = snap(c.tbl, c.row_id); const was = c.after && JSON.parse(c.after); if (was?._lineup) was._lineup = was._lineup.map(m => ({ sub: 0, captain: 0, ...m })).map(({ sub, captain, ...m }) => ({ ...m, sub, captain }));
  // A column added since then does not count as a change, and nor does a new place in its list.
  if (!now !== !was || (now && Object.keys(was).some(k => k !== 'sort' && JSON.stringify(now[k]) !== JSON.stringify(was[k])))) throw new Halt(409, 'This was changed again later. Undo the newer change first.');
  try { if (c.before) store(c.tbl, c.row_id, JSON.parse(c.before)); else db.prepare(`DELETE FROM ${c.tbl} WHERE id=?`).run(c.row_id); } catch (e) { if (/constraint/i.test(e.message)) throw new Halt(409, 'Something that belongs with it has changed since, so this cannot be undone.'); throw e; }
  db.prepare('UPDATE changes SET undone=1 WHERE id=?').run(id); log(who, c.area, `Undid: ${c.what}`); return { ok: true };
});
