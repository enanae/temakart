// Epic F: two coders. F1 the codebook file, F4 Krippendorff's alpha, and
// the interview-file fingerprint.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { krippendorffAlpha, codeAgreement, codesOfBoth } from '../src/core/agreement.js';
import { answerFingerprints, compareFingerprints } from '../src/core/fingerprint.js';
import { codebookFileSheets, readCodebook, quoteFinder, FORMAT } from '../src/core/codebookFile.js';
import { readSheets, writeSheets } from '../src/file/workbook.js';

const round = (x) => Math.round(x * 1000) / 1000;

test('F4: alpha matches Krippendorff’s worked nominal example (0.743)', () => {
  // Krippendorff (2011), "Computing Krippendorff's alpha-reliability", section C:
  // 4 observers, 12 units, missing values as null.
  const _ = null;
  const observers = [
    [1, 2, 3, 3, 2, 1, 4, 1, 2, _, _, _],
    [1, 2, 3, 3, 2, 2, 4, 1, 2, 5, _, 3],
    [_, 3, 3, 3, 2, 3, 4, 2, 2, 5, 1, _],
    [1, 2, 3, 3, 2, 4, 4, 1, 2, 5, 1, _],
  ];
  const units = observers[0].map((_, u) => observers.map((o) => o[u]));
  const result = krippendorffAlpha(units);
  assert.equal(round(result.alpha), 0.743);
  assert.equal(result.units, 11); // unit 12 has one value, so it cannot be paired
  assert.equal(result.values, 40);
});

test('F4: alpha is 1 for full agreement, null when nothing varies or nothing pairs', () => {
  assert.equal(krippendorffAlpha([[true, true], [false, false]]).alpha, 1);
  assert.equal(krippendorffAlpha([[false, false], [false, false]]).alpha, null);
  assert.equal(krippendorffAlpha([[true, null], [null, false]]).alpha, null);
});

test('F4: two coders, per code and overall, only answers both looked at', () => {
  const mine = { a: ['Time'], b: ['time', 'Money'], c: [], d: ['Money'], e: ['Time'] };
  const theirs = { a: ['time'], b: ['Money'], c: ['Time'], d: ['Money'], x: ['Time'] };
  const codes = codesOfBoth(mine, theirs);
  assert.deepEqual(codes, ['Time', 'Money']);
  const result = codeAgreement(mine, theirs, codes);
  assert.equal(result.answers, 4); // e and x were looked at by one coder only
  assert.deepEqual(result.codes.map(({ code, both, onlyMine, onlyTheirs }) => [code, both, onlyMine, onlyTheirs]), [['Time', 1, 1, 1], ['Money', 2, 0, 0]]);
  assert.equal(result.codes[1].alpha, 1);
  // Time: pairs (y,y) (y,n) (n,y) (n,n): n=8, n_yes=4, n_no=4, 4 disagreeing ordered pairs
  assert.equal(round(result.codes[0].alpha), round(1 - (7 * 4) / (64 - 32)));
  assert.ok(result.overall > result.codes[0].alpha && result.overall < 1);
});

test('F: fingerprints ignore spacing, and say how many answers differ', async () => {
  const one = await answerFingerprints([{ id: 'B2', text: 'Hei  på\ndeg' }, { id: 'B3', text: 'To' }]);
  const two = await answerFingerprints([{ id: 'B2', text: 'Hei på deg ' }, { id: 'B3', text: 'To' }]);
  assert.equal(one.file, two.file);
  assert.match(one.file, /^[0-9a-f]{16}$/);
  assert.match(one.byAnswer.B2, /^[0-9a-f]{8}$/);
  const other = await answerFingerprints([{ id: 'B2', text: 'Endret' }, { id: 'B4', text: 'Ny' }]);
  assert.notEqual(other.file, one.file);
  assert.deepEqual(compareFingerprints(one.byAnswer, other.byAnswer), { same: false, onlyMine: 1, onlyTheirs: 1, changed: 1 });
  assert.equal(compareFingerprints(one.byAnswer, two.byAnswer).same, true);
});

