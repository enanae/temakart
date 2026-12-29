import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { wordsLeft, smallGroups, quotesByStudent, groupKeyOf, LEFT_OUT } from '../src/core/exportCheck.js';
import { exportCheckHtml, checkTitle, READING } from '../src/ui/exportCheckView.js';
import { quoteRows, quoteFileTexts, quotesText, quotesSheet } from '../src/core/reportFiles.js';
import { findWords, projectTexts } from '../src/core/deidentify.js';
import { buildParagraphUnits } from '../src/core/units.js';
import { answersFromUnits, blindNumbers } from '../src/core/answers.js';
import { Project } from '../src/core/project.js';

const raw = [
  { answerId: 'a1', personId: 's1', question: 'q', background: { Fakultet: 'HF' }, text: 'Jeg jobbet med Kari i Bergen hver uke.' },
  { answerId: 'a2', personId: 's2', question: 'q', background: { Fakultet: 'SV' }, text: 'Vi hadde gode diskusjoner per uke.' },
  ...['s3', 's4', 's5', 's6', 's7'].map((p, i) => ({ answerId: `b${i}`, personId: p, question: 'q', background: { Fakultet: 'SV' }, text: 'Greit nok.' })),
];
const units = buildParagraphUnits(raw);
const answers = answersFromUnits(units);
const context = { answersById: new Map(answers.map((a) => [a.id, a])), numbers: blindNumbers(answers.map((a) => a.personId)), groupNames: ['Fakultet'] };

function project() {
  const p = new Project();
  p.chooseMethod({ id: 'qca', kind: 'eloKyngas', called: 'categories', help: 'while', label: 'Qualitative content analysis' });
  p.codeAnswer('a1', 'samarbeid');
  p.categories.create('Working together').codes.push('samarbeid');
  p.chooseQuote({ answerId: 'a1', personId: 's1', from: 0, to: raw[0].text.length }, { who: 'x', words: 8 });
  p.chooseQuote({ answerId: 'a2', personId: 's2', from: 0, to: raw[1].text.length, note: 'Kari again' }, { who: 'x', words: 6 });
  return p;
}

test('the check lists undecided words in what the file holds, and forgets a word once replaced', () => {
  const p = project();
  const texts = projectTexts(p, units);
  const rows = findWords(texts);
  const outgoing = quoteFileTexts(quoteRows(p, context));
  const left = wordsLeft(rows, p.deid, outgoing);
  assert.deepEqual(left.map((l) => l.row.key).sort(), ['bergen', 'kari']);
  const kari = left.find((l) => l.row.key === 'kari');
  assert.equal(kari.uses, 2); // in a quote and in a note
  assert.equal(kari.context.word, 'Kari');
  p.replaceWord(rows.find((r) => r.key === 'kari'), texts);
  const after = wordsLeft(rows, p.deid, quoteFileTexts(quoteRows(p, context)));
  assert.deepEqual(after.map((l) => l.row.key), ['bergen']);
  assert.match(quoteRows(p, context)[0].quote, /\[person 1\]/);
  assert.equal(quoteRows(p, context)[1].why, '[person 1] again');
});

test('a word found with a capital letter does not flag the ordinary word', () => {
  const rows = [{ key: 'per', word: 'Per', reasons: ['capital'], places: [] }];
  const p = project();
  assert.deepEqual(wordsLeft(rows, p.deid, [{ text: 'to ganger per uke', where: 'quote' }]), []);
  assert.equal(wordsLeft(rows, p.deid, [{ text: 'Per sa det', where: 'quote' }]).length, 1);
  const named = [{ key: 'per', word: 'Per', reasons: ['firstName'], places: [] }];
  assert.deepEqual(wordsLeft(named, p.deid, [{ text: 'Saved counts per group', where: 'audit trail' }]), []);
});

test('a group of fewer than five students beside a quote is flagged, and can be left out', () => {
  const p = project();
  const quoted = quoteRows(p, context).map((r) => r.answer);
  assert.deepEqual(smallGroups(answers, quoted, ['Fakultet', 'Year']), [{ key: 'Fakultet: HF · Year: (none)', students: 1, quotes: 1 }]);
  assert.deepEqual(smallGroups(answers, quoted, ['Fakultet']), [], 'one column is decided on in De-identify');
  assert.deepEqual(smallGroups(answers, quoted, []), []);
  p.decideSmallGroup(groupKeyOf({ Fakultet: 'HF' }, ['Fakultet']), 'leave', 1);
  const rows = quoteRows(p, { ...context, leaveOut: new Set(['Fakultet: HF']) });
  assert.deepEqual(rows[0].groups, [['Fakultet', LEFT_OUT]]);
  assert.ok(!p.history.entries.at(-1).text.includes('HF'), 'the trail does not name the small group');
});

