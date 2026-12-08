// Round 15: on a phone the computer meter did not fit in the one-line header,
// wrapped to a second line, and the page jumped 27 px when it left (the
// phone route check's "a button must stay under the pointer", ta/reflexive).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');

test('on a phone the computer meter takes no room in the header, so its leaving moves nothing', () => {
  const phone = [...css.matchAll(/@media \(max-width:600px\)\{([^@]*?)\n?\}/g)].map((m) => m[1]).join('\n');
  assert.match(phone, /\.computerMeter\{position:absolute;[^}]*pointer-events:none/);
});
