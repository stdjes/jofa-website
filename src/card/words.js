// The status beside the attendance percentage, and the phrase under it.
export const PHRASES = {
  hi: [
    'First name on the team sheet!',
    'Champions show up, and so do you.',
    'Player of the match for attendance.',
    'Top of the table! Keep showing up like this.',
    'The cones say good morning to you by name.',
    'Rain, sun or harmattan, you are there.',
    'Your boots know the way to training by themselves.',
    'Showing up is a skill, and you have mastered it.',
    'If attendance were goals, you would have the golden boot.',
    'Talent gets noticed. Showing up gets trusted.',
    'Coaches can plan around a player like you.',
    'You put in the days, and the days pay you back.',
    'Even the goalposts would notice if you were away.',
    'A strong season is built just like this.',
    'Your teammates can count on you.',
    'Full marks for commitment. Keep the run going!',
  ],
  mid: [
    'You are in the game. Now push for the win.',
    'The next goal is yours. Go for it!',
    'One more session a week makes a big difference.',
    'Good start. A few more sessions and you are in the green.',
    'The ball keeps asking when you are coming back.',
    'You are one good run away from Excellent.',
    'A solid first half. Now for the second.',
    'Your boots would like to go out more often.',
    'Close to the top. Keep climbing.',
    'Every session you add moves this number up.',
    'Half the work is showing up. You are getting there.',
    'Warm-up done. Time to pick up the pace.',
    'Your best run of sessions can start this week.',
    'Pack your kit the night before. It really helps.',
    'You have shown you can do it. Now do it more often.',
    'The match is still open. Go and get the winner!',
  ],
  low: [
    'The team is stronger with you in it.',
    'Every comeback starts with one session.',
    'Boots on! We are saving your spot.',
    'We miss you on the pitch.',
    'Your next session is a fresh start.',
    'Your boots are getting lonely. Take them out!',
    'Great comebacks begin when you are behind.',
    'One session this week. That is all it takes to start.',
    'If something makes it hard to come, tell your coach. We can help.',
    'There is a bib here waiting for you.',
    'The whistle has not gone yet. There is time to turn it round.',
    'Nobody improves from the sofa. Come and play!',
    'Small steps count. Start with the next training day.',
    'Your teammates would love to see you more.',
    'You do not have to be perfect. You just have to come.',
    'New week, new score. Let us change this number together.',
  ],
};
// Coaches and staff read something plainer.
export const STAFF = { hi: 'Always there for the team.', mid: 'Here for at least half of the training days.', low: 'Present for fewer than half of the training days.' };
// 70% and above is green, 50 to 69% orange, below that red. The colour follows the number people read, so it is rounded first.
const tone = (came, all) => { const n = Math.round(came / all * 100); return n >= 70 ? 'hi' : n >= 50 ? 'mid' : 'low'; };
// Each person has their own order, and one phrase a month. The same phrase cannot come back for 16 months.
export function phrase(list, who, month) {
  let h = 2166136261; for (const c of who) h = Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0;
  const order = list.map((_, i) => i); for (let i = order.length - 1; i > 0; i--) { h = (Math.imul(h, 1664525) + 1013904223) >>> 0; const j = Math.floor(h / 4294967296 * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  return list[order[(+month.slice(0, 4) * 12 + +month.slice(5, 7) - 1) % list.length]];
}
// One month at a time: it starts again on the 1st. Under three training days there is too little to judge.
export function status({ came, all, player, who, month, now = true, first = false }) {
  if (all < 3) return now ? { tone: 'new', word: first ? 'Just started' : 'New month', say: !player ? 'The record for this month is still building.' : first ? 'Just kicked off. Your record is building.' : 'New month, clean sheet. Your record is building.' } : { tone: 'new', word: 'Short month', say: 'Too few training days for a status.' };
  if (came === all) return { tone: 'top', word: 'Excellent', star: true, say: `Perfect attendance${player ? '!' : '.'} Not a single day missed${now ? ' this month' : ''}.` };
  const t = tone(came, all); return { tone: t, word: { hi: 'Excellent', mid: 'Moderate', low: 'Needs work' }[t], say: !now ? 'The final result for the month.' : player ? phrase(PHRASES[t], who, month) : STAFF[t] };
}
