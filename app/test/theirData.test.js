// Design round A3 (9 Dec 2026): the method page helps a student choose a
// procedure without naming one. The file is said once ("Your file: …");
// each procedure says what data its source was written for ("Written for: …"), in
// one form, with a source, and no thresholds or judging words (seven
// method experts: a threshold or a verdict turns a fact into advice).
import test from 'node:test';
import assert from 'node:assert/strict';
import { FAMILIES, methodById } from '../src/core/methods.js';
import { theirData, KINDS_WITH_DATA } from '../src/core/typicalData.js';
import { yourFileLine } from '../src/ui/methodScreen.js';

const offered = FAMILIES.flatMap((f) => f.approaches.flatMap((a) => methodById(a.method).kinds
  .filter((k) => !a.kind || a.kind === k.id).map((k) => `${a.method}/${k.id}`)));

test('every procedure on the method page has a "Written for" line, and no line is left over', () => {
  assert.deepEqual([...new Set(offered)].sort(), [...KINDS_WITH_DATA].sort());
});

test('every line has one form: Written for, the material, the source with a year', () => {
  for (const key of KINDS_WITH_DATA) {
    const [method, kind] = key.split('/');
    const line = theirData(method, kind);
    assert.match(line, /^Written for: [a-z“].+ \([^()]*\d{4}[^()]*\)\.$/, key);
    assert.ok(line.split(' (')[0].split(/\s+/).length <= 18, `${key} is short`);
  }
});

test('no line judges the data or names a threshold', () => {
  const judging = /\b(thin|rich|ideal|suitable|suited|unsuitable|short|long|better|best|should|must|at least|minimum|\d+ (words|answers|people))\b/i;
  for (const key of KINDS_WITH_DATA) assert.doesNotMatch(theirData(...key.split('/')), judging, key);
});

test('the file is said once, with its own counts', () => {
  const shape = { answers: 1195, students: 200, medianWords: 25, questions: [1, 2, 3, 4, 5, 6].map((question) => ({ question })) };
  assert.equal(yourFileLine(shape), 'Your file: 1,195 answers from 200 students to 6 questions, median 25 words.');
  assert.equal(yourFileLine(null), '');
});

// Part 2: the picked procedure's product and the opening of its methods
// section, from this file's counts, before it is chosen.
test('the preview names the product and opens the methods section with the file’s counts', async () => {
  const { previewOf, presetState } = await import('../src/ui/methodScreen.js');
  const shape = { answers: 1195, students: 200, medianWords: 23, questions: [1, 2, 3, 4, 5, 6].map((question) => ({ question })) };
  for (const key of KINDS_WITH_DATA) {
    const preview = previewOf(presetState(...key.split('/')), shape);
    assert.ok(preview.product, key);
    assert.match(preview.sentences[0], /^The analysis follows /, key);
    assert.ok(preview.sentences.some((s) => s.includes('1,195 free-text answers from 200 students')), key);
    assert.ok(preview.sentences.every((s) => !s.startsWith('[') && !/audit trail|I coded/.test(s)), `${key}: only the method and the material`);
  }
  assert.equal(previewOf(presetState('qca', 'eloKyngas'), null), null, 'no file, no preview');
});
