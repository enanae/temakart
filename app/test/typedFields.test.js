// 28 Dec 2026: nothing a person has typed disappears without their knowing.
// Text that a button or Enter uses is kept with each letter, in the field it
// was typed in, on this visit and the next (core/typedText.js). A field that
// saves when it is left is saved when the tab is closed too.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { codingScreen, key, madeUp, press, settle, twoCategories } from './lib/screen.js';
import { TYPED, TypedText } from '../src/core/typedText.js';

const TA = { id: 'ta', kind: 'reflexive' };
const GRANEHEIM = { id: 'qca', kind: 'graneheim' };
const event = (type) => new globalThis.window.Event(type, { bubbles: true, cancelable: true });
function type(field, text) {
  field.focus();
  field.value = text;
  field.dispatchEvent(event('input'));
}
const submit = async (form) => { form.dispatchEvent(event('submit')); await settle(); };
const closeTab = () => globalThis.window.dispatchEvent(event('pagehide'));
const cursor = () => document.activeElement?.dataset?.focus ?? null;
const visit = (key, more = {}) => codingScreen({ method: TA, answers: madeUp(), step: 'readCode', key, ...more });
const line = (s) => s.$('.route .notApplied')?.textContent ?? '';

test('a new category half typed is there again after another step, and after the tab was closed', async () => {
  const first = await visit('category', { step: 'categories', setUp: twoCategories });
  type(first.$('#categoryField'), 'Lære av hverandre');
  first.ws.showTab('codebook');
  first.ws.showTab('categories');
  assert.equal(first.$('#categoryField').value, 'Lære av hverandre');
  const second = await visit('category', { step: 'categories' });
  assert.equal(second.$('#categoryField').value, 'Lære av hverandre');
  await submit(second.$('#newCategory'));
  assert.ok(second.project.categories.categories.some(({ name }) => name === 'Lære av hverandre'));
  assert.equal(second.$('#categoryField').value, '', 'used, it is not offered again');
  const third = await visit('category', { step: 'categories' });
  assert.equal(third.$('#categoryField').value, '');
});

test('text that could not be used stays, with the reason', async () => {
  const s = await visit('taken', { step: 'categories', setUp: twoCategories });
  type(s.$('#categoryField'), 'Arbeid');
  await submit(s.$('#newCategory'));
  assert.notEqual(s.$('#categoryError').textContent, '');
  s.ws.render();
  assert.equal(s.$('#categoryField').value, 'Arbeid');
});

test('an emptied field keeps nothing', async () => {
  const s = await visit('emptied', { step: 'categories' });
  type(s.$('#categoryField'), 'Arb');
  type(s.$('#categoryField'), '');
  assert.equal(localStorage.getItem('temakart-typed:emptied'), null);
});

test('text in one field is not put in the same field about something else', async () => {
  const typed = new TypedText('two');
  typed.keep(TYPED.FIELDS, 'review|settleReason|a1', 'fordi');
  assert.equal(typed.textOf(TYPED.FIELDS, 'review|settleReason|a2'), '');
  assert.equal(new TypedText('two').textOf(TYPED.FIELDS, 'review|settleReason|a1'), 'fordi');
});

test('a code typed and not applied waits on its answer after the tab was closed, with the part it is for', async () => {
  const long = [{ text: `Det var gøy å jobbe sammen. Vi kom fra ulike fag. ${'Vi lærte noe nytt hver uke. '.repeat(20)}` }, { text: 'Kort svar om noe helt annet, men langt nok.' }];
  const first = await visit('part', { answers: long });
  first.ws.go(0);
  press(first.$('.quote [data-s="1"]'));
  type(first.$('#codeField'), 'ulike fag');
  const second = await visit('part', { answers: long });
  second.ws.go(0);
  assert.equal(second.$('#codeField').value, 'ulike fag');
  assert.match(second.$('#partWhere').textContent, /^Code for sentence 2 of/);
});

test('a code left with Back is named under the coding step, opens there, and can be removed and brought back', async () => {
  const s = await visit('left');
  const { ws } = s;
  ws.goNextInMixedOrder();
  const left = ws.current;
  type(s.$('#codeField'), 'gruppearb');
  assert.equal(line(s), '', 'not while its own answer is open');
  press(s.$('#back'));
  assert.match(line(s), new RegExp(`^Not applied yet: “gruppearb”, ${ws.studentName(left).toLowerCase()}`));
  press(s.$('[data-not-applied="drop"]'));
  assert.match(line(s), /^Removed/);
  assert.equal(cursor(), 'notApplied-steps');
  press(s.$('[data-not-applied="undo"]'));
  ws.showTab('home');
  assert.match(s.$('.homeWhere').textContent, /Not applied yet: “gruppearb”/);
  press(s.$('.homeWhere [data-not-applied="open"]'));
  assert.equal(ws.current, left);
  assert.equal(s.$('#codeField').value, 'gruppearb');
  assert.equal(cursor(), 'codeField');
  await submit(s.$('#newCode'));
  press(s.$('#back'));
  assert.equal(line(s), '', 'applied, it is not named again');
});

