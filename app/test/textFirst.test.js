// Plan 5, week 3, "The text comes first": coding a part of an answer from the
// code field, what was asked beside the answer, and words nobody has checked:
// marked while reading, covered in what leaves the project.
import test from 'node:test';
import assert from 'node:assert/strict';
import { codingScreen, key, press, settle } from './lib/screen.js';
import { capitalOnly, wordsToCheckIn } from '../src/core/deidentify.js';
import { withUncheckedCovered, checkWordsHtml, coveredIn } from '../src/ui/shownText.js';
import { sentenceAfter } from '../src/ui/coding/readCode/chosenPart.js';

const LONG = 'Vi jobbet sammen med studenter fra andre fag hele høsten, og det var lærerikt på mange ulike måter for oss. ';
const interviews = Array.from({ length: 4 }, (_, i) => ({
  person: i + 1,
  text: `Det var gøy å jobbe med Kari. ${LONG.repeat(7)}Det tok mye tid. Jeg ville gjort det igjen.`,
}));
const openCoding = () => codingScreen({ method: { id: 'ta', kind: 'reflexive' }, answers: interviews, step: 'readCode' });

async function applyCode(screen, name, more = {}) {
  const field = screen.$('#codeField');
  field.value = name;
  if (more.shiftKey) key('Enter', field, more);
  else screen.$('#newCode').dispatchEvent(new globalThis.window.Event('submit', { bubbles: true, cancelable: true }));
  await settle();
}

test('the code field codes the whole answer until a part is chosen', async () => {
  const screen = await openCoding();
  const answerId = screen.ws.answer(screen.ws.current).id;
  assert.equal(screen.$('[data-code-what="whole"]').getAttribute('aria-pressed'), 'true');
  await applyCode(screen, 'samarbeid');
  assert.deepEqual(screen.project.codes.wholeCodesOf(answerId), ['samarbeid']);
  assert.equal(screen.project.codes.segmentsOf(answerId).length, 0);
});

test('Part of the answer chooses the first sentence, and the same field codes it', async () => {
  const screen = await openCoding();
  const answer = screen.ws.answer(screen.ws.current);
  press(screen.$('[data-code-what="part"]'));
  assert.equal(screen.$('[data-code-what="part"]').getAttribute('aria-pressed'), 'true');
  assert.equal(screen.$('#codeField').getAttribute('aria-label'), 'Code for the chosen part of the answer');
  assert.match(screen.$('#partWhere').textContent, /^sentence 1 of \d+$/);
  await applyCode(screen, 'glede');
  const [part] = screen.project.codes.segmentsOf(answer.id);
  assert.equal(answer.text.slice(part.from, part.to), 'Det var gøy å jobbe med Kari.');
  assert.deepEqual(screen.project.codes.wholeCodesOf(answer.id), []);
  assert.equal(screen.$('[data-code-what="whole"]').getAttribute('aria-pressed'), 'true', 'back to the whole answer');
});

test('Shift+Enter on a part goes to the next sentence, then back to the whole answer', async () => {
  const screen = await openCoding();
  const { current } = screen.ws;
  press(screen.$('[data-code-what="part"]'));
  await applyCode(screen, 'glede', { shiftKey: true });
  assert.equal(screen.ws.current, current, 'the same answer stays open');
  assert.match(screen.$('#partWhere').textContent, /^sentence 2 of \d+$/);
  const { text, id } = screen.ws.answer(current);
  assert.equal(sentenceAfter(screen.ws, { answerId: id, from: 0, to: text.length }), null);
});

test('another answer opens with the whole answer chosen', async () => {
  const screen = await openCoding();
  press(screen.$('[data-code-what="part"]'));
  press(screen.$('#nextInOrder'));
  await settle();
  assert.equal(screen.ws.chosen, null);
  assert.equal(screen.$('[data-code-what="whole"]').getAttribute('aria-pressed'), 'true');
});

test('what was asked stands above the answer, in the words of the file', async () => {
  const screen = await openCoding();
  assert.equal(screen.$('.asked').textContent, 'What was good about it?');
});

test('an unchecked word is marked while reading, with words for a screen reader', async () => {
  const screen = await openCoding();
  const mark = screen.$('.quote u.notChecked');
  assert.match(mark.textContent, /^Kari \(not checked in De-identify\)$/);
});