test('the quotes file has a heading per category and cites each quote', () => {
  const rows = quoteRows(project(), context);
  const text = quotesText(rows, { title: 'Categories with quotes', groupNames: ['Fakultet'] });
  assert.match(text, /WORKING TOGETHER\r\nCodes: samarbeid/);
  assert.match(text, /“Jeg jobbet med Kari i Bergen hver uke\.” \(Student \d+, s1, Fakultet: HF\)/);
  assert.match(text, /NOT UNDER ANY OF THE CATEGORIES YET/);
  const sheet = quotesSheet(rows, ['Fakultet']);
  assert.deepEqual(sheet[0], ['Category or theme', 'Quote', 'Student', 'Id in the file', 'Fakultet', 'Why this quote', 'Answer id']);
  assert.equal(sheet.length, 3);
});

test('every student quoted is listed, the most quoted first, a quote under two themes once', () => {
  const row = (personId, quoteId) => ({ personId, quoteId });
  const rows = [row('s1', 'a'), row('s1', 'a'), row('s2', 'b'), row('s3', 'd'), row('s3', 'e')];
  assert.deepEqual(quotesByStudent(rows).map((s) => [s.personId, s.rows.map((r) => r.quoteId)]), [['s3', ['d', 'e']], ['s1', ['a']], ['s2', ['b']]]);
  assert.deepEqual(quotesByStudent([]), []);
});

const checkOf = (over = {}) => {
  const quotes = quoteRows(project(), context);
  return exportCheckHtml({
    entry: { id: 'quotesText', leaves: 'who' }, formats: [{ id: 'quotesText' }], context: { ...context, answers },
    found: { words: [], columns: [], groups: [], quotes, texts: quoteFileTexts(quotes) }, sample: null, leftOut: false, embeddings: null, ...over,
  });
};

test('the check shows every quote and the person’s own notes, with a button to leave each quote out', () => {
  const html = checkOf();
  assert.match(html, /2 quotes from 2 students in this file/);
  assert.equal(html.match(/data-check-out=/g).length, 2);
  assert.match(html, /Your own text in this file[\s\S]*Kari again/);
  assert.match(html, /It can miss a name, and it does not look for/);
});

test('with the student left out of the file, the check says the number is not in it', () => {
  assert.match(checkOf({ leftOut: true }), /Student \d+ <span class="notInFile">\(not in the file\)/);
  assert.doesNotMatch(checkOf(), /not in the file/);
});

test('the check’s heading keeps the capitals of the programs it names', () => {
  assert.equal(checkTitle('Project for NVivo, ATLAS.ti or MAXQDA (REFI-QDA)'), 'Check before saving: project for NVivo, ATLAS.ti or MAXQDA');
});

test('a file with no quotes keeps the check in one column', () => {
  assert.doesNotMatch(checkOf({ found: { words: [], columns: [], groups: [], quotes: [], texts: [] } }), /checkWide|checkQuotes/);
});

test('no file promises that every identifying detail is a placeholder', () => {
  const files = ['reportFiles', 'reportTables', 'refiQda', 'frameworkMatrix'].map((f) => readFileSync(new URL(`../src/core/${f}.js`, import.meta.url), 'utf8'));
  for (const source of files) assert.doesNotMatch(source, /details that could identify a student are shown/);
  assert.match(quotesText(quoteRows(project(), context), { title: 'T', groupNames: [] }), /it does not look for details that together point to one student/);
});

test('the findings show as the file that is saved, with what is missing as a button on the side of the person', () => {
  const blocks = [{ kind: 'title', text: 'Themes' }, { kind: 'heading', text: 'TIME' }, { kind: 'text', text: 'What I found.' }, { kind: 'lacks', categoryId: 'c1', parts: ['definition', 'quote'] }];
  const check = (reading, quotes = []) => exportCheckHtml({
    entry: { id: 'quotesText', format: 'Text' }, formats: [{ id: 'quotesText', format: 'Text' }], context: { answers: [], groupNames: [] },
    found: { words: [], columns: [], groups: [], quotes, texts: [], blocks }, reading, sample: null, leftOut: false, embeddings: null, g: { one: 'theme', many: 'themes' },
  });
  const file = check(READING.FILE);
  assert.match(file, /What I found\./);
  assert.match(file, /data-lacks="c1"[^>]*>No definition or quote yet</);
  assert.match(file, /Under 1 theme, a button says what is not done yet/);
  assert.doesNotMatch(file, /Quotes by student/, 'no choice without quotes');
  const quotes = [{ quoteId: 'q1', quote: 'Jeg sa det.', student: 'Student 001', personId: 'p1', groups: [], answer: { id: 'a1' } }];
  assert.match(check(READING.STUDENTS, quotes), /Jeg sa det\./);
});