test('several unfinished codes share one line', async () => {
  const s = await visit('several');
  for (const [i, word] of [[0, 'lære'], [1, 'fremmed'], [2, 'tidsbr']]) s.ws.typed.keep(TYPED.CODES, s.ws.answers[i].id, word);
  s.ws.showTab('codebook');
  assert.match(line(s), /^3 codes typed and not applied/);
  assert.equal(s.$$('.route .notApplied').length, 1);
});

test('a memo half written, and a field that saves when it is left, are saved when the tab is closed', async () => {
  const answers = [{ text: 'Det var gøy å jobbe sammen.' }, { text: 'Vi kom fra ulike fag.' }];
  const s = await visit('closing', { method: GRANEHEIM, answers });
  type(s.$('#condensed-whole'), 'Morsomt sammen');
  s.ws.typed.save();
  closeTab();
  const later = await visit('closing', { method: GRANEHEIM, answers });
  assert.equal(later.$('#condensed-whole').value, 'Morsomt sammen');
  later.ws.showTab('memos');
  type(later.$('#memoText'), 'De skriver mest om');
  closeTab();
  const last = await visit('closing', { method: GRANEHEIM, answers });
  assert.deepEqual(last.project.memos.memos.map(({ text }) => text), ['De skriver mest om']);
});

test('a memo half written on a theme under review is in the saved work when the tab is closed', async () => {
  const first = await visit('themeMemo', { setUp: twoCategories });
  first.ws.memoDrafts = { 'category|c1': 'Hører dette sammen?' };
  closeTab();
  const second = await visit('themeMemo');
  assert.ok(second.project.memos.memos.some(({ text }) => text === 'Hører dette sammen?'));
});

test('Graneheim and Lundman: words condensed for the whole answer are named when a part is chosen, and can be moved there', async () => {
  const answers = [{ text: `Det var gøy å jobbe sammen. Vi kom fra ulike fag. ${'Vi lærte noe nytt hver uke. '.repeat(8)}` }];
  const s = await visit('moved', { method: GRANEHEIM, answers });
  press(s.$('#codeWhole'));
  const field = () => s.$('#condensed-whole');
  type(field(), 'Nytt av andre fag');
  field().dispatchEvent(event('change'));
  press(s.$('.quote [data-s="1"]'));
  assert.equal(field().value, '');
  assert.match(s.$('#wholeCondensed').textContent, /^Whole answer: “Nytt av andre fag”Move to sentence 2/);
  press(s.$('#moveCondensed'));
  assert.equal(field().value, 'Nytt av andre fag');
  assert.equal(s.$('#wholeCondensed').textContent, '');
  s.ws.undo();
  assert.equal(field().value, '', 'one Undo takes the move back');
  type(field(), 'Ulike');
  assert.equal(s.$('#wholeCondensed').textContent, '');
});

// Every text field makes a choice. A new one that only a button reads belongs
// in keepTyped; one listed here saves what is typed by itself, or is no work.
const SAVES_ITSELF = {
  'as it is typed': ['codeField', 'pickedCodeField', '${key}-own', 'missing-${k}-own', '${id}', 'card-definition', 'card-rule', 'card-source', 'themeConcept', 'draftText', 'dim-', 'diff-', 'structural-', 'added-', 'why-', 'para-', 'condensate-', 'interpret-', '${key}', '${field}-', 'define-', 'memo-', 'memoText', 'interviewMemo'],
  'when it is left': ['condensed-whole', 'rename-', 'cardCodeField', 'surpriseWhy-', 'surpriseGuess', 'termCalled', 'explainWhy', 'patternWhy', 'prop-', 'pair-', 'researchQuestion', 'selCriterion', 'selAbstraction', 'coderName', 'quoteWhy', 'enoughReason'],
  'a search or a setting, not work': ['mapCodeField', 'useCode', 'kwicWord', 'answerSearchText', 'paletteField', 'stopWord', 'ctSeed'],
  'before there is a project': ['expectation', 'label-'],
};
const filesIn = (folder) => readdirSync(folder, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? filesIn(`${folder}/${f.name}`) : f.name.endsWith('.js') ? [`${folder}/${f.name}`] : []));

test('every text field keeps what is typed, or is listed with how it is saved', () => {
  const known = Object.values(SAVES_ITSELF).flat();
  const src = new URL('../src', import.meta.url).pathname;
  const undecided = [];
  for (const file of filesIn(src)) {
    for (const [tag] of readFileSync(file, 'utf8').matchAll(/<(?:input|textarea)\b[^\n]*/g)) {
      const own = tag.split(/<(?=\/|label|button|p\b|div|span)/)[0];
      if (/type="(checkbox|radio|file|range|number|hidden)"/.test(own) || own.includes('${keepTyped(')) continue;
      const name = own.match(/data-focus="([^"]+)"/)?.[1] ?? own.match(/id="([^"]+)"/)?.[1] ?? '';
      if (!known.some((k) => name === k || (k.endsWith('-') && name.startsWith(k)))) undecided.push(`${file.slice(src.length)}: ${name || own.slice(0, 80)}`);
    }
  }
  assert.deepEqual(undecided, []);
});
