// Plan 10, session 3A: in grounded theory one category is read as a whole, its
// answers from all its codes together, those pressed side by side, with its
// definition in view. Made-up answers only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PLACES, placeOf } from '../src/core/propertyAnswers.js';
import { codingScreen, madeUp, press } from './lib/screen.js';

const CHARMAZ = { id: 'gt', kind: 'constructivist', called: 'categories' };

// Language holds a0 to a2 by two codes; Time holds a3.
function twoCodesInOne(project) {
  const given = { a0: 'no shared words', a1: 'no shared words', a2: 'asking what it means', a3: 'too little time' };
  for (const [id, code] of Object.entries(given)) { project.openForCoding(id); project.codeAnswer(id, code); }
  const language = project.categories.create('Language');
  project.categories.move('no shared words', language.id);
  project.categories.move('asking what it means', language.id);
  project.categories.move('too little time', project.categories.create('Time').id);
}

async function reading({ method = CHARMAZ, step = 'Group codes into categories' } = {}) {
  const screen = await codingScreen({ method, answers: madeUp(6), step, setUp: twoCodesInOne });
  const [category] = screen.project.categories.categories;
  const pressAnswer = (id) => press(screen.$(`[data-press-answer="${id}"]`));
  return { ...screen, category, pressAnswer };
}
const openLanguage = async (options) => {
  const screen = await reading(options);
  press(screen.$(`[data-read-category="${screen.category.id}"]`));
  return screen;
};
const answersShown = ({ $$ }) => $$('[data-press-answer]').map((button) => button.dataset.pressAnswer);
const sideBySide = ({ $$ }) => $$('[data-pressed]').map((part) => part.dataset.pressed);

test('a category opens from the board with the answers of all its codes, its definition and properties', async () => {
  const screen = await openLanguage();
  assert.deepEqual(answersShown(screen).sort(), ['a0', 'a1', 'a2']);
  assert.ok(screen.$(`[data-diff="${screen.category.id}"]`));
  assert.ok(screen.$(`[data-prop-new="${screen.category.id}"]`));
  assert.match(screen.$('.cmpTop').textContent, /3 answers of Language/);
});

test('pressed answers stand side by side in the order they were pressed, until they are let go', async () => {
  const screen = await openLanguage();
  for (const id of ['a1', 'a0', 'a2']) screen.pressAnswer(id);
  assert.deepEqual(sideBySide(screen), ['a1', 'a0', 'a2']);
  screen.pressAnswer('a1');
  press(screen.$('[data-let-go="a2"]'));
  assert.deepEqual(sideBySide(screen), ['a0']);
});

test('each pressed answer is placed on the properties of the category, and says so in the list', async () => {
  const screen = await openLanguage();
  const { categories, judgements } = screen.project;
  const property = categories.addProperty(screen.category, 'who explains');
  Object.assign(property, { from: 'nobody', to: 'a teacher' });
  for (const id of ['a0', 'a2']) screen.pressAnswer(id);
  const place = (id, end) => press(screen.$(`[data-place-answer="${id}"][data-place="${end}"]`));
  place('a0', PLACES.FROM);
  place('a2', PLACES.TO);
  const placed = (id) => placeOf(judgements, screen.category, property, id).place;
  assert.deepEqual([placed('a0'), placed('a2')], [PLACES.FROM, PLACES.TO]);
  assert.match(screen.$('[data-press-answer="a2"] .answerPlaces').textContent, /who explains: a teacher/);
  assert.deepEqual(sideBySide(screen), ['a0', 'a2'], 'both stay');
});

test('an answer that does not belong loses its code and leaves the category', async () => {
  const screen = await openLanguage();
  screen.pressAnswer('a0');
  press(screen.$('[data-uncode-answer="a0"]'));
  assert.deepEqual(answersShown(screen).sort(), ['a1', 'a2']);
  assert.deepEqual(screen.project.codes.codesOf('a0'), []);
  assert.equal(screen.$('.pressedAnswers'), null);
});

test('another category opens from its name, with nothing pressed', async () => {
  const screen = await openLanguage();
  screen.pressAnswer('a0');
  press(screen.$$('[data-theme-in]')[1]);
  assert.deepEqual(answersShown(screen), ['a3']);
  assert.equal(screen.$('.pressedAnswers'), null);
});

test('Strauss and Corbin have properties before the memo, Charmaz the memo first', async () => {
  const order = (screen) => screen.$('.reviewAside').innerHTML.indexOf('class="props"') < screen.$('.reviewAside').innerHTML.indexOf('data-memo-in-view');
  assert.equal(order(await openLanguage()), false);
  assert.equal(order(await openLanguage({ method: { ...CHARMAZ, kind: 'straussian' }, step: 'Categories' })), true);
});

test('Write properties in the saturation step opens the category here', async () => {
  const screen = await reading();
  screen.ws.showTab('saturation');
  screen.ws.writeProperties(screen.category);
  assert.equal(answersShown(screen).length, 3);
});

test('thematic analysis keeps its themes on the board', async () => {
  const screen = await reading({ method: { id: 'ta', kind: 'reflexive' }, step: 'Generating initial themes' });
  assert.equal(screen.$('[data-view="each"]'), null);
  assert.ok(screen.$('[data-theme-open]'));
});
