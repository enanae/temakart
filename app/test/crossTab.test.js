import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { readSheets } from '../src/file/workbook.js';
import { findCrossTab, crossTabAnswers, studentCounts, describeCell, groupNames } from '../src/file/crossTab.js';
import { sheetFromGrid } from '../src/file/grid.js';

const sheet = (grid, origin) => ({ ...sheetFromGrid('Raw data', grid), origin });

// A small table in the same layout as the key user's survey file.
const grid = [
  ['Free text from a survey (title)'],
  ['Notes about the waves'],
  [],
  ['', 'advantages', 'disadvantages', 'advantages', 'disadvantages'],
  ['', 'HF', '', 'MN', ''],
  ['1.year', 'Nye perspektiver', 'Tidkrevende', 'Samarbeid', ''],
  ['', 'Bredere forståelse', '', '', ''],
  ['', '', '', 'Lære av andre', 'Uklart ansvar'],
  ['2.year', 'Mer reflektert', 'Misforståelser', '', ''],
];

const readFixture = (file) => {
  const bytes = fs.readFileSync(new URL(file, import.meta.url));
  return readSheets(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
};

test('a table made for people is recognised, with its groups, prompts and sections', () => {
  const layout = findCrossTab(sheet(grid));
  assert.deepEqual(layout.groups, ['HF', 'MN']);
  assert.deepEqual(layout.prompts, ['advantages', 'disadvantages']);
  assert.deepEqual(layout.sections.map((s) => s.label), ['1.year', '2.year']);
  assert.equal(layout.titleRows, 2);
});

test('one student is one row inside one group, numbered by group and section', () => {
  const layout = findCrossTab(sheet(grid));
  assert.deepEqual(layout.students.map((s) => s.id), ['HF-1-01', 'MN-1-01', 'HF-1-02', 'MN-1-02', 'HF-2-01']);
});

test('every filled cell becomes one answer; empty cells of a student are counted', () => {
  const layout = findCrossTab(sheet(grid));
  assert.equal(layout.answerCount, 8);
  assert.equal(layout.emptyCells, 2); // MN-1-01 disadvantages, HF-1-02 disadvantages
  const [first] = crossTabAnswers(layout, {});
  assert.deepEqual(first, {
    answerId: 'B6', personId: 'HF-1-01', question: 'advantages', text: 'Nye perspektiver',
    background: { Faculty: 'HF', Year: '1.year' },
  });
});

test('renamed groups name the background columns; empty names fall back', () => {
  const layout = findCrossTab(sheet(grid));
  const [first] = crossTabAnswers(layout, { group: 'Fakultet', section: '' });
  assert.deepEqual(first.background, { Fakultet: 'HF', Year: '1.year' });
  assert.deepEqual(groupNames({ prompt: '  ' }), { group: 'Faculty', section: 'Year', prompt: 'Prompt' });
});

test('student counts are given for every group and section', () => {
  assert.deepEqual(studentCounts(findCrossTab(sheet(grid))), [
    { label: '1.year', counts: [2, 2] },
    { label: '2.year', counts: [1, 0] },
  ]);
});

test('cell names follow Excel when the sheet does not start at A1', () => {
  const layout = findCrossTab(sheet(grid, { row: 1, col: 0 }));
  assert.equal(crossTabAnswers(layout, {})[0].answerId, 'B7');
});

test('pointing at a cell says what it becomes', () => {
  const layout = findCrossTab(sheet(grid));
  const answer = describeCell(layout, 5, 1);
  assert.equal(answer.kind, 'answer');
  assert.equal(answer.student.id, 'HF-1-01');
  assert.deepEqual(answer.others, [{ name: 'C6', prompt: 'disadvantages' }]);
  assert.equal(describeCell(layout, 6, 2).kind, 'empty');
  assert.equal(describeCell(layout, 0, 0).kind, 'title');
  assert.equal(describeCell(layout, 3, 1).kind, 'prompt');
  assert.equal(describeCell(layout, 4, 3).kind, 'group');
  assert.equal(describeCell(layout, 5, 0).kind, 'section');
  assert.equal(describeCell(layout, 8, 3).kind, 'outside'); // no MN student in that row
});

test('the group row may also sit above the prompt row', () => {
  const flipped = [grid[0], grid[4], grid[3], ...grid.slice(5)];
  assert.deepEqual(findCrossTab(sheet(flipped)).groups, ['HF', 'MN']);
});

test('a codes column next to a group is found and kept per student', () => {
  const withCodes = [
    ['', 'advantages', 'disadvantages', 'KODER', 'advantages', 'disadvantages', 'KODER'],
    ['', 'HF', '', '', 'MN', '', ''],
    ['1.year', 'Nye perspektiver', 'Tidkrevende', 'nytt blikk, tid', 'Samarbeid', '', ''],
  ];
  const layout = findCrossTab(sheet(withCodes));
  assert.equal(layout.hasCodes, true);
  assert.equal(layout.students[0].codes, 'nytt blikk, tid');
  assert.equal(layout.answerCount, 3);
  assert.equal(describeCell(layout, 2, 3).kind, 'codes');
});

test('ordinary tables with one answer per row are not mistaken for a cross-tab', () => {
  const ordinary = [['SvarID', 'IntervjuID', 'Svar', 'Fakultet'], ['S1', 'INT-1', 'Et svar', 'HF'], ['S2', 'INT-1', 'Et svar til', 'HF']];
  assert.equal(findCrossTab(sheet(ordinary)), null);
  for (const file of ['../../test-data/studentintervjuer_tverrfaglighet.xlsx', '../../test-data/round-2/round2-messy.xlsx',
    '../../test-data/round-2/round2-odd-content.xlsx', '../../test-data/round-2/round2-english-pilot.csv']) {
    for (const s of readFixture(file)) assert.equal(findCrossTab(s), null, `${file}: ${s.name}`);
  }
});

test('the made-up survey table reads as 136 students and 257 answers', () => {
  const [raw, coded] = readFixture('../../test-data/cross-tab/cross-tab-test.xlsx').map(findCrossTab);
  assert.equal(raw.students.length, 136);
  assert.equal(raw.answerCount, 257);
  assert.equal(raw.hasCodes, false);
  assert.equal(coded.hasCodes, true);
  assert.equal(crossTabAnswers(raw, {})[0].answerId, 'B14');
});

test('codes from a KODER column are split on commas and line breaks', async () => {
  const { splitCodes } = await import('../src/file/crossTab.js');
  assert.deepEqual(splitCodes('nytt blikk, tid\n- språk,,'), ['nytt blikk', 'tid', 'språk']);
});

test('codes from the coding sheet attach to the same students in the sheet being read', async () => {
  const { codesForStudents } = await import('../src/file/crossTab.js');
  const [raw, coded] = readFixture('../../test-data/cross-tab/cross-tab-test.xlsx').map(findCrossTab);
  const brought = codesForStudents(raw, coded);
  assert.ok(brought.length >= 5);
  assert.ok(brought.every((b) => b.studentId.startsWith('HF-1-')));
  const first = brought[0];
  const student = raw.students.find((s) => s.id === first.studentId);
  assert.equal(first.answerIds.length, student.answers.length);
  assert.deepEqual(codesForStudents(raw, raw), []);
});
