// Plan 6, week 4: what the method teachers asked for next.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { groupWords } from '../src/core/methods.js';
import { codingScreen, madeUp, press, settle, twoCategories } from './lib/screen.js';

const submit = (form) => form.dispatchEvent(new globalThis.window.Event('submit', { bubbles: true, cancelable: true }));
const type = (field, value) => { field.value = value; field.oninput?.(); };

const LONG = 'Vi brukte samme ord om ulike ting. Jeg turte ikke spørre. Til slutt lagde vi en ordliste.';
const answers = [LONG, 'Kort svar. Med to setninger.', LONG].map((text, i) => ({ person: i + 1, question: 1, text }));

test('quantitative: the question says what adding a code means, and leaves both ways open', async () => {
  const { $, ws } = await codingScreen({ method: { id: 'quant', kind: 'krippendorff' }, answers: madeUp(), step: 'Code all answers' });
  type($('#codeField'), 'gruppechat');
  submit($('#newCode'));
  assert.match($('#codeError').textContent, /“gruppechat” is not in the codebook\..*changes the codebook.*test agreement with it in “Reliability after coding \(final\)”/);
  press($('#codeFromBook'));
  assert.equal($('#codeError').textContent, '');
  assert.equal(ws.project.findCode('gruppechat'), null);
  type($('#codeField'), 'gruppechat');
  submit($('#newCode'));
  press($('#addToCodebook'));
  assert.equal(ws.project.findCode('gruppechat'), 'gruppechat');
});

test('quantitative: the codebook asks too, once the coding of all answers has begun, not before', async () => {
  const open = (setUp) => codingScreen({ method: { id: 'quant', kind: 'krippendorff' }, answers: madeUp(), step: 'Codebook with definitions', setUp });
  const before = await open(() => {});
  type(before.$('#defineField'), 'ny kode');
  submit(before.$('#defineCode'));
  assert.equal(before.ws.project.findCode('ny kode'), 'ny kode');
  const after = await open((project) => { project.workedSteps.add('Code all answers'); });
  type(after.$('#defineField'), 'ny kode');
  submit(after.$('#defineCode'));
  assert.ok(after.$('#addToCodebook'));
  assert.equal(after.ws.project.findCode('ny kode'), null);
  press(after.$('#addToCodebook'));
  await settle();
  assert.equal(after.ws.project.findCode('ny kode'), 'ny kode');
});

test('grounded theory: a memo is written in a field in view, and what is not saved is kept when the step is left', async () => {
  const { $, ws } = await codingScreen({ method: { id: 'gt', kind: 'constructivist' }, answers: madeUp(), step: 'Group codes into categories', setUp: twoCategories });
  const [first] = ws.project.categories.top;
  ws.readCategory(first);
  const field = () => $('[data-memo-in-view] textarea');
  assert.ok(field() && !field().closest('details'), 'nothing to open first');
  type(field(), 'Who gets to decide?');
  submit(field().closest('form'));
  await settle();
  assert.deepEqual(ws.memosAbout({ kind: 'category', ref: first.id }).map((m) => m.text), ['Who gets to decide?']);
  assert.equal(field().value, '', 'ready for the next memo');
  type(field(), 'Half a thought');
  ws.render();
  assert.equal(field().value, 'Half a thought');
  ws.routeNav.open(ws.routeNav.current + 1, ws);
  assert.equal(ws.memosAbout({ kind: 'category', ref: first.id }).length, 2);
});

test('Graneheim and Lundman: a longer answer waits for a part, before and after coding one; a short one opens whole', async () => {
  const { $, ws, project } = await codingScreen({ method: { id: 'qca', kind: 'graneheim' }, answers, step: 'Meaning units and coding' });
  const line = () => $('#partWhere').textContent;
  ws.go(0);
  const { id } = ws.answer(0);
  assert.match(line(), /^First choose a part:/);
  type($('#codeField'), 'språk');
  submit($('#newCode'));
  assert.match($('#codeError').textContent, /Which part of the answer is “språk” for/);
  assert.deepEqual(project.codes.codesOf(id), [], 'no code lands on the whole answer unasked');
  press($('.quote [data-s="0"]'));
  assert.equal($('#codeField').value, 'språk', 'the word waits for the part');
  submit($('#newCode'));
  await settle();
  assert.deepEqual(project.codes.segmentsOf(id).map((part) => part.codes), [['språk']]);
  assert.match(line(), /^Code for sentence 1 of/, 'the part stays chosen');
  ws.go(1);
  assert.match(line(), /^Code for the whole answer/, 'two sentences often are one meaning unit');
  ws.go(2);
  press($('#codeWhole'));
  type($('#codeField'), 'ordliste');
  submit($('#newCode'));
  await settle();
  assert.deepEqual(project.codes.wholeCodesOf(ws.answer(2).id), ['ordliste']);
});

test('reflexive thematic analysis: reviewing shows the theme as a whole beside its answers', async () => {
  const { $, ws } = await codingScreen({ method: { id: 'ta', kind: 'reflexive' }, answers: madeUp(), step: 'Reviewing themes', setUp: twoCategories });
  const [whole, panel] = [$('.themeWhole'), $('.reviewPanel')];
  assert.equal(whole.parentElement, panel.parentElement, 'the whole theme stands beside its answers');
  type($('#themeConcept'), 'Work is shared, and so is the blame');
  assert.equal(ws.project.categories.top[0].difference, 'Work is shared, and so is the blame');
  assert.doesNotMatch(whole.textContent, /\d+ (answers|students)/, 'nothing in it invites counting');
});

test('the framework method groups codes into categories, also in a project saved with the old word', () => {
  const saved = Project.fromJSON({ method: { id: 'fw', kind: 'gale', called: 'themes', tools: {}, added: [] } });
  assert.equal(groupWords(saved.method).many, 'categories');
  assert.equal(saved.method.called, 'categories');
});
