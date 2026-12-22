// Epic D0: the framework matrix (framework method) and the studied words
// (summative content analysis).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { FrameworkMatrix, matrixSheetsOf, studentsWithCode, chartedOf, matrixTables, matrixWorkbook, sheetNames, CELL } from '../src/core/frameworkMatrix.js';
import { studiedWordTables, studiedWordsWorkbook, sentenceAround, quoteOfLine } from '../src/core/studiedWords.js';
import { keywordInContext } from '../src/core/concordance.js';
import { productName, mainOf, MAIN, extrasOf } from '../src/core/report.js';
import { projectTexts, findWords } from '../src/core/deidentify.js';
import { buildParagraphUnits } from '../src/core/units.js';
import { answersFromUnits, blindNumbers } from '../src/core/answers.js';
import { quoteText } from '../src/core/quotes.js';

const rows = [
  { answerId: 'a1', personId: 's1', question: 'q', background: { Fakultet: 'HF' }, text: 'Vi måtte bli enige om ord. Det tverrfaglige var nytt.\n\nKari sa at samarbeid tok tid.' },
  { answerId: 'a2', personId: 's2', question: 'q', background: { Fakultet: 'MN' }, text: 'Tverrfaglig arbeid ga meg nye venner.' },
  { answerId: 'a3', personId: 's3', question: 'q', background: { Fakultet: 'MN' }, text: 'Ingenting å si.' },
];
const units = buildParagraphUnits(rows);
const answers = answersFromUnits(units);
const answersById = new Map(answers.map((a) => [a.id, a]));
const numbers = blindNumbers(answers.map((a) => a.personId));
const context = { answers, answersById, numbers, groupNames: ['Fakultet'] };
const shownUnits = (p) => units.map((u) => ({ text: p.deid.shown(u.text, u.personId, u.id), personId: u.personId, id: u.id, answerId: u.answerId }));

function framework() {
  const p = new Project();
  p.chooseMethod({ id: 'fw', kind: 'gale', called: 'themes', help: 'while', label: 'Framework method' });
  p.codeAnswer('a1', 'shared language');
  p.codeAnswer('a1', 'workload');
  p.codeAnswer('a2', 'shared language');
  p.codeAnswer('a3', 'career');
  const theme = p.categories.create('Working together');
  theme.codes.push('shared language', 'workload');
  return p;
}

test('the framework method ends in its matrix, summative content analysis in its words', () => {
  const p = framework();
  assert.equal(productName(p), 'Framework matrix with summaries, and quotes');
  assert.equal(mainOf(p), MAIN.MATRIX);
  const s = new Project();
  s.chooseMethod({ id: 'sum', kind: 'hsiehShannon', called: 'codes', help: 'words', label: 'Summative content analysis' });
  assert.equal(productName(s), 'Word counts and concordance lines');
  assert.equal(mainOf(s), MAIN.WORDS);
  const q = new Project();
  q.chooseMethod({ id: 'qca', kind: 'eloKyngas', called: 'categories', help: 'while', label: 'Qualitative content analysis' });
  assert.equal(mainOf(q), MAIN.GROUPS);
  assert.deepEqual(extrasOf(p), []);
});

test('the matrix has a sheet per theme, then the codes in no theme yet', () => {
  const p = framework();
  const sheets = matrixSheetsOf(p);
  assert.deepEqual(sheets.map((s) => s.theme?.name ?? null), ['Working together', null]);
  assert.deepEqual(sheets[0].codes, ['shared language', 'workload']);
  assert.deepEqual(sheets[1].codes, ['career']);
  assert.deepEqual(studentsWithCode(p, answers, 'shared language').map((s) => s.personId), ['s1', 's2']);
});

test('charting a summary fills the cell, and the trail never holds the summary', () => {
  const p = framework();
  assert.equal(p.chartSummary('s1', 'shared language', '  had to agree on terms ', 'student 1'), true);
  assert.equal(p.chartSummary('s1', 'shared language', 'had to agree on terms', 'student 1'), false);
  assert.equal(p.matrix.summary('s1', 'Shared Language'), 'had to agree on terms');
  // s2's answer has 6 words: their own words stand in the cell, but only a
  // summary counts as charted (plan 4 week 3, teachers).
  assert.deepEqual(chartedOf(p, answers, 'shared language'), { charted: 1, of: 2 });
  const last = p.history.entries.at(-1);
  assert.equal(last.about, 'matrix');
  assert.doesNotMatch(last.text, /agree/);
  p.chartSummary('s1', 'shared language', '', 'student 1');
  assert.equal(p.matrix.summary('s1', 'shared language'), '');
  assert.deepEqual(p.matrix.cells, {});
});

