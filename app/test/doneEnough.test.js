// Backlog 1.8 to 1.11, design round "Done enough to move on" (Lane A,
// 9 Dec 2026; walk chose B + F + G): the step's own count on a ruler under
// Next, ending where the method says enough is; Mayring's selection
// criterion in sight while coding; pale rows while computer help waits.
import test from 'node:test';
import assert from 'node:assert/strict';
import { stepCount } from '../src/ui/stepProgress.js';
import { pendingRowsHtml } from '../src/ui/coding/readyLine.js';
import { codingScreen, madeUp } from './lib/screen.js';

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

test('the ruler hangs under Next and gates nothing', async () => {
  const { $ } = await codingScreen({ method: { id: 'ta', kind: 'reflexive' }, answers: madeUp(), step: 'Coding' });
  const ruler = $('.nextRuler');
  assert.ok(ruler, 'a ruler on the coding step');
  assert.match(ruler.textContent, /0 of 8.*all coded/s);
  assert.equal($('#nextStep').disabled, false, 'Next is pressable with nothing coded');
});

test('Mayring’s criterion is in sight while coding', async () => {
  const { $ } = await codingScreen({ method: { id: 'qca', kind: 'mayringInductive' }, answers: madeUp(), step: 'Inductive category formation' });
  assert.match($('.criterionLine').textContent, /^Selection criterion:/);
});

test('computer help that waits shows pale rows of the list to come', async () => {
  assert.equal((pendingRowsHtml(3).match(/<span><\/span>/g) || []).length, 3);
  for (const [id, kind, step] of [['dca', 'mayringDeductive', 'Negative cases'], ['abd', 'timmermans', 'Outliers']]) {
    const { $ } = await codingScreen({ method: { id, kind }, answers: madeUp(), step });
    assert.equal($('.pendingRows')?.children.length, 6, step);
  }
});
