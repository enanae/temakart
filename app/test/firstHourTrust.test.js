// Round 78, first-hour trust (9 Dec 2026; re-measure of backlog 1.1, three
// fresh-eyes readers, 3 of 3 on each choice). 1: inside a method nothing is
// picked for the person; the change-later mark sits under the first
// question; the steps only the picked kind has are ringed. 2: at the last
// step of the first sample's bracket, Next to the step after the round is
// not offered (the bracket's foot holds the move on). 3: "Back to X" is not
// shown beside "Again: X".
import test from 'node:test';
import assert from 'node:assert/strict';
import { sourceOf } from './sourceText.js';
import { ownSteps, presetState, routeFor } from '../src/ui/methodScreen.js';

const tools = (state) => routeFor(state).filter((s) => s.number);

test('Mayring inductive has steps no other kind of content analysis has; they are what is ringed', () => {
  const state = presetState('qca', 'mayringInductive');
  const own = ownSteps(state);
  assert.ok(own.size > 0);
  const label = tools(state).filter((s) => own.has(s.tool)).map((s) => s.label);
  assert.ok(label.some((l) => /Category definition/.test(l)), label.join(', '));
});

test('a kind whose steps all appear in its siblings rings nothing', () => {
  assert.equal(ownSteps(presetState('qca', 'eloKyngas')).size, 0);
});

test('nothing is picked inside a method until pressed, and Start waits for it', () => {
  const src = sourceOf('ui/methodScreen.js');
  assert.match(src, /open: questionsOf\(id, first\)/);
  assert.match(src, /start\.disabled = state\.open\.size > 0/);
  assert.match(src, /Choose how you get there\./);
  assert.match(src, /class="laterLine"/);
});

test('the step head leaves out Next after the round, and Back to beside Again', () => {
  const src = sourceOf('ui/frameRail.js');
  assert.match(src, /export function afterRound/);
  assert.match(src, /input === loopFirst\(/);
  assert.match(sourceOf('styles.css'), /#nextStep\[data-after-round\]\{display:none\}/);
});
