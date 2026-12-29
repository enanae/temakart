// Design round of 29 Dec 2026, "Help people find missed ideas": the answers
// without a code stand beside the answers with it, so that a second idea in an
// answer that has a code is met again.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { codingScreen, press, settle } from './lib/screen.js';

const TEXTS = [
  'Det tok tid. Rommet var kaldt.',
  'Tiden gikk fort.',
  'Vi lærte mye. Det tok altfor lang tid.',
  'Veilederne var uenige. Rommet var kaldt.',
  'Vi lærte mye.',
];
const ABOUT = [['tid', [1, 0, 0]], ['Veilederne', [0, 1, 0]]];
const embedding = (text) => Float32Array.from(ABOUT.find(([word]) => text.toLowerCase().includes(word.toLowerCase()))?.[1] ?? [0, 0, 1]);

// An answer as a whole: the mean of its sentences.
const whole = (text) => {
  const parts = text.split(/(?<=\.) /).map(embedding);
  return parts[0].map((_, d) => parts.reduce((sum, part) => sum + part[d], 0) / parts.length);
};

async function timeCode({ method = { id: 'ta', kind: 'codebook' }, step = 'preliminaryCoding', readOne = async (text) => embedding(text), setUp = () => {} } = {}) {
  const screen = await codingScreen({ method, answers: TEXTS.map((text) => ({ text })), step });
  const { ws, $ } = screen;
  ws.variety = { likeSeen: () => 0, markRead() {} };
  ws.vectors = ws.answers.map(({ text }) => whole(text));
  ws.readOne = readOne;
  const at = (words) => ws.answers.findIndex(({ text }) => text.includes(words));
  const code = (words, name) => ws.project.codeAnswer(ws.answers[at(words)].id, name);
  for (const { id } of ws.answers) ws.project.readAnswers.add(id);
  code('Det tok tid.', 'time'); code('Tiden gikk', 'time'); code('altfor lang', 'learning'); code('uenige', 'advisers');
  setUp(ws, at);
  ws.render();
  ws.openCard('time');
  ws.render();
  const rows = () => screen.$$('.underAnswers li');
  const without = async () => { press($('[data-with-code="without"]')); await settle(); await settle(); };
  return { ...screen, at, rows, without };
}

test('the answers without the code: the most similar sentence first and underlined, with the codes they have', async () => {
  const { $, rows, without } = await timeCode();
  assert.equal($('[data-with-code="with"]').getAttribute('aria-pressed'), 'true');
  await without();
  assert.equal(rows().length, 3);
  assert.match(rows()[0].textContent, /altfor lang tid/);
  assert.equal(rows()[0].querySelector('u.near, .near').textContent, 'Det tok altfor lang tid.');
  assert.match(rows()[0].textContent, /learning/);
  assert.equal($('#bookClose'), null, 'one place to look for more answers');
});

test('a press applies the code where the answer stands; opened again, the answer is under the code', async () => {
  const { ws, $, $$, at, rows, without } = await timeCode();
  await without();
  press(rows()[0].querySelector('[data-apply]'));
  const { id } = ws.answers[at('altfor lang')];
  assert.deepEqual([...ws.project.codes.codesOf(id)], ['learning', 'time']);
  assert.match(rows()[0].textContent, /altfor lang tid/);
  assert.equal(rows()[0].querySelector('[data-apply]').getAttribute('aria-pressed'), 'true');
  assert.match(ws.project.history.entries.at(-1).text, /Applied “time” to an answer listed as similar to those coded “time”/);
  press(rows()[0].querySelector('[data-apply]'));
  assert.ok(!ws.project.codes.hasCode(id, 'time'), 'a second press takes it off');
  press(rows()[0].querySelector('[data-apply]'));
  press($('[data-with-code="with"]'));
  assert.equal($$('.underAnswers .pickAnswer').length, 3);
  await without();
  assert.equal(rows().length, 2);
});

test('an own code can be typed there, and the choice stays for the next code', async () => {
  const { ws, $, at, rows, without } = await timeCode();
  await without();
  press(rows()[0].querySelector('[data-code-here]'));
  const form = $('.codeHere');
  form.querySelector('.field').value = 'too slow';
  form.dispatchEvent(new Event('submit', { cancelable: true }));
  assert.ok(ws.project.codes.hasCode(ws.answers[at('altfor lang')].id, 'too slow'));
  ws.chooseBookCode('learning');
  await settle(); await settle();
  assert.equal($('[data-with-code="without"]').getAttribute('aria-pressed'), 'true');
  assert.ok(rows().every((row) => !row.textContent.includes('altfor lang')));
  ws.openCard('time');
  assert.equal($('[data-with-code="with"]').getAttribute('aria-pressed'), 'true', 'opened from another screen, a code shows its answers');
});

test('a search that stops says so, and can be tried again', async () => {
  let fail = true;
  const { $, rows, without } = await timeCode({ readOne: async (text) => { if (fail) throw new Error('no model'); return embedding(text); } });
  await without();
  assert.match($('.underCode [role="alert"]').textContent, /no model/);
  fail = false;
  await without();
  assert.equal(rows().length, 3);
});

test('where an answer has one code only, or before the embeddings, there is no list', async () => {
  const exclusive = await timeCode({ method: { id: 'dca', kind: 'mayringDeductive' }, step: 'readCode' });
  assert.equal(exclusive.$('[data-with-code]'), null);
  const early = await timeCode({ setUp: (ws) => { ws.variety = null; } });
  assert.ok(early.$('[data-with-code="without"]').disabled);
});

test('an answer turned down for the code stays away', async () => {
  const { rows, without } = await timeCode({ setUp: (ws, at) => ws.project.challengeOf('time').notThis.push(ws.answers[at('altfor lang')].id) });
  await without();
  assert.ok(rows().every((row) => !row.textContent.includes('altfor lang')));
});
