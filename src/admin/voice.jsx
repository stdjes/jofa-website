// Recording a voice message: a bin on the left, the time and moving bars, and a button to send. The phone's noise filters stay off, because they muffle a voice.
// Small on purpose, to save room, and still clear: 24 kbps for Opus, 32 for AAC, the least an iPhone accepts.
import { useEffect, useRef, useState } from 'react';
import { Ico } from './kit.jsx';
import { SLICE } from './live.js';
const MOST = 300, KINDS = ['audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/webm;codecs=opus', 'audio/ogg;codecs=opus'], length = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
// The whole recording as 40 bars, the loudest one full height.
const shape = l => { const n = Math.min(40, l.length) || 1, big = Math.max(.05, ...l); return Array.from({ length: n }, (_, i) => { const a = l.slice(Math.floor(i * l.length / n), Math.max(Math.floor((i + 1) * l.length / n), Math.floor(i * l.length / n) + 1)); return Math.round(a.reduce((x, y) => x + y, 0) / (a.length || 1) / big * 9); }); };
export function Record({ done, fail, ear }) {
  const [secs, setSecs] = useState(0), [on, setOn] = useState(false), box = useRef(null), me = useRef({});
  useEffect(() => {
    const s = me.current = { loud: [], parts: [] }; let dead = false, tick, a = ear.a; const end = () => { clearInterval(tick); s.stream?.getTracks().forEach(t => t.stop()); a?.close().catch(() => {}); };
    (async () => {
      if (!navigator.mediaDevices || !window.MediaRecorder) return fail(new Error('This browser cannot record.'));
      try { s.stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, noiseSuppression: false, echoCancellation: false, autoGainControl: true } }); } catch { if (!dead) fail(new Error('The microphone is not allowed. Allow it for this page in your browser or phone settings, then try again.')); return; }
      if (dead) return end(); const type = KINDS.find(k => MediaRecorder.isTypeSupported(k)), m = s.rec = new MediaRecorder(s.stream, { ...(type ? { mimeType: type } : {}), audioBitsPerSecond: /opus/.test(type) ? 24e3 : 32e3 }); m.ondataavailable = e => { if (e.data.size) s.parts.push(e.data); };
      m.onstop = () => { const t = Math.round((Date.now() - s.from) / 1000); end(); if (dead || s.bin) return dead || done(null); const kind = (m.mimeType || type || 'audio/webm').split(';')[0], blob = new Blob(s.parts, { type: kind }); if (t < 1 || !blob.size) return fail(new Error('That recording was too short. Hold on a little longer.')); done({ blob, secs: Math.min(t, MOST), bars: shape(s.loud), parts: Math.ceil(blob.size / SLICE) }); };
      let an, buf; try { an = a.createAnalyser(); an.fftSize = 1024; a.createMediaStreamSource(s.stream).connect(an); buf = new Uint8Array(1024); } catch { an = null; }
      m.start(1000); s.from = Date.now(); setOn(true); let n = 0;
      tick = setInterval(() => {
        const t = Math.floor((Date.now() - s.from) / 1000); setSecs(t); if (t >= MOST && m.state === 'recording') return m.stop(); if (!an) return; if (++n % 14 === 0 && a.state !== 'running') a.resume().catch(() => {});
        an.getByteTimeDomainData(buf); let q = 0; for (const x of buf) q += ((x - 128) / 128) ** 2; s.loud.push(Math.min(1, (Math.sqrt(q / buf.length) * 5) ** .7));
        const c = box.current; if (!c) return; const r = devicePixelRatio || 1, w = c.clientWidth, h = c.clientHeight; if (c.width !== Math.round(w * r)) { c.width = Math.round(w * r); c.height = Math.round(h * r); } const g = c.getContext('2d'); g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, w, h); g.fillStyle = '#C42536'; g.beginPath(); for (let i = 0; i < w / 6; i++) { const tall = Math.max(3, (s.loud[s.loud.length - 1 - i] || 0) * (h - 4)); g.rect(w - 4 - i * 6, (h - tall) / 2, 3, tall); } g.fill();
      }, 70);
    })();
    return () => { dead = true; if (s.rec?.state === 'recording') s.rec.stop(); else end(); };
  }, []);
  const stop = bin => { const s = me.current; s.bin = bin; if (s.rec?.state === 'recording') s.rec.stop(); else done(null); };
  return <div className="k-c"><button type="button" className="rd re" aria-label="Throw this recording away" onClick={() => stop(true)}><Ico n="bin" /></button><div className="k-rec">{on ? <><i /><b role="timer">{length(secs)}</b><canvas ref={box} role="img" aria-label="Your voice as it is being recorded" /></> : <span>Getting the microphone ready</span>}</div><button type="button" className="rd y" aria-label="Send the recording" disabled={!on} onClick={() => stop(false)}><Ico n="up" /></button></div>;
}
