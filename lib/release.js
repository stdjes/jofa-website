// When a new version goes live, every owner gets its changelog and a short guide to what is new by email, once: in the email itself and as text files.
// The changelog is CHANGELOG.md, built in with the pages. A version counts as out once it has a "Released" line under its name.
import { db, tx } from '#platform';
import './db.js';
import { SITE_URL } from './config.js';
import { changelog, guide } from '../dist/server/entry-server.js';
import { letter, post } from './mail.js';
import { SENDING } from './send.js';
const DAY = 864e5, num = v => v.split('.').reduce((n, x, i) => n + Number(x) * [1e6, 1e3, 1][i], 0);
// Plain words from the file's markings: no # or **, and a blank line around each heading.
const plain = s => s.replace(/^#+ +/gm, '').replace(/\*\*/g, '').replace(/\n{3,}/g, '\n\n').trim();
export const versions = (md = changelog) => md.split(/^## Version +/m).slice(1).flatMap(s => { const m = /^(\d+\.\d+(?:\.\d+)?)\s+Released (.+?)\s*\n([\s\S]*)$/.exec(s); return m ? [{ name: m[1], n: num(m[1]), day: m[2], text: plain(m[3]) }] : []; }).sort((a, b) => b.n - a.n);
// How to use what a version added, from UPDATE-GUIDE.md. A version with nothing to learn has no guide.
export const guides = (md = guide) => new Map(md.split(/^## Version +/m).slice(1).map(s => { const [, name, text] = /^(\S+)\s*\n([\s\S]*)$/.exec(s); return [name, plain(text)]; }));
// "fresh" holds the newest version first, then any others that came out since the last email.
export function releaseMail(a, fresh, before, how = guides()) {
  const [v] = fresh, log = fresh.map(x => `Version ${x.name}\nReleased ${x.day}\n\n${x.text}`).join('\n\n\n'), learn = fresh.filter(x => how.get(x.name)), steps = learn.map(x => `${learn.length > 1 ? `Version ${x.name}\n\n` : ''}${how.get(x.name)}`).join('\n\n\n');
  return { to: a.login, subject: `JOFA website updated to version ${v.name}`,
    text: letter(a.name, `A new version of the JOFA website is now live.\n\nVersion: ${v.name}\nReleased: ${v.day}\n${before ? `Version before this: ${before}\n` : ''}Website: ${SITE_URL}\n\nYou do not need to do anything. The website and the admin are already up to date, and your content has not changed.\n\n${steps ? `HOW TO USE WHAT'S NEW\n\n${steps}\n\n\n` : ''}CHANGELOG\n\n${log}\n\n${steps ? 'The changelog and the guide are attached as text files.' : 'The same changelog is attached as a text file.'} You are getting this because you are an owner.`),
    files: [{ name: `JOFA website ${v.name} changelog.txt`, text: `JOFA website changelog\n\n${log}\n` }, ...(steps ? [{ name: `JOFA website ${v.name} guide.txt`, text: `How to use what's new in the JOFA website, version ${v.name}\n\n${steps}\n` }] : [])] };
}
export function announce(md = changelog, now = Date.now(), how = guides()) {
  if (!SENDING) return 0; const last = db.prepare("SELECT value FROM switches WHERE name='version'").get()?.value || 0, all = versions(md), fresh = all.filter(v => v.n > last); if (!fresh.length) return 0;
  const owners = db.prepare('SELECT id, name, login FROM admins WHERE main=2 AND active=1').all(), before = all.find(v => v.n === last)?.name;
  tx(() => { db.prepare("INSERT INTO switches(name, value) VALUES('version', ?) ON CONFLICT(name) DO UPDATE SET value=excluded.value").run(fresh[0].n); for (const a of owners) post(a.id, 'version', now + 2 * DAY, releaseMail(a, fresh, before, how)); });
  return owners.length;
}
