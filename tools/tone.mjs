// Makes the chat's tone from plain arithmetic, so there is nothing to license.
// Run: node tools/tone.mjs [name] [file]   (needs ffmpeg). Without a file it writes public/snd/chat.m4a.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
const SR = 44100, TAU = 2 * Math.PI, [name = 'velvet', out = 'public/snd/chat.m4a'] = process.argv.slice(2);
// Each note is [start, pitch, loudness]. Each voice says how one note sounds t seconds after it starts.
const wood = (f, t) => Math.sin(TAU * f * t) * Math.exp(-t * 7) + .32 * Math.sin(TAU * f * 3.93 * t) * Math.exp(-t * 26) + .1 * Math.sin(TAU * f * 9.6 * t) * Math.exp(-t * 60);
const glass = (f, t) => Math.sin(TAU * f * t + 1.5 * Math.exp(-t * 6) * Math.sin(TAU * f * 3.5 * t)) * Math.exp(-t * 4.2) + .25 * Math.sin(TAU * f * 2.003 * t) * Math.exp(-t * 6);
const keys = (f, t) => (Math.sin(TAU * f * t + .9 * Math.exp(-t * 9) * Math.sin(TAU * f * t)) + .22 * Math.sin(TAU * f * 1.004 * t)) * Math.exp(-t * 4.6) + .3 * Math.sin(TAU * f / 2 * t) * Math.exp(-t * 8);
const drop = (f, t) => Math.sin(TAU * f * (t + .018 * (1 - Math.exp(-t * 34)) * 1.9)) * Math.exp(-t * 15);
const TONES = {
  velvet: { voice: keys, long: 1.5, wet: .3, notes: [[0, 440, .8], [.09, 554.37, .8], [.18, 830.61, 1]] }, // warm electric keys, three notes going up
  marimba: { voice: wood, long: 1.1, wet: .2, notes: [[0, 783.99, .9], [.12, 1174.66, 1]] }, // two soft wooden notes
  glass: { voice: glass, long: 1.7, wet: .34, notes: [[0, 1108.73, .7], [.14, 830.61, .9]] }, // two clear bells, coming down
  drop: { voice: drop, long: .7, wet: .16, notes: [[0, 587.33, .9], [.1, 880, 1]] }, // a quick double water drop
};
const { voice, long, wet, notes } = TONES[name], N = Math.round(SR * long), dry = new Float32Array(N), room = new Float32Array(N);
for (const [at, f, v] of notes) for (let i = Math.round(at * SR); i < N; i++) { const t = i / SR - at; dry[i] += voice(f, t) * v * Math.min(1, t * 350); }
for (const [d, g] of [[1687, .7], [1931, .68], [2203, .66], [2417, .64]]) { const b = new Float32Array(N); let low = 0; for (let i = d; i < N; i++) { low += (b[i - d] - low) * .45; b[i] = dry[i - d] + low * g; room[i] += b[i] / 4; } } // a small, soft room
const s = dry.map((v, i) => (v + room[i] * wet * 2) * Math.min(1, ((N - i) / (SR * .25)) ** 1.5)), top = s.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
const pcm = Buffer.alloc(N * 2); s.forEach((v, i) => pcm.writeInt16LE(Math.round(v / top * 24000), i * 2));
const f = path.join(os.tmpdir(), `jofa-tone-${name}.raw`); fs.writeFileSync(f, pcm); execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 's16le', '-ar', SR, '-ac', 1, '-i', f, '-c:a', 'aac', '-b:a', '96k', out]); fs.rmSync(f);
