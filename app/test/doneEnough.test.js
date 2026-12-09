// Backlog 1.8 to 1.11, design round "Done enough to move on" (Lane A,
// 9 Dec 2026; walk chose B + F + G): the step's own count on a ruler under
// Next, ending where the method says enough is; Mayring's selection
// criterion in sight while coding; pale rows while computer help waits.
import test from 'node:test';
import assert from 'node:assert/strict';
import { stepCount } from '../src/ui/stepProgress.js';
import { pendingRowsHtml } from '../src/ui/coding/readyLine.js';
import { sourceOf } from './sourceText.js';

const answers = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }];
const ws = (kind, sample = null, coded = ['a']) => ({
  answers,
  sampleAnswers: () => sample,
  project: {
    method: { kind }, codingPattern: null, activeSample: sample ? {} : null,
    codes: { codesOf: (id) => (coded.includes(id) ? ['x'] : []) },
  },
});

test('coding counts answers coded and names the method’s end', () => {
  assert.deepEqual(stepCount(ws('reflexive'), { tool: 'readCode' }), { done: 1, of: 4, unit: 'answer', end: 'all coded' });
  assert.equal(stepCount(ws('mayringInductive', answers.slice(0, 2)), { tool: 'readCode' }).end, 'then revise');
  assert.equal(stepCount(ws('eloKyngas', answers.slice(0, 2)), { tool: 'readCode' }).end, 'sample coded');
  assert.equal(stepCount(ws('reflexive'), { tool: 'categories' }), null, 'no ruler where the method gives no count to finish');
});

test('the ruler hangs under Next and gates nothing', () => {
  const src = sourceOf('ui/frameRail.js');
  assert.match(src, /markNextRuler\(next, ws, step[,)]/);
  assert.doesNotMatch(src.slice(src.indexOf('function markNextRuler')), /disabled/);
});

test('Mayring’s criterion is in sight while coding', () => {
  assert.match(sourceOf('ui/coding/readCodeTab.js'), /criterionLine\(ws\)/);
});

test('computer help that waits shows pale rows of the list to come', () => {
  assert.equal((pendingRowsHtml(3).match(/<span><\/span>/g) || []).length, 3);
  assert.match(sourceOf('ui/coding/flaggedTab.js'), /waiting: true, rows: 6/);
  assert.match(sourceOf('ui/unusualTab.js'), /pendingRowsHtml\(6\)/);
});
