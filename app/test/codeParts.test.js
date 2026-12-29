// Backlog 20.2 and 21.1 (28 Dec 2026): coding a part of an answer goes on as
// easily as coding whole answers. A part stays chosen until another is, the
// cursor stands in the field, and a code typed before its part is kept.
import test from 'node:test';
import assert from 'node:assert/strict';
import { partMeant } from '../src/ui/coding/parts.js';
import { codingScreen, key, press, settle } from './lib/screen.js';

const SENTENCES = ['Det var gøy å jobbe sammen.', 'Vi kom fra ulike fag og brukte lang tid på å forstå hverandre.', 'Det tok mye tid.', 'Jeg ville gjort det igjen.'];
const answers = Array.from({ length: 3 }, (_, i) => ({ person: i + 1, text: `${SENTENCES.join(' ')} ${'Vi lærte noe nytt hver eneste uke gjennom hele høsten. '.repeat(14)}Svar ${i + 1}.` }));
const REFLEXIVE = { id: 'ta', kind: 'reflexive' };
const GRANEHEIM = { id: 'qca', kind: 'graneheim' };
const DIRECTED = { id: 'dca', kind: 'hsiehShannon' };

const open = (method = REFLEXIVE) => codingScreen({ method, answers, step: 'readCode' });
const cursor = () => document.activeElement?.dataset?.focus ?? document.activeElement?.id;
const sentence = (s, n) => s.$(`.quote [data-s="${n - 1}"]`);
const line = (s) => s.$('#partWhere').textContent;
const openAnswer = (s) => s.ws.answer(s.ws.current);
const partsOf = (s, { id, text } = openAnswer(s)) => s.project.codes.segmentsOf(id).map((part) => [text.slice(part.from, part.to), part.codes]);

function type(field, text) {
  field.focus();
  field.value = text;
  field.dispatchEvent(new globalThis.window.Event('input', { bubbles: true }));
}

async function code(s, name, more = {}) {
  type(s.$('#codeField'), name);
  if (more.shiftKey) key('Enter', s.$('#codeField'), more);
  else s.$('#newCode').dispatchEvent(new globalThis.window.Event('submit', { bubbles: true, cancelable: true }));
  await settle();
}

test('a pressed sentence is chosen, and the cursor goes to the code field', async () => {
  const s = await open();
  press(sentence(s, 2));
  assert.match(line(s), /^Code for sentence 2 of \d+$/);
  assert.equal(cursor(), 'codeField');
  assert.ok(sentence(s, 2).classList.contains('chosenPart'));
});

test('the part stays chosen after a code, so a second code goes on the same sentence', async () => {
  const s = await open();
  press(sentence(s, 2));
  await code(s, 'språk');
  assert.match(line(s), /^Code for sentence 2/);
  assert.equal(cursor(), 'codeField');
  await code(s, 'tid');
  assert.deepEqual(partsOf(s), [[SENTENCES[1], ['språk', 'tid']]]);
  assert.deepEqual(s.project.codes.wholeCodesOf(openAnswer(s).id), []);
  assert.equal(s.ws.undoStack.at(-1).label, 'Coded “tid” in sentence 2');
});

test('Code the whole answer goes back to the whole answer', async () => {
  const s = await open();
  assert.ok(s.$('.codeWhatMoves').hidden);
  press(sentence(s, 1));
  assert.ok(!s.$('.codeWhatMoves').hidden);
  press(s.$('#codeWhole'));
  assert.match(line(s), /^Code for the whole answer/);
  assert.equal(cursor(), 'codeField');
  await code(s, 'glede');
  assert.deepEqual(s.project.codes.wholeCodesOf(openAnswer(s).id), ['glede']);
  assert.deepEqual(partsOf(s), []);
});

test('Shift+Enter codes the part and opens the next answer, as on a whole answer', async () => {
  const s = await open();
  const first = openAnswer(s);
  press(sentence(s, 1));
  await code(s, 'glede', { shiftKey: true });
  assert.notEqual(openAnswer(s).id, first.id);
  assert.deepEqual(partsOf(s, first), [[SENTENCES[0], ['glede']]]);
});

test('↓ and ↑ choose sentences from an empty field, and are left alone once a code is typed', async () => {
  const s = await open();
  const field = s.$('#codeField');
  field.focus();
  key('ArrowDown', field);
  key('ArrowDown', field);
  assert.match(line(s), /^Code for sentence 2 of/);
  key('ArrowUp', field);
  assert.match(line(s), /^Code for sentence 1 of/);
  key('ArrowDown', field, { shiftKey: true });
  assert.match(line(s), /^Code for sentences 1 to 2/);
  assert.equal(cursor(), 'codeField');
  type(field, 'sp');
  key('ArrowDown', field);
  assert.match(line(s), /^Code for sentences 1 to 2/);
});

