// A player's own quarter or year, one big number at a time, ending in a score. Nobody else is ever mentioned.
import { useEffect, useRef, useState } from 'react';
const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], WD = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], F = '"Urbanist Variable"';
const month = k => MON[+k.slice(5, 7) - 1], title = w => w.kind === 'year' ? w.key : `${MON[w.key[6] * 3 - 3]} to ${MON[w.key[6] * 3 - 1]}`, days = n => `${n} training day${n === 1 ? '' : 's'}`;
const word = s => s === 100 ? ['Excellent', 'A perfect score. It does not get better than this.'] : s >= 70 ? ['Excellent', 'A run to be proud of. Keep it going!'] : s >= 50 ? ['Moderate', 'Solid ground to build on. Aim higher next time.'] : ['Needs work', 'Every new month starts from zero. Make the next one yours.'];
const slides = (w, name, today) => [
  { c: 'yel', top: 'JOFA round-up', big: title(w), text: `${name}, here is how you showed up${w.live ? ` so far, up to ${+today.slice(8)} ${month(today)}` : ''}.` },
  { c: 'nav', top: 'You came to', big: w.came, text: `of ${days(w.all)}${w.since ? ` since ${month(w.since)}` : ''}` },
  w.run > 1 && { c: 'lim', top: 'Your longest run', big: w.run, text: 'training days in a row without missing one' },
  w.top && { c: 'cre', top: 'Your best month', big: month(w.top.month), text: `${w.top.came} of ${days(w.top.all)}${w.perfect > 1 ? `. You had ${w.perfect} perfect months!` : w.perfect ? '. A perfect month!' : ''}` },
  w.wd > 0 && { c: 'nav', top: 'Your favourite day', big: WD[w.wd], text: `You trained on ${w.on} of them, more than any other day.` },
  { c: 'blk', top: 'Your attendance score', big: w.score, of: 1, badge: word(w.score)[0], text: word(w.score)[1], end: 1 },
].filter(Boolean);
// The same result as a picture to keep, with the first name only.
async function draw(w, name, part) {
  const crest = new Image(); crest.src = '/img/crest-light.webp'; await Promise.all([crest.decode(), document.fonts.load(`800 60px ${F}`)]); const W = 1080, c = Object.assign(document.createElement('canvas'), { width: W, height: 1350 }), x = c.getContext('2d');
  x.fillStyle = '#1E1D19'; x.fillRect(0, 0, W, 1350); x.fillStyle = '#FFD62E'; x.fillRect(0, 0, W, 16); x.drawImage(crest, 80, 84, 120, 120 * crest.height / crest.width); x.textBaseline = 'alphabetic';
  const t = (s, y, size, ink, w8 = 800, max = 920) => { do x.font = `${w8} ${size}px ${F}`; while (x.measureText(s).width > max && (size -= 2) > 20); x.fillStyle = ink; x.fillText(s, 80, y); return x.measureText(s).width; };
  t(name, 380, 96, '#fff'); t(part, 436, 38, '#C9C4B2', 600); t(`Attendance score, ${title(w)}`, 560, 44, '#FFD62E', 700); const n = t(String(w.score), 860, 330, '#fff'); x.font = `700 56px ${F}`; x.fillStyle = '#C9C4B2'; x.fillText('out of 100', 80 + n + 28, 860);
  const cells = [[`${w.came} of ${w.all}`, 'days present'], [String(w.run), 'longest run'], [w.top ? month(w.top.month) : String(w.perfect), w.top ? 'best month' : 'perfect months']]; cells.forEach(([a, b], i) => { const l = 80 + i * 314; x.fillStyle = '#33312A'; x.beginPath(); x.roundRect(l, 960, 292, 200, 30); x.fill(); let s = 58; do x.font = `800 ${s}px ${F}`; while (x.measureText(a).width > 244 && (s -= 2) > 20); x.fillStyle = '#fff'; x.fillText(a, l + 24, 1062); x.font = `600 30px ${F}`; x.fillStyle = '#C9C4B2'; x.fillText(b, l + 24, 1118); });
  t('Johnny Football Academy', 1270, 36, '#C9C4B2', 700); return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('blank')), 'image/png'));
}
export function Roundup({ w, name, part, today }) {
  const box = useRef(null), [on, setOn] = useState(false), [i, setI] = useState(0), [say, setSay] = useState(''), l = slides(w, name, today), s = l[Math.min(i, l.length - 1)], end = i >= l.length - 1;
  useEffect(() => { if (on && !box.current.open) box.current.showModal(); document.documentElement.classList.toggle('held', on); return () => document.documentElement.classList.remove('held'); }, [on]);
  const next = () => !end && setI(i + 1), prev = () => i > 0 && setI(i - 1), close = () => box.current.close();
  const save = async () => { setSay('Making your picture'); try { const b = await draw(w, name, part), a = document.createElement('a'), u = URL.createObjectURL(b); a.href = u; a.download = `jofa-round-up-${w.key.toLowerCase()}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 5e3); setSay('Picture saved.'); } catch { setSay('The picture could not be made. Try again.'); } };
  return <><button type="button" className="rub" onClick={() => { setI(0); setSay(''); setOn(true); }}><span><b>Your {title(w)} round-up</b><small>See your score out of 100</small></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg></button>
    <dialog ref={box} className={`ru ${s.c}`} aria-label={`${title(w)} round-up`} onClose={() => setOn(false)} onKeyDown={e => { if (e.key === 'ArrowRight') next(); if (e.key === 'ArrowLeft') prev(); }}>{on && <><div className="rp" aria-hidden="true">{l.map((_, n) => <i key={n} className={n <= i ? 'f' : ''} />)}</div><button type="button" className="rx" onClick={close} aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg></button>
      <div className="rs" key={i} aria-live="polite" onClick={next}><p className="rt">{s.top}</p><p className={`rn${String(s.big).length > 4 ? ' wd' : ''}`}>{s.big}{s.of && <small> out of 100</small>}</p>{s.badge && <p className="rb">{s.badge}</p>}<p className="rl">{s.text}</p>{s.end && <p className="rh">80 points are for the days you came, and 20 for the months you reached 70%.</p>}</div>
      <div className="rf"><button type="button" onClick={prev} disabled={!i}>Back</button>{end ? <button type="button" className="go" onClick={save}>Save as a picture</button> : <button type="button" className="go" onClick={next}>Next</button>}</div><p className="rq" role="status">{say}</p></>}</dialog></>;
}
