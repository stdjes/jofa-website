// Draws any form from the shared list, checks it before sending, and says thank you.
import { t } from './words.jsx';
import { useEffect, useRef, useState } from 'react';
import { FORMS, asked, check, ageOn } from '../lib/fields.js';
import { Dialog, useSite } from './tools.jsx';
import { shake } from './lively.js';
const today = () => new Date(Date.now() + 36e5).toISOString().slice(0, 10);
function Field({ f, id, v, set, err, leave }) {
  const p = { onBlur: () => leave(f.k), id: `${id}-${f.k}`, name: f.k, value: v ?? '', onChange: e => set(f.k, e.target.value), 'aria-invalid': !!err || undefined, 'aria-describedby': err ? `${id}-${f.k}-e` : undefined, 'aria-required': !!f.req || undefined, autoComplete: f.auto || 'off' };
  if (f.type === 'check') return <div className="ck"><input type="checkbox" id={p.id} checked={!!v} aria-invalid={p['aria-invalid']} aria-describedby={p['aria-describedby']} onChange={e => set(f.k, e.target.checked)} /><label htmlFor={p.id}>{f.label}{err && <span className="er" id={`${id}-${f.k}-e`}>{err}</span>}</label></div>;
  return <div className={`fl${f.wide ? ' w2' : ''}${err ? ' bad' : ''}`}><label htmlFor={p.id}>{f.label}{!f.req && <small>optional</small>}</label>
    {f.type === 'select' ? <select className={`in${v ? '' : ' ph'}`} {...p}><option value="">{f.hint}</option>{f.opts.map(o => <option key={o}>{o}</option>)}</select>
      : f.type === 'area' ? <textarea className="in" rows="4" maxLength={f.max} placeholder={f.hint} {...p} />
        : f.type === 'date' ? <input className={`in${v ? '' : ' ph'}`} type="date" min="1930-01-01" max="2100-01-01" {...p} />
          : <input className="in" autoCorrect="off" spellCheck={false} type={{ tel: 'tel', email: 'email', url: 'url' }[f.type] || 'text'} maxLength={f.max} placeholder={f.hint} {...p} />}
    {err && <span className="er" id={`${id}-${f.k}-e`}>{err}</span>}</div>;
}
// The team that suits an age: the one that finishes soonest. Where two cover the same years, the younger half goes to the first.
const fits = (t, age) => age >= (t.young ?? 0) && age <= (t.old ?? 99), limited = t => t.young !== null || t.old !== null;
function suits(teams, age) { const l = teams.filter(t => limited(t) && fits(t, age)).sort((a, b) => (a.old ?? 99) - (b.old ?? 99)), same = l.filter(t => t.old === l[0].old && t.young === l[0].young); return !l.length ? null : age <= ((l[0].young ?? 0) + (l[0].old ?? 99)) / 2 ? same[0] : same.at(-1); }
export function Form({ kind, pass, button, thanks, teams }) {
  const c = useSite();
  const [v, setV] = useState({}), [err, setErr] = useState({}), [busy, setBusy] = useState(false), [say, setSay] = useState(''), [done, setDone] = useState(false), [bot, setBot] = useState(''), box = useRef(null), slip = useRef(pass), [day, setDay] = useState('');
  useEffect(() => setDay(today()), []);
  const set = (k, x) => { setV(o => ({ ...o, [k]: x })); if (err[k]) setErr(({ [k]: _, ...o }) => o); };
  // An answer is checked as soon as the person leaves it. An empty one waits until they press the button.
  const leave = k => { if (!v[k] || v[k] === true) return; const m = check(kind, v, today()).errors[k]; if (m) setErr(o => ({ ...o, [k]: m })); };
  const list = asked(kind, v, day || '2026-01-01'), id = `f-${kind}`;
  // A gentle pointer when the player's age suits another team better. It never blocks the form.
  const age = day ? ageOn(v.dob, day) : null, rule = teams?.find(t => t.slug === kind), better = rule && limited(rule) && age !== null && age >= 5 && !fits(rule, age) ? suits(teams, age) : null;
  const wrong = e => { setErr(e); setSay('Some answers need another look.'); requestAnimationFrame(() => { const bad = [...box.current.querySelectorAll('[aria-invalid=true]')]; shake(bad.map(x => x.closest('.fl,.ck'))); }); };
  async function send(e) {
    e.preventDefault(); if (busy) return; setSay('');
    const { errors } = check(kind, v, today()); if (Object.keys(errors).length) return wrong(errors);
    setBusy(true);
    try {
      for (let go = 0; go < 3; go++) {
        const r = await fetch(`/api/form/${kind}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pass: slip.current, website: bot, values: v }) }), o = await r.json();
        if (r.ok) { setDone(true); return; }
        if (r.status === 409 && o.pass) { slip.current = o.pass; await new Promise(x => setTimeout(x, 2800)); continue; }
        if (o.errors) return wrong(o.errors);
        setSay(o.error || 'It did not send. Try again.'); return;
      }
      setSay('It did not send. Try again in a moment.');
    } catch { setSay('It did not send. Check your connection and try again. Your answers are still here.'); } finally { setBusy(false); }
  }
  // A fresh pass comes with the next page, so a second entry starts from a clean form.
  const close = () => { setDone(false); setV({}); setErr({}); slip.current = ''; };
  return <><form className="fc gw" ref={box} noValidate onSubmit={send}><div className="g2">{list.map(f => <Field key={f.k} f={f} id={id} v={v[f.k]} set={set} err={err[f.k]} leave={leave} />)}
    {better && <p className="hintb" role="status">At {age}, {better.name} may suit this player better. <a href={`/teams/${better.slug}#form`}>See JOFA {better.name}</a></p>}
    <div className="hny" aria-hidden="true"><label htmlFor={`${id}-w`}>Website</label><input id={`${id}-w`} tabIndex="-1" autoComplete="off" value={bot} onChange={e => setBot(e.target.value)} /></div></div>
    <p className="say" role="alert">{say}</p><button className="btn k wide" disabled={busy}>{busy ? 'Sending' : button}</button><p className="mut pv">{t('forms.note')} <a href="/privacy">{t('forms.how')}</a></p></form>
    <noscript><p className="mut">This form needs JavaScript. You can also call {c.phone}.</p></noscript>
    <Dialog open={done} onClose={close} className="s-ty" label="Thank you"><div className="ty" data-back="1"><div className="bx g"><div className="tick"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.500l4.600 4.500L19 7.500" pathLength="1" /></svg></div><h2>{t('forms.ty')}</h2><p>{thanks}</p><button type="button" className="btn" autoFocus onClick={close}>{t('forms.back')}</button></div></div></Dialog></>;
}
