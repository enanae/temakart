// Plan 6, week 1: with the choice ticked, no file for readers says who said
// what: no student number, no id from the data file, no study programme
// beside a quote. Made with the made-up students of test-data/recognisable.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { recognisable, DATA } from './lib/recognisable.js';
import { lettersFor, quotesNote, whoWords, withoutWho } from '../src/core/forReaders.js';
import { quoteRows, quotesSheet, findingsBlocks, findingsText, sampleQuote } from '../src/core/reportFiles.js';
import { matrixWorkbook } from '../src/core/frameworkMatrix.js';
import { studiedWordTables, studiedWordsWorkbook } from '../src/core/studiedWords.js';
import { codebookSheets, trailText } from '../src/core/reportTables.js';
import { leaveOutWhoHtml, namedIn } from '../src/ui/leaveOutWho.js';

const PROGRAMMES = [...new Set(DATA.students.map((s) => s.Studieprogram))];
const WHO = new RegExp(`REC-\\d|student \\d|${PROGRAMMES.join('|')}|Studieprogram`, 'i');
const flat = (sheets) => sheets.map((s) => [s.name, ...s.rows.map((r) => r.join('\t'))].join('\n')).join('\n');

// Every file for readers, as text. The person has also named a student in
// their own words, in every place where they can write.
function filesForReaders(leaveOutWho) {
  const { project, context, units } = recognisable();
  const [theme] = project.categories.categories;
  theme.difference = 'Clearest for student 12 (REC-05).';
  project.quotes.setNote(project.quotes.quotes[0].id, 'Compare Student REC-02 and student 3’s answer');
  const code = project.codeNames()[0];
  project.codeCards.of(code).example = 'REC-05-S1';
  project.codeCards.commit(code);
  const with_ = { ...context, leaveOutWho };
  const rows = quoteRows(project, with_);
  const tables = studiedWordTables(project, units, { ...context, units });
  project.matrix.set('REC-05', code, 'Explains terms at work, like Student 4');
  const matrix = matrixWorkbook(project, with_);
  return {
    findings: findingsText(findingsBlocks(project, rows, { ...with_, title: 'Themes' })),
    quotes: flat([{ name: 'Quotes', rows: quotesSheet(rows, context.groupNames, leaveOutWho) }]),
    matrix: flat(matrix.sheets),
    words: flat(studiedWordsWorkbook(project, tables, with_).sheets),
    codebook: flat(codebookSheets(project, with_).sheets),
    trail: trailText(project, { ...with_, title: 'Audit trail' }).text,
  };
}

test('the files say who said what until it is left out, so the next test can fail', () => {
  const files = filesForReaders(false);
  for (const name of ['findings', 'quotes', 'matrix', 'codebook', 'trail']) assert.match(files[name], WHO, name);
});

test('no file for readers holds a student number, an id or a study programme when they are left out', () => {
  for (const [name, text] of Object.entries(filesForReaders(true))) assert.doesNotMatch(text, WHO, name);
});

test('the quotes themselves are the same, and the file says they are not linked', () => {
  const { findings, quotes } = filesForReaders(true);
  for (const { quotes: said } of DATA.students) for (const quote of said) { assert.ok(findings.includes(`“${quote}”`)); assert.ok(quotes.includes(quote)); }
  assert.ok(findings.includes(quotesNote(['Studieprogram'], true)));
  assert.match(findings, /quotes from the same student are not linked/);
});

test('concordance lines leave out the counts per group too', () => {
  const { context } = recognisable();
  const table = { word: 'referat', forms: [], uses: 3, students: 3, share: 10, per1000: 1, meanings: [], lines: [], groups: [{ label: 'Filosofi', of: 7, uses: 1, students: 1, share: 14, per1000: 2 }] };
  const { project } = recognisable();
  table.lines = project.quotes.quotes.slice(0, 2);
  assert.match(flat(studiedWordsWorkbook(project, [table], context).sheets), /Filosofi: frequency/);
  const [counts, lines] = studiedWordsWorkbook(project, [table], { ...context, leaveOutWho: true }).sheets;
  assert.equal(counts.rows[0].length, counts.rows[1].length);
  assert.doesNotMatch(flat([counts, lines]), WHO);
  assert.deepEqual(lines.rows[0], ['Word', 'Concordance line', 'Why this concordance line']);
});

test('in the matrix a student has one letter on every sheet, in an order of its own', () => {
  const { project, context } = recognisable({ id: 'fw', kind: 'gale' });
  const { sheets } = matrixWorkbook(project, { ...context, leaveOutWho: true, random: () => 0.5 });
  const letterOf = (sheet, words) => sheets.find((s) => s.name.startsWith(sheet)).rows.find((r) => r.slice(1).join(' ').includes(words))?.[0];
  assert.match(sheets[0].rows[1][0], /^Student [A-Z]+$/);
  assert.equal(new Set(sheets[0].rows.slice(1).map((r) => r[0])).size, sheets[0].rows.length - 1);
  assert.ok(letterOf('Sharing', 'referat fra alle'));
  const ids = Array.from({ length: 30 }, (_, i) => `p${i}`);
  const letters = lettersFor(ids, (() => { let n = 0.1; return () => { n = (n * 9.7) % 1; return n; }; })());
  assert.equal(letters.size, 30);
  assert.equal([...letters.values()][26], 'Student AA');
  assert.notDeepEqual([...letters.keys()], ids);
});

test('only what names a student is taken out of the person’s own words', () => {
  const plain = withoutWho([{ id: 'R12', personId: 'INT-001' }, { id: 'C5', personId: '7' }]);
  assert.equal(plain('Applied “x” to student 046’s answer'), 'Applied “x” to a student’s answer');
  assert.equal(plain('Student INT-001 and INT-001 again, from answer R12'), 'A student and a student again, from an answer');
  assert.equal(plain('67 students read, 7 of them twice; grade C5; the answer is yes'), '67 students read, 7 of them twice; grade C5; the answer is yes');
  assert.equal(whoWords(['Studieprogram']), 'student number, id and Studieprogram');
  assert.equal(whoWords([]), 'student number and id');
});

test('the tick shows what it does on a quote from the file, and is absent when nobody is named', () => {
  const { project, context } = recognisable();
  const sample = sampleQuote(quoteRows(project, context));
  const html = (on) => leaveOutWhoHtml({ leaves: 'quotes', sample, groupNames: ['Studieprogram'], on, answers: context.answers });
  assert.match(html(false), WHO);
  assert.doesNotMatch(html(false), / checked/);
  assert.match(html(true), / checked/);
  assert.match(html(true), /Nothing stands here in the file/);
  assert.doesNotMatch(html(true).replace('Leave out student number, id and Studieprogram', ''), WHO);
  assert.equal(namedIn({ texts: [{ text: 'Nothing about anyone' }] }, context.answers), null);
  assert.equal(namedIn({ texts: [{ text: 'As student 4 said' }] }, context.answers).text, 'As student 4 said');
});

test('the choice starts unticked for every file, and only files for readers have it', () => {
  const source = readFileSync(new URL('../src/ui/reportExports.js', import.meta.url), 'utf8');
  assert.match(source, /ws\.reportLeaveOutWho = false; \/\/ each file has its own readers/);
  const entries = source.split(/\n  \{\n/).slice(1).map((e) => [/id: '(\w+)'/.exec(e)?.[1], /leaves: '/.test(e)]);
  assert.deepEqual(entries.filter(([, leaves]) => leaves).map(([id]) => id), ['matrix', 'words', 'quotesText', 'quotesSheet', 'codebook', 'trail']);
});
