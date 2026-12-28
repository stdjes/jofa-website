import test from 'node:test';
import assert from 'node:assert/strict';
import { PHRASES, STAFF, phrase, status } from '../src/card/words.js';

test('attendance phrases: 48 of them, none back within a year, and the right status for each number', () => {
  const all = Object.values(PHRASES).flat(); assert.equal(all.length, 48); assert.equal(new Set(all).size, 48); for (const l of Object.values(PHRASES)) assert.equal(l.length, 16);
  const months = Array.from({ length: 60 }, (_, i) => `${2026 + (i / 12 | 0)}-${String(i % 12 + 1).padStart(2, '0')}`), firsts = new Set();
  for (const who of ['Zikora Promise team', 'Emeka Elites team', 'Ngozi Sempres team', 'Ọlá', '']) for (const l of Object.values(PHRASES)) { const said = months.map(m => phrase(l, who, m)); assert.ok(said.every(Boolean)); for (let i = 0; i + 12 <= said.length; i++) assert.equal(new Set(said.slice(i, i + 12)).size, 12, 'a year without repeats'); firsts.add(said[0]); }
  assert.ok(firsts.size > 6, 'not the same phrase for everyone');
  const s = (came, all, player = true) => status({ came, all, player, who: 'Zikora', month: '2026-12' }); for (const [c, n, w, t] of [[7, 10, 'Excellent', 'hi'], [69, 100, 'Moderate', 'mid'], [5, 10, 'Moderate', 'mid'], [49, 100, 'Needs work', 'low'], [0, 5, 'Needs work', 'low'], [0, 4, 'Just started', 'new'], [4, 4, 'Just started', 'new'], [5, 5, 'Excellent', 'top']]) { const r = s(c, n); assert.deepEqual([r.word, r.tone], [w, t], `${c}/${n}`); }
  assert.ok(s(5, 5).star); assert.ok(!s(299, 300).star, 'nearly is not perfect'); assert.equal(s(8, 10, false).say, STAFF.hi); assert.ok(!all.includes(s(1, 10, false).say), 'staff get plain words');
});
