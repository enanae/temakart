// 28 Dec 2026 (backlog 13.11 and 13.12): codes are merged and split where the
// doubt about them comes up, with their answers in view.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { codingScreen, press } from './lib/screen.js';
import { similarFirst } from '../src/core/closeToCode.js';

const TEXTS = ['Det tok tid.', 'Nyttig for jobben.', 'Vi brukte lang tid.', 'Nyttig for samfunnet.', 'Vi lærte av hverandre.', 'Tid igjen.'];
const CODES = ['time', 'useful', 'time', 'useful', 'learning', 'time'];
const TEMPLATE = { id: 'ta', kind: 'codebook' };
const REFLEXIVE = { id: 'ta', kind: 'reflexive', called: 'themes' };
const GROUPING = 'Generating initial themes';

async function coded({ method = TEMPLATE, step = 'preliminaryCoding' } = {}) {
  const screen = await codingScreen({ method, answers: TEXTS.map((text) => ({ text })), step });
  const { ws } = screen;
  ws.answers.forEach(({ id }, i) => {
    ws.project.readAnswers.add(id);
    ws.project.codeAnswer(id, CODES[i]);
  });
  ws.render();
  return screen;
}

const underneath = ({ $$ }) => $$('.underAnswers .pickAnswer').map((row) => row.textContent.trim());
const chip = ({ $$ }, code) => $$('.loose [data-drag]').find((c) => c.dataset.drag === code);
const lastEntry = (ws) => ws.project.history.entries.at(-1).text;

// The answers stand in random order (the blind student numbers), so by their words.
const row = ({ $$ }, words) => $$('.underAnswers .pickAnswer').find((r) => r.textContent.includes(words));
const idOf = (ws, words) => ws.answers.find(({ text }) => text.includes(words)).id;

function tick(screen, words) {
  const box = row(screen, words).querySelector('input');
  box.checked = true;
  box.onchange();
}

function moveTo({ $ }, name, { keep = false } = {}) {
  press($('[data-under="move"]'));
  $('#moveTo').value = name;
  $('#moveKeep').checked = keep;
  $('#moveForm').onsubmit({ preventDefault() {} });
}

// Stand-in embeddings: the third answer on time is nearer the first than the second is.
function withEmbeddings(ws) {
  const vectors = { 'Det tok tid.': [1, 0, 0], 'Vi brukte lang tid.': [0.2, 1, 0], 'Tid igjen.': [0.98, 0.1, 0] };
  ws.variety = {};
  ws.vectors = ws.answers.map(({ text }) => Float32Array.from(vectors[text] ?? [0, 0, 1]));
}

test('answers moved leave the new code at hand for the next ones', async () => {
  const screen = await coded();
  const { ws, $, $$ } = screen;
  press($('#compareCodes'));
  tick(screen, 'Det tok tid');
  moveTo(screen, 'not enough time');
  assert.deepEqual($$('[data-moved-to]').map((b) => b.textContent), ['Move to “not enough time”']);
  tick(screen, 'Tid igjen');
  press($('[data-moved-to]'));
  assert.equal(ws.project.codes.answersWith('not enough time').length, 2);
  assert.equal(ws.project.codes.answersWith('time').length, 1);
});

test('an answer with two ideas keeps the first code when the second is added', async () => {
  const screen = await coded();
  const { ws, $, $$ } = screen;
  press($('#compareCodes'));
  tick(screen, 'Det tok tid');
  moveTo(screen, 'not enough time', { keep: true });
  assert.deepEqual(ws.project.codes.codesOf(idOf(ws, 'Det tok tid')), ['time', 'not enough time']);
  assert.match(lastEntry(ws), /^Split “time”: applied the new code “not enough time” to 1 answer, still coded “time” too/);
  assert.deepEqual($$('[data-moved-to]').map((b) => b.textContent), ['Apply “not enough time”']);
});

test('an answer that got its second code goes last in the order by similarity', async () => {
  const screen = await coded();
  const { ws, $ } = screen;
  withEmbeddings(ws);
  press($('#compareCodes'));
  tick(screen, 'Det tok tid');
  press($('[data-under="similar"]'));
  moveTo(screen, 'not enough time', { keep: true });
  assert.match(underneath(screen).at(-1), /Det tok tid[\s\S]*also coded “not enough time”/);
});

test('a second code beside the first goes on the same part of the answer', async () => {
  const { ws } = await coded();
  const { id } = ws.answers[1];
  ws.project.codes.addToSegment(id, 0, 6, 'word');
  ws.project.splitCode('word', [id], 'usefulness', { keep: true });
  assert.deepEqual(ws.project.codes.segmentsOf(id)[0].codes, ['word', 'usefulness']);
  assert.deepEqual(ws.project.codes.wholeCodesOf(id), ['useful']);
});

