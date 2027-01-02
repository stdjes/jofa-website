// Puts the built site on Cloudflare. Run by "npm run deploy:cloudflare". The admin's own address is private: it is read from data/admin-site.txt
// and is never in the code. Always publish this way, because publishing without that address would take the admin off it.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
const ROOT = path.resolve(import.meta.dirname, '..'), HOST = 'johnnyfootballacademy.com', file = path.join(ROOT, 'data/admin-site.txt'), own = fs.existsSync(file) ? fs.readFileSync(file, 'utf8').trim() : '';
if (own && !/^https:\/\/[a-z0-9-]{3,40}\.johnnyfootballacademy\.com$/.test(own)) throw new Error('data/admin-site.txt must hold one full address, such as https://name.' + HOST);
const r = spawnSync(path.join(ROOT, 'node_modules/.bin/wrangler'), ['deploy', ...[HOST, 'www.' + HOST].flatMap(h => ['--route', h + '/*']), ...(own ? ['--domain', new URL(own).host] : [])], { cwd: ROOT, stdio: 'inherit' });
process.exit(r.status ?? 1);
