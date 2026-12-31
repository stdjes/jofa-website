// Limits count a visitor, not each of the many addresses one visitor can use.
import test from 'node:test';
import assert from 'node:assert/strict';
import { home } from '../lib/http.js';
test('one visitor counts as one, however many addresses they use', () => {
  assert.equal(home('203.0.113.7'), '203.0.113.7'); assert.equal(home('::ffff:127.0.0.1'), '::ffff:127.0.0.1'); assert.equal(home('?'), '?');
  for (const ip of ['2001:db8:1:2::1', '2001:db8:1:2:ffff:1:2:3', '2001:0DB8:0001:0002::9', '2001:db8:1:2:3:4:5:6']) assert.equal(home(ip), '2001:db8:1:2', ip);
  assert.notEqual(home('2001:db8:1:3::1'), home('2001:db8:1:2::1')); assert.equal(home('2001:db8::1'), '2001:db8:0:0'); assert.equal(home('::1'), '0:0:0:0');
});
