// Backlog 5.6 (9 Dec): a pattern name checked blind by a second coder on
// the same sample, and the sample's size chosen before the first decision.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { answerFingerprints } from '../src/core/fingerprint.js';
import { codingFileSheets, readCodingFile, bringInPartner } from '../src/core/coders.js';
import { patternsOf, fitInterval, freezeSample, partnerNameCheck, namePattern, SAMPLE_HALVES } from '../src/core/patterns.js';
import { methodDraft } from '../src/core/methodDraft.js';
import { readSheets, writeSheets } from '../src/file/workbook.js';

const ANSWERS = ['a1', 'a2', 'a3', 'a4'].map((id, k) => ({ id, personId: `s${k + 1}`, text: `Answer ${id}` }));

async function roundTrip(project, coder) {
  const fingerprints = await answerFingerprints(ANSWERS);
  return readCodingFile(readSheets(writeSheets(codingFileSheets(project, { fingerprints, coder })).buffer));
}

function firstCoder() {
  const project = new Project({ method: { id: 'gt', kind: 'computational' } });
  project.codeAnswer('a1', 'Working together');
  const pattern = { id: 'p1', name: 'Working across fields', k: 0, runAt: 1, answerIds: ['a1', 'a2'], checked: {} };
  freezeSample(pattern, [{ index: 0, inside: true }, { index: 2, inside: false }, { index: 1, inside: true }, { index: 3, inside: false }], (i) => ANSWERS[i].id);
  pattern.checked = { a1: true, a3: false, a2: true, a4: true };
  project.computerTools.patterns = [pattern];
  return project;
}

test('the margin on the result is the 95 % Wilson interval', () => {
  const [low, high] = fitInterval(7, 10);
  assert.equal(Math.round(low * 100), 40);
  assert.equal(Math.round(high * 100), 89);
  assert.equal(fitInterval(0, 0), null);
  const wide = fitInterval(14, 20);
  assert.ok(wide[1] - wide[0] < high - low, 'more answers, a narrower margin');
});

test('the size, the fixed sample and who named a pattern are kept', () => {
  const [kept] = patternsOf([{ id: 'p1', name: 'X', k: 0, answerIds: ['a1'], half: 15, sample: [{ id: 'a1', inside: true }, { id: 7, inside: true }], from: 'Hilde' }]);
  assert.equal(kept.half, 15);
  assert.deepEqual(kept.sample, [{ id: 'a1', inside: true }]);
  assert.equal(kept.from, 'Hilde');
  assert.equal(patternsOf([{ id: 'p1', name: 'X', k: 0, answerIds: [], half: 12 }])[0].half, undefined, 'only the offered sizes');
  assert.deepEqual(SAMPLE_HALVES, [10, 15, 20]);
});

test('a second coder gets the pattern with the same sample and none of the first coder’s decisions', async () => {
  const file = await roundTrip(firstCoder(), 'Ane');
  assert.deepEqual(file.patternChecks[0].sample.map((x) => x.id), ['a1', 'a3', 'a2', 'a4']);
  const second = new Project({ method: { id: 'gt', kind: 'computational' } });
  bringInPartner(second, file, 'ane.xlsx');
  const [taken] = second.computerTools.patterns;
  assert.equal(taken.name, 'Working across fields');
  assert.equal(taken.from, 'Ane');
  assert.deepEqual(taken.sample, file.patternChecks[0].sample);
  assert.deepEqual(taken.checked, {}, 'blind: the first coder’s decisions stay out');
  assert.deepEqual(taken.answerIds, ['a1', 'a2']);
  // bringing the same file in again adds nothing twice
  bringInPartner(second, file, 'ane.xlsx');
  assert.equal(second.computerTools.patterns.length, 1);
});

test('the first coder sees how far the two blind readings agree, in the result and the methods draft', async () => {
  const second = new Project({ method: { id: 'gt', kind: 'computational' } });
  bringInPartner(second, await roundTrip(firstCoder(), 'Ane'), 'ane.xlsx');
  second.computerTools.patterns[0].checked = { a1: true, a3: false, a2: false, a4: false };
  const back = await roundTrip(second, 'Hilde');
  const first = firstCoder();
  bringInPartner(first, back, 'hilde.xlsx');
  assert.equal(first.computerTools.patterns.length, 1, 'my own pattern is not taken in again');
  const both = partnerNameCheck(first, first.computerTools.patterns[0]);
  assert.equal(both.who, 'Hilde');
  assert.equal(both.agreed, 2);
  assert.equal(both.of, 4);
  assert.equal(typeof both.kappa, 'number');
  const draft = methodDraft(first, { answers: 4, students: 4, groupNames: [], toolOn: () => false, version: 'test' }).map((p) => p.text ?? p).join(' ');
  assert.match(draft, /Hilde checked the same answers blind and we agreed on 2 of 4/);
});

test('renaming a pattern clears its fixed sample with its decisions', () => {
  const project = firstCoder();
  const pattern = project.computerTools.patterns[0];
  namePattern({ patterns: project.computerTools.patterns, categories: project.categories, history: project.history }, { run: { at: 1 }, k: 0, name: 'Crossing fields', answerIds: pattern.answerIds });
  assert.equal(pattern.sample, undefined);
  assert.deepEqual(pattern.checked, {});
});
