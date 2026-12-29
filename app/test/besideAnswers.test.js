// What stands beside every answer: background columns and the id from the data
// file (backlog 26.5, 29 Dec 2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { ColumnDecisions, ID_LEFT_OUT, answersForReaders, columnsToCheck, idForFile, idsNameStudents, withoutNamedIds } from '../src/core/besideAnswers.js';
import { Deidentification, placeholderNote } from '../src/core/deidentify.js';
import { reasonsFor } from '../src/core/identifyingWords.js';
import { Ticks } from '../src/core/ticks.js';
import { Project } from '../src/core/project.js';
import { trailText } from '../src/core/reportTables.js';

const student = (personId, background) => ({ id: `a-${personId}`, personId, background });
const many = (n, from, background) => Array.from({ length: n }, (_, i) => student(`INT-${from + i}`, background));
const answers = [
  ...many(6, 100, { Campus: 'Alta', Gender: 'Woman', Year: '1' }),
  ...many(5, 200, { Campus: 'Oslo', Gender: 'Man', Year: '2' }),
  ...many(3, 300, { Campus: 'Oslo', Gender: 'Other', Year: '2' }),
];
const NAMES = ['Campus', 'Gender', 'Year'];

test('a column is asked about when a value names a place, or when fewer than five students share a value', () => {
  const columns = columnsToCheck(answers, NAMES);
  assert.deepEqual(columns.map((c) => [c.name, c.reasons, c.few.map((v) => v.value)]), [['Campus', ['place'], []], ['Gender', [], ['Other']]]);
  assert.deepEqual(columns[0].values.map((v) => [v.value, v.students]), [['Alta', 6], ['Oslo', 8]]);
});

test('a student with several answers counts once, and an empty value is no group', () => {
  const twice = [...many(5, 1, { Year: '1' }), ...many(5, 1, { Year: '1' }), student('x', { Year: '' })];
  assert.deepEqual(columnsToCheck(twice, ['Year']), []);
});

test('the whole column is replaced, each value with one number for every student', () => {
  const decisions = new ColumnDecisions();
  decisions.replace(columnsToCheck(answers, NAMES)[1]);
  assert.deepEqual(['Woman', 'Man', 'Other'].map((v) => decisions.shown('Gender', v)), ['[group 1]', '[group 2]', '[group 3]']);
  assert.equal(decisions.shown('Year', '1'), '1', 'a column nobody asked about stays');
  assert.equal(decisions.shown('Gender', ''), '');
  assert.equal(decisions.shown('Gender', 'Not said'), '[group 4]', 'a value from a later version of the file is covered too');
});

test('two values with the same label become one group, and an empty label keeps the number', () => {
  const decisions = new ColumnDecisions();
  decisions.replace(columnsToCheck(answers, NAMES)[0]);
  decisions.relabel('Campus', { Alta: ' Norway ', Oslo: '' });
  assert.deepEqual([decisions.shown('Campus', 'Alta'), decisions.shown('Campus', 'Oslo')], ['Norway', '[group 2]']);
});

test('a set of tick boxes is replaced box by box', () => {
  const decisions = new ColumnDecisions();
  decisions.replace({ name: 'Campus', values: [{ value: 'Alta' }, { value: 'Oslo' }] });
  assert.deepEqual(decisions.shown('Campus', new Ticks(['Oslo', 'Alta'])).labels, ['[group 2]', '[group 1]']);
});

test('until a column is decided on, the copy for the report covers it and the project does not change', () => {
  const deid = new Deidentification();
  const columns = columnsToCheck(answers, NAMES);
  const copy = deid.withUncheckedCovered([], [], columns);
  assert.equal(copy.columns.shown('Campus', 'Alta'), '[group 1]');
  assert.equal(deid.columns.shown('Campus', 'Alta'), 'Alta');
  deid.columns.markNotIdentifying(columns[0]);
  assert.equal(deid.withUncheckedCovered([], [], columns).columns.shown('Campus', 'Alta'), 'Alta');
});

