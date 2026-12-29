// Design round of 27 Dec 2026, "Prevent wrong codes on similar answers":
// every code of the open answer can be pressed under a similar answer, none
// is put forward, and the codes the answer has already stand beside them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { codingScreen, press } from './lib/screen.js';

const unit = (degrees) => Float32Array.of(Math.cos(degrees * Math.PI / 180), Math.sin(degrees * Math.PI / 180));

// The first sample is drawn at random, so which answer is listed first is
// asked, not assumed.
const firstSimilar = (ws) => ws.answers[ws.similarTo(0)[0][0]].id;

// Six answers, each more unlike the first than the one before it, with the
// first one open. before(ws): what the project holds already.
// inSample: while the first sample is coded.
async function similarScreen({ codes = [], before = () => {}, inSample = false } = {}) {
  const answers = Array.from({ length: 6 }, (_, i) => ({ text: `Svar ${i}: det tok tid. Vi ble enige til slutt.` }));
  const screen = await codingScreen({ method: { id: 'ta', kind: 'codebook' }, answers, step: 'readCode' });
  const { ws, $$ } = screen;
  ws.vectors = answers.map((_, i) => unit(i * 5));
  ws.variety = { likeSeen: () => 0, markRead() {} };
  ws.similarReady = () => true;
  ws.project.similarOpen = true;
  ws.sideView = 'similar';
  if (!inSample) ws.project.firstSample = null;
  ws.go(0);
  before(ws);
  for (const code of codes) ws.addCode(code);
  ws.render();
  const row = () => $$('.nearCard')[0];
  if (row().querySelector('[data-code-here]')) press(row().querySelector('[data-code-here]'));
  const button = (code) => [...row().querySelectorAll('[data-apply]')].find((b) => b.dataset.code === code);
  return { ...screen, id: firstSimilar(ws), button, row };
}

const codeFirstSimilar = (code) => (ws) => ws.project.codeAnswer(firstSimilar(ws), code);
const lastEntry = (ws) => ws.project.history.entries.at(-1).text;

test('each code of the open answer can be applied to a similar answer, and none is chosen beforehand', async () => {
  const { ws, id, button } = await similarScreen({ codes: ['takes time', 'agreeing how to work'] });
  assert.equal(button('takes time').getAttribute('aria-pressed'), 'false');
  assert.equal(button('agreeing how to work').getAttribute('aria-pressed'), 'false');
  press(button('takes time'));
  assert.deepEqual(ws.project.codes.codesOf(id), ['takes time']);
  assert.match(lastEntry(ws), /^Applied “takes time” to a similar answer/);
  assert.equal(button('takes time').getAttribute('aria-pressed'), 'true');
});

test('a code just applied by mistake is removed with the same button', async () => {
  const { ws, id, button } = await similarScreen({ codes: ['takes time'] });
  press(button('takes time'));
  assert.equal(button('takes time').title, 'Remove “takes time”');
  press(button('takes time'));
  assert.deepEqual(ws.project.codes.codesOf(id), []);
  assert.match(lastEntry(ws), /^Removed “takes time” from a similar answer/);
});

test('a code the person put on the answer earlier cannot be removed from the list', async () => {
  const { button } = await similarScreen({ codes: ['takes time'], before: codeFirstSimilar('takes time') });
  assert.ok(button('takes time').hasAttribute('disabled'));
  assert.equal(button('takes time').getAttribute('aria-label'), 'Coded “takes time”');
});

test('the codes a similar answer has already stand beside the ones to apply', async () => {
  const { row } = await similarScreen({ codes: ['creativity'], before: codeFirstSimilar('new ideas and creativity') });
  assert.match(row().querySelector('.applyCodes').textContent, /new ideas and creativity.*\+ creativity/s);
});

test('no codes show under similar answers before the open answer has one', async () => {
  const { row } = await similarScreen({ before: codeFirstSimilar('takes time') });
  assert.doesNotMatch(row().textContent, /takes time/, 'they would steer the first code');
});

test('of many codes four show, and one press shows the rest', async () => {
  const { row } = await similarScreen({ codes: Array.from({ length: 8 }, (_, i) => `code ${i}`) });
  const offered = () => row().querySelectorAll('[data-apply]').length;
  assert.equal(offered(), 4);
  press(row().querySelector('[data-more-codes]'));
  assert.equal(offered(), 8);
});

test('in the first sample no code is applied from the list: every answer is opened and coded in turn', async () => {
  const { row } = await similarScreen({ codes: ['takes time'], inSample: true, before: codeFirstSimilar('takes time') });
  assert.equal(row().querySelectorAll('[data-apply]').length, 0);
  assert.match(row().textContent, /takes time/, 'the codes it has still show');
});

// 29 Dec 2026: 3 in 4 similar answers hold an idea that no offered code names,
// and every idea simulated users missed stood on an answer that had a code. So
// one answer is in use at a time, with its field first and open.
const cards = ($$) => $$('.nearCard');
const field = (card) => card.querySelector('.codeHere .field');
const submit = (card) => card.querySelector('.codeHere').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
function type(card, text) {
  field(card).value = text;
  field(card).dispatchEvent(new window.Event('input', { bubbles: true }));
}
function pressKey(element, key, options = {}) {
  element.dispatchEvent(Object.assign(new window.Event('keydown', { bubbles: true, cancelable: true }), { key, ...options }));
}

