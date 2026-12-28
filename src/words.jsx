// The words on the page: the academy's own where an admin has changed them, the original ones everywhere else.
import { WORDS, fill } from '../lib/copy.js';
let own = {};
export const useWords = w => { own = w || {}; };
export const t = (k, v) => { const s = own[k] ?? WORDS[k]; return typeof s === 'string' ? fill(s, v) : s; };
// A longer text: an empty line starts a new paragraph and ## makes a heading. {phone} and the like become links.
export const rich = (k, links) => t(k).split(/\n{2,}/).map(s => s.trim()).filter(Boolean).map((s, i) => { const head = s.startsWith('## '), x = (head ? s.slice(3) : s).split(/\{(\w+)\}/).map((y, n) => n % 2 ? Object.hasOwn(links, y) ? <a key={n} href={links[y][1]}>{links[y][0]}</a> : `{${y}}` : y); return head ? <h2 key={i}>{x}</h2> : <p key={i}>{x}</p>; });
