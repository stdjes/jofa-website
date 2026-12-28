// The emails JOFA sends to people who fill in a form. Each one is written and stored, locked, the moment it is due.
// Sending is connected when the site moves to its hosting. The sender must skip any email over two days old, and an
// "accepted" email whose form is no longer accepted.
// An email can be read by anyone who opens the inbox, so none of them holds a child's name, age, medical notes or answers.
import { db } from '#platform';
import { lock, unlock } from './box.js';
import { TEAM_FORMS } from './fields.js';
const first = s => String(s || '').trim().split(/\s+/)[0] || 'there';
const row = (sql, ...a) => db.prepare(sql).get(...a);
const sign = () => { const d = row('SELECT phone, email FROM details WHERE id=1'); return `Kind regards,\nJohnny Football Academy (JOFA)\n${d.phone}\n${d.email}`; };
const teamName = k => row('SELECT name FROM teams WHERE slug=?', k)?.name || 'JOFA';
const WORDS = {
  'team received': v => [`We have received your JOFA ${v.team} registration`, `Thank you for registering ${v.own ? '' : 'your child '}with JOFA ${v.team}. Your form has reached us safely.\n\nWhat happens next:\n1. The ${v.team} coach reads your form.\n2. The coach calls ${v.own ? 'you' : 'you, on the number you gave us,'} to answer your questions and agree a day for the first session.\n3. We email you when the place is confirmed.\n\nFor the first session, please bring boots, long socks, shin pads and a full bottle of water with the player's name on it.\n\nIf anything on your form needs to change, reply to this email or call us.`],
  'team accepted': v => [`Your place with JOFA ${v.team} is confirmed`, `Good news. ${v.own ? 'Your place' : "Your child's place"} with JOFA ${v.team} is confirmed, and we are pleased to welcome you to the academy.\n\nThe weekly timetable is on the Training page of our website, and any change shows there first. If you have not yet agreed a day for the first session, the coach will call you.\n\nPlease arrive a few minutes early, with boots, long socks, shin pads and water.`],
  'partner received': () => ['Thank you for offering to partner with JOFA', 'Thank you for getting in touch about partnering with Johnny Football Academy. We have received your message.\n\nSomeone from our team will reach out to you to talk about how you would like to help and what it would mean for our young players.\n\nWe look forward to having you on board.'],
  'partner accepted': () => ['Welcome on board as a JOFA partner', 'We are pleased to confirm our partnership. Your support helps young players in Okpanam and Asaba train, travel and play.\n\nSomeone from our team will contact you with the next steps, including how your name or logo will appear.\n\nThank you for believing in our players.'],
  'volunteer received': () => ['Thank you for offering to volunteer with JOFA', 'Thank you for offering your time to Johnny Football Academy. We have received your form.\n\nSomeone from the academy will read it and contact you about where you could help. Because many of our players are children, we speak with every volunteer before they begin.'],
  'volunteer accepted': () => ['Welcome to the JOFA volunteers', 'We would be glad to have you with us as a volunteer.\n\nSomeone from the academy will contact you to agree your first day and introduce you to the coaches.\n\nThank you for giving your time to our players.'],
  'contact received': () => ['We have received your message', 'Thank you for contacting Johnny Football Academy. Your message has reached us, and someone from our team will reply.\n\nIf it is urgent, please call us.'],
};
const DAY = 864e5, adult = dob => !!dob && Date.now() - Date.parse(dob) > 18 * 365.25 * DAY;
export function write(kind, what, v) {
  const team = TEAM_FORMS.includes(kind), w = WORDS[`${team ? 'team' : kind} ${what}`]; if (!w) return null; const own = team && adult(v.dob) && !!v.email, to = own ? v.email : team ? v.gemail : v.email; if (!to) return null;
  const [subject, body] = w({ team: team && teamName(kind), own }); return { to, subject, text: `Dear ${first(own || !team ? v.name : v.guardian)},\n\n${body}\n\n${sign()}` };
}
// A form is stored even if its email cannot be written.
export function queue(e, what, now = Date.now()) { try { const m = write(e.kind, what, unlock(e.box, `${e.kind} ${e.once}`)); if (m) db.prepare('INSERT INTO mails(entry_id, kind, at, box) VALUES(?,?,?,?)').run(e.id, what, new Date(now).toISOString(), lock(m, `mail ${e.id} ${what}`)); } catch (x) { console.error('email not written', x.message); } }
export const mailsFor = id => db.prepare('SELECT id, kind, at, status, box FROM mails WHERE entry_id=? ORDER BY id').all(id).flatMap(({ box, ...m }) => { try { return [{ ...m, ...unlock(box, `mail ${id} ${m.kind}`) }]; } catch { return []; } });
// Every email as it would read, for the admin to look through.
const SAMPLE = [['starters', 'Registration received'], ['partner', 'Partner form received'], ['volunteer', 'Volunteer form received'], ['contact', 'Message received']];
export const samples = () => SAMPLE.flatMap(([kind, name]) => ['received', 'accepted'].map(what => { const m = write(kind, what, { name: 'Name', guardian: 'Name', email: 'x', gemail: 'x' }); return m && { name: what === 'received' ? name : name.replace(/(form )?received/, 'accepted'), when: what === 'received' ? 'Goes out as soon as the form arrives' : 'Goes out when you mark the form as accepted', subject: m.subject, text: m.text }; }).filter(Boolean));