test('an unchecked word is covered in what leaves the project, and only there', async () => {
  const screen = await openCoding();
  const { ws, project } = screen;
  const own = project.deid;
  const { text, personId } = ws.answer(ws.current);
  const covered = withUncheckedCovered(ws, () => project.deid.shown(text, personId));
  assert.doesNotMatch(covered, /Kari/);
  assert.equal(project.deid, own, 'the decisions of the project are back');
  assert.match(project.deid.shown(text, personId), /Kari/);
});

test('the decisions of the project come back when making a file fails', async () => {
  const { ws, project } = await openCoding();
  const own = project.deid;
  assert.throws(() => withUncheckedCovered(ws, () => { throw new Error('no file'); }), /no file/);
  assert.equal(project.deid, own);
});

test('a name that is also a common word is marked only with its capital letter', () => {
  const text = 'Jeg snakket med Per om det. Vi møttes en gang per uke.';
  const found = { word: 'Per', reasons: ['name'] };
  const marked = wordsToCheckIn(text, new Map([['per', capitalOnly(found)]])).filter((p) => p.check).map((p) => p.text);
  assert.deepEqual(marked, ['Per']);
  assert.equal(capitalOnly({ word: 'Per', reasons: ['own'] }), false, 'a word of your own list is marked in any case');
});

test('a quote says how many of its words are not checked, and nothing when all are', () => {
  assert.equal(coveredIn([{ key: 'kari', unchecked: true }, { key: 'kari', unchecked: true }, { key: 'oslo' }]), 1);
  const ws = { routeNav: { steps: [{ tool: 'deidentify' }] } };
  assert.equal(checkWordsHtml(ws, 0, 'q1'), '');
  assert.match(checkWordsHtml(ws, 1, 'q1'), /Check this word in De-identify/);
  assert.match(checkWordsHtml(ws, 2, 'q1'), /Check 2 words in De-identify/);
});

test('a condensed meaning unit is kept on what is chosen: a part of its own, or the whole answer', async () => {
  const { condensedOf, partUnit, wholeUnit } = await import('../src/core/meaningUnits.js');
  const screen = await codingScreen({ method: { id: 'qca', kind: 'graneheim' }, answers: interviews, step: 'readCode' });
  const { ws, project } = screen;
  const { id } = ws.answer(ws.current);
  const write = (text) => { const field = screen.$('#condensed-whole'); field.value = text; key('Enter', field); };
  press(screen.$('[data-code-what="whole"]')); // a longer answer opens on a part of it (plan 6, week 4)
  write('Glad i samarbeid');
  assert.equal(condensedOf(project.judgements, wholeUnit(id)), 'Glad i samarbeid');
  press(screen.$('[data-code-what="part"]'));
  assert.equal(screen.$('#condensed-whole').value, '', 'the part has no condensed words yet');
  assert.equal(project.codes.segmentsOf(id).length, 0, 'choosing a part alone keeps nothing');
  write('Gøy med Kari');
  const [part] = project.codes.segmentsOf(id);
  assert.equal(condensedOf(project.judgements, partUnit(part)), 'Gøy med Kari');
  assert.equal(condensedOf(project.judgements, wholeUnit(id)), 'Glad i samarbeid');
  await applyCode(screen, 'glede');
  assert.deepEqual(project.codes.segmentsOf(id).map((s) => s.codes), [['glede']], 'the code goes on the same meaning unit');
  assert.equal(screen.$('[data-code-what="part"]').getAttribute('aria-pressed'), 'true', 'the next code is for a part too');
  assert.equal(screen.$('#condensed-whole').value, '', 'and waits for the next part');
});

test('the names of the method\'s steps are not taken for names of people in a memo', async () => {
  const { ws, project } = await openCoding();
  const memo = 'Not done yet: De-identify, then Familiarisation. Ask Solveig.';
  project.report.draft = memo;
  const covered = withUncheckedCovered(ws, () => project.deid.shown(memo, null));
  assert.match(covered, /De-identify, then Familiarisation/);
  assert.doesNotMatch(covered, /Solveig/);
});

test('a name spelled like a word in a step\'s name is still found in an answer', async () => {
  const { foundWords } = await import('../src/ui/shownText.js');
  const { ws } = await openCoding();
  const routeNav = { steps: [{ label: 'Counts and quotes per category' }] };
  const corpus = { units: [{ id: 'a', personId: 1, text: 'Emneansvarlig Per sa at vi kunne velge.' }] };
  const rows = foundWords(Object.create(ws, { routeNav: { value: routeNav }, corpus: { value: corpus } }));
  assert.deepEqual(rows.map((row) => row.word), ['Per']);
});
