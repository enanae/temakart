// Design round A4, "Decide only what you can decide now" (Lane A, 9 Dec
// 2026; walk of 19 users: C 11 votes, D no rejections). C: where the method
// is chosen, a mark says it can change later. D: Mayring's selection
// criterion and level of abstraction are a first version while the first
// sample is coded, and ask to be revised once it is (Mayring 2014:
// revision after 10 to 50 % of the material).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Project } from '../src/core/project.js';

const mayring = () => {
  const project = new Project();
  project.method = { id: 'qca', kind: 'mayringInductive', called: 'categories', tools: {}, added: [] };
  project.firstSample = { students: ['1', '2'], seed: 1, of: 20, source: 'Mayring 2014', done: false };
  return project;
};

test('the criterion is a first version, then to revise, then revised', async () => {
  const project = mayring();
  project.setSelection('criterion', 'Statements about learning');
  assert.equal(project.selectionState, 'first');
  project.codeRemainingAnswers();
  assert.equal(project.selectionState, 'revise', 'written before the sample ended');
  await new Promise((r) => setTimeout(r, 5));
  project.setSelection('criterion', 'Statements about learning from another field');
  assert.equal(project.selectionState, 'revised');
  const again = new Project(JSON.parse(JSON.stringify(project.toJSON())));
  assert.equal(again.selectionState, 'revised', 'kept when the project is saved and opened again');
});

test('no mark where the kind has no criterion or there is no first sample', () => {
  const project = mayring();
  project.firstSample = null;
  assert.equal(project.selectionState, null);
  project.method = { id: 'qca', kind: 'eloKyngas', called: 'categories', tools: {}, added: [] };
  assert.equal(project.selectionState, null);
});

test('the method page says the choice can change later, once, where it is made', () => {
  const src = fs.readFileSync(new URL('../src/ui/methodScreen.js', import.meta.url), 'utf8');
  assert.equal((src.match(/change it later/g) ?? []).length, 1);
  assert.match(src, /laterMark">You can change it later in Method; your codes stay/);
});

test('the step list names the criterion as the thing to revise, and dashes stay for the computer', () => {
  const things = fs.readFileSync(new URL('../src/ui/stepThings.js', import.meta.url), 'utf8');
  assert.match(things, /codebook: \{ label: 'To revise', things: selectionThings/);
  const css = fs.readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
  assert.doesNotMatch(css, /draftRule[^{]*\{[^}]*dashed/);
});

test('the Remember box says the work is saved either way (A3 cause 2, checked in session.js)', async () => {
  const { rememberChoiceHtml } = await import('../src/ui/rememberChoice.js');
  assert.match(rememberChoiceHtml(), /Ticked or not, your codes and memos are saved in this browser as you work/);
});
