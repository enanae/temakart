// Design round of 27 Dec 2026, "Show when first codes are good enough": a
// code is judged by reading its answers together, and mended there.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { codingScreen, press } from './lib/screen.js';
import { notCompared } from '../src/ui/coding/answersUnderCode.js';
import { appliedCounts } from '../src/ui/coding/appliedInList.js';
import { UNCODED } from '../src/core/uncoded.js';
import { ruleAfterSample, ringSvg, progressWords, stepProgress } from '../src/ui/stepProgress.js';

const TEXTS = ['Det tok tid.', 'Nyttig for jobben.', 'Vi brukte lang tid.', 'Nyttig for samfunnet.', 'Vi lærte av hverandre.', 'Tid igjen.'];
const CODES = ['time', 'useful', 'time', 'useful', 'learning', 'time'];
const TEMPLATE = { id: 'ta', kind: 'codebook' };
const answers = TEXTS.map((text) => ({ text }));

// Every answer opened, and coded where codes has a code for it. The first
// sample takes at least five students, so all but one or none of these.
async function coded({ method = TEMPLATE, step = 'preliminaryCoding', codes = CODES } = {}) {
  const screen = await codingScreen({ method, answers, step });
  const { ws } = screen;
  ws.answers.forEach(({ id }, i) => {
    ws.project.readAnswers.add(id);
    if (codes[i]) ws.project.codeAnswer(id, codes[i]);
  });
  ws.render();
  return screen;
}

const underneath = ({ $$ }) => $$('.underAnswers .pickAnswer').map((row) => row.textContent.trim());

function tick({ $$ }, k) {
  const box = $$('.underAnswers input')[k];
  box.checked = true;
  box.onchange();
}

const lastEntry = (ws) => ws.project.history.entries.at(-1).text;

test('once every answer is coded, the way to compare them by code stands beside Next answer', async () => {
  const { $ } = await coded();
  assert.equal($('#compareCodes').textContent, 'Compare answers by code');
  assert.equal($('#mostDifferent'), null);
});

test('it stands there too while the answers opened without a code are read, where no unread answer is left', async () => {
  const { ws, $ } = await coded({ codes: ['time', 'useful', 'time', 'useful', 'learning'] });
  ws.answers.forEach(({ id }) => ws.project.judgedAnswers.add(id));
  ws.project.codingPattern = UNCODED;
  ws.render();
  assert.ok($('#compareCodes'));
  assert.equal($('#mostDifferent'), null);
});

test('with answers left to code there is nothing to compare yet', async () => {
  const { ws, $ } = await codingScreen({ method: TEMPLATE, answers, step: 'preliminaryCoding' });
  ws.addCode('time');
  assert.equal($('#compareCodes'), null);
  assert.ok($('#mostDifferent'));
});

test('a method with a codebook step revises there, so its coding step has no second way', async () => {
  const { $ } = await coded({ method: { id: 'dca', kind: 'hsiehShannon' }, step: 'readCode' });
  assert.equal($('#compareCodes'), null);
});

test('comparing opens the most used code with all its answers, and Next code goes on to the end of the list', async () => {
  const screen = await coded();
  const { $ } = screen;
  press($('#compareCodes'));
  assert.equal($('#underTitle').textContent, 'time');
  assert.equal(underneath(screen).length, 3);
  press($('#nextCode'));
  assert.equal($('#underTitle').textContent, 'useful');
  press($('#nextCode'));
  assert.equal($('#underTitle').textContent, 'learning');
  assert.equal($('#lookFor').textContent, '', 'one answer cannot be split');
  assert.ok($('#nextCode').disabled, 'the last code of the list');
});

test('going on without comparing is asked about once, with the way there', async () => {
  const { ws, $ } = await coded();
  assert.match(notCompared(ws).words, /not opened the answers code by code yet/);
  press($('#compareCodes'));
  ws.showTab('code');
  assert.equal(notCompared(ws), null);
});

