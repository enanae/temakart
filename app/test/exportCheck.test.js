import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { wordsLeft, smallGroups, quotedOften, groupKeyOf, LEFT_OUT } from '../src/core/exportCheck.js';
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
  assert.deepEqual(smallGroups(answers, quoted, ['Fakultet']), [{ key: 'Fakultet: HF', students: 1, quotes: 1 }]);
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

test('students quoted more than once are listed with their quotes, a quote under two themes once', () => {
  const quotes = [{ student: 'Student 1', quote: 'a' }, { student: 'Student 1', quote: 'a' }, { student: 'Student 2', quote: 'b' },
    { student: 'Student 2', quote: 'c' }, { student: 'Student 3', quote: 'd' }, { student: 'Student 3', quote: 'e' }, { student: 'Student 3', quote: 'f' }];
  assert.deepEqual(quotedOften(quotes), [{ student: 'Student 3', quotes: ['d', 'e', 'f'] }, { student: 'Student 2', quotes: ['b', 'c'] }]);
  assert.deepEqual(quotedOften([]), []);
});

test('no file promises that every identifying detail is a placeholder', () => {
  const files = ['reportFiles', 'reportTables', 'refiQda', 'frameworkMatrix'].map((f) => readFileSync(new URL(`../src/core/${f}.js`, import.meta.url), 'utf8'));
  for (const source of files) assert.doesNotMatch(source, /details that could identify a student are shown/);
  assert.match(quotesText(quoteRows(project(), context), { title: 'T', groupNames: [] }), /it does not look for details that together point to one student/);
});