test('summaries follow a renamed code, and both are kept when codes merge', () => {
  const p = framework();
  p.chartSummary('s1', 'shared language', 'terms first', 'student 1');
  p.chartSummary('s1', 'workload', 'took time', 'student 1');
  p.renameCode('shared language', 'common words');
  assert.equal(p.matrix.summary('s1', 'common words'), 'terms first');
  p.mergeCodes('workload', 'common words');
  assert.equal(p.matrix.summary('s1', 'common words'), 'terms first\ntook time');
  assert.equal(p.matrix.summary('s1', 'workload'), '');
});

test('the matrix and the studied words survive saving and opening', () => {
  const p = framework();
  p.chartSummary('s2', 'shared language', 'made friends', 'student 2');
  p.studyWord('Tverrfaglig');
  const again = new Project(JSON.parse(JSON.stringify(p)));
  assert.equal(again.matrix.summary('s2', 'shared language'), 'made friends');
  assert.deepEqual(again.studiedWords, ['tverrfaglig']);
  assert.ok(new FrameworkMatrix() instanceof FrameworkMatrix);
});

test('the matrix tables: an empty cell is not indexed, a coded cell without summary says so, placeholders show', () => {
  const p = framework();
  p.chartSummary('s1', 'shared language', 'Kari helped with terms', 'student 1');
  const texts = units.map((u) => ({ text: u.text, personId: u.personId }));
  p.deid.replace(findWords(texts).find((r) => r.key === 'kari'), projectTexts(p, units));
  const [sheet, loose] = matrixTables(p, context, (text) => p.deid.shown(text, null));
  // F8: every read student is a row; s3 has nothing on this theme, so an empty row.
  assert.deepEqual(sheet.rows.map((r) => r.personId), ['s1', 's2', 's3']);
  assert.deepEqual(sheet.rows[2].cells, [CELL.NOT_INDEXED, CELL.NOT_INDEXED]);
  // F9: a cell names the quote chosen from the student's answers with the code.
  p.chooseQuote({ answerId: 'a1', personId: 's1', from: 0, to: 19 }, { who: 'student 1', words: 4 });
  const [withQuote] = matrixTables(p, context, (text) => p.deid.shown(text, null));
  assert.match(withQuote.rows[0].cells[0], / · Quote: “Vi måtte bli enige”/);
  assert.deepEqual(sheet.rows[0].cells, ['[person 1] helped with terms', CELL.NOT_CHARTED]);
  assert.deepEqual(sheet.rows[1].cells, ['“Tverrfaglig arbeid ga meg nye venner.”', CELL.NOT_INDEXED], 'a short answer stands as its own summary');
  assert.deepEqual(sheet.rows[1].groups, ['MN']);
  assert.equal(loose.name, 'Codes in no theme yet');
  const book = matrixWorkbook(p, context);
  assert.deepEqual(book.sheets.map((s) => s.name), ['Working together', 'Codes in no theme yet', 'About']);
  assert.deepEqual(book.sheets[0].rows[0], ['Student', 'Id in the file', 'Fakultet', 'shared language', 'workload']);
  assert.ok(book.texts.some((t) => t.where === 'summary in the framework matrix' && t.text.startsWith('[person 1]')));
  assert.deepEqual(book.quoted.map((a) => a.personId).sort(), ['s1', 's2', 's3']);
});

test('summaries are read by the check before export', () => {
  const p = framework();
  p.chartSummary('s1', 'workload', 'Ola says it took long', 'student 1');
  assert.ok(projectTexts(p, units).some((t) => t.where === 'summary in the framework matrix'));
});

test('sheet names fit a workbook: short, no forbidden signs, all different', () => {
  assert.deepEqual(sheetNames(['A/B', 'A B', 'x'.repeat(40)]), ['A B', 'A B 2', 'x'.repeat(28)]);
});

function summative() {
  const p = new Project();
  p.chooseMethod({ id: 'sum', kind: 'hsiehShannon', called: 'codes', help: 'words', label: 'Summative content analysis' });
  p.codeAnswer('a1', 'new to it');
  p.codeAnswer('a2', 'social gain');
  return p;
}

// Design round 63: the word rule joins forms (lemmas.js); here one form.
const joinForms = (w) => (w === 'tverrfaglige' ? 'tverrfaglig' : w);