test('ticked answers move to a new code, and the list keeps its order', async () => {
  const screen = await coded();
  const { ws, $, $$ } = screen;
  press($('#compareCodes'));
  tick(screen, 0);
  tick(screen, 1);
  press($('[data-under="move"]'));
  $('#moveTo').value = 'not enough time';
  $('#moveForm').onsubmit({ preventDefault() {} });
  assert.equal(ws.project.codes.answersWith('not enough time').length, 2);
  assert.equal(ws.project.codes.answersWith('time').length, 1);
  assert.deepEqual($$('[data-book]').map((row) => row.dataset.book), ['time', 'useful', 'learning', 'not enough time']);
  assert.match(lastEntry(ws), /^Split “time”: moved 2 answers/);
});

test('the screen says what to look for until an answer is ticked, then what can be done with it', async () => {
  const screen = await coded();
  const { $ } = screen;
  press($('#compareCodes'));
  assert.match($('#lookFor').textContent, /^To split this code/);
  assert.ok($('#underActs').hidden);
  tick(screen, 0);
  assert.ok($('#lookFor').hidden);
  assert.ok(!$('#underActs').hidden);
});

test('an answer under a code says which other codes it has', async () => {
  const screen = await coded();
  const { ws, $ } = screen;
  ws.project.codeAnswer(ws.answers[0].id, 'learning');
  press($('#compareCodes'));
  assert.match(underneath(screen).find((text) => text.startsWith(ws.answers[0].text)), /also coded “learning”/);
});

test('a code that does not fit is removed from the ticked answer only', async () => {
  const screen = await coded();
  const { ws, $ } = screen;
  press($('#compareCodes'));
  tick(screen, 0);
  press($('[data-under="remove"]'));
  assert.equal(ws.project.codes.answersWith('time').length, 2);
  assert.match(lastEntry(ws), /^Removed the code “time” from 1 answer/);
});

test('an answer coded from a suggestion and not opened since comes first and says so', async () => {
  const screen = await coded({ codes: ['time', 'useful', null, 'useful', 'learning', 'time'] });
  const { ws, $ } = screen;
  ws.project.codeAnswer(ws.answers[2].id, 'time', Date.now(), { suggested: true });
  ws.openCard('time');
  assert.match(underneath(screen)[0], /Vi brukte lang tid[\s\S]*not opened since/);
  assert.ok($('#backToCoding'));
});

test('a first sample gone through has no finished tick, and its rule says what comes now', () => {
  assert.doesNotMatch(ringSvg({ share: 1, sample: true }, 3), /ring full/);
  assert.match(ringSvg({ share: 1 }, 3), /ring full/);
  assert.equal(progressWords({ share: 1, sample: true }), 'first sample gone through');
  assert.equal(ruleAfterSample('King 2012: code the first sample, then make the first template'), 'King 2012: now make the first template');
  const open = 'Glaser and Holton 2004: code openly until you have a core category';
  assert.equal(ruleAfterSample(open), open);
});

test('the step that codes the remaining answers has nothing done while the sample is open', async () => {
  const { ws } = await coded();
  const stepWith = (tool) => ws.routeNav.steps.find((step) => step.tool === tool);
  assert.ok(ws.project.activeSample);
  assert.equal(stepProgress(ws, stepWith('readCode')).share, undefined);
  ws.project.firstSample = { ...ws.project.firstSample, done: true };
  assert.equal(stepProgress(ws, stepWith('preliminaryCoding')).share, 1, 'the first coding stays done in round 2');
});

test('in the first sample a code used again shows the first answers that got it', async () => {
  const { ws, $ } = await coded({ codes: ['time', null, 'time', null, null, null] });
  ws.go(5);
  ws.addCode('time');
  assert.match($('.alsoCoded').textContent, /Also coded “time”[\s\S]*Det tok tid[\s\S]*Vi brukte lang tid/);
  ws.go(4);
  ws.addCode('learning');
  assert.equal($('.alsoCoded'), null, 'a new code has no earlier answers');
});

test('codes on answers nobody opened: each count says how the code came there', () => {
  const wsWhere = (byComputer) => ({ project: { computerApplied: (id) => byComputer.includes(id) } });
  assert.equal(appliedCounts(wsWhere([]), 'work', ['a', 'b']), '2 coded in a list of answers');
  assert.equal(appliedCounts(wsWhere(['a', 'b']), 'work', ['a', 'b']), '2 coded by the computer');
  assert.equal(appliedCounts(wsWhere(['b']), 'work', ['a', 'b']), '1 coded in a list of answers and 1 by the computer');
});
