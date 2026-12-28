// Backlog 14.2: the answers opened and left without a code can be read again.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { codingScreen, madeUp } from './lib/screen.js';
import { UNCODED } from '../src/core/uncoded.js';

const LABEL = 'answers opened without a code';

// The first answers opened, and those named in coded with a code.
async function openedTo(last, coded) {
  const screen = await codingScreen({ method: { id: 'ta', kind: 'reflexive' }, answers: madeUp(8), step: 'readCode' });
  const { ws } = screen;
  ws.project.readAnswers.clear();
  for (const { id } of ws.answers.slice(0, last + 1)) ws.project.readAnswers.add(id);
  for (const i of coded) ws.project.codeAnswer(ws.answers[i].id, 'tid');
  ws.go(last);
  return screen;
}

const choices = ({ $$ }) => $$('#questionScope option').map((option) => option.textContent);

test('the Read list offers the answers opened without a code, not counting the open one', async () => {
  const screen = await openedTo(4, [0, 2]);
  assert.ok(choices(screen).includes(`${LABEL} · 2`), choices(screen).join(', '));
});

test('with a code on every answer opened before there is nothing to list', async () => {
  const screen = await openedTo(2, [0, 1]);
  assert.ok(!choices(screen).some((choice) => choice.startsWith(LABEL)));
});

test('they are read in the order of the file, and leave the list when coded', async () => {
  const { ws } = await openedTo(5, [0, 2, 5]);
  ws.project.readPattern(UNCODED, 'the answers opened without a code');
  assert.deepEqual(ws.patternScope().ids, [1, 3, 4].map((i) => ws.answers[i].id));
  assert.equal(ws.nextInMixedOrder(1), 3);
  ws.project.codeAnswer(ws.answers[3].id, 'tid');
  assert.equal(ws.nextInMixedOrder(3), 4);
});
