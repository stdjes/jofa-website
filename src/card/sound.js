// The sound of the match night. Every sound was made for JOFA by tools/sound.mjs, so none of it is borrowed.
// The music follows the score: a celebration, something bright, or something gentle that says "carry on".
import { SPOT } from './spots.js';
export const mood = s => s >= 70 ? 'win' : s >= 50 ? 'mid' : 'low';
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), wave = i => Math.sin(i * 2.399) * .7;
// What is heard in each scene, to the same clock as the pictures in night.js.
// [seconds, sound, loudness, left or right, speed]. "bed" is the crowd's loudness, and "music" how open the music is.
export function cues(scene, w) {
  const c = [], add = (t, n, g = 1, p = 0, r = 1) => c.push([t, n, g, p, r]), good = w.score >= 50, best = w.score >= 70;
  if (scene === 'walk') {
    add(0, 'bed', .12, .2); add(0, 'music', .35, .3, 420); [.35, .85, 1.35, 1.7].forEach((t, i) => add(t, 'clunk', .8, [-.7, .7, -.35, .35][i], 1 + i * .03));
    add(1.45, 'fall', .8); add(2.15, 'boom', .9); add(2, 'ohh', .55, 0, .92); add(1.8, 'bed', .6, .6); add(2.15, 'music', .7, .4, 3200); add(3.6, 'bed', .32, 1.5);
  } else if (scene === 'goals') {
    const n = w.came, gap = clamp(3.4 / Math.max(n, 1), .022, .3), every = Math.max(1, Math.ceil(.085 / gap)), end = .7 + (n - 1) * gap;
    add(0, 'bed', .4, .4); add(0, 'music', .7, .4, 3200); add(.1, 'whistle', .4); for (let i = 0; i < n - 1; i += every) { add(.7 + i * gap, 'kick', .5, wave(i), .92 + (i % 5) * .05); if (i % (every * 2) === 0) add(1.2 + i * gap, 'net', .5, wave(i + 3) * .8, .95 + (i % 3) * .06); }
    add(end, 'kick', 1); add(end + .5, 'net', 1.2); add(end + .5, 'boom', .5); add(end + .5, 'ohh', .6, 0, 1.06); add(end + .3, 'bed', .85, .4); add(end + 1.7, 'bed', .4, 1.2);
  } else if (scene === 'run') {
    const n = Math.min(w.run, 40), step = clamp(2.6 / n, .05, .28), scale = [0, 2, 4, 7, 9]; add(0, 'bed', .22, .4); add(0, 'music', .5, .3, 1400);
    for (let i = 0; i < n; i++) { const k = n < 2 ? 0 : Math.round(i / (n - 1) * Math.min(n - 1, 14)); add(.6 + i * step, 'ding', .3 + .25 * i / n, wave(i) * .8, 2 ** ((Math.floor(k / 5) * 12 + scale[k % 5] - 7) / 12)); }
    const end = .6 + n * step; add(end, 'thunder', 1); add(end + .1, 'ohh', .5, 0, 1.08); add(end, 'bed', .8, .3); add(end, 'music', .75, .2, 4200); add(end + 1.4, 'bed', .4, 1);
  } else if (scene === 'board') {
    add(0, 'bed', .34, .4); add(0, 'music', .65, .3, 3200); add(.1, 'rise', .5); for (let i = 0; i < 12; i++) add(.15 + i * .078, 'tick', .25, -.2, .4 + (i % 2) * .08); add(1.08, 'boom', .7); add(1.08, 'clunk', .5, 0, .8);
    for (let i = 0; i < 26; i++) add(1.3 + i * 1.1 / 26, 'tick', .22, -.7 + 1.4 * i / 26, 1.5 + (i * 37 % 7) * .12); if (w.perfect) for (let i = 0; i < 6; i++) add(1.28 + i * .55, 'pop', .6, wave(i), .9 + (i % 3) * .1); add(1.8, 'bed', .6, .5); add(3.6, 'bed', .4, 1);
  } else if (scene === 'room') {
    add(0, 'bed', .05, .5); add(0, 'music', .3, .4, 380); for (let i = 0; i < 6; i++) { add(.45 + i * .33, 'rise', .28, i % 2 ? .6 : -.6, 1.7); add(.62 + i * .33, 'tick', .25, i % 2 ? .5 : -.5, 1.2); }
    add(2.45, 'clunk', .7); [0, 4, 7].forEach((k, i) => add(2.62 + i * .09, 'ding', .5, (i - 1) * .4, 2 ** (k / 12))); add(2.6, 'music', .65, .5, 2600); add(2.6, 'bed', .2, .6);
  } else if (scene === 'score') {
    add(0, 'bed', .12, .3); add(0, 'music', .22, .3, 300); add(.8, 'riser', .6); let was = 0, last = -1; for (let t = .8; t < 3.4; t += .004) { const v = Math.round((1 - (1 - (t - .8) / 2.6) ** 2.4) * w.score); if (v > was) { was = v; if (t - last > .034) { last = t; add(t, 'tick', .22 + .22 * v / 100, Math.sin(v / 100 * 6.283) * .7, .6 + v / 90); } } }
    add(3.4, 'boom', best ? 1 : .6); add(3.4, 'music', best ? 1 : .85, .12, 18000);
    if (best) { add(3.4, 'fan', .8); add(3.35, 'ohh', .8, 0, 1.12); add(3.4, 'bed', 1, .3); add(5.4, 'bed', .5, 1.4); if (w.score === 100) { add(3.9, 'pop', .8, -.6); add(4.4, 'pop', .8, .6, 1.1); } } else if (good) { add(3.35, 'ohh', .5, 0, 1.02); add(3.4, 'bed', .7, .4); add(5.2, 'bed', .35, 1.4); add(3.5, 'claps', .5); } else { add(3.4, 'bed', .22, .8); add(3.5, 'claps', .4); add(3.5, 'ding', .4); }
  } else if (scene === 'card') {
    add(0, 'music', best ? .95 : .8, .3, 18000); add(0, 'rise', .7, -.4); add(.4, 'fall', .6, .4); add(1.05, 'boom', best ? .8 : .45); add(1.05, 'gold', good ? .9 : .6); add(.6, 'bed', best ? .8 : good ? .5 : .18, .5); add(3, 'bed', best ? .42 : .15, 2); add(1.8, 'claps', best ? .7 : .45); if (best) add(.6, 'ohh', .6, 0, 1.12);
  }
  return c.sort((a, b) => a[0] - b[0]);
}
const KEEP = 'jofa-sound'; export const wanted = () => { try { return localStorage.getItem(KEEP) !== 'off'; } catch { return true; } };
const files = new Map(), load = (x, n) => { if (!files.has(n)) files.set(n, fetch(`/snd/${n}.m4a`).then(r => { if (!r.ok) throw Error(n); return r.arrayBuffer(); }).catch(e => { files.delete(n); throw e; })); return files.get(n).then(b => x.decodeAudioData(b.slice(0))); };
// Call this from a tap: phones only allow sound that somebody asked for. It is null where there is no sound at all.
// With "tape" it is also handed to a recording, which has sound even when the phone is muted.
export function sound(w, { calm, tape } = {}) {
  const A = globalThis.AudioContext || globalThis.webkitAudioContext; if (!A) return null; let x; try { x = new A(); } catch { return null; }
  const all = x.createGain(), soft = x.createDynamicsCompressor(), tune = x.createGain(), open = x.createBiquadFilter(), bed = x.createGain(); let fx, dead = false, live = [], now = null, on = wanted(); const ears = x.createGain(), reel = tape && x.createMediaStreamDestination?.();
  all.gain.value = on || tape ? 1 : 0; ears.gain.value = on ? 1 : 0; soft.threshold.value = -9; soft.ratio.value = 5; all.connect(soft).connect(ears).connect(x.destination); if (reel) soft.connect(reel); open.type = 'lowpass'; open.frequency.value = 420; tune.gain.value = 0; bed.gain.value = 0; open.connect(tune).connect(all); bed.connect(all); x.resume?.().catch?.(() => {});
  const loop = (b, to, [a, len]) => { const s = x.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = a; s.loopEnd = a + len; s.connect(to); s.start(0, a); }, slide = (p, v, at, over) => { p.cancelScheduledValues(at); p.setTargetAtTime(v, at, Math.max(.01, over / 3)); };
  function hush() { for (const [s, g] of live) { try { g.gain.setTargetAtTime(0, x.currentTime, .06); s.stop(x.currentTime + .3); } catch { /* it had already ended */ } } live = []; }
  function play() {
    if (!fx || !now || dead) return; const gone = (performance.now() - now.at) / 1e3, t0 = x.currentTime - gone; hush(); [tune.gain, bed.gain, open.frequency].forEach(p => p.cancelScheduledValues(x.currentTime));
    for (const [t, n, g, p, r] of cues(now.scene, w)) {
      const at = Math.max(x.currentTime, t0 + t); if (n === 'bed') { bed.gain.setTargetAtTime(g * .5, at, p / 3); continue; } if (n === 'music') { tune.gain.setTargetAtTime(g * .55, at, p / 3); open.frequency.setTargetAtTime(r, at, p / 3); continue; }
      if (calm || t < gone - .05) continue; const s = x.createBufferSource(), v = x.createGain(), [a, len] = SPOT[n]; s.buffer = fx; s.playbackRate.value = r; v.gain.value = g; s.connect(v); if (x.createStereoPanner && p) { const q = x.createStereoPanner(); q.pan.value = p; v.connect(q).connect(all); } else v.connect(all); s.start(at, a, len); live.push([s, v]);
    }
  }
  const ready = Promise.all([load(x, 'fx').then(b => { if (dead) return; fx = b; loop(b, bed, SPOT.bed); play(); }).catch(() => {}), load(x, mood(w.score)).then(b => { if (!dead) loop(b, open, SPOT[mood(w.score)]); }).catch(() => {})]);
  const away = () => { if (dead) return; if (document.hidden) { hush(); x.suspend(); } else x.resume(); }; document.addEventListener('visibilitychange', away);
  return {
    ready, stream: reel?.stream,
    show(scene) { now = { scene, at: performance.now() }; play(); },
    get on() { return on; }, set on(v) { on = v; slide(all.gain, v ? 1 : 0, x.currentTime, .15); if (v) x.resume(); try { localStorage.setItem(KEEP, v ? 'on' : 'off'); } catch { /* it lasts for this visit only */ } },
    stop() { if (dead) return; dead = true; document.removeEventListener('visibilitychange', away); all.gain.cancelScheduledValues(x.currentTime); all.gain.setTargetAtTime(0, x.currentTime, .1); setTimeout(() => x.close().catch(() => {}), 450); },
  };
}
