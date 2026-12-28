// Reads a JOFA card from the camera or a photo. The scanning page and the voting page both use it.
let reader; export const read = async (source, w, h, max = 720) => {
  reader ||= import('jsqr').then(m => m.default?.default || m.default, e => { reader = null; throw e; }); const f = await reader, k = Math.min(1, max / Math.max(w, h)), c = read.c ||= document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(source, 0, 0, c.width, c.height); return f(x.getImageData(0, 0, c.width, c.height).data, c.width, c.height, { inversionAttempts: 'dontInvert' })?.data || '';
};
// A short sound and a buzz, so the coach does not have to look at the phone for every card.
let ear; export const beep = good => { try { navigator.vibrate?.(good ? 80 : [80, 60, 80]); ear ||= new AudioContext(); ear.resume(); const o = ear.createOscillator(), g = ear.createGain(), t = ear.currentTime; o.frequency.value = good ? 880 : 220; g.gain.setValueAtTime(.15, t); g.gain.exponentialRampToValueAtTime(.001, t + .25); o.connect(g).connect(ear.destination); o.start(t); o.stop(t + .26); } catch { /* no sound here */ } };
