import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { FocusedCodes } from '../src/core/focusedCoding.js';
import { routeOf } from '../src/core/route.js';
import { methodDraft } from '../src/core/methodDraft.js';

function charmaz() {
  const p = new Project();
  p.chooseMethod({ id: 'gt', kind: 'constructivist', called: 'categories', help: 'while', label: 'Grounded theory' });
  p.codeAnswer('a1', 'samarbeid');
  p.codeAnswer('a2', 'ordliste');
  p.codeAnswer('a3', 'tid');
  p.codeAnswer('a4', 'fagspråk');
  return p;
}
const ids = ['a1', 'a2', 'a3', 'a4', 'a5'];

test('Charmaz’s route has a focused coding step of its own, not the codebook', () => {
  const step = routeOf(charmaz()).find((s) => s.label === 'Focused coding');
  assert.equal(step.tool, 'focusedCoding');
  assert.equal(step.home.tab, 'focused');
});

test('raised and folded codes carry a focused code; the rest wait to be sifted', () => {
  const p = charmaz();
  const codesOf = (id) => p.codes.codesOf(id);
  assert.deepEqual(p.focused.queue(ids, codesOf), [], 'nothing to sift before a code is raised');
  p.raiseCode('Fagspråk');
  p.raiseCode('samarbeid');
  p.foldCode('ordliste', 'fagspråk');
  assert.deepEqual(p.focused.focusedOf(['ordliste', 'tid']), ['fagspråk']);
  assert.deepEqual(p.focused.queue(ids, codesOf), ['a3', 'a5']);
  p.codeAnswer('a3', 'samarbeid');
  p.siftNoneFits('a5', 'Student 5');
  assert.deepEqual(p.focused.queue(ids, codesOf), []);
  assert.deepEqual(p.codes.codesOf('a3'), ['tid', 'samarbeid'], 'the initial code stays on the answer');
});

test('lowering a focused code unfolds what was folded into it', () => {
  const p = charmaz();
  p.raiseCode('fagspråk');
  p.foldCode('ordliste', 'fagspråk');
  p.lowerCode('fagspråk');
  assert.equal(p.focused.foldedInto('ordliste'), null);
  assert.throws(() => p.foldCode('ordliste', 'tid'), /not a focused code/);
});

test('renaming or merging a code keeps its place among the focused codes', () => {
  const p = charmaz();
  p.raiseCode('fagspråk');
  p.foldCode('ordliste', 'fagspråk');
  p.renameCode('fagspråk', 'fagspråk og ord');
  assert.ok(p.focused.isRaised('fagspråk og ord'));
  assert.equal(p.focused.foldedInto('ordliste'), 'fagspråk og ord');
  p.mergeCodes('ordliste', 'fagspråk og ord');
  assert.equal(p.focused.foldedInto('ordliste'), null);
  assert.deepEqual(Object.keys(p.focused.folded), []);
});

test('focused coding is kept, written in the audit trail and in the method draft', () => {
  const p = charmaz();
  p.raiseCode('fagspråk');
  p.foldCode('ordliste', 'fagspråk');
  p.siftNoneFits('a3', 'Student 3');
  const again = Project.fromJSON(JSON.parse(JSON.stringify(p)));
  assert.ok(again.focused.isRaised('fagspråk'));
  assert.ok(again.focused.noneFits.has('a3'));
  const trail = again.history.entries.map((e) => e.text).join('\n');
  assert.match(trail, /Raised “fagspråk” as a focused code/);
  assert.match(trail, /Folded the initial code “ordliste” into the focused code “fagspråk”/);
  const draft = methodDraft(again, { answers: 4, students: 4, modelId: null, groupNames: [], toolOn: () => false, version: 'x' }).map((s) => s.text).join(' ');
  assert.match(draft, /raised 1 initial code .* folded 1 other initial code .* for 1 answer none of them fit/);
});

test('an old project opens with no focused codes', () => {
  assert.equal(new FocusedCodes().raised.length, 0);
  assert.equal(Project.fromJSON({}).focused.noneFits.size, 0);
});
