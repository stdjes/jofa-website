// The round picture beside somebody's name, or their initials until they have one, and the way to add one.
import { useRef, useState, useSyncExternalStore } from 'react';
import { call, useApp, Btn, HERE } from './kit.jsx';
import { Crop } from './crop.jsx';
import { now, pictures, watch } from './live.js';
export const INK = ['#24231F', '#0B7285', '#2459D6', '#A3195B', '#0E7A45', '#7A3FD1', '#B24A0C', '#806200', '#3C4A63', '#9C2F2F'];
const initials = name => name.trim().split(/\s+/).filter((_, i, a) => !i || i === a.length - 1).map(x => x[0]).join('').toUpperCase(), usePic = id => useSyncExternalStore(watch, () => now().pics[id] || '');
export function Av({ id, name, s = 38, here }) {
  const tag = usePic(id), [bad, setBad] = useState('');
  return <span className={`k-av${here ? ' here' : ''}`} style={{ '--s': s + 'px', background: INK[(id || 0) % INK.length] }} aria-hidden="true">{initials(name)}{tag && bad !== tag && <img src={`${HERE}/pic/${id}-${tag}`} alt="" draggable="false" onError={() => setBad(tag)} />}</span>;
}
// A small square is enough for a circle this size, and every phone can open a JPG.
async function small(file) {
  let b; try { b = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { throw new Error('This device cannot open that picture. Try a JPG or PNG.'); }
  const n = Math.min(b.width, b.height), to = Math.max(80, Math.min(480, n)), c = Object.assign(document.createElement('canvas'), { width: to, height: to }), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, to, to); x.drawImage(b, (b.width - n) / 2, (b.height - n) / 2, n, n, 0, 0, to, to);
  return new Promise((ok, no) => c.toBlob(r => r ? ok(r) : no(new Error('That picture could not be prepared.')), 'image/jpeg', .86));
}
// Yours, or somebody else's when an owner helps them. It is saved as soon as it is chosen.
export function PicturePick({ id, name, self }) {
  const app = useApp(), tag = usePic(id), box = useRef(null), [cut, setCut] = useState(null), [busy, setBusy] = useState(false), part = self ? 'me' : String(id), first = name.split(' ')[0];
  const save = async get => { setBusy(true); try { const r = await get(); pictures(r.id, r.tag); app.say(r.tag ? 'Picture saved. Everyone in the chat can see it.' : 'Picture removed.'); } catch (e) { app.fail(e); } setBusy(false); };
  const pick = f => { if (!f) return; if (!/^image\/(?!svg)/.test(f.type)) return app.fail(new Error('Choose a picture: JPG, PNG or WebP.')); if (f.size > 40 * 2 ** 20) return app.fail(new Error('That picture is over 40 MB. Choose a smaller one.')); setCut(f); };
  return <div className="avp"><Av id={id} name={name} s={88} /><div><p className="mut">{tag ? 'Shows beside' : 'Add one to show beside'} {self ? 'your' : `${first}’s`} name in the chat. Only people who sign in here can see it.</p><div className="pa l"><Btn disabled={busy} onClick={() => box.current.click()}>{busy ? 'Saving' : tag ? 'Change picture' : 'Add a picture'}</Btn>{tag && <Btn r disabled={busy} onClick={() => save(() => call('picgone', { who: part }))}>Remove picture</Btn>}</div></div>
    <input ref={box} type="file" accept="image/*" hidden aria-label="Profile picture" onChange={e => { pick(e.target.files[0]); e.target.value = ''; }} />{cut && <Crop file={cut} round onClose={() => setCut(null)} done={b => { setCut(null); save(async () => call('pic', { part }, await small(b))); }} />}</div>;
}
