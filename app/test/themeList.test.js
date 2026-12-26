// Backlog 12.3: every theme shows its codes at once, beside the code being placed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { codingScreen, madeUp, press, settle, twoCategories } from './lib/screen.js';

const board = (method, step, setUp = twoCategories) => codingScreen({ method, answers: madeUp(), step, setUp });
const reflexive = (setUp) => board({ id: 'ta', kind: 'reflexive' }, 'Generating initial themes', setUp);
const isClosed = (card) => card.classList.contains('closed');
const openButton = (id) => `[data-theme-open="${id}"]`;

test('every closed theme shows all its codes, and one opens without closing another', async () => {
  const { $, $$, ws } = await reflexive();
  const cards = () => $$('.cats > .cat');
  const { top } = ws.project.categories;
  const codesShown = cards().map((card) => [...card.querySelectorAll('[data-drag]')].map((chip) => chip.dataset.drag));
  assert.deepEqual(codesShown, top.map((c) => c.codes));
  assert.deepEqual(cards().map(isClosed), [true, true], 'all side by side to begin with');
  for (const { id } of top) press($(openButton(id)));
  assert.deepEqual(cards().map(isClosed), [false, false]);
  press($(openButton(top[0].id)));
  assert.deepEqual(cards().map(isClosed), [true, false]);
});

test('Move here stands on every theme that does not hold the pressed code, open or closed', async () => {
  const { $, $$, ws } = await reflexive();
  const [from, to] = ws.project.categories.top;
  const [code] = from.codes;
  press($(openButton(to.id)));
  press($(`[data-drag="${code}"]`));
  assert.deepEqual($$('.cats [data-move-here]').map((b) => b.dataset.moveHere), [to.id]);
  press($(`[data-move-here="${to.id}"]`));
  await settle();
  assert.ok(to.codes.includes(code) && !from.codes.includes(code));
});

test('a closed theme shows the codes of the themes under it too', async () => {
  const { $, ws } = await reflexive((project) => {
    twoCategories(project);
    const [parent, child] = project.categories.top;
    project.categories.setParent(child, parent.id);
  });
  const [parent] = ws.project.categories.top;
  const [child] = ws.project.categories.childrenOf(parent);
  const under = $(`.cat.closed .closedSub[data-drop="${child.id}"]`);
  assert.ok(under.textContent.includes(child.name));
  assert.equal(under.querySelectorAll('[data-drag]').length, child.codes.length);
});

test('where a category is written on its card, the first opens by itself while there are few', async () => {
  const { $$ } = await board({ id: 'gt', kind: 'constructivist' }, 'Group codes into categories');
  assert.deepEqual($$('.cats > .cat').map(isClosed), [false, true]);
});
