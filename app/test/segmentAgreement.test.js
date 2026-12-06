// Design round 7: two coders' agreement on coded segments (MAXQDA's
// segment level, Krippendorff's alpha on the text).
import test from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { overlapShare, matchSegments, binaryAlpha, alphaByCharacter, segmentAgreement } from '../src/core/segmentAgreement.js';
import { bringInPartner, disagreements, settle, segmentAgreementOf, setOverlap, partsOfAnswer } from '../src/core/coders.js';

test('overlap is the shared text over the text from outer edge to outer edge', () => {
  assert.equal(overlapShare({ from: 0, to: 10 }, { from: 0, to: 10 }), 1);
  assert.equal(overlapShare({ from: 0, to: 10 }, { from: 5, to: 15 }), 5 / 15);
  assert.equal(overlapShare({ from: 0, to: 10 }, { from: 10, to: 20 }), 0);
});

test('segments pair once each, best overlap first, at or above the rule', () => {
  const mine = [{ from: 0, to: 100, code: 'A' }, { from: 200, to: 260, code: 'A' }];
  const theirs = [{ from: 0, to: 95, code: 'A' }, { from: 220, to: 260, code: 'A' }];
  const strict = matchSegments(mine, theirs, 0.9);
  assert.equal(strict.pairs.length, 1);
  assert.equal(strict.onlyMine.length, 1);
  assert.equal(strict.onlyTheirs.length, 1);
  assert.equal(matchSegments(mine, theirs, 0.5).pairs.length, 2);
});

test('alpha from counts equals Krippendorff\'s alpha with one unit per character', () => {
  for (const tally of [[50, 3, 4, 20], [10, 0, 0, 5], [7, 2, 9, 1]]) {
    assert.ok(Math.abs(binaryAlpha(tally) - alphaByCharacter(tally)) < 1e-12, String(tally));
  }
  assert.equal(binaryAlpha([10, 0, 0, 0]), null, 'no code anywhere: alpha cannot be computed');
});

test('whole-answer codes count as a segment over the whole answer', () => {
  const mine = { a: { whole: ['A'], parts: [] } };
  const theirs = { a: { whole: [], parts: [{ from: 0, to: 40, code: 'A' }] } };
  const r = segmentAgreement(mine, theirs, ['A'], () => 40);
  assert.deepEqual([r.overall.matched, r.overall.onlyMine, r.overall.onlyTheirs], [1, 0, 0]);
  assert.equal(r.overall.alpha, null, 'every character coded by both: no variation');
});

const partnerFile = {
  coder: 'KH', fingerprint: 'f',
  coding: { a: ['Time'], b: ['Money'], c: [] },
  segments: { a: [{ from: 0, to: 20, code: 'Time' }], b: [{ from: 30, to: 60, code: 'Money' }] },
  whole: {},
  book: null,
};

function coded() {
  const project = new Project({ readAnswers: ['c'] });
  project.codeSegment('a', 0, 19, 'Time');
  project.codeSegment('b', 0, 25, 'Money');
  return project;
}
const lengthOf = () => 60;

test('the walk lists an answer whose parts differ, though both gave the code', () => {
  const project = coded();
  bringInPartner(project, partnerFile, 'kh.xlsx');
  const rows = disagreements(project, null, lengthOf);
  assert.deepEqual(rows.map((r) => [r.id, r.parts]), [['b', ['Money']]]);
  assert.deepEqual(disagreements(project), [], 'without text lengths, codes only, as before');
  const where = partsOfAnswer(project, 'b', 60);
  assert.deepEqual(where.theirs, [{ from: 30, to: 60, code: 'Money' }]);
});

test('agreement on segments: matched pairs, the rule, and the audit trail', () => {
  const project = coded();
  bringInPartner(project, partnerFile, 'kh.xlsx');
  const r = segmentAgreementOf(project, lengthOf);
  assert.equal(r.answers, 3);
  assert.deepEqual(r.codes.map((c) => [c.code, c.matched, c.onlyMine, c.onlyTheirs]), [['Time', 1, 0, 0], ['Money', 0, 1, 1]]);
  assert.equal(r.overall.agreement, 1 / 3);
  setOverlap(project, 0.5);
  assert.match(project.history.newestFirst()[0].text, /at least 50%/);
  const again = Project.fromJSON(JSON.parse(JSON.stringify(project)));
  assert.equal(again.coders.overlap, 0.5);
});

test('Take theirs puts their codes on their words; Keep mine puts yours back', () => {
  const project = coded();
  bringInPartner(project, partnerFile, 'kh.xlsx');
  const [row] = disagreements(project, null, lengthOf);
  settle(project, row, { choice: 'theirs', who: 'x' });
  assert.deepEqual(project.codes.segmentsOf('b').map((s) => [s.from, s.to, s.codes]), [[30, 60, ['Money']]]);
  settle(project, row, { choice: 'mine', who: 'x' });
  assert.deepEqual(project.codes.segmentsOf('b').map((s) => [s.from, s.to, s.codes]), [[0, 25, ['Money']]]);
  assert.deepEqual(project.codes.wholeCodesOf('b'), []);
});

test('a partner file imported before round 7 asks to be imported again', () => {
  const project = coded();
  bringInPartner(project, partnerFile, 'kh.xlsx');
  delete project.coders.partner.parts;
  assert.deepEqual(segmentAgreementOf(project, lengthOf), { again: true });
});

test('no segments anywhere: no segment table', () => {
  const project = new Project({ codes: { a: ['Time'] } });
  bringInPartner(project, { coder: '', coding: { a: ['Time'] }, segments: {}, whole: { a: ['Time'] }, book: null }, 'x.xlsx');
  assert.equal(segmentAgreementOf(project, lengthOf), null);
});
