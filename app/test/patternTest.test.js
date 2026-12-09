// Backlog 2.4: Nelson's pattern confirmation by a classifier learned from
// the person's coding, scored like a second coder. Below 0.800 it gives no
// count of the pattern in unread answers.
import test from 'node:test';
import assert from 'node:assert/strict';
import { patternsOf } from '../src/core/patterns.js';
import { patternLabels, enoughToTest, patternTest, codesInPattern } from '../src/core/patternTest.js';

const answers = Array.from({ length: 120 }, (_, i) => ({ id: `a${i}`, question: i < 110 ? '1' : '2' }));

test('labels: coded with the pattern codes or fits blind = in; read or does not fit = out; the rest left', () => {
  const codes = { a0: ['Fagspråk'], a1: ['annet'] };
  const l = patternLabels({ answers, codesOf: (id) => codes[id] ?? [], patternCodes: ['fagspråk'], read: (i) => i < 5, checked: { a7: true, a8: false }, skip: new Set([2]), questions: new Set(['1']) });
  assert.deepEqual(l.yes, [0, 7]);
  assert.deepEqual(l.no, [1, 3, 4, 8]);
  assert.equal(l.left.length, 110 - 7);
  assert.equal(enoughToTest(l), false);
});

const vec = (i, sign) => { let s = i * 9301 + 49297; const r = () => ((s = (s * 233280 + 1) % 2147483647) / 2147483647) - 0.5; return [sign * 0.8 + r() * 0.2, r(), r(), r()]; };

test('a pattern the computer can separate passes and is counted in unread answers', () => {
  const vectors = answers.map((_, i) => vec(i, i % 2 ? 1 : -1));
  const labels = { yes: [...Array(40).keys()].filter((i) => i % 2), no: [...Array(40).keys()].filter((i) => !(i % 2)), left: [...Array(80).keys()].map((i) => i + 40) };
  const r = patternTest(labels, vectors, 1);
  assert.ok(r.pass, `alpha ${r.alpha}`);
  assert.equal(r.inPattern, 40);
});

test('a pattern it cannot separate fails and gives no count', () => {
  const vectors = answers.map((_, i) => vec(i, 0));
  const labels = { yes: [...Array(40).keys()].filter((i) => i % 2), no: [...Array(40).keys()].filter((i) => !(i % 2)), left: [...Array(80).keys()].map((i) => i + 40) };
  const r = patternTest(labels, vectors, 1);
  assert.equal(r.pass, false);
  assert.equal(r.inPattern, null);
});

test('the codes on a pattern’s answers come most used first, for the person to pick from', () => {
  const codes = { a: ['jargon', 'time'], b: ['jargon'], c: ['groups'] };
  assert.deepEqual(codesInPattern(['a', 'b', 'c', 'd'], (id) => codes[id] ?? []), [{ code: 'jargon', n: 2 }, { code: 'groups', n: 1 }, { code: 'time', n: 1 }]);
});

test('a pattern keeps the codes picked for its second test', () => {
  const [p] = patternsOf([{ id: 'p1', name: 'Jargon', k: 6, answerIds: ['a'], codes: ['jargon', 3] }]);
  assert.deepEqual(p.codes, ['jargon']);
  assert.equal('codes' in patternsOf([{ id: 'p1', name: 'Jargon', k: 6, answerIds: ['a'] }])[0], false);
});
