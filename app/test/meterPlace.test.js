// Design round 75 (backlog 1.4): the similar-answers meter shows only on a
// screen where something waits for it, so a screen without it reads as ready.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { waitsHere, WAITING_HERE } from '../src/ui/computerMeter.js';
import { WAITS } from '../src/ui/computerWait.js';

const docWith = (found) => ({ querySelector: (s) => (s === WAITING_HERE && found ? {} : null) });

test('a screen waits when it holds a waiting line or a greyed waiting tool', () => {
  assert.equal(waitsHere(docWith(true)), true);
  assert.equal(waitsHere(docWith(false)), false);
  assert.match(WAITING_HERE, /\[data-meaning-status\]/);
  assert.ok(WAITING_HERE.includes(`title^="${WAITS}"`), 'greyed tools carry the waiting words as their title');
});

test('the meter is placed on every show, and "ready" only where it was in sight', () => {
  const src = readFileSync(new URL('../src/ui/computerMeter.js', import.meta.url), 'utf8');
  assert.match(src, /const place = \(\) => \{ button\.hidden = !active \|\| !waitsHere\(\); \};/);
  assert.match(src, /const seen = !button\.hidden;/);
});
