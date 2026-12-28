// Design round of 28 Dec 2026, "Code several similar answers at once": in a
// long answer the sentence that holds the idea is pressed, and the answers
// with the most similar sentences come first.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { codingScreen, press, settle } from './lib/screen.js';
import { similarSentenceFirst } from '../src/core/closeToCode.js';

const TEXTS = [
  'Det tok tid. Veilederne var uenige.',
  'Vi lærte mye. Veilederne sa hver sin ting.',
  'Det tok altfor lang tid. Jeg var ofte sliten.',
  'Kort svar.',
];
const ABOUT = { tid: [1, 0, 0], Veilederne: [0, 1, 0] };
const embedding = (text) => Float32Array.from(Object.entries(ABOUT).find(([word]) => text.includes(word))?.[1] ?? [0, 0, 1]);

async function broadCode({ texts = TEXTS, readOne = async (text) => embedding(text) } = {}) {
  const screen = await codingScreen({ method: { id: 'ta', kind: 'codebook' }, answers: texts.map((text) => ({ text })), step: 'preliminaryCoding' });
  const { ws, $, $$ } = screen;
  ws.variety = { likeSeen: () => 0, markRead() {} };
  ws.vectors = ws.answers.map(() => Float32Array.of(0, 0, 1)); // whole answers tell nothing
  ws.readOne = readOne;
  for (const { id } of ws.answers) { ws.project.readAnswers.add(id); ws.project.codeAnswer(id, 'group work'); }
  ws.render();
  press($('#compareCodes'));
  const row = (words) => $$('.underAnswers .pickAnswer').find((r) => r.textContent.includes(words));
  const sentence = (words) => [...row(words).querySelectorAll('[data-s]')].find((s) => s.textContent.includes(words));
  const idOf = (words) => ws.answers.find(({ text }) => text.includes(words)).id;
  const pressSentence = (words) => { const target = sentence(words); row(words).onclick({ target, preventDefault() {} }); };
  return { ...screen, row, sentence, idOf, pressSentence };
}

const ticked = ({ ws }) => [...ws.answerTicks.ids];

test('pressing a sentence ticks its answer, and pressing it again undoes it', async () => {
  const screen = await broadCode();
  const { row, sentence, idOf, pressSentence } = screen;
  assert.match(screen.$('#lookFor').textContent, /press the sentences/);
  pressSentence('Veilederne var uenige');
  assert.deepEqual(ticked(screen), [idOf('uenige')]);
  assert.ok(row('uenige').querySelector('input').checked);
  assert.ok(sentence('uenige').classList.contains('pressed'));
  assert.ok(!sentence('Det tok tid').classList.contains('pressed'));
  row('uenige').onclick({ target: row('uenige'), preventDefault() {} });
  assert.deepEqual(ticked(screen), [idOf('uenige')], 'a press beside the sentences changes nothing');
  pressSentence('Veilederne var uenige');
  assert.deepEqual(ticked(screen), []);
});

test('a one-sentence answer is ticked as a whole', async () => {
  const screen = await broadCode();
  assert.ok(!screen.row('Kort svar').querySelector('[data-s]'));
  screen.row('Kort svar').onclick({ target: screen.row('Kort svar'), preventDefault() {} });
  assert.deepEqual(ticked(screen), [screen.idOf('Kort svar')]);
});

test('the answers with the most similar sentence come first, and it is underlined', async () => {
  const screen = await broadCode();
  const { $, $$, pressSentence } = screen;
  pressSentence('Veilederne var uenige');
  press($('[data-under="similar"]'));
  await settle(30);
  const rows = $$('.underAnswers .pickAnswer');
  assert.match(rows[0].textContent, /uenige/);
  assert.match(rows[1].textContent, /hver sin ting/);
  assert.deepEqual([...rows[1].querySelectorAll('.near')].map((u) => u.textContent), ['Veilederne sa hver sin ting.']);
  assert.ok(!rows[3].querySelector('.near'), 'no sentence is underlined where none is similar');
});

test('asked for before the sentences are compared, the order comes when they are', async () => {
  let release;
  const held = new Promise((resolve) => { release = resolve; });
  const screen = await broadCode({ readOne: async (text) => { await held; return embedding(text); } });
  const { ws, $, pressSentence } = screen;
  pressSentence('Veilederne var uenige');
  press($('[data-under="similar"]'));
  assert.match($('[data-under="similar"]').textContent, /^Comparing sentences… 0%/);
  assert.equal(ws.answerTicks.order, null);
  release();
  await settle(30);
  assert.equal(ws.answerTicks.order.length, TEXTS.length);
});

test('sentences that cannot be compared leave the order by whole answers', async () => {
  const screen = await broadCode({ readOne: async () => { throw new Error('no model'); } });
  screen.pressSentence('Veilederne var uenige');
  press(screen.$('[data-under="similar"]'));
  await settle(30);
  assert.equal(screen.ws.answerTicks.order.length, TEXTS.length);
  assert.ok(!screen.$('.underAnswers .near'));
});

test('the arrow keys press sentences on the ticked answer', async () => {
  const screen = await broadCode();
  const box = screen.row('uenige').querySelector('input');
  const pressed = () => [...(screen.ws.answerTicks.pressed.get(box.value) ?? [])];
  box.onkeydown({ key: 'ArrowRight', preventDefault() {} });
  box.onkeydown({ key: 'ArrowRight', preventDefault() {} });
  assert.deepEqual(pressed(), [1]);
  box.onkeydown({ key: 'ArrowLeft', shiftKey: true, preventDefault() {} });
  assert.deepEqual(pressed(), [1, 0]);
});

test('unticking an answer forgets its sentences', async () => {
  const screen = await broadCode();
  screen.pressSentence('Veilederne var uenige');
  const box = screen.row('uenige').querySelector('input');
  box.checked = false;
  box.onchange();
  assert.equal(screen.ws.answerTicks.pressed.size, 0);
  assert.ok(!screen.$('.underAnswers .pressed'));
});

test('an answer stands where its best sentence puts it, examples first', () => {
  const parts = [[[1, 0]], [[0, 1], [0.6, 0.8]], [[0, 1], [0.9, 0.1]]];
  const { order, nearest } = similarSentenceFirst([0, 1, 2], (i) => parts[i], [1, 0], new Set([0]));
  assert.deepEqual(order, [0, 2, 1]);
  assert.deepEqual(nearest.get(2), { sentence: 1, similarity: 0.9 });
});

test('answers ticked by a sentence keep the code they are split from, unless the person says otherwise', async () => {
  const screen = await broadCode();
  const { ws, $, idOf, pressSentence } = screen;
  pressSentence('Veilederne var uenige');
  press($('[data-under="move"]'));
  assert.ok($('#moveKeep').hasAttribute('checked'));
  assert.equal($('#moveGo').textContent, 'Apply to 1 answer');
  $('#moveKeep').checked = true; // a browser reads it from the attribute
  $('#moveTo').value = 'supervisors disagree';
  $('#moveForm').onsubmit({ preventDefault() {} });
  assert.deepEqual(ws.project.codes.codesOf(idOf('uenige')), ['group work', 'supervisors disagree']);
});
