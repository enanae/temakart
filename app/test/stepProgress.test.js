// Design round 33 (round 12 walk, 7 Dec 2026): the list of steps and the
// methods draft say only what was done.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ringSvg, progressWords, isFull, isStarted, isView } from '../src/ui/stepProgress.js';
import { methodDraft, draftText } from '../src/core/methodDraft.js';
import { Project } from '../src/core/project.js';

test('a ring is full only when the step is done; started work always shows an arc', () => {
  assert.ok(isFull({ share: 1 }));
  assert.ok(!isFull({ share: 0.99 }));
  assert.ok(!isFull({ worked: true }), 'a step with no count is never marked finished');
  assert.match(ringSvg({ share: 1 }, 2), /ring full/);
  const tiny = ringSvg({ share: 0.03 }, 2);
  const [shown, whole] = /stroke-dasharray="([\d.]+) ([\d.]+)"/.exec(tiny).slice(1).map(Number);
  assert.ok(shown / whole >= 0.079, 'a 3% arc is drawn big enough to see');
  assert.match(ringSvg({ share: 0 }, 4), />4</);
  assert.match(ringSvg({ worked: true }, 5), /ring worked/);
});

test('a visit is not work: what a screen reader hears', () => {
  assert.equal(progressWords({ share: 0 }), 'not started');
  assert.equal(progressWords({ worked: false }), 'not started');
  assert.equal(progressWords({ worked: true }), 'started');
  assert.equal(progressWords({ share: 0.034 }), '3% done');
  assert.equal(progressWords({ share: 1 }), 'finished');
  assert.ok(isStarted({ share: 0.01 }) && !isStarted({ share: 0 }));
  assert.ok(isView('compare') && !isView('readCode'));
});

test('worked steps are kept with the project', () => {
  const p = new Project();
  p.workedSteps.add('Initial coding');
  assert.deepEqual([...new Project(JSON.parse(JSON.stringify(p.toJSON()))).workedSteps], ['Initial coding']);
});

test('the draft names the method without its textbook steps, gives coverage, and names steps with no work', () => {
  const p = new Project();
  p.method = { id: 'gt', kind: 'constructivist', called: 'categories', tools: {}, added: [] };
  p.codes.add('a1', 'time pressure');
  const facts = { answers: 1195, students: 200, modelId: null, groupNames: [], toolOn: () => false, version: 'abc', notDone: ['Focused coding', 'Theoretical coding'] };
  const text = draftText(methodDraft(p, facts));
  assert.match(text, /The analysis follows grounded theory, Charmaz’s constructivist variant \(Charmaz 2014\)/);
  assert.ok(!/then focused coding, then theoretical coding, with memos throughout/.test(text));
  assert.match(text, /\[Not in the audit trail yet: focused coding, theoretical coding\./);
  assert.match(text, /1 answer of the 1,195 \(under 1%\)/);
});