const answers = [
  { id: 'B14', text: 'Da så jeg hvor mye fagspråk jeg bruker i hverdagen.' },
  { id: 'B15', text: 'For lite tid sammen' },
];

function sharedProject() {
  const project = new Project({ codes: { B14: ['fagspråk'], B15: ['tid'] } });
  project.chooseMethod({ id: 'ta', kind: 'reliability', called: 'themes', help: 'while', label: 'Thematic analysis' });
  project.writeCard('fagspråk', 'definition', 'Words from the subject');
  project.writeCard('fagspråk', 'rule', 'Only language');
  project.writeCard('fagspråk', 'example', 'B14');
  project.writeMemo({ kind: 'code', ref: 'fagspråk' }, 'Close to identity, maybe.', 'the code');
  project.writeMemo({ kind: 'code', ref: 'tid' }, 'She wrote: hvor mye fagspråk jeg bruker, which is about time too.', 'the code');
  project.writeMemo({ kind: 'answer', ref: 'B15' }, 'An answer memo stays home.', 'student 1');
  return project;
}

test('F1: a memo quotes an answer when it holds five of its words in a row, or a whole short answer', () => {
  const quotes = quoteFinder(answers);
  assert.equal(quotes('She said hvor mye fagspråk jeg bruker here'), true);
  assert.equal(quotes('About fagspråk and time'), false);
  assert.equal(quotes('«For lite tid sammen» says it all'), true);
});

test('F1: the codebook file holds codes, cards, settings and plain memos on codes, never text or coding', () => {
  const project = sharedProject();
  const sheets = codebookFileSheets(project, { fingerprint: 'abc123', answers, at: Date.UTC(2026, 11, 4) });
  const all = JSON.stringify(sheets);
  for (const { text } of answers) assert.ok(!all.includes(text), 'no answer text in the file');
  assert.ok(!all.includes('An answer memo'), 'memos on answers stay out');
  assert.ok(!all.includes('She wrote'), 'a memo that quotes an answer stays out unless ticked');
  assert.deepEqual(sheets.map((s) => s.name), ['Codebook', 'About this file', 'Memos on codes']);
  assert.deepEqual(sheets[0].rows, [['Code', 'Definition', 'Coding rule', 'Example answer id'], ['fagspråk', 'Words from the subject', 'Only language', 'B14'], ['tid', '', '', '']]);
  const about = Object.fromEntries(sheets[1].rows);
  assert.match(about['Memos that quote an answer'], /^1 memo quotes an answer, so it was left out\.$/);
  assert.equal(about['Method'], 'Thematic analysis, Coding reliability');
  assert.equal(about['Interview file fingerprint'], 'abc123');
  const ticked = JSON.stringify(codebookFileSheets(project, { fingerprint: 'abc123', answers, withQuoting: true }));
  assert.ok(ticked.includes('She wrote') && ticked.includes('are included') === false && ticked.includes('is included'));
});

test('F1: the saved file comes back in through Bring in a codebook, with examples by answer id', () => {
  const sheets = codebookFileSheets(sharedProject(), { fingerprint: 'abc123', answers });
  const book = readCodebook(readSheets(writeSheets(sheets).buffer));
  assert.equal(book.sheetName, 'Codebook');
  assert.deepEqual(book.rows[0], { name: 'fagspråk', definition: 'Words from the subject', example: '', rule: 'Only language', exampleId: 'B14' });
  assert.deepEqual(book.about, { fingerprint: 'abc123', method: 'ta/reliability', called: 'themes' });
  const partner = new Project();
  const report = partner.bringInCodebook({ ...book, fileName: 'codebook.xlsx' }, (row) => (row.exampleId === 'B14' ? 'B14' : null));
  assert.equal(report.examplesFound, 1);
  assert.equal(partner.codeCards.of('fagspråk').example, 'B14');
  assert.deepEqual(partner.codeNames(), ['fagspråk', 'tid']);
  assert.equal(partner.codes.names().length, 0, 'no coding came with it');
  assert.ok(FORMAT);
});
