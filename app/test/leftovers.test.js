// Plan 7, part 2: small leftovers that a later change could bring back.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wordsFor } from '../src/core/methodWords.js';
import { alphaScaleSvg, alphaRowsSvg, dataFlowSvg } from '../src/ui/coding/helpDrawings.js';
import { sourceOf } from './sourceText.js';

test('Mayring’s Second coder drawings say category, also when read aloud', () => {
  const noun = ['category', 'categories'];
  const words = wordsFor({ id: 'qca', kind: 'mayringInductive', called: 'main categories' });
  const drawings = [words(dataFlowSvg()), alphaScaleSvg(0.7, null, null, { noun }), alphaRowsSvg([{ name: 'a', alpha: 0.7 }, { name: 'b', alpha: 0.9 }], noun)];
  for (const svg of drawings) {
    assert.match(svg, /categor/);
    assert.doesNotMatch(svg, /\bcodes?\b/);
  }
});

test('Charting reminds of dialect, and shows no study programme beside the student', () => {
  const source = sourceOf('ui/coding/matrixTab.js');
  assert.match(source, /\$\{QUOTE_REMINDER\}/);
  assert.doesNotMatch(source, /groupsLine/);
});
