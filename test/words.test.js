import test from 'node:test';
import assert from 'node:assert/strict';
import { PHRASES, STAFF, phrase, status } from '../src/card/words.js';

test('attendance phrases: 48 of them, none back within a year, and the right status for each number', () => {
  const all = Object.values(PHRASES).flat(); assert.equal(all.length, 48); assert.equal(new Set(all).size, 48); for (const l of Object.values(PHRASES)) assert.equal(l.length, 16);
  const months = Array.from({ length: 60 }, (_, i) => `${2026 + (i / 12 | 0)}-${String(i % 12 + 1).padStart(2, '0')}`), firsts = new Set();
  for (const who of ['Zikora Promise team', 'Emeka Elites team', 'Ngozi Sempres team', 'Ọlá', '']) for (const l of Object.values(PHRASES)) { const said = months.map(m => phrase(l, who, m)); assert.ok(said.every(Boolean)); for (let i = 0; i + 12 <= said.length; i++) assert.equal(new Set(said.slice(i, i + 12)).size, 12, 'a year without repeats'); firsts.add(said[0]); }
  assert.ok(firsts.size > 6, 'not the same phrase for everyone');
  const s = (came, all, player = true) => status({ came, all, player, who: 'Zikora', month: '2026-12' }); for (const [c, n, w, t] of [[7, 10, 'Excellent', 'hi'], [69, 100, 'Moderate', 'mid'], [5, 10, 'Moderate', 'mid'], [49, 100, 'Needs work', 'low'], [0, 5, 'Needs work', 'low'], [0, 0, 'New month', 'new'], [0, 2, 'New month', 'new'], [2, 2, 'New month', 'new'], [3, 3, 'Excellent', 'top'], [0, 3, 'Needs work', 'low']]) { const r = s(c, n); assert.deepEqual([r.word, r.tone], [w, t], `${c}/${n}`); }
  const past = (c, n) => status({ came: c, all: n, player: true, who: 'Zikora', month: '2026-11', now: false }); assert.equal(past(1, 2).word, 'Short month'); assert.equal(past(9, 10).say, 'The final result for the month.'); assert.ok(past(9, 9).star); assert.equal(status({ came: 1, all: 1, player: true, who: 'Z', month: '2026-12', first: true }).word, 'Just started');
  assert.ok(s(5, 5).star); assert.ok(!s(299, 300).star, 'nearly is not perfect'); assert.equal(s(8, 10, false).say, STAFF.hi); assert.ok(!all.includes(s(1, 10, false).say), 'staff get plain words');
});
