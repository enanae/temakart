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
