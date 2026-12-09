// Design round 72 (Lane D, finishing something): when a press fills the
// current step's count during this visit, the step's ring and Next are marked
// once and the press's own line says it was the last. Arriving on a step
// that was already full says nothing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../src/ui/frameRail.js', import.meta.url), 'utf8');
const body = src.slice(src.indexOf('function noteFinished'));

test('the step row notes a finish each time it marks the next move', () => {
  assert.match(src, /import \{[^}]*\bmark\b[^}]*\} from '\.\/motion\.js'/);
  assert.match(src, /noteFinished\(container, ws, isFull\(progress\)\)/);
});

test('only a fill within the same step and visit counts as finishing', () => {
  assert.match(body, /if \(!full \|\| !was \|\| was\.step !== step \|\| was\.full\) return;/);
});

test('the ring and Next are marked, and the line says it was the last', () => {
  assert.match(body, /mark\(\$\('\.routeStep\[aria-current\] \.railRing', container\)\)/);
  assert.match(body, /mark\(\$\('#nextStep', container\)\)/);
  assert.match(body, /That was the last of this step\./);
});
