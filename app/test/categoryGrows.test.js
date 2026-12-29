// Grounded theory, 29 Dec 2026: what grows is the category, so it stands
// beside the answer that is read for it; a memo is continued instead of piled
// up; a category can be judged not saturated yet; and focused and selective
// coding open on the answers left. Made-up answers only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { MemoBook, wholeMemos } from '../src/core/memos.js';
import { newMaterialFirst } from '../src/core/remainingOrder.js';
import { suggestedStep } from '../src/ui/suggestedStep.js';
import { placeOf } from '../src/core/propertyAnswers.js';
import { codingScreen, madeUp, press, key } from './lib/screen.js';

const gt = (kind) => ({ id: 'gt', kind, called: 'categories' });
const CHARMAZ = gt('constructivist');
const type = (field, text) => { field.value = text; field.dispatchEvent(new globalThis.window.Event('input', { bubbles: true })); };
const submit = (form) => form.dispatchEvent(new globalThis.window.Event('submit', { bubbles: true, cancelable: true }));

// Six answers: a0 and a1 coded in the category Language, the rest not opened.
function withCategory(project) {
  for (const id of ['a0', 'a1']) { project.openForCoding(id); project.codeAnswer(id, 'no shared words'); }
  const category = project.categories.create('Language');
  project.categories.move('no shared words', category.id);
}
const screenWith = (options = {}) => codingScreen({ method: CHARMAZ, answers: madeUp(6), step: 'readCode', setUp: withCategory, ...options });
const language = ({ project }) => project.categories.categories[0];
const readFor = (screen, ids, extra = {}) => { screen.project.sampleFor(language(screen), { ids, memo: 'When is it no trouble?', ...extra }); screen.ws.readSample(); };

test('answers read for a category have it beside them, with what is missing', async () => {
  const screen = await screenWith();
  readFor(screen, ['a2', 'a3']);
  const beside = screen.$('.categoryBeside');
  assert.match(beside.textContent, /Language/);
  assert.match(beside.textContent, /Still missing: When is it no trouble\?/);
  assert.match(beside.textContent, /Answer 1 of 2 chosen for it/);
  assert.ok(screen.$('.answer .quote'), 'the answer is on the screen too');
  screen.ws.go(screen.ws.indexById.get('a3'));
  assert.match(screen.$('.categoryBeside').textContent, /Answer 2 of 2/);
  assert.ok(screen.$('#besideJudge').classList.contains('go'), 'all read: the judgement comes next');
});

test('a property written beside an answer is shown by that answer, and takes a range later', async () => {
  const screen = await screenWith();
  readFor(screen, ['a2']);
  type(screen.$('[data-prop-beside]'), 'who explains');
  submit(screen.$('.besideNew'));
  const [property] = language(screen).properties;
  assert.deepEqual(placeOf(screen.project.judgements, language(screen), property, 'a2'), { place: null });
  press(screen.$('[data-beside-range]'));
  assert.ok(screen.$('[data-prop-field="from"]'));
});

test('the category closes to the list of codes and opens from its heading there', async () => {
  const screen = await screenWith();
  readFor(screen, ['a2']);
  press(screen.$('#besideBack'));
  assert.equal(screen.$('.categoryBeside'), null);
  press(screen.$('[data-category-row]'));
  assert.ok(screen.$('.categoryBeside'));
});

test('a theme’s heading stays a heading where the method has no properties', async () => {
  const { ws, $ } = await screenWith({ method: { id: 'ta', kind: 'reflexive', called: 'themes' } });
  ws.sideView = 'codes';
  ws.render();
  assert.match($('.codeRows').textContent, /Language/);
  assert.equal($('[data-category-row]'), null);
});

test('a memo is continued under the same date line, and nothing written changes', () => {
  const book = new MemoBook();
  const first = book.add({ kind: 'code', ref: 'a' }, 'One', 1);
  const second = book.add({ kind: 'code', ref: 'a' }, 'Two', 2, [], { continues: first.id });
  book.add({ kind: 'code', ref: 'a' }, 'Apart', 3);
  book.add({ kind: 'code', ref: 'a' }, 'Three', 4, [], { continues: second.id });
  const whole = wholeMemos(MemoBook.fromJSON(JSON.parse(JSON.stringify(book))).about('code', 'a'));
  assert.deepEqual(whole.map(({ parts }) => parts.map(({ text }) => text)), [['One', 'Two', 'Three'], ['Apart']]);
});

