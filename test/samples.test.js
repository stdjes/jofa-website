// Made-up entries may show on this computer or on a test address, and never on a real one.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
const shown = (SITE_URL, SHOW_SAMPLES = '') => execFileSync(process.execPath, ['--input-type=module', '-e', "const { SAMPLES } = await import('./lib/config.js'); console.log(SAMPLES)"], { cwd: new URL('..', import.meta.url), env: { PATH: process.env.PATH, SITE_URL, SHOW_SAMPLES } }).toString().trim() === 'true';
test('examples show only where they are allowed', () => {
  assert.equal(shown('http://localhost:4400'), true);
  assert.equal(shown('https://test.example.workers.dev', '1'), true);
  assert.equal(shown('https://test.example.workers.dev'), false);
  for (const real of ['https://example.org', 'https://workers.dev.example.org', 'https://workers.dev']) assert.equal(shown(real, '1'), false, real);
});
