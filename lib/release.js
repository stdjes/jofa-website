// When an official release goes live, every owner gets an email, once: the main changes, with a PDF guide to what is new and the full changelog attached.
// A release is official when its part of the changelog has the line OFFICIAL. Every other version goes live quietly, and the next official release's
// email lists it too, so nothing is ever left out.
// The changelog is CHANGELOG.md, built in with the pages. A version counts as out once it has a "Released" line under its name.
import { db, tx } from '#platform';
import './db.js';
import { SITE_URL } from './config.js';
import { changelog, guides } from '../dist/server/entry-server.js';
import { letter, post } from './mail.js';
import { SENDING } from './send.js';
export const OFFICIAL = '<!-- Official release: email the owners -->';
const DAY = 864e5, num = v => v.split('.').reduce((n, x, i) => n + Number(x) * [1e6, 1e3, 1][i], 0);
// Plain words from the file's markings: no # or **, and a blank line around each heading.
const plain = s => s.replace(/<!--[\s\S]*?-->/g, '').replace(/^#+ +/gm, '').replace(/\*\*/g, '').replace(/\n{3,}/g, '\n\n').trim();
export const versions = (md = changelog) => md.split(/^## Version +/m).slice(1).flatMap(s => { const m = /^(\d+\.\d+(?:\.\d+)?)\s+Released (.+?)\s*\n([\s\S]*)$/.exec(s); return m ? [{ name: m[1], n: num(m[1]), day: m[2], text: plain(m[3]), official: m[3].includes(OFFICIAL) }] : []; }).sort((a, b) => b.n - a.n);
// The main changes only: the first line of each numbered area, or the first few lines of a small version.
export const main = text => { const areas = [...text.matchAll(/^\d+\. (.+)\n\n- (.+)$/gm)].map(m => `- ${m[1]}: ${m[2]}`); return (areas.length ? areas : text.split('\n').filter(l => l.startsWith('- ')).slice(0, 3)).join('\n'); };
// "fresh" holds the newest version first, then any others that came out since the last email. The email stays short: the PDF guide and the changelog carry the rest.
export function releaseMail(a, fresh, before, pdfs = Object.keys(guides)) {
  const [v] = fresh, log = fresh.map(x => `Version ${x.name}\nReleased ${x.day}\n\n${x.text}`).join('\n\n\n'), learn = fresh.filter(x => pdfs.includes(x.name));
  return { to: a.login, subject: `JOFA website updated to version ${v.name}`,
    text: letter(a.name, `A new version of the JOFA website is now live.\n\nVersion: ${v.name}\nReleased: ${v.day}\n${before ? `Version before this: ${before}\n` : ''}Website: ${SITE_URL}\n\nMAIN CHANGES\n\n${fresh.map(x => `${fresh.length > 1 ? `Version ${x.name}\n` : ''}${main(x.text)}`).join('\n\n')}\n\n${learn.length ? 'View the full details in the attached PDF guide. It shows how to use each change, step by step, with pictures. The complete changelog is attached too.' : 'The complete changelog is attached.'}\n\nYou do not need to do anything. The website is already up to date, and your content has not changed.\n\nYou are getting this because you are an owner.`),
    files: [...learn.map(x => ({ name: `JOFA website ${x.name} guide.pdf`, guide: x.name })), { name: `JOFA website ${v.name} changelog.txt`, text: `JOFA website changelog\n\n${log}\n` }] };
}
export function announce(md = changelog, now = Date.now(), pdfs = Object.keys(guides)) {
  if (!SENDING) return 0; const last = db.prepare("SELECT value FROM switches WHERE name='version'").get()?.value || 0, all = versions(md), top = all.find(v => v.official)?.n || 0, fresh = all.filter(v => v.n > last && v.n <= top); if (!fresh.length) return 0;
  const owners = db.prepare('SELECT id, name, login FROM admins WHERE main=2 AND active=1').all(), before = all.find(v => v.n === last)?.name;
  tx(() => { db.prepare("INSERT INTO switches(name, value) VALUES('version', ?) ON CONFLICT(name) DO UPDATE SET value=excluded.value").run(fresh[0].n); for (const a of owners) post(a.id, 'version', now + 2 * DAY, releaseMail(a, fresh, before, pdfs)); });
  return owners.length;
}