test('Continue opens the memo sheet on that memo, about the same thing', async () => {
  const screen = await screenWith();
  screen.project.writeMemo({ kind: 'category', ref: language(screen).id }, 'About words?', 'it');
  readFor(screen, ['a2'], { memo: '' });
  press(screen.$('.categoryBeside [data-memo-continue]'));
  assert.match(screen.$('#memoWriteTitle').textContent, /Continue the memo/);
  type(screen.$('#memoText'), 'Or about daring to ask?');
  submit(screen.$('#memoForm'));
  const [whole] = wholeMemos(screen.project.memos.about('category', language(screen).id));
  assert.deepEqual(whole.parts.map(({ text }) => text), ['About words?', 'Or about daring to ask?']);
});

test('what is missing is written once beside the answer, and its memo can be continued there', async () => {
  const screen = await screenWith();
  readFor(screen, ['a2']);
  const beside = screen.$('.categoryBeside');
  assert.equal(beside.textContent.match(/When is it no trouble\?/g).length, 1);
  assert.ok(beside.querySelector('[data-memo-continue]'));
});

test('the person’s own memo comes before the one that only says what is missing', async () => {
  const screen = await screenWith();
  screen.project.writeMemo({ kind: 'category', ref: language(screen).id }, 'Hiding saves face', 'it');
  readFor(screen, ['a2']);
  assert.match(screen.$('.categoryBeside .memoList').textContent, /Hiding saves face/);
});

test('a new code made beside the category is moved into it from there', async () => {
  const screen = await screenWith();
  readFor(screen, ['a2']);
  screen.project.codeAnswer('a2', 'asking twice');
  screen.ws.render();
  press(screen.$('[data-move-here="asking twice"]'));
  assert.equal(screen.project.categories.categoryOf('asking twice').id, language(screen).id);
  assert.equal(screen.$('[data-move-here]'), null);
});

test('Enter in the last box of a range keeps the range', async () => {
  const screen = await screenWith();
  readFor(screen, ['a2']);
  type(screen.$('[data-prop-beside]'), 'who explains');
  submit(screen.$('.besideNew'));
  press(screen.$('[data-beside-range]'));
  const to = screen.$('[data-prop-field="to"]');
  type(to, 'everybody');
  let left = false;
  to.blur = () => { left = true; to.dispatchEvent(new globalThis.window.Event('change', { bubbles: true })); };
  const enter = new globalThis.window.Event('keydown', { bubbles: true, cancelable: true });
  enter.key = 'Enter';
  to.dispatchEvent(enter);
  assert.ok(left);
  assert.equal(language(screen).properties[0].to, 'everybody');
  assert.equal(screen.$('[data-prop-field="to"]'), null, 'the boxes close: it is saved');
});

test('the title says that this is theoretical sampling, and the table what it gave', async () => {
  const screen = await screenWith();
  readFor(screen, ['a2', 'a3']);
  assert.equal(document.querySelector('#stepName').textContent, 'Initial coding: theoretical sampling');
  screen.ws.openStepWithTab('saturation');
  assert.ok(screen.$(`td [data-memo-open*="${language(screen).id}"]`), 'its memos open from the table');
  assert.match(screen.$('.satRead').textContent, /Read 1 of 2 answers chosen for it: no new code or property/);
});

test('a category is judged not saturated yet, until it is judged saturated', () => {
  const project = new Project();
  project.chooseMethod(CHARMAZ);
  withCategory(project);
  const [category] = project.categories.categories;
  project.judgeNotSaturated(category, 'Where it is no trouble');
  project.judgeNotSaturated(category, 'Where it is no trouble');
  assert.equal(project.memos.size, 1, 'the same words are kept once');
  assert.equal(Project.fromJSON(JSON.parse(JSON.stringify(project))).missingIn(category), 'Where it is no trouble');
  project.markSaturated(category, 'Nothing new in the last twenty');
  assert.equal(project.missingIn(category), '');
  project.judgeNotSaturated(category, 'One more group');
  assert.equal(project.saturated[category.id], undefined);
});

