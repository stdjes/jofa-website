// The register's own page. Staff sign in here and scan cards. It has no link to the dashboard.
import '@fontsource-variable/urbanist/wght.css';
import '@fontsource-variable/hanken-grotesk/wght.css';
import '../admin/admin.css';
import { createRoot } from 'react-dom/client';
import { useEffect, useRef, useState } from 'react';
import { call, setKey, Btn, Ctx, Ico } from '../admin/kit.jsx';
import { Row } from '../admin/gate.jsx';
import { bioMark, bioName, bioProof, bioReady } from '../admin/bio.js';
import { Scan } from '../admin/attend.jsx';
import { time } from '../clock.js';
function Gate({ first, why, enter }) {
  const [stage, setStage] = useState(first), [v, setV] = useState({}), [err, setErr] = useState(why), [busy, setBusy] = useState(false), [bio, setBio] = useState(false), set = k => x => setV(o => ({ ...o, [k]: x }));
  useEffect(() => { if (bioMark() === '1') bioReady().then(setBio); }, []);
  const run = async f => { if (busy) return; setErr(''); setBusy(true); try { const r = await f(); setV(o => ({ login: o.login })); if (r.stage === 'in') return enter(r); setStage(r.stage); } catch (x) { setErr(x.message); if (/took too long/.test(x.message)) setStage('signin'); } setBusy(false); }, send = (act, body) => e => { e.preventDefault(); run(() => call(act, body)); };
  return <div className="gate"><div className="gb"><img src="/img/crest-dark.webp" alt="JOFA" width="320" height="365" />
    {stage === 'code' ? <form key="c" onSubmit={send('code', { code: v.code })}><h1>Enter your code</h1><p>Open the authenticator app on your phone. No phone? Type a backup code.</p><Row id="c" label="Six-digit code" inputMode="numeric" autoComplete="one-time-code" autoFocus value={v.code || ''} onChange={set('code')} /><button className="btn y big" disabled={busy}>{busy ? 'One moment' : 'Open the register'}</button><button type="button" className="lnk" onClick={() => run(() => call('out'))}>Start again</button></form>
      : <form key="s" onSubmit={send('signin', { login: v.login, password: v.password })}><h1>Register</h1><p>Sign in with your JOFA account to scan cards.</p><Row id="l" label="Email" type="email" autoComplete="username" value={v.login || ''} onChange={set('login')} /><Row id="p" label="Password" type="password" autoComplete="current-password" value={v.password || ''} onChange={set('password')} /><button className="btn y big" disabled={busy}>{busy ? 'One moment' : 'Sign in'}</button>{bio && <button type="button" className="btn big bio" disabled={busy} onClick={() => run(async () => call('keyin', await bioProof(await call('keyask'))))}><Ico n="finger" />Use {bioName}</button>}<p className="mut">Forgot your password? Ask an owner or admin.</p></form>}
    <p className="er" role="alert">{err}</p></div></div>;
}
// The clock comes from the server, so it is right even when the phone's own is not.
function Clock({ gap }) { const [t, set] = useState(() => Date.now() + gap); useEffect(() => { const i = setInterval(() => set(Date.now() + gap), 1000); return () => clearInterval(i); }, [gap]); return <span>{time(t)}<em>Nigerian time</em></span>; }
function Page({ me, out }) {
  const [toast, setToast] = useState(null), n = useRef(0), gap = useRef(me.now - Date.now()).current; useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 7e3); return () => clearTimeout(t); }, [toast]);
  const app = { me, alone: true, places: [], can: p => me.perms.includes(p), say: text => setToast({ text, n: ++n.current }), fail: e => e.need === 'signin' ? out(e.message) : setToast({ text: e.message, bad: 1, n: ++n.current }) };
  return <Ctx value={app}><header className="rgh"><img src="/img/crest-light.webp" alt="JOFA" width="320" height="365" /><Clock gap={gap} /><div><b>{me.name}</b><button type="button" className="lnk" onClick={() => call('out').finally(() => out(''))}>Sign out</button></div></header><main className="rgm"><Scan /></main>
    <div className="tw" role="status">{toast && <div className={`toast${toast.bad ? ' bad' : ''}`} key={toast.n}><i><Ico n={toast.bad ? 'x' : 'ok'} /></i><span>{toast.text}</span></div>}</div></Ctx>;
}
function App() {
  const [s, set] = useState(null), [why, setWhy] = useState(''), begin = () => { setWhy(''); call('begin').then(r => { if (r.stage === 'in') setKey(r.csrf); set(r); }, e => setWhy(e.message)); }; useEffect(begin, []);
  if (!s) return <div className="wait mut" role="status">{why || 'Loading'}{why && <p><Btn onClick={begin}>Try again</Btn></p>}</div>;
  return s.stage === 'in' ? <Page me={s} out={m => { setKey(''); setWhy(m || ''); set({ stage: 'signin' }); }} /> : <Gate first={s.stage} why={why} enter={r => { setKey(r.csrf); setWhy(''); set(r); }} />;
}
createRoot(document.getElementById('root')).render(<App />);
