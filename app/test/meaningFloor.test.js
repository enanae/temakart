// Round 16 cause B2: the least typical answers and the outliers never open
// on answers that say almost nothing ("Hmm, nei, tror ikke det"): such an
// answer is far from the rest only because it carries little meaning.
import test from 'node:test';
import assert from 'node:assert/strict';
import { meaningWordCount, saysEnough } from '../src/core/wordCounts.js';
import { unusualUnits } from '../src/core/unusual.js';

test('fillers and stop words do not count as meaning', () => {
  assert.equal(meaningWordCount('Hmm, nei, tror ikke det'), 1);
  assert.equal(saysEnough('Nei, egentlig ikke så mye, nei.'), false);
  assert.equal(saysEnough('Gruppa jobbet godt sammen om rapporten'), true);
});

test('an outlier that says almost nothing is not listed', () => {
  const units = [
    { text: 'Hmm, nei, tror ikke det egentlig nei altså', personId: 'p1' },
    { text: 'Gruppa jobbet godt sammen om rapporten hele semesteret', personId: 'p2' },
    { text: 'Veilederen ga nyttige tilbakemeldinger på utkastene våre', personId: 'p3' },
  ];
  const neighbours = [[[1, 0.01]], [[2, 0.02]], [[1, 0.9]]];
  const listed = unusualUnits(units, neighbours).map((c) => c.i);
  assert.ok(!listed.includes(0));
});
