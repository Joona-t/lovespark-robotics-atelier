import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const mainSrc = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const ciSrc = readFileSync(new URL('../.github/workflows/poteto-ci.yml', import.meta.url), 'utf8');

test('main.js pauses rAF loop when document.hidden and resets clock on resume', () => {
  assert.match(mainSrc, /if\s*\(\s*document\.hidden\s*\)\s*return\s*;/, 'tick() must bail out when document.hidden');
  assert.match(mainSrc, /cancelAnimationFrame\(\s*rafId\s*\)/, 'stopLoop() must cancel pending rAF');
  assert.match(mainSrc, /addEventListener\(\s*['"]visibilitychange['"]/, 'must listen to visibilitychange');
  assert.match(mainSrc, /function\s+startLoop\s*\(\)[\s\S]*?last\s*=\s*performance\.now\(\)/, 'startLoop() must reset last timestamp to prevent dt jump on resume');
});

test('poteto-ci.yml cancels superseded runs and sets timeout-minutes', () => {
  assert.match(ciSrc, /^concurrency:/m, 'workflow must declare concurrency group');
  assert.match(ciSrc, /cancel-in-progress:/, 'workflow must enable cancel-in-progress');
  assert.match(ciSrc, /timeout-minutes:/, 'workflow job must set timeout-minutes');
});