test('a studied word: uses and students, per group, the codes of its answers', () => {
  const p = summative();
  assert.equal(p.studyWord(' Tverrfaglig '), true);
  assert.equal(p.studyWord('tverrfaglig'), false);
  assert.equal(studiedWordTables(p, shownUnits(p), context)[0].uses, 1, 'as written: no longer word counts (round 63, S4)');
  const [t] = studiedWordTables(p, shownUnits(p), { ...context, head: joinForms });
  assert.equal(t.word, 'tverrfaglig');
  assert.equal(t.uses, 2); // "tverrfaglige" counts, as a form of the word
  assert.equal(t.students, 2);
  // S10: students as a share of the group, and uses per 1,000 words the group wrote.
  assert.deepEqual(t.groups, [{ label: 'HF', of: 1, students: 1, uses: 1, share: 100, per1000: 62.5 }, { label: 'MN', of: 2, students: 1, uses: 1, share: 50, per1000: 111.1 }]);
  assert.equal(t.share, 67);
  assert.deepEqual(t.joined, [{ form: 'tverrfaglige', uses: 1 }], 'the form the rule joined, apart from the forms you added');
  assert.deepEqual(t.meanings, [{ code: 'new to it', students: 1 }, { code: 'social gain', students: 1 }]);
  assert.deepEqual(t.lines, []);
  assert.equal(p.unstudyWord('tverrfaglig'), true);
  assert.deepEqual(p.studiedWords, []);
});

// Expert review S3: the codes on the sentence that holds a use, not every
// code anywhere in an answer that uses the word.
test('a studied word: the codes on its uses, and the uses not coded yet', () => {
  const p = new Project();
  p.chooseMethod({ id: 'sum', kind: 'hsiehShannon', called: 'codes', help: 'words', label: 'Summative content analysis' });
  p.studyWord('tverrfaglig');
  const text = rows[0].text;
  const on = text.indexOf('Det tverrfaglige');
  p.codeSegment('a1', on, on + 'Det tverrfaglige var nytt.'.length, 'new to it');
  const off = text.indexOf('Kari');
  p.codeSegment('a1', off, text.length, 'time');
  const [t] = studiedWordTables(p, shownUnits(p), { ...context, head: joinForms, units });
  assert.deepEqual(t.meanings, [{ code: 'new to it', students: 1 }], 'the code elsewhere in the answer is not a meaning of the word');
  assert.equal(t.uncoded, 1, 'the use in a2 has no code yet');
});

test('a word that may identify a student is not named in the trail', () => {
  const p = summative();
  p.studyWord('Kari', { named: false });
  assert.doesNotMatch(p.history.entries.at(-1).text, /kari/i);
});

test('a concordance line becomes the sentence around the use, as a quote', () => {
  assert.deepEqual(sentenceAround('Vi måtte bli enige. Det tverrfaglige var nytt. Slutt', 24, 36), { from: 20, to: 46 });
  const p = summative();
  p.studyWord('tverrfaglig');
  const texts = shownUnits(p);
  const line = keywordInContext(texts, 'tverrfaglig', [], joinForms).lines[0];
  const place = quoteOfLine(p.deid, units, texts[line.i].text, line.id, line.at, line.end);
  assert.equal(place.answerId, 'a1');
  assert.equal(quoteText(p.deid, place, answersById.get('a1').text), 'Det tverrfaglige var nytt.');
  p.chooseQuote(place, { who: 'student 1', words: place.words });
  const [t] = studiedWordTables(p, texts, { ...context, head: joinForms });
  assert.equal(t.lines.length, 1);
  const book = studiedWordsWorkbook(p, [t], context);
  assert.deepEqual(book.sheets[1].rows[1].slice(0, 2), ['tverrfaglig', 'Det tverrfaglige var nytt.']);
});

test('a line in a later paragraph keeps its place after a word before it is replaced', () => {
  const p = summative();
  const plain = units.map((u) => ({ text: u.text, personId: u.personId }));
  p.deid.replace(findWords(plain).find((r) => r.key === 'kari'), projectTexts(p, units));
  const texts = shownUnits(p);
  const line = keywordInContext(texts, 'samarbeid').lines[0];
  const place = quoteOfLine(p.deid, units, texts[line.i].text, line.id, line.at, line.end);
  assert.equal(quoteText(p.deid, place, answersById.get('a1').text), '[person 1] sa at samarbeid tok tid.');
});

test('the name given to a search term is covered in the word counts file', () => {
  const p = summative();
  p.studyWord('hjelp');
  p.nameTerm('hjelp', 'hjelp fra Kari');
  p.memos.add({ kind: 'project', ref: null }, 'Spør Kari.');
  const texts = projectTexts(p, units);
  p.deid.replace(findWords(texts, p.deid.own).find((r) => r.word === 'Kari'), texts);
  const tables = studiedWordTables(p, shownUnits(p), { ...context, head: joinForms });
  const name = studiedWordsWorkbook(p, tables, context).sheets[0].rows[1][1];
  assert.match(name, /^hjelp fra \[person \d\]$/);
});
