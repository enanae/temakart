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
    codes: { names: () => [], codesOf: (id) => (coded.includes(id) ? ['x'] : []), byAnswer: new Map(coded.map((id) => [id, ['x']])) },
    categories: { categories: [] }, memos: { memos: [] }, quotes: new Map(),
  },
});

const ta = [step('preconceptions', 'Your preconceptions'), step('readCode', 'Coding'), step('categories', 'Generating initial themes'), step('report', 'Writing up')];

test('a step built on a thin one names it: the nearest step before it', () => {
  assert.equal(thinInput(ws(ta, 2, { coded: ['a'] })), 1, 'themes after 1 of 4 coded: Coding');
});

test('nothing is named once the step before has reached its end', () => {
  assert.equal(thinInput(ws(ta, 2, { coded: ['a', 'b', 'c', 'd'] })), -1);
});

test('a step with no count is named when no work was done there', () => {
  assert.equal(thinInput(ws(ta, 1)), 0, 'coding before the preconceptions were written');
  assert.equal(thinInput(ws(ta, 1, { expectation: 'I expect…' })), -1);
  assert.equal(thinInput(ws(ta, 3, { coded: ['a'] })), 2, 'Writing up names Generating initial themes, its own input, not Coding');
});

test('De-identify is never named: a file with no names in it is done untouched', () => {
  const mayring = [step('deidentify', 'De-identify'), step('criterion', 'Category definition and level of abstraction'), step('readCode', 'Coding')];
  assert.equal(thinInput(ws(mayring, 1)), -1);
});

test('nothing is gated: Next stays pressable, the way back is a button beside it', () => {
  const src = sourceOf('ui/frameRail.js');
  const part = src.slice(src.indexOf('export function thinInput'), src.indexOf('function markNextRuler'));
  assert.doesNotMatch(part, /disabled|nextStep/);
  assert.match(sourceOf('ui/routeBar.js'), /id="inputBack"/);
  assert.doesNotMatch(sourceOf('ui/mainMove.js'), /'#inputBack/, 'Back is never the main move (round 19)');
});
