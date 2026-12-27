import { test } from 'node:test';
import assert from 'node:assert/strict';
import { splitParagraphs, buildParagraphUnits } from '../src/core/units.js';
import { nearestOf, findAllNeighbours } from '../src/core/neighbours.js';
import { SharedWords } from '../src/core/sharedWords.js';
import { localLayout } from '../src/core/localLayout.js';
import { unusualUnits } from '../src/core/unusual.js';
import { closenessLabel, scaleOf } from '../src/core/closeness.js';

const unitVector = (deg) => [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)];

test('a paragraph ends at a blank line, and a short answer stays whole', () => {
  assert.deepEqual(splitParagraphs('One.\n\n  Two.\nStill two.'), ['One.', 'Two.\nStill two.']);
  assert.deepEqual(splitParagraphs('Only one.'), ['Only one.']);
});

test('units keep the answer id when an answer has one paragraph', () => {
  const answers = [
    { answerId: 'R2', personId: 'A', question: '1', text: 'Short.', background: {} },
    { answerId: 'R3', personId: 'A', question: '2', text: 'First.\n\nSecond.', background: {} },
  ];
  assert.deepEqual(buildParagraphUnits(answers).map((u) => u.id), ['R2', 'R3-P1', 'R3-P2']);
});

test('nearest neighbours skip the same person and come best first', () => {
  const vectors = [unitVector(0), unitVector(5), unitVector(10), unitVector(90)];
  const owners = ['A', 'A', 'B', 'C'];
  const near = nearestOf(0, vectors, owners, 2);
  assert.deepEqual(near.map(([j]) => j), [2, 3]);
  assert.ok(near[0][1] > near[1][1]);
});

test('all neighbours are found for every unit', async () => {
  const vectors = [unitVector(0), unitVector(10), unitVector(20)];
  const all = await findAllNeighbours(vectors, ['A', 'B', 'C'], 1);
  assert.deepEqual(all.map((n) => n[0][0]), [1, 0, 1]);
});

test('shared words leave out little words and very common words', () => {
  const texts = ['Vi snakket om fagbegreper og samarbeid', 'Fagbegreper var vanskelige og samarbeid også',
    ...Array.from({ length: 30 }, (_, i) => `samarbeid tekst nummer ${i}`)];
  const shared = new SharedWords(texts);
  assert.deepEqual(shared.between(0, 1), ['fagbegreper']);
});

test('local layout keeps the true distance from the middle', () => {
  const layout = localLayout([unitVector(0), unitVector(30), unitVector(-60)]);
  assert.equal(layout.length, 2);
  assert.ok(Math.abs(layout[0].distance - (1 - Math.cos(Math.PI / 6))) < 1e-9);
  assert.ok(layout[1].distance > layout[0].distance);
});

// Design round "Short answers and non-answers" (9 Dec): a short answer is
// as much an answer as a long one ("Uenighet"); only the person sets
// non-answers aside, and that happens where the list is shown.
test('unusual answers are the loneliest, short ones included', () => {
  const units = Array.from({ length: 30 }, (_, k) => ({ text: `svar nummer ${k} om gruppearbeid`, personId: `p${k}` }));
  units.push({ text: 'Uenighet', personId: 'short' });
  const neighbours = units.map((_, k) => [[(k + 1) % units.length, k === 30 ? 0.05 : 0.9]]);
  assert.equal(unusualUnits(units, neighbours)[0].i, 30);
});

test('closeness labels', () => {
  const multilingual = scaleOf('paraphrase-multilingual-MiniLM-L12-v2');
  assert.equal(closenessLabel(0.9, multilingual), 'Very similar');
  assert.equal(closenessLabel(0.75, multilingual), 'Similar');
  assert.equal(closenessLabel(0.65, multilingual), 'Loosely similar');
  assert.equal(closenessLabel(0.65, scaleOf('nb-sbert-v2-base')), 'Similar', 'the Norwegian model gives lower numbers for answers as similar');
});

test('an answer that repeats a sentence from another person is not unusual', () => {
  const units = [
    { personId: 'A', text: 'Det vart mykje sukking og himling med auga på møta.' },
    { personId: 'B', text: 'Eg skreiv alt sjølv. Det vart mykje sukking og himling med auga på møta!' },
    { personId: 'C', text: 'Timeplanane våre passa ikkje saman i det heile.' },
  ];
  const neighbours = [[[1, 0.3]], [[0, 0.3]], [[0, 0.1]]];
  assert.deepEqual(unusualUnits(units, neighbours).map((u) => u.i), [2]);
});
