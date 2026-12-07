// Epic K5: the colour-by-effect rule as a test. A dashed border means a
// computer suggestion, or what the computer holds back; a few places that
// are not boxes (the file drop zone, the sheet picture) keep theirs.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const css = fs.readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
const rules = [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selector, body]) => ({ selector: selector.trim(), body }));

const DASHED_ALLOWED = ['.meaningWait', '.proposal', '.hiddenSide', '.code.fromSuggestion']; // .hiddenSide: the computer holds back its reason (design round 30)

test('dashed borders only where the computer suggests or holds back', () => {
  const dashed = rules.filter((r) => /dashed/.test(r.body)).map((r) => r.selector);
  assert.deepEqual(dashed.filter((s) => !DASHED_ALLOWED.includes(s)), []);
});

test('route steps are not drawn in the suggestion orange or dashed', () => {
  const steps = rules.filter((r) => /\.routeStep/.test(r.selector) && !/aria-current/.test(r.selector));
  for (const r of steps) assert.doesNotMatch(r.body, /--orange|dashed/, r.selector);
});
