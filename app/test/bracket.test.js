// Design round 49 (8 Dec 2026, round 15 cause 1): what the method repeats
// is one bracket in the list of steps, with the move on to the remaining
// answers at its foot.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bracketOf, bracketLabel } from '../src/ui/frameRail.js';
import { sourceOf } from './sourceText.js';
import { allCss } from './lib/css.js';

const read = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
const step = (tool, inLoop = false) => ({ tool, inLoop });
const sample = { students: [1, 2, 3], of: 12 };

test('a defined loop is bracketed over its steps, with the move at its foot while the sample is open', () => {
  const steps = [step('deidentify'), step('codeCards', true), step('readCode', true), step('categories'), step('report')];
  assert.deepEqual(bracketOf(steps, sample), { from: 1, to: 2, loop: true, foot: true });
  assert.deepEqual(bracketOf(steps, null), { from: 1, to: 2, loop: true, foot: false });
});

test('a method with a sample but a free loop gets the bracket over the sample steps up to the codebook', () => {
  const steps = [step('deidentify'), step('familiarisation'), step('readCode'), step('categories'), step('report')];
  assert.deepEqual(bracketOf(steps, sample), { from: 1, to: 2, loop: false, foot: true });
  assert.equal(bracketOf(steps, null), null);
});

test('grounded theory moves on in Focused coding, so its bracket has no foot', () => {
  const steps = [step('deidentify'), step('readCode', true), step('focusedCoding', true), step('relate', true), step('report')];
  assert.equal(bracketOf(steps, sample).foot, false);
});

test('the label names the round, and the first sample in students', () => {
  const loop = { loop: true };
  assert.equal(bracketLabel(loop, { activeSample: sample, round: 1 }), 'Round 1 · random first sample, 3 of 12 students');
  assert.equal(bracketLabel(loop, { activeSample: null, firstSample: { done: true }, round: 2 }), 'Round 2 · the remaining answers');
  assert.equal(bracketLabel(loop, { activeSample: null, firstSample: null, round: 3 }), 'Round 3');
  assert.equal(bracketLabel({ loop: false }, { activeSample: sample }), 'Random first sample · 3 of 12 students');
  // A3 cause 4: both units the steps count in, so the counts under it agree.
  assert.equal(bracketLabel(loop, { activeSample: sample, round: 1 }, 17), 'Round 1 · random first sample, 3 of 12 students · 17 answers');
});

test('one door to the remaining answers on a laptop: no head line, no row after Report, no second Start round', () => {
  const rail = read('ui/frameRail.js');
  assert.doesNotMatch(rail, /railSample|remainingRow/);
  assert.match(read('ui/loopBar.js'), /data-sample-open/);
  assert.match(allCss(), /#startRound\[data-sample-open\]\{display:none\}/);
  assert.match(sourceOf('ui/coding/readCodeTab.js'), /first && !matchMedia\(WIDE\)\.matches/);
});

test('in grounded theory a focused code applied to the rest ends the first sample', () => {
  assert.match(read('ui/coding/focusedTab.js'), /leaveSample\(\);\n\s+project\.codeAnswer/);
});

// Journey walk (8 Dec, cause 1): two doors to one job. Where the method has
// its own coding step after the bracket ("Code all answers", Indexing),
// that step is the one door; the bracket has no foot.
test('a coding step after the bracket is the one door to the remaining answers', async () => {
  const { Project } = await import('../src/core/project.js');
  const { routeOf } = await import('../src/core/route.js');
  const route = (id, kind) => { const p = new Project(); p.chooseMethod({ id, kind, called: 'categories', help: 'after', label: id }); return routeOf(p); };
  for (const [id, kind, label] of [['quant', 'emergent', 'Code all answers'], ['hyb', 'fereday', 'Code with the codebook'], ['fw', 'gale', 'Indexing']]) {
    const steps = route(id, kind);
    assert.deepEqual(steps.filter((s) => s.allAnswers).map((s) => s.label), [label], id);
    assert.equal(bracketOf(steps, sample).foot, false, id);
  }
  // Where the coding step is inside the bracket, the foot stays the one door.
  for (const [id, kind] of [['ta', 'codebook'], ['qca', 'mayringInductive'], ['dca', 'hsiehShannon']]) {
    const steps = route(id, kind);
    assert.equal(steps.some((s) => s.allAnswers), false, id);
    assert.equal(bracketOf(steps, sample).foot, true, id);
  }
});
