// Makes the chat's tone from plain arithmetic, so there is nothing to license: two soft notes, a quarter of a second apart.
// Run: node tools/tone.mjs   (needs ffmpeg). It writes public/snd/chat.m4a.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
const SR = 44100, N = Math.round(SR * .75), s = new Float32Array(N);
for (const [at, f] of [[0, 659.25], [.11, 987.77]]) for (let i = Math.round(at * SR); i < N; i++) { const t = i / SR - at; s[i] += (Math.sin(2 * Math.PI * f * t) + .28 * Math.sin(4 * Math.PI * f * t) * Math.exp(-t * 14)) * Math.exp(-t * 7.5) * Math.min(1, t * 220) * .42; }
const pcm = Buffer.alloc(N * 2); s.forEach((v, i) => pcm.writeInt16LE(Math.round(Math.tanh(v * Math.min(1, (N - i) / 2000)) * 30000), i * 2));
const f = path.join(os.tmpdir(), 'jofa-tone.raw'); fs.writeFileSync(f, pcm); execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 's16le', '-ar', SR, '-ac', 1, '-i', f, '-c:a', 'aac', '-b:a', '96k', 'public/snd/chat.m4a']); fs.rmSync(f);
