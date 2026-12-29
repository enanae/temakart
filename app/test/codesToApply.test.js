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

// 29 Dec 2026: 3 in 4 similar answers hold an idea that no offered code names.
const openAnother = (row) => press(row().querySelector('[data-another]'));
const field = (row) => row().querySelector('.anotherCode .field');
const submit = (row) => row().querySelector('.anotherCode').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
function type(row, text) {
  field(row).value = text;
  field(row).dispatchEvent(new window.Event('input', { bubbles: true }));
}

test('another code is typed under a similar answer and goes on that answer alone', async () => {
  const { ws, id, row, button } = await similarScreen({ codes: ['takes time'] });
  const open = ws.answer(0).id;
  openAnother(row);
  type(row, 'agreeing at last');
  submit(row);
  assert.deepEqual(ws.project.codes.codesOf(id), ['agreeing at last']);
  assert.deepEqual(ws.project.codes.codesOf(open), ['takes time']);
  assert.match(lastEntry(ws), /“agreeing at last” to a similar answer/);
  assert.ok(row().querySelector('[data-another]'), 'the field closes');
  press(button('agreeing at last'));
  assert.deepEqual(ws.project.codes.codesOf(id), [], 'a slip is put right where it was made');
});

test('what is typed for another code stays when the list is drawn again', async () => {
  const { ws, row } = await similarScreen({ codes: ['takes time'] });
  openAnother(row);
  type(row, 'agreeing at');
  ws.render();
  assert.equal(field(row).value, 'agreeing at');
});

test('a code the similar answer has already is said, not applied twice', async () => {
  const { ws, id, row } = await similarScreen({ codes: ['takes time'], before: codeFirstSimilar('agreeing') });
  openAnother(row);
  type(row, 'agreeing');
  submit(row);
  assert.deepEqual(ws.project.codes.codesOf(id), ['agreeing']);
  assert.match(row().querySelector('.formError').textContent, /already has “agreeing”/);
});

test('another code is not offered in the first sample', async () => {
  const { row } = await similarScreen({ codes: ['takes time'], inSample: true });
  assert.ok(!row().querySelector('[data-another]'));
});
