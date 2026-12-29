// 28 Dec 2026 (backlog 17.2 and 17.3): codes that may say the same stand side
// by side when asked for, are compared there, and a comparison leaves a trace.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { codingScreen, press, settle } from './lib/screen.js';
import { bySimilarity, codesLikeTyped } from '../src/core/similarCodes.js';
import { KeptBoth } from '../src/core/keptBoth.js';
import { Project } from '../src/core/project.js';

const IDEAS = 6;
const embedding = (idea, lean = 0) => { const v = new Array(IDEAS + 1).fill(0); v[idea] = 1; v[IDEAS] = lean; const l = Math.hypot(...v); return v.map((x) => x / l); };
// Two codes for each idea, given in an order where they stand apart.
const PAIRED = [0, 1].flatMap((lean) => Array.from({ length: IDEAS }, (_, idea) => ({ name: `idea ${idea}${lean ? ' again' : ''}`, words: embedding(idea, lean * 0.3), answers: [embedding(idea, lean * 0.1)] })));

test('two codes with similar names and answers stand side by side, and no code is lost', () => {
  const order = bySimilarity(PAIRED);
  assert.deepEqual([...order].sort(), PAIRED.map(({ name }) => name).sort());
  for (let idea = 0; idea < IDEAS; idea += 1) assert.equal(Math.abs(order.indexOf(`idea ${idea}`) - order.indexOf(`idea ${idea} again`)), 1, `idea ${idea}`);
});

test('a code without answers is placed by its name', () => {
  const codes = [...PAIRED.slice(0, 3), { name: 'not used yet', words: embedding(1, 0.2), answers: [] }];
  const order = bySimilarity(codes);
  assert.equal(Math.abs(order.indexOf('not used yet') - order.indexOf('idea 1')), 1);
});

test('the code most like the typed one comes first, by its name, its answers and the answer it is typed for', () => {
  assert.equal(codesLikeTyped(PAIRED, { typed: embedding(3) })[0], 'idea 3');
  const unclear = embedding(2).map((x, i) => x + embedding(4)[i]);
  assert.match(codesLikeTyped(PAIRED, { typed: unclear, answer: embedding(4) })[0], /^idea 4/);
  assert.deepEqual(codesLikeTyped([{ name: 'new', words: embedding(0), answers: [] }], { typed: embedding(1), answer: embedding(1) }), ['new']);
});

test('no codes, one and two are left as they are', () => {
  for (const count of [0, 1, 2]) assert.deepEqual(bySimilarity(PAIRED.slice(0, count)), PAIRED.slice(0, count).map(({ name }) => name));
});

test('a pair kept follows a new name and ends when one of the two is merged', () => {
  const kept = new KeptBoth();
  kept.add('time', 'haste');
  kept.add('Haste', 'time');
  assert.equal(kept.pairs.length, 1);
  kept.rename('haste', 'hurry');
  assert.deepEqual(kept.with('time'), ['hurry']);
  assert.ok(kept.of('hurry', 'time'));
  kept.forget('time');
  assert.deepEqual(kept.toJSON(), []);
});

test('opened codes and pairs kept are saved with the project and follow a rename and a merge', () => {
  const project = new Project();
  ['time', 'haste', 'learning'].forEach((code, k) => { project.codeAnswer(`a${k}`, code); project.openedCodes.add(code); });
  project.keepBothCodes('time', 'haste');
  const again = Project.fromJSON(JSON.parse(JSON.stringify(project.toJSON())));
  again.renameCode('time', 'too little time');
  assert.ok(again.isCodeOpened('too little time'));
  assert.deepEqual(again.keptBoth.with('haste'), ['too little time']);
  again.mergeCodes('haste', 'learning');
  assert.ok(!again.isCodeOpened('haste'));
  assert.deepEqual(again.keptBoth.with('too little time'), []);
});

// ---- on the screen ----
const REFLEXIVE = { id: 'ta', kind: 'reflexive', called: 'themes' };
const GROUPING = 'Generating initial themes';