test('codes to press stand only under the answer in use, after its field', async () => {
  const { $$ } = await similarScreen({ codes: ['takes time'] });
  const [first, second] = cards($$);
  assert.ok(field(first) && first.querySelector('[data-apply]'));
  assert.ok(first.innerHTML.indexOf('class="field"') < first.innerHTML.indexOf('data-apply'), 'what it says comes before the codes there are');
  assert.ok(!field(second) && !second.querySelector('[data-apply]'));
  press(second.querySelector('[data-code-here]'));
  assert.ok(!field(cards($$)[0]) && field(cards($$)[1]), 'one at a time');
});

test('a code typed under a similar answer goes on that answer alone, and the field stays open for the next', async () => {
  const { ws, id, row, button } = await similarScreen({ codes: ['takes time'] });
  type(row(), 'agreeing at last');
  submit(row());
  assert.deepEqual(ws.project.codes.codesOf(id), ['agreeing at last']);
  assert.deepEqual(ws.project.codes.codesOf(ws.answer(0).id), ['takes time']);
  assert.match(lastEntry(ws), /“agreeing at last” to a similar answer/);
  assert.equal(field(row()).value, '');
  press(button('agreeing at last'));
  assert.deepEqual(ws.project.codes.codesOf(id), [], 'a slip is put right where it was made');
  assert.equal(document.activeElement, field(row()), 'the cursor stays with this answer, though the button is gone');
});

test('a code typed under one similar answer can be pressed on the next', async () => {
  const { ws, row, $$ } = await similarScreen({ codes: ['takes time'] });
  type(row(), 'agreeing at last');
  submit(row());
  press(row().querySelector('[data-next-in-list]'));
  const offered = [...cards($$)[1].querySelectorAll('[data-apply]')].map((b) => b.dataset.code);
  assert.deepEqual(offered, ['takes time', 'agreeing at last']);
  ws.go(3);
  ws.addCode('takes time');
  press(cards($$)[0].querySelector('[data-code-here]'));
  assert.ok(![...cards($$)[0].querySelectorAll('[aria-pressed="false"]')].some((b) => b.dataset.code === 'agreeing at last'), 'another list starts without it');
});

test('Shift+Enter applies the code and goes to the next in the list, and the last has none', async () => {
  const { ws, id, row, $$ } = await similarScreen({ codes: ['takes time'] });
  Object.getPrototypeOf(row().querySelector('.codeHere')).requestSubmit ??= function requestSubmit() { this.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true })); };
  type(row(), 'agreeing at last');
  pressKey(field(row()), 'Enter', { shiftKey: true });
  assert.deepEqual(ws.project.codes.codesOf(id), ['agreeing at last']);
  assert.ok(!field(cards($$)[0]) && field(cards($$)[1]));
  press(cards($$).at(-1).querySelector('[data-code-here]'));
  assert.ok(cards($$).at(-1).querySelector('[data-next-in-list]').hidden);
  assert.ok(!cards($$).at(-1).querySelector('[data-last-in-list]').hidden);
});

test('Esc in an empty field ends the coding of that answer', async () => {
  const { row } = await similarScreen({ codes: ['takes time'] });
  pressKey(field(row()), 'Escape');
  assert.ok(!field(row()));
});

test('what is typed for a similar answer stays when the list is drawn again', async () => {
  const { ws, row } = await similarScreen({ codes: ['takes time'] });
  type(row(), 'agreeing at');
  ws.render();
  assert.equal(field(row()).value, 'agreeing at');
});

test('a code the similar answer has already is said, not applied twice', async () => {
  const { ws, id, row } = await similarScreen({ codes: ['takes time'], before: codeFirstSimilar('agreeing') });
  type(row(), 'agreeing');
  submit(row());
  assert.deepEqual(ws.project.codes.codesOf(id), ['agreeing']);
  assert.match(row().querySelector('.formError').textContent, /already has “agreeing”/);
});

test('similar answers are not coded in the list in the first sample', async () => {
  const { row } = await similarScreen({ codes: ['takes time'], inSample: true });
  assert.ok(!row().querySelector('[data-code-here]'));
});

test('of many codes typed in the list the last three show, and the others are counted', async () => {
  const { row } = await similarScreen({ codes: ['takes time'] });
  for (const name of ['one idea', 'two ideas', 'three ideas', 'four ideas', 'five ideas']) { type(row(), name); submit(row()); }
  press(row().querySelector('[data-next-in-list]'));
  const second = () => document.querySelector('.codeHere').closest('.nearCard');
  assert.equal(second().querySelectorAll('[data-apply]').length, 4);
  assert.match(second().textContent, /2 more/);
  press(second().querySelector('[data-more-codes]'));
  assert.equal(second().querySelectorAll('[data-apply]').length, 6);
});
