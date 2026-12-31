// Gathers the built files for Cloudflare, with the same protective headers as the pages. Run after "npm run build".
import fs from 'node:fs';
import path from 'node:path';
import { headers } from '../lib/headers.js';
const from = path.resolve(import.meta.dirname, '../dist/client'), out = path.join(import.meta.dirname, 'dist');
fs.rmSync(out, { recursive: true, force: true });
fs.cpSync(from, out, { recursive: true, filter: f => !['.vite', '.DS_Store'].includes(path.basename(f)) });
const h = Object.entries(headers(!process.argv.includes('--local'))).map(([k, v]) => `  ${k}: ${v}`).join('\n');
fs.writeFileSync(path.join(out, '_headers'), `/*\n${h}\n  Cache-Control: public, max-age=3600\n\n/assets/*\n  ! Cache-Control\n  Cache-Control: public, max-age=31536000, immutable\n`);
