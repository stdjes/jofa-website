// The words for a scheduled notification: when it goes out, how often and when it ends. Times are GMT+1, as at the academy.
const HOUR = 36e5, DAY = 864e5, day = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' }), clock = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', hour: 'numeric', minute: '2-digit', hour12: true });
export const EVERY = { once: 'Once', hour: 'Every hour', day: 'Every day', week: 'Every week', month: 'Every month' };
export const stamp = ms => { const d = new Date(ms + HOUR); return `${day.format(d).replace(',', '')}, ${clock.format(d).toLowerCase()}`; };
// The same sum as planAt in lib/push.js.
const nth = (first, every, n) => { if (every !== 'month') return first + n * ({ hour: HOUR, day: DAY, week: 7 * DAY }[every] || 0); const d = new Date(first + HOUR), y = d.getUTCFullYear(), m = d.getUTCMonth() + n; return Date.UTC(y, m, Math.min(d.getUTCDate(), new Date(Date.UTC(y, m + 1, 0)).getUTCDate()), d.getUTCHours(), d.getUTCMinutes()) - HOUR; };
export function planWords(v, now = Date.now()) {
  const at = v.day && v.time ? Date.parse(`${v.day}T${v.time}:00+01:00`) : NaN, times = Number(v.times); if (!(at > 0)) return { bad: 'Choose the date and time.' };
  if (at <= now) return { bad: 'That time has passed. Choose a later one.' }; if (at > now + 366 * DAY) return { bad: 'Choose a date within a year.' }; if (v.every === 'once') return { text: `${stamp(at)}, once.` };
  if (!Number.isInteger(times) || times < 2 || times > 60) return { bad: 'Choose how many times, from 2 to 60.' }; return { text: `${stamp(at)}, then ${EVERY[v.every].toLowerCase()}, ${times} times in all. The last one is ${stamp(nth(at, v.every, times - 1))}.` };
}
