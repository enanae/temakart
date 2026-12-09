// Two-week plan, story B3: the exchange file carries judgements with their
// authors, and Nelson's named patterns; restoring your own file brings them
// back; a second coder's placements show beside yours.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { answerFingerprints } from '../src/core/fingerprint.js';
import { codingFileSheets, readCodingFile, bringInPartner, restoreOwnCoding } from '../src/core/coders.js';
import { partnerPlacement } from '../src/core/teamFile.js';
import { readSheets, writeSheets } from '../src/file/workbook.js';

const ANSWERS = ['a1', 'a2', 'a3'].map((id, k) => ({ id, personId: `s${k + 1}`, text: `Answer ${id}` }));

async function roundTrip(project, coder) {
  const fingerprints = await answerFingerprints(ANSWERS);
  return readCodingFile(readSheets(writeSheets(codingFileSheets(project, { fingerprints, coder })).buffer));
}

function akerlind() {
  const project = new Project({ method: { id: 'phen', kind: 'akerlind' } });
  for (const a of ANSWERS) project.codeAnswer(a.id, 'Winning');
  const level = project.categories.create('Arguing as winning');
  project.categories.move('Winning', level.id);
  project.placeAccount('s1', level, 'Student 1');
  project.placeAccount('s2', level, 'Student 2');
  return { project, level };
}

test('the coding file carries placements by name, with who placed them, and patterns with their answers', async () => {
  const { project } = akerlind();
  project.computerTools.patterns = [{ id: 'p1', name: 'Working across fields', k: 0, runAt: 1, answerIds: ['a1', 'a3'], checked: {} }];
  const file = await roundTrip(project, 'Hilde');
  const placed = file.judgements.filter((j) => j.role === 'primary');
  assert.deepEqual(placed.map((j) => [j.unit.student, j.label.name, j.by]), [['s1', 'Arguing as winning', 'Hilde'], ['s2', 'Arguing as winning', 'Hilde']]);
  assert.deepEqual(file.patterns, [{ name: 'Working across fields', answerIds: ['a1', 'a3'] }]);
});

test('framework summaries travel de-identified, and come back when you restore your own file', async () => {
  const project = new Project({ method: { id: 'fw', kind: 'gale' } });
  project.codeAnswer('a1', 'Trust');
  project.chartSummary('s1', 'Trust', 'Trusts the group', 'student 1');
  const file = await roundTrip(project, 'Me');
  const summary = file.judgements.find((j) => j.role === 'summary');
  assert.equal(summary.value, 'Trusts the group');
  assert.equal(summary.by, 'Me');
  const fresh = new Project({ method: { id: 'fw', kind: 'gale' } });
  const result = restoreOwnCoding(fresh, file, 'mine.xlsx', () => null);
  assert.equal(result.judged, 1);
  assert.equal(fresh.matrix.summary('s1', 'Trust'), 'Trusts the group');
});

test('restoring your own file keeps categories and placements', async () => {
  const { project } = akerlind();
  const file = await roundTrip(project, 'Me');
  const fresh = new Project({ method: { id: 'phen', kind: 'akerlind' } });
  restoreOwnCoding(fresh, file, 'mine.xlsx', () => null);
  const level = fresh.categories.categories.find((c) => c.name === 'Arguing as winning');
  assert.ok(level, 'the category came back');
  assert.deepEqual(level.codes, ['Winning']);
  assert.equal(fresh.placementOf('s1'), level.id);
});

test('a second coder’s placements show beside yours, by name, with no score', async () => {
  const { project: theirs, level: theirLevel } = akerlind();
  const other = theirs.categories.create('Seeing the other side');
  theirs.placeAccount('s2', other, 'Student 2');
  const file = await roundTrip(theirs, 'Hilde');
  const { project: mine } = akerlind();
  bringInPartner(mine, file, 'hilde.xlsx');
  assert.equal(partnerPlacement(mine.coders.partner, 's1'), theirLevel.name);
  assert.equal(partnerPlacement(mine.coders.partner, 's2'), 'Seeing the other side');
  assert.equal(partnerPlacement(mine.coders.partner, 's3'), null);
  assert.equal(mine.coders.partner.patterns.length, 0);
});

// Backlog 5.4 and 5.5.
test('memos travel in the coding file with their author and come back with their dates', async () => {
  const { project, level } = akerlind();
  project.writeMemo({ kind: 'category', ref: level.id }, 'Winning is about status', 'the category');
  project.writeMemo({ kind: 'code', ref: 'Winning' }, 'Close to arguing', 'the code');
  const file = await roundTrip(project, 'Hilde');
  assert.deepEqual(file.memos.map((m) => [m.about.kind, m.about.name, m.by]), [['category', 'Arguing as winning', 'Hilde'], ['code', 'Winning', 'Hilde']]);
  const fresh = new Project({ method: { id: 'phen', kind: 'akerlind' } });
  const result = restoreOwnCoding(fresh, file, 'mine.xlsx', () => null);
  assert.equal(result.memos, 2);
  const back = fresh.categories.categories.find((c) => c.name === 'Arguing as winning');
  assert.equal(fresh.memos.about('category', back.id)[0].text, 'Winning is about status');
  assert.equal(fresh.memos.memos[0].by, undefined, 'your own memos come back as yours');
  assert.equal(fresh.memos.memos[0].at, project.memos.memos[0].at);
  assert.equal(restoreOwnCoding(fresh, file, 'mine.xlsx', () => null).memos, 0, 'not twice');
});

