// Design round 13 (6 Dec): one place for each job. The overview lists the
// steps and holds the loop; the step pages lose the words-to-check line
// and the loop row; Memos opens from the project buttons (a side sheet on a
// laptop, a page on a phone).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { sourceOf } from './sourceText.js';
import { allCss } from './lib/css.js';

const read = (path) => fs.readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8');

test('step pages carry no words-to-check line and no loop row', () => {
  for (const file of ['ui/coding/codingWorkspace.js', 'ui/workspace.js']) {
    const src = file === 'ui/coding/codingWorkspace.js' ? sourceOf(file) : read(file);
    assert.ok(!src.includes('id="deidReminder"'), `${file}: no words-to-check line`);
    assert.ok(!src.includes('this.loopBar.html()'), `${file}: no loop row above the work`);
  }
  assert.ok(!read('ui/shownText.js').includes('Go to De-identify'));
});

test('the overview lists the steps with how far each is, and holds the loop', () => {
  const home = read('ui/coding/homeTab.js');
  assert.match(home, /Your steps/);
  assert.match(home, /data-home-step/);
  assert.match(home, /id="loopBox"/);
  assert.match(home, /statusWithLeft\(ws, stop.step\)/);
  assert.match(read('ui/stepStatus.js'), /leftToCheck\(ws\)/);
  assert.match(read('ui/shownText.js'), /to check/);
  assert.ok(!/\.text\b/.test(home), 'the overview never reads an answer’s text');
});

test('short answers are coded in the list of every answer to the question', () => {
  const src = sourceOf('ui/coding/readCodeTab.js');
  assert.match(src, /function listMode\(ws\)/);
  assert.match(src, /MODES\.QUESTION/);
  assert.match(src, /class="answerList"/);
  assert.match(src, /listMode\(ws\) \? ws\.nextInList\(\)/);
  assert.match(allCss(), /\.famCols \.famMemo\{order:-1\}/);
});

// Design round 29, part 3: on a laptop Memos opens in the one side sheet
// (with Help, Method, Audit trail); under 861 px it stays one page.
test('Memos: one side sheet on a laptop, one page on a phone, no overview item', () => {
  const bar = read('ui/projectBar.js');
  assert.ok(bar.includes('id="projectMemos"'), 'the memos side sheet');
  assert.ok(!bar.includes('overviewButton'), 'the overview is reached from the step header');
  assert.match(bar, /if \(sheetsAtSide\(\)\) toggle\('memos'\); else \{ close\(\);.*memos\.openPage\(\); \}/);
  assert.match(read('ui/memosStep.js'), /export function renderMemosPage/);
  assert.match(read('main.js'), /opening: 'memos'/);
});
