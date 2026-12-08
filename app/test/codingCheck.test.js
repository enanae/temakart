// Design round 43: checking coding on a sample. The sample is the first
// answers of the coding step's fixed random order; Cohen's kappa sits
// beside Krippendorff's alpha; you can recode the sample yourself.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { cohenKappa, pooledKappa, codeAgreement } from '../src/core/agreement.js';
import { reliabilitySample, defaultSampleSize, setSample, sampleProgress, recodeSample, undoRecode, compareWithFirstCoding, agreementOf, disagreements, settle, CHOICES, codingFileSheets, bringInPartner, scoresLine } from '../src/core/coders.js';
import { codebookFileSheets, readCodebook } from '../src/core/codebookFile.js';
import { readSheets, writeSheets } from '../src/file/workbook.js';

const round = (x) => Math.round(x * 1000) / 1000;
const ids = Array.from({ length: 120 }, (_, i) => `A${i + 1}`);

test('Cohen’s kappa: the textbook two-by-two example gives 0.4', () => {
  // 50 units: 20 both yes, 5 only A, 10 only B, 15 both no. Observed 0.70,
  // expected 0.5 * 0.6 + 0.5 * 0.4 = 0.50, kappa (0.70 - 0.50) / 0.50.
  const pairs = [
    ...Array(20).fill([true, true]), ...Array(5).fill([true, false]),
    ...Array(10).fill([false, true]), ...Array(15).fill([false, false]),
  ];
  const k = cohenKappa(pairs);
  assert.equal(round(k.kappa), 0.4);
  assert.equal(round(k.observed), 0.7);
  assert.equal(cohenKappa([[true, true], [true, true]]).kappa, null, 'no variation: kappa cannot be computed');
});

test('pooled kappa averages observed and expected agreement over the codes', () => {
  const a = { observed: 0.9, expected: 0.5 };
  const b = { observed: 0.8, expected: 0.6 };
  assert.equal(round(pooledKappa([a, b])), round((0.85 - 0.55) / 0.45));
});

test('codeAgreement gives kappa and agreement per code, and keeps to the sample', () => {
  const mine = { A1: ['x'], A2: [], A3: ['x'], A4: ['y'] };
  const theirs = { A1: ['x'], A2: ['x'], A3: ['x'], A4: [] };
  const all = codeAgreement(mine, theirs, ['x', 'y']);
  assert.equal(all.answers, 4);
  assert.equal(all.codes[0].agreement, 0.75);
  assert.ok(all.kappa !== undefined);
  const some = codeAgreement(mine, theirs, ['x', 'y'], new Set(['A1', 'A3']));
  assert.equal(some.answers, 2);
});

test('the sample is the start of the random order, whatever order the file lists the answers in', () => {
  const sample = reliabilitySample(ids, 12);
  assert.equal(sample.length, 12);
  assert.deepEqual(reliabilitySample([...ids].reverse(), 12), sample, 'the same for a partner whose file lists the answers differently');
  assert.notDeepEqual(sample, ids.slice(0, 12), 'not the first answers in the file');
  assert.equal(defaultSampleSize(120), 50, 'at least 50 (Neuendorf 2017)');
  assert.equal(defaultSampleSize(800), 80, 'at least 10 %');
  assert.equal(defaultSampleSize(30), 30, 'never more than there are');
});

test('the sample size travels with the codebook file, and the coding file lists the sample', () => {
  const project = new Project({ codes: { A1: ['x'] } });
  setSample(project, ids, 15);
  assert.equal(project.coders.sample.ids.length, 15);
  assert.match(project.history.entries.at(-1).text, /^Reliability sample: the first 15 of 120 answers \(13 %\)/);
  const sheets = readSheets(writeSheets(codebookFileSheets(project, { fingerprint: 'f', answers: [] })));
  assert.equal(readCodebook(sheets).about.sampleSize, 15);
  const fingerprints = { file: 'f', byAnswer: Object.fromEntries(ids.map((id) => [id, `p${id}`])) };
  const about = codingFileSheets(project, { fingerprints }).at(-1).rows;
  const line = about.find(([k]) => k === 'Reliability sample')[1];
  assert.match(line, /^15 answers, the first in temakart’s fixed random order: /);
  assert.ok(project.coders.sample.ids.every((id) => line.includes(id)));
  const again = Project.fromJSON(JSON.parse(JSON.stringify(project.toJSON())));
  assert.deepEqual(again.coders.sample, project.coders.sample, 'kept when the project is saved');
});

test('agreement and differences keep to the sample once one is set', () => {
  const project = new Project();
  setSample(project, ids, 10);
  const [inside] = project.coders.sample.ids;
  const outside = ids.find((id) => !project.coders.sample.ids.includes(id));
  project.codeAnswer(inside, 'x');
  project.codeAnswer(outside, 'x');
  bringInPartner(project, { coder: 'Kari', coding: { [inside]: [], [outside]: [] }, fingerprint: '', book: null }, 'kari.xlsx');
  assert.equal(agreementOf(project).answers, 1);
  assert.deepEqual(disagreements(project).map((r) => r.id), [inside]);
  assert.match(scoresLine(project), /^Intercoder agreement on 1 answer, all codes: 0 % agreement, Cohen’s kappa/);
  assert.ok(project.history.entries.some((e) => /Intercoder agreement on 1 answer/.test(e.text)), 'scores in the audit trail');
});

test('recode the sample yourself: first coding kept, sample cleared, then compared as a partner', () => {
  const project = new Project();
  setSample(project, ids, 3);
  const [a, b, c] = project.coders.sample.ids;
  const outside = ids.find((id) => !project.coders.sample.ids.includes(id));
  project.codeAnswer(a, 'x');
  project.codeSegment(b, 0, 5, 'y');
  project.readAnswers.add(c);
  project.codeAnswer(outside, 'x');
  assert.deepEqual(sampleProgress(project), { done: 3, size: 3 });
  recodeSample(project);
  assert.deepEqual([a, b, c].map((id) => project.codes.codesOf(id).length), [0, 0, 0]);
  assert.equal(project.readAnswers.has(c), false);
  assert.deepEqual(project.codes.codesOf(outside), ['x'], 'answers outside the sample are left alone');
  assert.deepEqual(sampleProgress(project), { done: 0, size: 3 });
  // Put it back.
  undoRecode(project);
  assert.deepEqual(project.codes.codesOf(a), ['x']);
  assert.equal(project.codes.segmentsOf(b)[0].from, 0);
  assert.equal(project.readAnswers.has(c), true);
  // Recode and compare.
  recodeSample(project);
  project.codeAnswer(a, 'x');
  project.codeAnswer(b, 'x');
  project.readAnswers.add(c);
  compareWithFirstCoding(project);
  const partner = project.coders.partner;
  assert.equal(partner.self, true);
  assert.match(partner.name, /^Your first coding \(/);
  assert.equal(project.coders.recode, null);
  assert.equal(agreementOf(project).answers, 3);
  const rows = disagreements(project);
  assert.deepEqual(rows.map((r) => r.id), [b]);
  settle(project, rows[0], { choice: CHOICES.THEIRS, who: 'an answer' });
  assert.deepEqual(project.codes.codesOf(b), ['y'], 'the first coding is back on that answer');
  assert.match(project.history.entries.at(-1).text, /^Intracoder check, an answer: went back to my first coding/);
});
