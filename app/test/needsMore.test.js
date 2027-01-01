// Plan 10, session 3B: a category that needs more. The saturation table shows
// what each category holds, what is missing in one is looked for in every other
// answer, and what the person decides about it reaches the report. Made-up
// answers only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { lackOf, lacksOf, MOVES } from '../src/core/notSaturated.js';
import { PLACES, placeAnswer, placeOf } from '../src/core/propertyAnswers.js';
import { methodDraft } from '../src/core/methodDraft.js';
import { notSaturatedHtml } from '../src/ui/reportNotSaturated.js';
import { variedFirst } from '../src/core/closeToCode.js';
import { codingScreen, madeUp, press, settle } from './lib/screen.js';

const gt = (kind) => ({ id: 'gt', kind, called: 'categories' });
const type = (field, text) => { field.value = text; field.dispatchEvent(new globalThis.window.Event('input', { bubbles: true })); };
const submit = (form) => form.dispatchEvent(new globalThis.window.Event('submit', { bubbles: true, cancelable: true }));

// Every answer opened; a0 and a1 in the category Alone, both at its heavy end.
function thin(project) {
  for (let i = 0; i < 6; i += 1) project.openForCoding(`a${i}`);
  for (const id of ['a0', 'a1']) project.codeAnswer(id, 'the only one');
  const category = project.categories.create('Alone');
  project.categories.move('the only one', category.id);
  const property = project.categories.addProperty(category, 'how it feels', Date.now());
  Object.assign(property, { from: 'heavy', to: 'good' });
  for (const id of ['a0', 'a1']) placeAnswer(project.judgements, category, property, id, PLACES.FROM);
}
const alone = ({ project }) => project.categories.categories[0];
const table = (kind = 'constructivist') => codingScreen({ method: gt(kind), answers: madeUp(6), step: 'newCodesCurve', setUp: thin });

async function searched(missing = 'Is it ever good?') {
  const screen = await table();
  screen.ws.vectors = Array.from({ length: 6 }, (_, i) => Float32Array.of(Math.cos(i / 5), Math.sin(i / 5)));
  screen.ws.variety = {};
  screen.ws.readOne = async () => screen.ws.vectors[4];
  screen.ws.render();
  press(screen.$('[data-sample]'));
  type(screen.$('#sampleMemo'), missing);
  type(screen.$('#answerSearchText'), 'it was good');
  submit(screen.$('#answerSearch'));
  await settle(40);
  return screen;
}

test('the row draws the answers placed on the range, and counts those that are not', async () => {
  const screen = await table();
  assert.equal(screen.$$('.rangeRow .rangeDot').length, 2);
  assert.match(screen.$('.rangeRow .srOnly').textContent, /2 heavy, 0 In between, 0 good/);
  assert.match(screen.$('[data-read-category]').textContent, /2 answers/);
  screen.project.codeAnswer('a2', 'the only one');
  screen.ws.render();
  assert.match(screen.$('.rangeRow').textContent, /1 answer not placed/);
});

test('no line is drawn before an answer is placed: it would look as if nobody said it', async () => {
  const screen = await table();
  const category = alone(screen);
  for (const id of ['a0', 'a1']) placeAnswer(screen.project.judgements, category, category.properties[0], id, undefined);
  screen.ws.render();
  assert.equal(screen.$('.rangeRow .rangeLine'), null);
  assert.match(screen.$('.rangeRow').textContent, /how it feels: heavy – good/);
});

test('the found answers stand beside the form: a form inside a form is dropped by a browser', async () => {
  const screen = await searched();
  assert.equal(screen.$('form form'), null);
  press(screen.$('[data-own-code]'));
  assert.equal(screen.$('form form'), null);
});

test('searching in other words leaves the memo as it was', async () => {
  const screen = await searched();
  type(screen.$('#answerSearchText'), 'somebody who liked it');
  submit(screen.$('#answerSearch'));
  await settle(40);
  assert.equal(screen.ws.missingSearch.text, 'somebody who liked it');
  assert.equal(screen.project.missingIn(alone(screen)), 'Is it ever good?');
  assert.equal(screen.$('#sampleMemo').value, 'Is it ever good?');
});

test('the number of answers opens the category in the step where it is read as a whole', async () => {
  const { ws, $ } = await table();
  press($('[data-read-category]'));
  assert.equal(ws.tab, 'categories');
  assert.ok($('.wholeCategory'));
});

