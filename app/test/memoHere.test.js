// Memos are written where the thought comes (28 Dec 2026, backlog 21.3, 23.3
// and 16.2): the Memos sheet starts about what is open in the work, follows it
// until something is written, and stays with its subject from then on.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MemoDraft, memoDraftOf } from '../src/ui/memoDraft.js';
import { renderMemosStep } from '../src/ui/memosStep.js';
import { subjectsOf } from '../src/core/memos.js';
import { Project } from '../src/core/project.js';
import { codingScreen, madeUp, key, press } from './lib/screen.js';

const answer = (ref) => ({ kind: 'answer', ref });
const code = (ref) => ({ kind: 'code', ref });
const type = (field, text) => { field.value = text; field.dispatchEvent(new globalThis.window.Event('input', { bubbles: true })); };
const coding = (setUp = () => {}, step = 'Coding') => codingScreen({ method: { id: 'ta', kind: 'reflexive', called: 'themes' }, answers: madeUp(6), step, setUp });
const refs = (memo) => subjectsOf(memo).map(({ ref }) => ref);

test('an empty memo follows what is open; a memo begun stays with its subject', () => {
  const draft = new MemoDraft();
  draft.follow([answer('a1')]);
  draft.follow([answer('a2')]);
  assert.deepEqual(draft.about, [answer('a2')]);
  draft.text = 'Hvorfor?';
  draft.follow([answer('a3')]);
  assert.deepEqual(draft.about, [answer('a2')]);
});

test('the words a memo opens with are nothing written yet', () => {
  const draft = new MemoDraft();
  draft.startOn([{ kind: 'project', ref: null }], { start: 'Cluster 2 (8): ' });
  assert.equal(draft.hasWords, false);
  draft.text += 'tid';
  assert.equal(draft.hasWords, true);
});

test('what a memo is about can be chosen by hand, and is then kept', () => {
  const draft = new MemoDraft();
  draft.follow([code('tid')]);
  draft.remove(0);
  draft.follow([code('tid')]);
  assert.deepEqual(draft.about, [], 'the whole project');
  draft.add(code('tid'));
  draft.add(code('Tid'));
  assert.equal(draft.about.length, 1, 'the same code once');
});

test('memos about two codes compared are found by the pair', () => {
  const project = new Project();
  project.writeMemo(code('a'), 'One', 'a');
  project.writeMemo(code('a'), 'Both', 'a and b', [code('b')]);
  assert.deepEqual(project.memos.aboutAll([code('a'), code('b')]).map((memo) => memo.text), ['Both']);
});

test('Memos in the list of steps opens about the open answer', async () => {
  const { $, ws, project } = await coding();
  press($('#memosToggle'));
  type($('#memoText'), 'Hva mener de?');
  press($('[data-focus="memoSave"]'));
  $('#memoForm')?.dispatchEvent(new globalThis.window.Event('submit', { bubbles: true, cancelable: true }));
  assert.deepEqual(refs(project.memos.memos[0]), [ws.answers[ws.current].id]);
  assert.equal($('#projectMemos').hidden, true);
  assert.match($('.thingHead [data-memo-open]').textContent, /^1 memo, \d+ \w+$/);
  assert.equal(document.activeElement.id, 'codeField', 'the cursor is where the next work starts');
});

test('an empty sheet follows to the next answer, and Cancel writes nothing', async () => {
  const { $, ws, project } = await coding();
  press($('.thingHead [data-memo-open]'));
  press($('#nextInOrder'));
  assert.equal($('#projectMemos').hidden, false);
  assert.deepEqual(memoDraftOf(project).about, [answer(ws.answers[ws.current].id)]);
  type($('#memoText'), 'Nei');
  press($('#memoCancel'));
  assert.equal($('#projectMemos').hidden, true);
  assert.equal(project.memos.size, 0);
});

const twoCodes = (project) => { project.codeAnswer('a0', 'møter ofte'); project.codeAnswer('a1', 'for lite tid'); };

test('two codes compared: a memo about both, also right after Keep both', async () => {
  const { $, ws, project } = await coding(twoCodes, 'Generating initial themes');
  ws.chooseCode('møter ofte');
  ws.chooseCode('for lite tid');
  press($('#memosToggle'));
  type($('#memoText'), 'Ulike ting');
  key('Escape');
  assert.deepEqual(refs(project.memos.memos[0]).sort(), ['for lite tid', 'møter ofte']);
  press($('#keepBoth'));
  assert.match($('.justKept [data-memo-open]').textContent, /^1 memo/);
  press($('.justKept [data-memo-open]'));
  assert.deepEqual(memoDraftOf(project).about.map(({ ref }) => ref).sort(), ['for lite tid', 'møter ofte']);
});

test('the memo button on another thing saves what was being written first', async () => {
  const { $, ws, project } = await coding(twoCodes, 'Generating initial themes');
  ws.chooseCode('møter ofte');
  press($('.codeAnswers [data-memo-open]'));
  type($('#memoText'), 'Om møter');
  ws.chooseCode('møter ofte');
  ws.chooseCode('for lite tid');
  assert.match($('[data-also]').textContent, /Also about the code “for lite tid”/);
  press($('.codeAnswers [data-memo-open]'));
  assert.deepEqual(refs(project.memos.memos[0]), ['møter ofte']);
  assert.equal($('#memoText').value, '');
});

test('the Memos page of a phone keeps what the memo is about', () => {
  const project = new Project();
  memoDraftOf(project).startOn([code('tid')], { byHand: false });
  globalThis.document.getElementById('screen').innerHTML = '<div id="page"></div>';
  renderMemosStep(document.getElementById('page'), { project, thingOpen: () => null, onSaved() {} });
  assert.deepEqual(memoDraftOf(project).about, [code('tid')]);
});
