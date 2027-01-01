// What counts as a proper email address or phone number, for every form. Each answer says what is wrong and shows what is expected.
const LIKE = { 'gmail.com': 'gmial.com gmai.com gmal.com gamil.com gmil.com gnail.com gmaill.com gmaii.com gmail.co gmail.cm gmail.om gemail.com', 'yahoo.com': 'yaho.com yahooo.com yhoo.com yahho.com yahoo.co yahoo.cm yahoo.om', 'hotmail.com': 'hotmial.com hotmai.com hotmil.com hotmal.com hotmail.co', 'outlook.com': 'outlok.com outloo.com outlok.co outlook.co outlook.cm', 'icloud.com': 'iclod.com icloud.co iclould.com icoud.com' };
const SLIPS = new Map(Object.entries(LIKE).flatMap(([right, l]) => l.split(' ').map(x => [x, right])));
export function emailWrong(s) {
  const at = s.split('@'), [name, home = ''] = at, place = home.toLowerCase(), eg = 'For example, name@gmail.com.';
  if (/\s/.test(s)) return `An email address has no spaces. ${eg}`; if (at.length < 2) return `An email address needs an @ sign. ${eg}`; if (at.length > 2) return `An email address has only one @ sign. ${eg}`; if (!name) return `Add the part before the @ sign. ${eg}`;
  if (!/^[^<>"(),:;[\]\\]+$/.test(name) || /^\.|\.$|\.\./.test(name)) return `Check the part before the @ sign. ${eg}`; if (!home) return `Add the part after the @ sign. ${eg}`; if (!place.includes('.')) return `“${home}” is not complete. It usually ends in .com or .ng. ${eg}`;
  const meant = SLIPS.get(place) || place.replace(/\.(con|cmo|ocm|vom|comm|coom|cim|xom)$/, '.com'); if (meant !== place) return `Did you mean ${name}@${SLIPS.get(meant) || meant}?`;
  return /^(?:[\p{L}\p{N}](?:[\p{L}\p{N}-]*[\p{L}\p{N}])?\.)+\p{L}[\p{L}\p{N}-]*[\p{L}\p{N}]$/u.test(place) ? '' : `Check the part after the @ sign. ${eg}`;
}
export function phoneWrong(s) {
  const n = s.replace(/[\s().-]/g, ''), eg = 'For example, 0803 123 4567 or +234 803 123 4567.'; if (!/^\+?\d+$/.test(n)) return `Use numbers only. ${eg}`; const d = n.replace('+', '');
  const home = /^0[789]/.test(n) ? 11 : /^\+?234[789]/.test(n) ? 13 : 0; if (home && d.length !== home) return `This number is ${d.length < home ? 'too short' : 'too long'}. ${eg}`; return d.length < 7 ? `This number is too short. ${eg}` : d.length > 15 ? `This number is too long. ${eg}` : '';
}
