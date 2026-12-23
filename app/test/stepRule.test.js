// Design round "Show when a step is done enough" (14 Dec 2026; round 20
// fresh eyes trust 3, 2, 3; five prototypes walked, all three readers chose
// the method's rule in one line, trust 4, 4, 5). The rule is the source's
// own where the source says it, else plain words with no name put to them;
// and at the step's end Next carries the full fill, also on coding screens.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stepRule } from '../src/ui/stepProgress.js';
import { allCss } from './lib/css.js';

const count = (end) => ({ done: 1, of: 4, unit: 'answer', end });

test('each kind of end has its rule, named after its source only where the source says it', () => {
  assert.equal(stepRule({ id: 'ta', kind: 'reflexive' }, count('all read once')), 'Braun and Clarke 2021: read all the answers, more than once if you can, before you code');
  assert.equal(stepRule({ id: 'gt', kind: 'classic' }, count('all read once')), 'read every answer before you code', 'no name where none is sourced');
  assert.equal(stepRule({ id: 'qca', kind: 'mayringInductive' }, count('then revise')), 'Mayring 2014: code the first sample, then revise the categories');
  assert.equal(stepRule({ id: 'qca', kind: 'eloKyngas' }, count('sample coded')), 'code the first sample, then the remaining answers', 'a sample switched on by hand: no source claimed');
  assert.equal(stepRule({ id: 'ta', kind: 'reflexive' }, count('all coded')), 'Braun and Clarke 2021: code the whole dataset; an answer may get no code');
  assert.equal(stepRule({ id: 'ta', kind: 'reflexive' }, null), '', 'no count, no line');
});

test('a filled Next is filled on a coding screen too (it was drawn white at every step end)', () => {
  const css = allCss();
  assert.ok(css.indexOf('.btn.main{') > css.indexOf('.btn:is(.go,.show,.decide){'), 'the main look comes last');
  assert.doesNotMatch(css, /#nextStep[^{]*\{background/);
});

test('Code the remaining answers is a row of the step list, not a framed button', () => {
  assert.match(allCss(), /\.route \.bracketFoot \.btn\{border-color:transparent;background:none\}/);
});