test('with every answer opened, the saturation step offers the coded ones again', async () => {
  const everyOpened = (project) => { withCategory(project); for (let i = 0; i < 6; i += 1) project.openForCoding(`a${i}`); };
  const screen = await screenWith({ setUp: everyOpened });
  screen.ws.openStepWithTab('saturation');
  press(screen.$('[data-sample]'));
  assert.match(screen.$('#sampleForm').textContent, /read the 2 answers coded with it again/);
  type(screen.$('#sampleMemo'), 'Who explains?');
  submit(screen.$('#sampleForm'));
  assert.match(screen.$('.categoryBeside').textContent, /Answer 1 of 2 coded with it/);
  assert.equal(screen.project.missingIn(language(screen)), 'Who explains?');
});

test('what is missing can be kept without reading on', async () => {
  const screen = await screenWith({ step: 'newCodesCurve' });
  press(screen.$('[data-sample]'));
  press(screen.$('#sampleSave'));
  assert.match(screen.$('#sampleError').textContent, /Write what is still missing first/);
  type(screen.$('#sampleMemo'), 'Who explains?');
  press(screen.$('#sampleSave'));
  assert.match(screen.$('.satRows').textContent, /Not saturated yet.*Who explains\?/s);
});

test('new material comes first, in random order within each group', () => {
  const opened = new Set(['b', 'c', 'e']);
  const coded = new Set(['c', 'e']);
  assert.deepEqual(newMaterialFirst(['c', 'a', 'b', 'e', 'd'], { isOpened: (id) => opened.has(id), isCoded: (id) => coded.has(id) }), ['a', 'd', 'b', 'c', 'e']);
});

const focusing = () => screenWith({ step: 'focusedCoding', setUp: (project) => { withCategory(project); project.codeAnswer('a2', 'time'); project.chooseFocusedCode('no shared words'); } });

test('focused coding opens on the answers left, those never opened first', async () => {
  const { $, project } = await focusing();
  const { answer } = $('.recodeCard').dataset;
  assert.ok(!project.readAnswers.has(answer));
  assert.match($('.recodeCodes').textContent, /no shared words/);
  press($('[data-step-part="choose"]'));
  assert.equal($('.recodeCard'), null);
  assert.ok($('[data-choose]'));
});

test('a new code keeps the answer open, and can join the focused codes', async () => {
  const { $, project } = await focusing();
  const { answer } = $('.recodeCard').dataset;
  type($('#recodeField'), 'left alone');
  submit($('#recodeNew'));
  assert.equal($('.recodeCard').dataset.answer, answer);
  press($('#recodePromote'));
  assert.ok(project.focused.isFocused('left alone'));
  assert.equal($('.recodeCard').dataset.answer, answer);
  press($('#recodeNext'));
  assert.notEqual($('.recodeCard').dataset.answer, answer);
});

test('a number applies a code and stays, N says none fits, J goes on', async () => {
  const { $, project } = await focusing();
  const open = () => $('.recodeCard').dataset.answer;
  const [first] = [open()];
  key('1', document.body);
  assert.ok(project.codes.hasCode(first, 'no shared words'));
  assert.equal(open(), first, 'one more code can be added');
  assert.match($('#recodeNext').textContent, /Next answer/);
  key('j', document.body);
  const second = open();
  key('n', document.body);
  assert.ok(project.focused.noneFits.has(second));
  const third = open();
  key('j', document.body);
  assert.notEqual(open(), third);
});

test('selective coding opens on the answers left for the core', async () => {
  const setUp = (project) => { withCategory(project); project.setCoreCategory({ kind: 'code', ref: 'no shared words' }, ({ ref }) => ref); };
  const { $, project } = await screenWith({ method: gt('classic'), step: 'selectiveCoding', setUp });
  const { answer } = $('.recodeCard').dataset;
  press($('#noneFits'));
  assert.ok(project.relations.notRelevant.has(answer));
});

test('Continue goes on from the first coding once the rest is coded in its own step', async () => {
  const { ws, project } = await focusing();
  const at = (tool) => ws.routeNav.steps.findIndex((step) => step.tool === tool);
  assert.equal(suggestedStep(ws, at('readCode')).at, at('focusedCoding'));
  project.sampleFor(project.categories.categories[0], { ids: ['a4'] });
  assert.equal(suggestedStep(ws, at('readCode')).at, at('readCode'), 'answers chosen for a category are not all read');
});