test('a partner’s memos join yours with their name', async () => {
  const { project: theirs } = akerlind();
  theirs.writeMemo({ kind: 'code', ref: 'Winning' }, 'I read winning as status', 'the code');
  const file = await roundTrip(theirs, 'Hilde');
  const { project: mine } = akerlind();
  bringInPartner(mine, file, 'hilde.xlsx');
  const memo = mine.memos.about('code', 'Winning')[0];
  assert.equal(memo.by, 'Hilde');
  const { byLine } = await import('../src/core/memos.js');
  assert.equal(byLine(memo), ' · by Hilde');
});

test('named patterns from your own file come back, to be carried to the next run', async () => {
  const { project } = akerlind();
  project.computerTools.patterns = [{ id: 'p1', name: 'Working across fields', k: 0, runAt: 1, answerIds: ['a1', 'a3'], checked: {} }];
  const file = await roundTrip(project, 'Me');
  const fresh = new Project({ method: { id: 'gt', kind: 'computational' } });
  assert.equal(restoreOwnCoding(fresh, file, 'mine.xlsx', () => null).patterns, 1);
  const [p] = fresh.computerTools.patterns;
  assert.deepEqual([p.name, p.answerIds, p.runAt], ['Working across fields', ['a1', 'a3'], null]);
  const { carryPatterns } = await import('../src/core/patterns.js');
  const { carried } = carryPatterns({ patterns: fresh.computerTools.patterns, history: fresh.history }, { at: 5 }, [{ k: 2, shownNumber: 3, answerIds: ['a1', 'a3', 'a2'] }]);
  assert.equal(carried[0].pattern.k, 2);
});

// Backlog 3.2.
test('the agreement check compares relevance marks: set aside by one coder is a difference to settle', async () => {
  const { disagreements, settle, relevanceAgreement, scoresLine, CHOICES } = await import('../src/core/coders.js');
  const { wholeUnit, relevanceOf, UNIT_ROLES, REASONS } = await import('../src/core/meaningUnits.js');
  const make = () => {
    const p = new Project({ method: { id: 'qca', kind: 'graneheim' } });
    p.codeAnswer('a1', 'Trust');
    p.readAnswers.add('a2');
    p.readAnswers.add('a3');
    return p;
  };
  const theirs = make();
  theirs.markUnit(wholeUnit('a2'), UNIT_ROLES.NOT_RELEVANT, REASONS.NON_ANSWER, 'student 2');
  theirs.markUnit(wholeUnit('a3'), UNIT_ROLES.NOT_RELEVANT, REASONS.OFF_TOPIC, 'student 3');
  const file = await roundTrip(theirs, 'Hilde');
  const mine = make();
  mine.markUnit(wholeUnit('a3'), UNIT_ROLES.NOT_RELEVANT, REASONS.OFF_TOPIC, 'student 3');
  bringInPartner(mine, file, 'hilde.xlsx');
  const rows = disagreements(mine);
  assert.deepEqual(rows.map((r) => [r.id, r.relevance.mine, r.relevance.theirs]), [['a2', null, REASONS.NON_ANSWER]]);
  assert.deepEqual(relevanceAgreement(mine), { both: 1, onlyMine: 0, onlyTheirs: 1 });
  assert.match(scoresLine(mine), /set aside as not relevant: 1 by both, 0 by me only, 1 by the partner only/);
  settle(mine, rows[0], { choice: CHOICES.THEIRS, who: 'student 2' });
  assert.equal(relevanceOf(mine.judgements, wholeUnit('a2')).value, REASONS.NON_ANSWER);
});

test('restoring your own file brings condensed text and relevance marks back', async () => {
  const { wholeUnit, relevanceOf, condensedOf, UNIT_ROLES, REASONS } = await import('../src/core/meaningUnits.js');
  const p = new Project({ method: { id: 'qca', kind: 'graneheim' } });
  p.codeAnswer('a1', 'Trust');
  p.readAnswers.add('a2');
  p.markUnit(wholeUnit('a2'), UNIT_ROLES.NOT_RELEVANT, REASONS.NON_ANSWER, 'student 2');
  p.condenseUnit(wholeUnit('a1'), 'Trusts the group', 'student 1');
  const file = await roundTrip(p, 'Me');
  const fresh = new Project({ method: { id: 'qca', kind: 'graneheim' } });
  restoreOwnCoding(fresh, file, 'mine.xlsx', () => null);
  assert.equal(relevanceOf(fresh.judgements, wholeUnit('a2')).role, UNIT_ROLES.NOT_RELEVANT);
  assert.equal(condensedOf(fresh.judgements, wholeUnit('a1')), 'Trusts the group');
});
