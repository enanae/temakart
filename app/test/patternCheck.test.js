// Design round 42 (round 14 cause 6): a pattern's name is checked on a
// blind, mixed sample, and the result says what it means.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { patternSample, patternFit, patternFitReading, PATTERN_HALF } from '../src/core/suggestionSources.js';
import { patternsOf, namePattern } from '../src/core/patterns.js';

const inside = Array.from({ length: 40 }, (_, i) => i);
const outside = Array.from({ length: 160 }, (_, i) => 40 + i);

test('the sample is half from the pattern, half from outside, mixed, the same for the same seed', () => {
  const sample = patternSample(inside, outside, 42);
  assert.equal(sample.length, 2 * PATTERN_HALF);
  assert.equal(sample.filter((x) => x.inside).length, PATTERN_HALF);
  assert.ok(sample.every((x) => x.inside === (x.index < 40)));
  assert.equal(new Set(sample.map((x) => x.index)).size, sample.length);
  assert.deepEqual(patternSample(inside, outside, 42), sample);
  // Mixed: not ten inside then ten outside.
  assert.ok(sample.slice(0, PATTERN_HALF).some((x) => !x.inside));
  // A small pattern gives what it has.
  assert.equal(patternSample([1, 2, 3], outside, 1).filter((x) => x.inside).length, 3);
});

test('the result counts fits inside and outside and says what it means', () => {
  const decided = [...Array(10)].map((_, n) => ({ inside: true, fits: n < 3 })).concat([...Array(10)].map((_, n) => ({ inside: false, fits: n < 1 })));
  const fit = patternFit(decided);
  assert.deepEqual(fit, { inside: { fits: 3, of: 10 }, outside: { fits: 1, of: 10 } });
  assert.match(patternFitReading(fit), /^Half or fewer .*rename it/);
  assert.match(patternFitReading({ inside: { fits: 8, of: 10 }, outside: { fits: 1, of: 10 } }), /^More than half .* fewer than half from outside\.$/);
  assert.match(patternFitReading({ inside: { fits: 8, of: 10 }, outside: { fits: 6, of: 10 } }), /wider than the cluster/);
  assert.equal(patternFitReading({ inside: { fits: 0, of: 0 }, outside: { fits: 0, of: 0 } }), '');
});

test('decisions are kept with the pattern, and a rename clears them', () => {
  const [p] = patternsOf([{ id: 'p1', name: 'X', k: 0, answerIds: ['a'], checked: { a: true, b: false, c: 'nonsense' } }]);
  assert.deepEqual(p.checked, { a: true, b: false });
  assert.deepEqual(patternsOf([{ id: 'p1', name: 'X', k: 0, answerIds: [] }])[0].checked, {});
  const history = { add() {} };
  const categories = { byId: () => null, categories: [] };
  const run = { at: 1 };
  const patterns = [];
  const made = namePattern({ patterns, categories, history }, { run, k: 0, name: 'Old', answerIds: ['a'] });
  made.checked.a = true;
  namePattern({ patterns, categories, history }, { run, k: 0, name: 'New', answerIds: ['a'] });
  assert.deepEqual(patterns[0].checked, {});
});

test('the methods draft says how each checked name fared, inside and outside', async () => {
  const { computerHelpLines } = await import('../src/core/methodDraft.js');
  const project = {
    history: { entries: [] }, readAnswers: new Set(),
    computerTools: { patterns: [{ name: 'Changing study', answerIds: ['a', 'b', 'c'], checked: { a: true, b: false, x: true, y: false, z: false } }] },
  };
  const lines = computerHelpLines(project, {});
  assert.ok(lines.some((l) => l.includes('“Changing study” fit 1 of 2 answers in the cluster and 1 of 3 outside')), lines.join('\n'));
});

// Ane, 8 Dec: the reveal showed as a line far above, and the answer was
// replaced at once. Guard: the decided answer stays beside the opened box,
// and only Next answer moves on.
test('a blind decision keeps the answer and opens the box beside it; Next answer moves on', async () => {
  const { readFileSync } = await import('node:fs');
  const { shownHtml, shownKey } = await import('../src/ui/coding/flagParts.js');
  const read = (f) => readFileSync(new URL(`../src/ui/coding/${f}`, import.meta.url), 'utf8');
  const src = read('flaggedTab.js') + read('patternCheckView.js');
  assert.doesNotMatch(src, /flagLast/);
  assert.match(src, /ws\.flagShown = \{ key: shownKey\(ws, open, code\), lead, html: `<div class="flagPair">\$\{answer\}\$\{box\}<\/div>`/);
  assert.match(src, /html: `<div class="flagPair">\$\{side\(/);
  // Rendered: the decided answer stays, the decisions stay where they were
  // (stillness sweep, 8 Dec), the chosen one pressed, and Next answer (J) moves on.
  const ws = { tab: 'flagged' };
  const key = shownKey(ws, 'negative', 'teamwork');
  ws.flagShown = { key, html: '<div class="flagPair">answer + box</div>', decisions: [['Fits', 'keepCode', 'Y'], ['Skip', 'flagSkip', 'J']], chosen: 'keepCode' };
  const html = shownHtml(ws, key);
  assert.match(html, /answer \+ box/);
  assert.match(html, /<button class="btn small decide on" disabled aria-pressed="true">Fits <kbd class="keyHint" aria-hidden="true">Y<\/kbd><\/button>/);
  assert.match(html, /id="flagNext" data-focus="flagNext" aria-keyshortcuts="J">Next answer <kbd class="keyHint" aria-hidden="true">J<\/kbd>/);
  assert.equal(shownHtml(ws, shownKey(ws, 'negative', 'other code')), null, 'shown only for its own list');
  for (const fn of ['patternHtml', 'suggestionHtml', 'negativeHtml']) {
    const body = src.slice(src.indexOf(`function ${fn}(`), src.indexOf(`function ${fn}(`) + 800);
    assert.match(body, /const shown = shownHtml\(ws, shownKey\(/, fn);
  }
});
