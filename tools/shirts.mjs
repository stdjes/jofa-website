// Makes any missing shirt picture: numbers 1 to 99, the same in the goalkeeper's colours (K2 to K99), and the positions.
// Each number is drawn twice: from behind for line-ups (j-9) and from the front for the player cards (f-9).
// Needs Chrome and cwebp. Usage: node tools/shirts.mjs, or "node tools/shirts.mjs all" to redraw every one after a kit change.
// Name some shirts to redraw only those: node tools/shirts.mjs 9 K22 f-9
import { spawn, execFileSync } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const root = path.join(import.meta.dirname, '..'), out = path.join(root, 'public/img'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'shirts-'));
const only = process.argv.slice(2), every = ['GK', 'DF', 'MF', 'FW', 'q', ...Array.from({ length: 99 }, (_, i) => String(i + 1)).flatMap(n => n === '1' ? [n] : [n, 'K' + n])].flatMap((n, i) => i < 5 ? [n] : [n, 'f-' + n]).concat('f-0', 'f-K0', 'f-d'), file = n => `${out}/${n.startsWith('f-') ? n : 'j-' + n}.webp`, want = only[0] === 'all' ? every : only.length ? every.filter(n => only.includes(n)) : every.filter(n => !fs.existsSync(file(n))); console.log(want.length, 'to make');
const font = path.join(root, 'node_modules/@fontsource-variable/urbanist/files/urbanist-latin-wght-normal.woff2');
const server = http.createServer((q, r) => { const f = q.url.endsWith('.woff2') ? font : /crest-(dark|light)\.webp$/.test(q.url) ? path.join(out, path.basename(q.url)) : path.join(import.meta.dirname, q.url.endsWith('head.svg') ? 'head.svg' : q.url.includes('front') ? 'front.html' : 'shirt.html'); r.setHeader('Content-Type', f === font ? 'font/woff2' : f.endsWith('.webp') ? 'image/webp' : f.endsWith('.svg') ? 'image/svg+xml' : 'text/html'); r.end(fs.readFileSync(f)); }).listen(0, '127.0.0.1'); await new Promise(r => server.once('listening', r));
const chrome = spawn(process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--remote-debugging-port=0', '--no-first-run', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', `--user-data-dir=${tmp}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const port = await new Promise(r => { let s = ''; chrome.stderr.on('data', d => { s += d; const m = s.match(/127\.0\.0\.1:(\d+)/); if (m) r(m[1]); }); });
async function worker() {
  const t = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json(), ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise(r => { ws.onopen = r; });
  let id = 0; const w = new Map(); ws.onmessage = m => { const d = JSON.parse(m.data); w.get(d.id)?.(d); }; const S = (method, params = {}) => new Promise(r => { w.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  while (want.length) {
    const n = want.shift(); await S('Page.navigate', { url: `http://127.0.0.1:${server.address().port}/tools/${n.startsWith('f-') ? 'front' : 'shirt'}.html?${n}#${n.replace('f-', '')}` });
    let d; for (let i = 0; i < 300 && !d; i++) { await new Promise(r => setTimeout(r, 100)); d = (await S('Runtime.evaluate', { expression: "document.title==='ok'&&(c=>{if(c.width<1600)return c.toDataURL('image/png');const o=document.createElement('canvas');o.width=640;o.height=624;const x=o.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(c,0,0,640,624);return o.toDataURL('image/png')})(document.querySelector('canvas'))", returnByValue: true })).result?.result?.value; } if (!d) throw new Error('no picture for ' + n);
    fs.writeFileSync(`${tmp}/${n}.png`, Buffer.from(d.split(',')[1], 'base64')); execFileSync('cwebp', ['-quiet', '-q', n.startsWith('f-') ? '76' : '82', '-resize', ...(n.startsWith('f-') ? ['640', '624'] : ['400', '440']), `${tmp}/${n}.png`, '-o', file(n)]);
  } ws.close();
}
await Promise.all([1, 2, 3, 4].map(worker)); chrome.kill(); server.close(); console.log('done');
