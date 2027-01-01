import { emailWrong, phoneWrong } from './valid.js';
// Every public form, described once. The page draws from this list and the server checks against it,
// so the two can never disagree. Nothing outside the list is ever stored.
const name = (k, label, x) => ({ k, label, type: 'name', hint: 'First and last name', req: 1, max: 80, auto: 'off', ...x });
const phone = (k, label, x) => ({ k, label, type: 'tel', hint: '0800 000 0000', req: 1, max: 24, auto: 'off', ...x });
const email = (k, label, x) => ({ k, label, type: 'email', hint: 'name@example.com', max: 120, auto: 'off', ...x });
const text = (k, label, hint, x) => ({ k, label, type: 'text', hint, max: 120, auto: 'off', ...x });
const pick = (k, label, hint, opts, x) => ({ k, label, type: 'select', hint, opts, ...x });
const dob = { k: 'dob', label: 'Date of birth', type: 'date', req: 1, auto: 'off' };
const place = pick('position', 'Position', 'Choose a position', ['Goalkeeper', 'Defender', 'Midfielder', 'Forward', 'Not sure yet'], { req: 1 });
const parent = x => [name('guardian', 'Parent or guardian', { ...x }), pick('relation', 'Relationship', 'Choose one', ['Mother', 'Father', 'Guardian', 'Other family'], { req: 1, ...x }), phone('gphone', 'Parent phone', { ...x }), email('gemail', 'Parent email', { req: 1, ...x })];
const agree = [
  { k: 'consent', type: 'check', req: 1, label: 'I agree to JOFA storing these details to manage training and matches. For a player under 18, I am the parent or guardian.' },
  { k: 'photos', type: 'check', label: 'JOFA may use photos and videos of the player on its website and social pages. This is optional.' },
];
const player = name('name', "Player's full name", { wide: 1 }), school = text('school', 'School', 'School and class');
// Ways a business can help: the cards on the Partners page and the choices in its form.
export const HELP = [['kit', 'Kits', "Put your name on a team's shirt"], ['ba', 'Equipment', 'Balls, cones, bibs and goals'], ['pin', 'Travel', 'Help a team get to away matches'], ['ppl', 'Player fund', 'Cover fees for a player in need'], ['cam', 'Media', 'Photos, videos and match coverage'], ['med', 'Medical support', 'First aid, check-ups and physiotherapy'], ['bot', 'Food and water', 'Keep players fed on training and match days'], ['frm', 'School support', 'Books, fees and learning for young players']];
export const FORMS = {
  starters: [name('name', "Child's full name", { wide: 1 }), dob, school, ...parent(), text('collect', 'Who can collect your child?', 'Name and phone number', { req: 1, wide: 1 }), { k: 'medical', label: 'Allergies or medical needs', type: 'area', hint: 'Tell us anything a coach should know', max: 600, wide: 1, auto: 'off' }, ...agree],
  promise: [player, dob, place, school, pick('kit', 'Kit size', 'Choose a size', ['Age 7 to 8', 'Age 9 to 10', 'Age 11 to 12', 'Age 13 to 14', 'Adult small']), ...parent(), ...agree],
  talents: [player, dob, place, text('club', 'Previous club', 'Leave blank if none'), pick('foot', 'Stronger foot', 'Choose one', ['Right', 'Left', 'Both']), ...parent(), ...agree],
  elites: [player, dob, place, phone('phone', 'Player phone'), email('email', 'Player email', { req: 1 }), text('club', 'Previous club', 'Club and season'), { k: 'video', label: 'Match video link', type: 'url', hint: 'YouTube or Drive link', max: 300, auto: 'off' }, text('emergency', 'Emergency contact', 'Name and phone number', { req: 1, wide: 1 }), ...parent({ minor: 1 }), ...agree],
  sempres: [player, dob, place, pick('played', 'Played before?', 'Yes or no', ['Yes', 'No']), school, ...parent({ minor: 1 }), phone('phone', 'Player phone', { adult: 1 }), email('email', 'Player email', { req: 1, adult: 1 }), ...agree],
  partner: [text('business', 'Business name', 'Your business', { req: 1, auto: 'organization' }), name('name', 'Your name', { auto: 'name' }), phone('phone', 'Phone', { auto: 'tel' }), email('email', 'Email', { req: 1, auto: 'email' }), pick('help', 'How would you like to help?', 'Choose one', [...HELP.map(h => h[1]), 'Something else'], { req: 1, wide: 1 }), { k: 'message', label: 'Anything else?', type: 'area', hint: 'Tell us a little more', max: 1200, wide: 1 }],
  volunteer: [name('name', 'Your name', { auto: 'name' }), pick('role', 'How would you like to help?', 'Choose a role', ['Assistant coach', 'Fitness coach', 'Medical help', 'Scout', 'Intern'], { req: 1 }), phone('phone', 'Phone', { auto: 'tel' }), email('email', 'Email', { req: 1, auto: 'email' }), text('when', 'When are you free?', 'For example, Saturday mornings', { wide: 1 }), { k: 'message', label: 'Your experience', type: 'area', hint: 'Coaching, medical training or anything useful', max: 1200, wide: 1 }],
  contact: [name('name', 'Your name', { auto: 'name' }), phone('phone', 'Phone', { auto: 'tel' }), email('email', 'Email', { req: 1, wide: 1, auto: 'email' }), { k: 'message', label: 'Message', type: 'area', hint: 'What would you like to ask?', req: 1, max: 2000, wide: 1 }],
};
export const TEAM_FORMS = ['starters', 'promise', 'talents', 'elites', 'sempres'];
export function ageOn(dob, today) {
  const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(dob || ''); if (!m) return null;
  const d = new Date(dob + 'T00:00:00Z'); if (isNaN(d) || d.toISOString().slice(0, 10) !== dob) return null;
  const [y, a, b] = today.split('-').map(Number); return y - m[1] - (a < +m[2] || (a === +m[2] && b < +m[3]) ? 1 : 0);
}
// Which questions apply: some are only for under-18s, one only for adults.
export const asked = (form, v, today) => { const age = ageOn(v.dob, today), minor = age !== null && age < 18; return FORMS[form].filter(f => (!f.minor || minor) && (!f.adult || !minor)); };
const tidy = (s, lines) => String(s).normalize('NFC').replace(lines ? /[\u0000-\u0009\u000b-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g : /[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, ' ').trim();
export function check(form, v, today) {
  const clean = {}, errors = {};
  for (const f of asked(form, v, today)) {
    const raw = v[f.k], bad = m => { errors[f.k] = m; };
    if (f.type === 'check') { clean[f.k] = raw === true; if (f.req && raw !== true) bad('Tick this box so we can store your form.'); continue; }
    if (raw !== undefined && typeof raw !== 'string') { bad('Check this answer.'); continue; }
    const s = tidy(raw || '', f.type === 'area');
    if (!s) { if (f.req) bad(f.type === 'select' ? 'Choose one.' : f.type === 'date' ? 'Add the date of birth.' : 'Please fill this in.'); else clean[f.k] = ''; continue; }
    if (s.length > (f.max || 120)) { bad(`Keep this under ${f.max || 120} characters.`); continue; }
    if (f.type === 'name' && !/^[\p{L}\p{M}][\p{L}\p{M}'’ .-]+$/u.test(s)) bad('Use letters only. For example, Chinedu Okafor.');
    else if (f.type === 'tel' && phoneWrong(s)) bad(phoneWrong(s));
    else if (f.type === 'email' && emailWrong(s)) bad(emailWrong(s));
    else if (f.type === 'select' && !f.opts.includes(s)) bad('Choose one from the list.');
    else if (f.type === 'url' && !/^https:\/\/[^\s<>"]+\.[^\s<>"]+$/i.test(s)) bad('Paste the full link. It starts with https://');
    else if (f.type === 'date') { const a = ageOn(s, today); if (a === null || a > 90 || s > today) bad(s > today ? 'This date has not come yet. Check the year.' : 'Check the date of birth. For example, 14 March 2014.'); else if (a < 5) bad('JOFA players start at age five.'); }
    clean[f.k] = s;
  }
  return { clean, errors };
}
