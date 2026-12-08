// Round 16 (design round 60, side by side, no score): the coding file says
// which category each code is grouped into; the partner's categories sit
// beside one's own, read-only, each beside the one sharing most codes; each
// difference gets one record, counted in the methods draft. The codebook
// file for a second coder keeps its codes ungrouped, so their grouping
// stays their own.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { answerFingerprints } from '../src/core/fingerprint.js';
import { codingFileSheets, readCodingFile, bringInPartner, sideBySide, recordGrouping, groupingKey, GROUPING, teamWork } from '../src/core/coders.js';
import { codebookFileSheets } from '../src/core/codebookFile.js';
import { methodDraft } from '../src/core/methodDraft.js';
import { readSheets, writeSheets } from '../src/file/workbook.js';

const METHOD = { id: 'ta', kind: 'reflexive', called: 'themes', label: 'Thematic analysis' };
const answers = [{ id: 'a1', text: 'Vi jobbet sammen' }, { id: 'a2', text: 'Det tok tid' }, { id: 'a3', text: 'Nye ord' }];

function coded(groups) {
  const project = new Project({ method: METHOD });
  project.codeAnswer('a1', 'teamwork');
  project.codeAnswer('a2', 'time');
  project.codeAnswer('a3', 'new words');
  for (const [name, codes] of groups) {
    const category = project.categories.create(name);
    for (const code of codes) project.categories.move(code, category.id);
  }
  return project;
}

async function partnerFile(project) {
  const fingerprints = await answerFingerprints(answers);
  return readCodingFile(readSheets(writeSheets(codingFileSheets(project, { fingerprints, coder: 'Hilde' })).buffer));
}

test('the coding file carries each code’s category; the second coder’s codebook file does not', async () => {
  const theirs = coded([['Working together', ['teamwork', 'time']]]);
  const file = await partnerFile(theirs);
  assert.equal(file.book.rows.find((r) => r.name === 'teamwork').category, 'Working together');
  const book = codebookFileSheets(theirs, { fingerprint: 'x', answers }).find((s) => s.name === 'Codebook');
  assert.ok(!book.rows[0].includes('Category'), 'a second coder starts from codes, not from my themes');
});

test('the partner’s themes sit beside mine, each beside the one sharing most codes', async () => {
  const theirs = coded([['Working together', ['teamwork', 'time']], ['Language', ['new words']]]);
  const mine = coded([['Cooperation', ['teamwork']], ['Words of the field', ['new words']], ['Pace', ['time']]]);
  bringInPartner(mine, await partnerFile(theirs), 'coding-Hilde.xlsx');
  const rows = sideBySide(mine);
  assert.deepEqual(rows.map((r) => [r.mine?.name ?? null, r.theirs?.name ?? null, r.same]), [
    ['Cooperation', 'Working together', false],
    ['Words of the field', 'Language', true],
    ['Pace', null, false],
  ]);
  assert.deepEqual(rows[0].shared, ['teamwork']);
});

test('one record per difference, in the audit trail and counted in the methods draft, without a score', async () => {
  const theirs = coded([['Working together', ['teamwork', 'time']]]);
  const mine = coded([['Cooperation', ['teamwork']]]);
  bringInPartner(mine, await partnerFile(theirs), 'coding-Hilde.xlsx');
  const [row] = sideBySide(mine);
  recordGrouping(mine, row, { choice: GROUPING.CHANGED, reason: 'time is part of working together' });
  assert.equal(mine.coders.groupings[groupingKey(row)].choice, 'changed');
  assert.match(mine.history.newestFirst()[0].text, /^Side by side, themes: changed after discussion\. I had “Cooperation”/);
  assert.equal(teamWork(mine).grouping.changed, 1);
  const saved = new Project(JSON.parse(JSON.stringify(mine.toJSON())));
  assert.equal(Object.keys(saved.coders.groupings).length, 1, 'kept in the saved project');
  const text = methodDraft(mine, { answers: 3, students: 3, modelId: null, groupNames: [], toolOn: () => false, version: 'x' }).map((s) => s.text).join(' ');
  assert.match(text, /We laid our themes side by side, without an agreement score\. Of the 1 difference in how we grouped the codes that we discussed, 1 changed after discussion/);
  assert.doesNotMatch(text, /kappa|alpha/i);
});
