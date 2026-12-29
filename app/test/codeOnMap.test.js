// Design round of 28 Dec 2026, "Code several similar answers at once": the
// answer picked on the map is coded there, and its codes are pressed under
// the similar answers, one answer at a time.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { codingScreen, press } from './lib/screen.js';
import { answerSource } from '../src/map/mapSources.js';
import { codePickedHtml, wireCodeOnMap } from '../src/map/codeOnMap.js';
import { SimilarTo, similarListHtml } from '../src/map/similarOnMap.js';

const PICKED = 2;
const FRAMEWORK = { id: 'ta', kind: 'codebook' };

// The panel beside the map, with answer 2 picked and two similar answers.
async function mapPanel({ method = FRAMEWORK, inSample = false } = {}) {
  const answers = Array.from({ length: 5 }, (_, i) => ({ text: `Svar ${i}: det tok tid.` }));
  const screen = await codingScreen({ method, answers, step: 'readCode' });
  const { ws } = screen;
  ws.project.firstSample = inSample ? { students: ws.answers.map(({ personId }) => personId), done: false } : null;
  const side = document.createElement('aside');
  screen.ws.container.append(side);
  const similar = new SimilarTo(PICKED, [[3, 0.9], [4, 0.75]], ws.corpus.scale);
  const draw = () => {
    side.innerHTML = codePickedHtml(ws, PICKED) + similarListHtml(ws, answerSource(ws), similar);
    wireCodeOnMap(side, ws, PICKED, draw);
  };
  draw();
  const type = (name) => {
    side.querySelector('#pickedCodeField').value = name;
    side.querySelector('#pickedCodeForm').onsubmit({ preventDefault() {} });
  };
  const use = (j) => press(side.querySelector(`[data-code-here="${j}"]`));
  const button = (j, code) => [...side.querySelectorAll(`[data-apply="${j}"]`)].find((b) => b.dataset.code === code);
  const codesOf = (j) => ws.project.codes.codesOf(ws.answers[j].id);
  return { ...screen, side, type, use, button, codesOf };
}

test('no code is offered under the similar answers before the picked one has any', async () => {
  const { side } = await mapPanel();
  assert.ok(!side.querySelector('[data-apply]'));
});

test('a code typed for the picked answer goes on it alone, and can then be pressed under each similar one', async () => {
  const { ws, type, use, button, codesOf } = await mapPanel();
  const open = ws.current;
  type('takes time');
  assert.deepEqual([PICKED, 3, 4].map(codesOf), [['takes time'], [], []]);
  assert.ok(ws.isRead(PICKED) && ws.project.judgedAnswers.has(ws.answers[PICKED].id), 'coding it counts as reading it');
  assert.equal(ws.current, open, 'the answer open in the list stays open');
  use(3);
  press(button(3, 'takes time'));
  assert.deepEqual([3, 4].map(codesOf), [['takes time'], []]);
  assert.match(ws.project.history.entries.at(-1).text, /to a similar answer, on the map/);
  assert.ok(ws.project.suggested.unseen(ws.answers[3].id, 'takes time'), 'it still counts as not opened');
});

test('a slip on the map is put right with the same button', async () => {
  const { type, use, button, codesOf } = await mapPanel();
  type('takes time');
  use(3);
  press(button(3, 'takes time'));
  press(button(3, 'takes time'));
  assert.deepEqual(codesOf(3), []);
  press(button(PICKED, 'takes time'));
  assert.deepEqual(codesOf(PICKED), []);
});

test('a code the picked answer has already is said, not added twice', async () => {
  const { side, type } = await mapPanel();
  type('takes time');
  type('Takes time');
  assert.match(side.querySelector('#pickedCodeError').textContent, /already has/);
});

test('in the first sample no code is pressed onto answers that are not opened', async () => {
  const { type, button } = await mapPanel({ inSample: true });
  type('takes time');
  assert.ok(!button(3, 'takes time'));
});

test('where a part of the answer gets the code, the map leaves coding to the list', async () => {
  const { ws } = await codingScreen({ method: { id: 'qca', kind: 'graneheim' }, answers: [{ text: 'Det tok tid.' }], step: 'readCode' });
  assert.equal(answerSource(ws).codeable(0), false);
});
