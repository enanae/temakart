// Round 78, first-hour trust (9 Dec 2026; re-measure of backlog 1.1, three
// fresh-eyes readers, 3 of 3 on each choice). 1: inside a method nothing is
// picked for the person; the change-later mark sits under the first
// question; the steps only the picked kind has are ringed. 2: at the last
// step of the first sample's bracket, Next to the step after the round is
// not offered (the bracket's foot holds the move on). 3: "Back to X" is not
// shown beside the move to the same step (since round 77, "Round 2: X").
import test from 'node:test';
import assert from 'node:assert/strict';
import { sourceOf } from './sourceText.js';
import { ownSteps, presetState, ringKey, routeFor } from '../src/ui/methodScreen.js';
import { allCss } from './lib/css.js';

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
  assert.match(src, /start\.disabled = !state\.method \|\| \(waiting && !canWait\)/);
  assert.match(src, /Choose how you get there\$\{later\}/);
  assert.match(src, /class="laterLine"/);
});

test('the step head leaves out Next after the round, and offers no second door to the round\'s step', () => {
  const src = sourceOf('ui/frameRail.js');
  assert.match(src, /export function afterRound/);
  assert.match(src, /input === round\) input = -1/);
  assert.match(allCss(), /#nextStep\[data-after-round\]\{display:none\}/);
});

test('round 79: the way can wait until step 2, and is asked on the way past De-identify', async () => {
  const src = sourceOf('ui/methodScreen.js');
  assert.match(src, /Start with De-identify/);
  assert.match(src, /before step 2\. De-identify is the same in each\./);
  const main = sourceOf('main.js');
  assert.match(main, /project\.method\?\.pending && steps\[i\]\?\.number && steps\[i\]\.tool !== 'deidentify'/);
  const { Project } = await import('../src/core/project.js');
  const project = new Project();
  project.chooseMethod({ id: 'qca', kind: 'eloKyngas', called: 'categories', help: 'after', label: 'Qualitative content analysis (how you get there: before step 2)', pending: 'kind' });
  assert.equal(project.method.pending, 'kind');
  project.chooseMethod({ id: 'qca', kind: 'mayringInductive', called: 'categories', help: 'after', label: 'Qualitative content analysis, Mayring 2014, inductive' });
  assert.equal(project.method.pending, undefined);
  assert.equal(project.method.kind, 'mayringInductive');
  assert.match(project.history.entries.at(-1).text, /^Chose the method/);
  const again = new Project(JSON.parse(JSON.stringify(project.toJSON())));
  assert.equal(again.method.kind, 'mayringInductive');
});

test('fifth measure: the second visit before step 2 asks only the open question', () => {
  const src = sourceOf('ui/methodScreen.js');
  assert.match(src, /const asking = Boolean\(current\?\.pending\)/);
  assert.match(src, /before step 2` : 'Which method are you using\?'/);
  assert.match(src, /'Back to step 1'/);
  assert.match(src, /'Go to step 2'/);
  assert.match(allCss(), /\.asking \.mthList,\.asking #expectBox\{display:none\}/);
});

// Returning-user walk (Lane C, 9 Dec): summative's ring key read
// "only in undefined", because its one kind has a name but no cite.
test('the ring key names the kind on every method with steps of its own', async () => {
  const { METHODS } = await import('../src/core/methods.js');
  for (const method of METHODS) {
    for (const kind of method.kinds) {
      const state = presetState(method.id, kind.id);
      if (!ownSteps(state).size) continue;
      assert.doesNotMatch(ringKey(state), /undefined/, `${method.id}/${kind.id}`);
    }
  }
  assert.equal(ringKey(presetState('sum', 'hsiehShannon')), 'only in Hsieh and Shannon 2005');
});