test('the answers most similar to the ticked one come first when asked for, and stay so after a move', async () => {
  const screen = await coded();
  const { ws, $ } = screen;
  withEmbeddings(ws);
  press($('#compareCodes'));
  const before = underneath(screen);
  tick(screen, 'Det tok tid');
  assert.deepEqual(underneath(screen), before, 'ticking moves nothing');
  press($('[data-under="similar"]'));
  assert.deepEqual(['Det tok tid', 'Tid igjen', 'Vi brukte lang tid'].map((words) => underneath(screen).findIndex((text) => text.includes(words))), [0, 1, 2]);
  moveTo(screen, 'not enough time');
  assert.match(underneath(screen)[0], /Tid igjen/);
  press($('#originalOrder'));
  assert.deepEqual(underneath(screen), before.filter((text) => !text.includes('Det tok tid')));
});

test('one ticked answer can be the example, and an answer opens from its own line', async () => {
  const screen = await coded();
  const { ws, $ } = screen;
  press($('#compareCodes'));
  assert.ok($('#useTicked').disabled);
  tick(screen, 'Vi brukte lang tid');
  assert.ok(!$('#useTicked').disabled);
  press($('#useTicked'));
  assert.equal(ws.project.codeCards.of('time').example, idOf(ws, 'Vi brukte lang tid'));
  press(row(screen, 'Tid igjen').querySelector('[data-open-under]'));
  assert.equal(ws.answers[ws.current].text, 'Tid igjen.');
});

test('two codes pressed while grouping show both their answers and merge into the name chosen', async () => {
  const screen = await coded({ method: REFLEXIVE, step: GROUPING });
  const { ws, $ } = screen;
  press(chip(screen, 'useful'));
  assert.equal($('.twoCodes'), null);
  press(chip(screen, 'learning'));
  assert.match($('.twoCodes').textContent, /Nyttig for jobben[\s\S]*Vi lærte av hverandre/);
  press($('.twoCodes [data-merge-into="learning"]'));
  assert.equal(ws.project.codes.answersWith('learning').length, 3);
  assert.equal(ws.project.codes.answersWith('useful').length, 0);
  assert.deepEqual(ws.pickedCodes(), [], 'the merged code is not pressed for the next one');
  assert.equal($('#codeAnswersTitle').textContent, 'learning');
});

test('a code opened while grouping has a way back to the same code', async () => {
  const screen = await coded({ method: REFLEXIVE, step: GROUPING });
  const { ws, $ } = screen;
  press(chip(screen, 'useful'));
  press($('#openTheCode'));
  assert.equal($('#underTitle').textContent, 'useful');
  assert.match($('#backToCoding').textContent, /Back to grouping/);
  press($('#backToCoding'));
  assert.equal(ws.tab, 'categories');
  assert.equal($('#codeAnswersTitle').textContent, 'useful');
});

test('from a code’s own page the two codes stand side by side, and either name can stay', async () => {
  const screen = await coded();
  const { ws, $ } = screen;
  press($('#compareCodes'));
  press($('[data-panel="merge"]'));
  ws.chooseMerge('time', 'useful');
  assert.match($('.twoCodes').textContent, /Nyttig for jobben/);
  assert.match($('.twoCodes').textContent, /Det tok tid/);
  assert.equal($('#cardCodeField'), null, 'the comparison takes the place of the entry');
  press($('.twoCodes [data-merge-into="useful"]'));
  assert.equal(ws.project.codes.answersWith('useful').length, 5);
});

test('Keep both and Cancel lead back to the code that was open', async () => {
  const { ws, $ } = await coded();
  press($('#compareCodes'));
  const open = ws.shownCode();
  const other = ws.project.codeNames().find((name) => name !== open);
  for (const [button, kept] of [['#mergeCancel', false], ['#keepBoth', true]]) {
    press($('[data-panel="merge"]'));
    ws.chooseMerge(open, other);
    press($(button));
    assert.equal($('#underTitle').textContent, open);
    assert.equal(Boolean(ws.project.keptBoth.of(open, other)), kept);
  }
});

test('examples come first, then the rest by similarity', () => {
  const vectors = [[1, 0], [0, 1], [0.9, 0.1], [0.1, 0.9]].map((v) => Float32Array.from(v));
  assert.deepEqual(similarFirst(vectors, [0, 1, 2, 3], [1]), [1, 3, 2, 0]);
});