async function grouping({ readOne = async (name) => PAIRED.find((c) => c.name === name)?.words ?? embedding(0, 1), embedded = true } = {}) {
  const screen = await codingScreen({ method: REFLEXIVE, answers: PAIRED.map(({ name }) => ({ text: `Svar om ${name}.` })), step: GROUPING });
  const { ws } = screen;
  const about = (text) => PAIRED.find(({ name }) => text === `Svar om ${name}.`);
  ws.answers.forEach(({ id, text }) => { ws.project.readAnswers.add(id); ws.project.codeAnswer(id, about(text).name); });
  ws.readOne = readOne;
  if (embedded) { ws.variety = {}; ws.vectors = ws.answers.map(({ text }) => about(text).answers[0]); }
  ws.render();
  return screen;
}
const chips = ({ $$ }) => $$('.loose [data-drag]').map((c) => c.dataset.drag);
const chip = ({ $$ }, code) => $$('.loose [data-drag]').find((c) => c.dataset.drag === code);
async function sortBySimilar(screen) {
  press(screen.$('[data-sort-codes="similar"]'));
  await settle();
}

test('the list is sorted by similar codes only when asked, and back', async () => {
  const screen = await grouping();
  const before = chips(screen);

  await sortBySimilar(screen);
  const sorted = chips(screen);
  assert.equal(Math.abs(sorted.indexOf('idea 2') - sorted.indexOf('idea 2 again')), 1);
  screen.ws.project.codeAnswer(screen.ws.answers[0].id, 'a new code');
  screen.ws.render();
  assert.deepEqual(chips(screen), [...sorted, 'a new code'], 'a code made since comes last, so nothing moves');
  press(screen.$('[data-sort-codes="count"]'));
  assert.deepEqual(chips(screen).filter((c) => c !== 'a new code'), before);
});

test('sorting by similar codes waits for the embeddings', async () => {
  const { $ } = await grouping({ embedded: false });
  assert.ok($('[data-sort-codes="similar"]').disabled);
});

test('a code that was opened says so, and the count says what is left', async () => {
  const screen = await grouping();
  assert.equal(screen.$('#openedCodes').textContent, '12 codes, none opened');
  press(chip(screen, 'idea 1'));
  assert.equal(screen.$('#openedCodes').textContent, '12 codes, 11 not opened');
  assert.match(chip(screen, 'idea 1').textContent, /, opened/);
  assert.doesNotMatch(chip(screen, 'idea 3').textContent, /opened/);
});

test('two codes compared can both be kept, and either says so afterwards', async () => {
  const screen = await grouping();
  const { ws, $ } = screen;
  press(chip(screen, 'idea 1'));
  press(chip(screen, 'idea 1 again'));
  $('#keepBoth').click();
  assert.deepEqual(ws.pickedCodes(), []);
  assert.match(ws.project.history.entries.at(-1).text, /Compared the codes “idea 1” and “idea 1 again” by their answers and kept both/);
  press(chip(screen, 'idea 1'));
  assert.match($('.codeAnswers').textContent, /Compared with “idea 1 again”, kept both/);
  press(chip(screen, 'idea 1 again'));
  assert.match($('.twoCodes').textContent, /You compared them before and kept both/);
});

test('a code in no theme is compared with one in a theme, and Move here moves the one pressed last', async () => {
  const screen = await grouping();
  const { ws, $$, $ } = screen;
  const theme = ws.project.categories.create('Time');
  ws.project.categories.create('Other');
  ws.project.categories.move('idea 4', theme.id);
  ws.render();
  press(chip(screen, 'idea 4 again'));
  press($$('.cats [data-drag]').find((c) => c.dataset.drag === 'idea 4'));
  assert.deepEqual(ws.codesCompared(), ['idea 4 again', 'idea 4']);
  assert.ok($('.twoCodes'));
  assert.deepEqual(ws.pickedCodes(), []);
  press(chip(screen, 'idea 3'));
  assert.equal($('.twoCodes'), null);
});
