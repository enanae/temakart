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

test('chosen and grouped codes carry a focused code; the rest remain to be coded', () => {
  const p = charmaz();
  const codesOf = (id) => p.codes.codesOf(id);
  assert.deepEqual(p.focused.remaining(ids, codesOf), [], 'nothing remains before a focused code is chosen');
  p.chooseFocusedCode('Fagspråk');
  p.chooseFocusedCode('samarbeid');
  p.groupUnderFocusedCode('ordliste', 'fagspråk');
  assert.deepEqual(p.focused.focusedOf(['ordliste', 'tid']), ['fagspråk']);
  assert.deepEqual(p.focused.remaining(ids, codesOf), ['a3', 'a5']);
  p.codeAnswer('a3', 'samarbeid');
  p.noFocusedCodeFits('a5', 'Student 5');
  assert.deepEqual(p.focused.remaining(ids, codesOf), []);
  assert.deepEqual(p.codes.codesOf('a3'), ['tid', 'samarbeid'], 'the initial code stays on the answer');
});

test('un-choosing a focused code ungroups the codes under it', () => {
  const p = charmaz();
  p.chooseFocusedCode('fagspråk');
  p.groupUnderFocusedCode('ordliste', 'fagspråk');
  p.unchooseFocusedCode('fagspråk');
  assert.equal(p.focused.groupOf('ordliste'), null);
  assert.throws(() => p.groupUnderFocusedCode('ordliste', 'tid'), /not a focused code/);
});

test('renaming or merging a code keeps its place among the focused codes', () => {
  const p = charmaz();
  p.chooseFocusedCode('fagspråk');
  p.groupUnderFocusedCode('ordliste', 'fagspråk');
  p.renameCode('fagspråk', 'fagspråk og ord');
  assert.ok(p.focused.isFocused('fagspråk og ord'));
  assert.equal(p.focused.groupOf('ordliste'), 'fagspråk og ord');
  p.mergeCodes('ordliste', 'fagspråk og ord');
  assert.equal(p.focused.groupOf('ordliste'), null);
  assert.deepEqual(Object.keys(p.focused.groupedUnder), []);
});

test('focused coding is kept, written in the audit trail and in the method draft', () => {
  const p = charmaz();
  p.chooseFocusedCode('fagspråk');
  p.groupUnderFocusedCode('ordliste', 'fagspråk');
  p.noFocusedCodeFits('a3', 'Student 3');
  const again = Project.fromJSON(JSON.parse(JSON.stringify(p)));
  assert.ok(again.focused.isFocused('fagspråk'));
  assert.ok(again.focused.noneFits.has('a3'));
  const trail = again.history.entries.map((e) => e.text).join('\n');
  assert.match(trail, /Chose “fagspråk” as a focused code/);
  assert.match(trail, /Grouped the initial code “ordliste” under the focused code “fagspråk”/);
  const draft = methodDraft(again, { answers: 4, students: 4, modelId: null, groupNames: [], toolOn: () => false, version: 'x' }).map((s) => s.text).join(' ');
  assert.match(draft, /chose 1 initial code as focused codes.* grouped 1 other initial code under them.* for 1 answer none of them fit/);
});

test('an old project opens with no focused codes', () => {
  assert.equal(new FocusedCodes().chosen.length, 0);
  assert.equal(Project.fromJSON({}).focused.noneFits.size, 0);
});
