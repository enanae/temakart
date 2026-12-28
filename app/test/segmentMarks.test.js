// Coded segments carry the highlighter mark wherever an answer is shown,
// not only on the coding step (follow-up to design round 6).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { CodeBook } from '../src/core/codes.js';
import { partsDecorator } from '../src/ui/coding/parts.js';

const answer = { id: 'a1', text: 'One thing. Two things here. Three.' };
const wsWith = (codes) => ({ project: { codes }, peekCode: null });

test('a list marks coded words, and the list\'s own code strongest', () => {
  const codes = new CodeBook();
  codes.addToSegment('a1', 11, 27, 'Plural');
  codes.addToSegment('a1', 28, 34, 'Ending');
  const html = partsDecorator(wsWith(codes), answer, { open: ['plural'], sentences: false })(answer.text);
  assert.match(html, /<mark class="coded on">Two things here\.<\/mark>/);
  assert.match(html, /<mark class="coded">Three\.<\/mark>/);
  assert.doesNotMatch(html, /data-s=/, 'nothing to choose in a list');
});

test('a similar answer keeps its underlined closest sentence beside the marks', () => {
  const codes = new CodeBook();
  codes.addToSegment('a1', 15, 21, 'Plural');
  const html = partsDecorator(wsWith(codes), answer, { open: null, sentences: false, near: { start: 11, end: 27 } })(answer.text);
  assert.equal(html, 'One thing. <u class="near">Two </u><u class="near"><mark class="coded">things</mark></u><u class="near"> here.</u> Three.');
});

test('every answer list in the coding workspace uses the marked text', () => {
  const dir = new URL('../src/ui/coding/', import.meta.url);
  for (const file of fs.readdirSync(dir, { recursive: true }).filter((f) => f.endsWith('.js'))) {
    const src = fs.readFileSync(new URL(file, dir), 'utf8');
    assert.doesNotMatch(src, /shownHtml\((ws\.)?project, (ws\.answers\[i\]|ws\.answer\(|answer\)|a\))/, `${file} shows an answer without its marks`);
  }
});

// 28 Dec 2026: the numbers after coded parts were counted as letters of the
// answer, so the third part chosen in an answer was kept too far on.
test('the numbers after coded parts are not read as words of the answer', async () => {
  const { codingScreen, settle } = await import('./lib/screen.js');
  const { answerWords } = await import('../src/ui/selectionBar.js');
  const { $, ws, project } = await codingScreen({ method: { id: 'ta', kind: 'reflexive' }, answers: [{ text: `Det tok tid. Vi lærte mye. ${'Møtene var lange og vi snakket om alt mulig hele dagen. '.repeat(12)}` }], step: 'Coding' });
  const { id, text } = ws.answer(0);
  project.codeSegment(id, 0, 12, 'tid');
  project.codeSegment(id, 13, 26, 'læring');
  ws.changed();
  await settle();
  const shown = $('.quote').cloneNode(true);
  assert.equal(shown.querySelectorAll('.partNo').length, 2);
  assert.equal(answerWords(shown).trim(), text.trim());
});