test('a chosen sentence can be kept as a quote, and taken back', async () => {
  const s = await open();
  const { id } = openAnswer(s);
  press(sentence(s, 3));
  press(s.$('#partKeep'));
  await settle();
  assert.equal(s.project.quotes.ofAnswer(id).length, 1);
  assert.equal(s.$('#partKeep').textContent, 'Remove the quote');
  press(s.$('#partKeep'));
  await settle();
  assert.equal(s.project.quotes.ofAnswer(id).length, 0);
  assert.equal(s.$('#partKeep').textContent, 'Use as quote');
});

test('Graneheim and Lundman: a code typed before its part is kept, and ↓ says which part it is for', async () => {
  const s = await open(GRANEHEIM);
  await code(s, 'språk');
  assert.match(s.$('#codeError').textContent, /Which part of the answer is “språk” for\? Click a sentence, or press\s↓/);
  assert.equal(s.$('#codeField').value, 'språk');
  assert.deepEqual(partsOf(s), []);
  key('ArrowDown', s.$('#codeField'));
  await settle();
  assert.match(line(s), /^Code for sentence 1 of/);
  assert.equal(s.$('#codeField').value, 'språk', 'the arrow chooses; Enter applies');
  await code(s, 'språk');
  assert.deepEqual(partsOf(s), [[SENTENCES[0], ['språk']]]);
});

test('Graneheim and Lundman: condensed words typed before the part go to the part chosen next', async () => {
  const s = await open(GRANEHEIM);
  press(s.$('#nextInOrder'));
  assert.equal(cursor(), 'condensed-whole');
  type(s.$('#condensed-whole'), 'Språk tar tid');
  press(sentence(s, 2));
  assert.equal(s.$('#condensed-whole').value, 'Språk tar tid');
  assert.match(line(s), /^Code for sentence 2 of/);
});

test('Graneheim and Lundman: Next answer asks about a code whose part is not chosen', async () => {
  const s = await open(GRANEHEIM);
  const first = openAnswer(s).id;
  type(s.$('#codeField'), 'språk');
  press(s.$('#nextInOrder'));
  await settle();
  assert.equal(openAnswer(s).id, first, 'the typed code is not left behind without a word');
  assert.match(s.$('#codeError').textContent, /Which part of the answer is “språk” for\?/);
});

test('Graneheim and Lundman: Enter in the empty code field uses the condensed words as the code, once', async () => {
  const s = await open(GRANEHEIM);
  press(sentence(s, 2));
  type(s.$('#condensed-whole'), 'språk');
  key('Enter', s.$('#condensed-whole'));
  assert.equal(cursor(), 'codeField');
  s.$('#codeField').dispatchEvent(new globalThis.window.Event('focus'));
  assert.equal(s.$('#codeField').placeholder, 'Type a code, or Enter for the same words');
  await code(s, '');
  assert.deepEqual(partsOf(s), [[SENTENCES[1], ['språk']]]);
  await code(s, '');
  assert.deepEqual(partsOf(s), [[SENTENCES[1], ['språk']]], 'a coded unit gets no code from an empty field');
});

test('a drag that stops before the full stop takes the whole sentence', () => {
  const answer = { text: 'Det tok tid. Vi lo mye!' };
  assert.deepEqual(partMeant(answer, { from: 0, to: 11 }), { from: 0, to: 12 });
  assert.deepEqual(partMeant(answer, { from: 0, to: 7 }), { from: 0, to: 7 });
});

test('directed content analysis: where text is marked first, Enter in the empty field marks the chosen part, and letters are written', async () => {
  const s = await codingScreen({ method: DIRECTED, answers, step: 'readCode', setUp: (p) => p.setRule('strategy', 'mark first') });
  press(sentence(s, 1));
  assert.match(s.$('#partKeep').textContent, /^Relevant/);
  assert.equal(cursor(), 'codeField', 'a word typed now is not lost (backlog 22.9)');
  assert.equal(s.$('#codeField').placeholder, 'Type a code, or Enter to mark it relevant');
  await code(s, '');
  assert.equal(partsOf(s).length, 1);
  assert.equal(cursor(), 'codeField');
  assert.match(line(s), /^Code for the whole answer/, 'the next part is chosen by the person');
  press(sentence(s, 3));
  key('Escape', s.$('#codeField'));
  key('m', s.$('.quote'));
  await settle();
  assert.equal(partsOf(s).length, 2, 'M marks it from the answer');
});