test('what is missing is looked for in the answers outside the category, opened or not', async () => {
  const screen = await searched();
  const found = screen.$$('.sampleBeside [data-own-code]').map((button) => Number(button.dataset.ownCode));
  assert.deepEqual([...found].sort(), [2, 3, 4, 5]);
  assert.equal(screen.project.missingIn(alone(screen)), 'Is it ever good?');
  assert.ok(lackOf(screen.project, alone(screen)).searched);
});

test('a found answer gets its code and its place where it stands, and the row shows it', async () => {
  const screen = await searched();
  const [button] = screen.$$('.sampleBeside [data-apply]');
  const id = `a${button.dataset.apply}`;
  press(button);
  assert.ok(screen.project.codes.hasCode(id, 'the only one'));
  press(screen.$('.sampleBeside [data-place="to"]'));
  assert.equal(placeOf(screen.project.judgements, alone(screen), alone(screen).properties[0], id).place, PLACES.TO);
  assert.match(screen.$('.satMissing').textContent, /1 answer added/);
});

test('a new code typed on a found answer goes into the category', async () => {
  const screen = await searched();
  press(screen.$('[data-own-code]'));
  type(screen.$('[data-code-missing] .field'), 'left in peace');
  submit(screen.$('[data-code-missing]'));
  assert.equal(screen.project.categories.categoryOf('left in peace').id, alone(screen).id);
});

test('a search before anything is written is kept once the memo is', async () => {
  const screen = await searched('');
  assert.equal(lackOf(screen.project, alone(screen)), null);
  press(screen.$('#sampleSave'));
  assert.match(screen.$('#sampleError').textContent, /Write what is still missing first/);
  type(screen.$('#sampleMemo'), 'Is it ever good?');
  press(screen.$('#sampleSave'));
  assert.ok(lackOf(screen.project, alone(screen)).searched);
});

test('the search stands over the answers of the category until it is used', async () => {
  const screen = await table();
  screen.ws.variety = {};
  screen.ws.readOne = async () => null;
  press(screen.$('[data-sample]'));
  assert.equal(screen.$('#answerSearchText').value, '');
  assert.match(screen.$('.sampleBeside h4').textContent, /2 answers in it now/);
});

test('questions for new interviews and a limitation are kept, and stand in the row', async () => {
  const screen = await table();
  press(screen.$('[data-sample]'));
  type(screen.$('#sampleMemo'), 'Is it ever good?');
  press(screen.$('[data-decide="limitation"]'));
  assert.equal(screen.$('#sampleMemo').value, 'Is it ever good?', 'what was typed stays');
  type(screen.$('[data-decided="limitation"]'), 'Only heavy accounts');
  press(screen.$('#sampleSave'));
  assert.match(screen.$('.satMissing').textContent, /Limitation: Only heavy accounts/);
  const again = Project.fromJSON(JSON.parse(JSON.stringify(screen.project)));
  assert.equal(lacksOf(again)[0][MOVES.LIMITATION], 'Only heavy accounts');
});

test('the report and the methods section say what is missing and what was done', () => {
  const project = new Project();
  project.chooseMethod(gt('constructivist'));
  thin(project);
  const [category] = project.categories.categories;
  assert.equal(notSaturatedHtml({ project }), '');
  project.judgeNotSaturated(category, 'Is it ever good?');
  project.noteSearchedFor(category, 20, 'Is it ever good?');
  project.decideFor(category, MOVES.INTERVIEWS, 'What made it good?');
  project.judgeNotSaturated(category, 'Is it ever good, and when?');
  const html = notSaturatedHtml({ project });
  for (const words of ['Is it ever good, and when?', 'none added', 'What made it good?']) assert.ok(html.includes(words), words);
  const draft = methodDraft(project, { answers: 6, texts: [], students: 6, groupNames: [], toolOn: () => false, notDone: [], leftOut: [], enough: [] }).map(({ text }) => text).join(' ');
  assert.match(draft, /I judged “Alone” not saturated yet\. For “Alone” I searched the answers .* added none\. For “Alone” I wrote what to ask/);
  project.markSaturated(category, 'Two more said so');
  assert.deepEqual(lacksOf(project), []);
});

test('what nearly repeats an answer higher up is listed after those that differ', () => {
  const vectors = { a: [1, 0], again: [0.99, 0.14], b: [0, 1] };
  assert.deepEqual(variedFirst(['a', 'again', 'b'], (x) => vectors[x]), ['a', 'b', 'again']);
});
