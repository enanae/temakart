// The reading map after a dot is picked (28 Dec 2026): colour says how
// similar the others really are, in three steps, and the panel lists them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEGREES, degreeOf, scaleOf } from '../src/core/closeness.js';
import { mostSimilar } from '../src/core/neighbours.js';
import { SimilarTo, similarListHtml, tipPlace } from '../src/map/similarOnMap.js';
import { honestLine } from '../src/map/readingMap.js';

const scale = scaleOf('paraphrase-multilingual-MiniLM-L12-v2');

test('three steps of similarity, and none under the lowest', () => {
  assert.deepEqual([0.9, 0.7, 0.6, 0.59].map((s) => degreeOf(s, scale)), [DEGREES.VERY, DEGREES.SIMILAR, DEGREES.LOOSE, null]);
  assert.equal(degreeOf(0.55, scaleOf('nb-sbert-v2-base')), DEGREES.LOOSE, 'the Norwegian model has its own limits');
});

test('the others are ranked by similarity, without those that do not count', () => {
  const vectors = [[1, 0], [0.6, 0.8], [0.8, 0.6], [1, 0]];
  assert.deepEqual(mostSimilar(0, 4, (j) => vectors[j], (j) => j !== 3).map(([j]) => j), [2, 1]);
});

test('a dot that is only near gets no word; the steps are those that occur', () => {
  const similar = new SimilarTo(0, [[4, 0.88], [2, 0.65], [1, 0.3]], scale);
  assert.equal(similar.wordFor(4), 'Very similar');
  assert.equal(similar.wordFor(2), 'Loosely similar');
  assert.equal(similar.wordFor(1), null);
  assert.deepEqual(similar.steps.map((step) => step.word), ['Very similar', 'Loosely similar']);
});

test('a long answer in which one sentence matches counts as similar, not loosely', () => {
  const similar = new SimilarTo(0, [[4, 0.72], [2, 0.65], [1, 0.62], [3, 0.3]], scale, (i) => i !== 2);
  assert.deepEqual(similar.list.map(({ index, step }) => [index, step.word]), [[4, 'Similar'], [1, 'Similar'], [2, 'Loosely similar']]);
});

test('every step keeps its heading and count, also when its answers are not listed yet', () => {
  const ranked = [...Array.from({ length: 12 }, (_, i) => [i + 1, 0.75]), [20, 0.65]];
  const source = { sets: false, codeable: () => false, textHtml: (i) => `answer ${i}`, meta: () => '' };
  const html = similarListHtml({}, source, new SimilarTo(0, ranked, scale), 10);
  assert.equal(html.match(/<li /g).length, 10);
  assert.match(html, /Similar <span class="n">10 of 12<\/span>/);
  assert.match(html, /Loosely similar <span class="n">1<\/span>/);
  assert.match(html, /Show 3 more[\s\S]*Loosely similar/, 'more of the similar ones is offered under them');
});

test('the words of a dot lie away from the picked one and inside the map', () => {
  const box = { width: 500, height: 400 };
  const tip = { width: 200, height: 80 };
  const picked = { x: 250, y: 200 };
  assert.ok(tipPlace({ x: 260, y: 210 }, picked, tip, box).left > 260);
  assert.ok(tipPlace({ x: 240, y: 190 }, picked, tip, box).left + tip.width < 240);
  const { left, top } = tipPlace({ x: 495, y: 395 }, picked, tip, box);
  assert.ok(left + tip.width <= 500 && top + tip.height <= 400);
});

test('the line under the map counts dots, not percentages', () => {
  assert.equal(honestLine('answer', 0.27), 'Near is only a hint: of a dot’s 10 nearest dots, about 3 are similar answers. Press a dot to see which.');
  assert.match(honestLine('answer', 0.12), /about 1 is a similar answer\./);
  assert.match(honestLine('answer', 0.01), /almost none are similar answers\./);
  assert.match(honestLine('answer', 0.27, true), /Press a dot, then Show similar answers, to see which\.$/);
  assert.match(honestLine('answer', null), /^Near is only a hint\. /);
});
