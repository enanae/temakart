// Design round "Moving on early" (Lane A, 9 Dec 2026; round 18 fresh eyes:
// all three readers moved on after 1 answer; the walk chose D, no gate):
// a step built on a thin one names it, with its ruler, and "Back to …" is
// the move on arrival.
import test from 'node:test';
import assert from 'node:assert/strict';
import { sourceOf } from './sourceText.js';

globalThis.matchMedia ??= () => ({ matches: true, addEventListener() {} });
const { thinInput } = await import('../src/ui/frameRail.js');

const answers = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }];
const step = (tool, label) => ({ tool, label, home: true, number: 1 });
const ws = (steps, current, { coded = [], expectation = '' } = {}) => ({
  answers,
  routeNav: { steps, current },
  sampleAnswers: () => null,
  project: {
    method: { kind: 'reflexive' }, codingPattern: null, activeSample: null,
    expectation: { text: expectation }, theories: new Map(), workedSteps: new Set(),
    codes: { codesOf: (id) => (coded.includes(id) ? ['x'] : []), byAnswer: new Map(coded.map((id) => [id, ['x']])) },
    categories: { categories: [] }, memos: { memos: [] }, quotes: new Map(),
  },
});

const ta = [step('preconceptions', 'Your preconceptions'), step('readCode', 'Coding'), step('categories', 'Generating initial themes'), step('report', 'Writing up')];

test('a step built on a thin one names it: the nearest step with a count', () => {
  assert.equal(thinInput(ws(ta, 2, { coded: ['a'] })), 1, 'themes after 1 of 4 coded: Coding');
});

test('nothing is named once the step before has reached its end', () => {
  assert.equal(thinInput(ws(ta, 2, { coded: ['a', 'b', 'c', 'd'] })), -1);
  assert.equal(thinInput(ws(ta, 3, { coded: ['a', 'b', 'c', 'd'] })), -1, 'a gap further back is not raised again');
});

test('with no count in the gap, the nearest step with no work is named', () => {
  assert.equal(thinInput(ws(ta, 1)), 0, 'coding before the preconceptions were written');
  assert.equal(thinInput(ws(ta, 1, { expectation: 'I expect…' })), -1);
});

test('nothing is gated: Next stays pressable, the way back is a button beside it', () => {
  const src = sourceOf('ui/frameRail.js');
  const part = src.slice(src.indexOf('export function thinInput'), src.indexOf('function markNextRuler'));
  assert.doesNotMatch(part, /disabled|nextStep/);
  assert.match(sourceOf('ui/routeBar.js'), /id="inputBack"/);
  assert.match(sourceOf('ui/mainMove.js'), /'#inputBack\[data-first\]'/);
});

// Laptop review 5 (9 Dec): at the end of a loop "Again: X" and "Back to X"
// went to the same step, and the second button wrapped the row after the
// first code (Mayring's Trial coding: the code field dropped 44 px).
test('one way back: at a loop end Again is the way back, Back to is not shown as well', () => {
  const source = sourceOf('../src/ui/frameRail.js');
  assert.match(source, /loopStartOf\(ws\.routeNav\.steps, ws\.routeNav\.current\) >= 0/);
  assert.match(source, /button\.hidden = input < 0 \|\| same/);
});