test('decisions on columns are saved with the project, and the audit trail names no value', () => {
  const project = new Project();
  const [campus] = columnsToCheck(answers, NAMES);
  project.replaceColumn(campus);
  project.labelColumn('Campus', { Alta: 'Norway' });
  const again = Project.fromJSON(JSON.parse(JSON.stringify(project.toJSON())));
  assert.equal(again.deid.columns.shown('Campus', 'Alta'), 'Norway');
  assert.doesNotMatch(project.history.entries.map((e) => e.text).join('\n'), /Alta|Oslo|Norway/);
});

test('an id that is a name or an e-mail address is shown nowhere; a code is', () => {
  for (const id of ['kari.nordmann@uni.no', 'x1@uni.no', 'Interview Kari.docx', 'fatima2', 'Hansen, Ola']) assert.ok(idsNameStudents([{ personId: id }]), id);
  for (const id of ['INT-001', 'R12', 'Row 4', '7', 'a3kari9x', 'P03', 'Intervju 5', 'student-12', 'resp_4']) assert.ok(!idsNameStudents([{ personId: id }]), id);
  const [read] = answersForReaders([student('kari@uni.no', {})], new ColumnDecisions());
  assert.equal(read.personId, 'kari@uni.no', 'still the key everything is found by');
  assert.equal(idForFile(read), ID_LEFT_OUT);
  assert.equal(idForFile(answers[0]), 'INT-100');
});

test('the audit trail as a file holds no id that names a student, and no covered value', () => {
  const project = new Project();
  project.history.add('Read the answers of student kari@uni.no');
  project.history.add('Chose answers from Campus: Alta');
  project.deid.columns.replace({ name: 'Campus', values: [{ value: 'Alta' }] });
  const { text } = trailText(project, { title: 'T', answers: [student('kari@uni.no', {})], numbers: new Map([['kari@uni.no', '046']]) });
  assert.match(text, /Read the answers of student 046/);
  assert.match(text, /Campus: \[group 1\]/);
  assert.doesNotMatch(text, /kari@|Alta/);
  assert.equal(withoutNamedIds([student('INT-001')], new Map())('student INT-001'), 'student INT-001');
});

// A new place that reads a group for a reader would leak it: the report and
// the files get their answers from answersForReaders (contextOf), or their
// line from groupsBeside.
test('the report and the writing step never read a background value themselves', () => {
  const folder = new URL('../src/ui/', import.meta.url);
  const forReaders = [...readdirSync(folder).filter((f) => /^(report|export|quote|analysis|leave)/.test(f)), ...readdirSync(new URL('writing/', folder)).map((f) => `writing/${f}`)].filter((f) => f.endsWith('.js'));
  const reading = forReaders.filter((f) => /\.background\b/.test(readFileSync(new URL(f, folder), 'utf8')));
  assert.deepEqual(reading, ['reportProducts.js'], 'its table by group reads the answers of contextOf');
  assert.match(readFileSync(new URL('reportStep.js', folder), 'utf8'), /const answers = answersShown\(ws, asInFile\)/);
});

test('names are found in small letters and at the start of a sentence, ordinary words are not', () => {
  const found = (word, atStart = false) => reasonsFor(word, atStart).join();
  for (const word of ['kari', 'hansen', 'fatima', 'nguyen', 'anne-lise']) assert.match(found(word), /name/, word);
  for (const word of ['Hansen', 'Mohammed']) assert.match(found(word, true), /name/, word);
  assert.equal(found('Bertelsrudsen'), 'ending');
  for (const word of ['per', 'anna', 'dans', 'glad', 'endre', 'berg']) assert.equal(found(word), '', word);
  for (const word of ['Klassen', 'Glad', 'Interessen']) assert.equal(found(word, true), '', word);
  assert.equal(found('Bergen'), 'place');
});

test('the note in a file speaks of columns only where the file has them', () => {
  assert.match(placeholderNote({ columns: true }), /Background columns/);
  assert.doesNotMatch(placeholderNote({ columns: false }), /column/);
  assert.match(placeholderNote({ columns: false }), /can miss a name/);
});
