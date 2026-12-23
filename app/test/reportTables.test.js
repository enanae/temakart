import { test } from 'node:test';
import assert from 'node:assert/strict';
import { countSheets, codebookSheets, trailText, answerTable, settingsText, csvOf } from '../src/core/reportTables.js';
import { findWords, projectTexts } from '../src/core/deidentify.js';
import { buildParagraphUnits } from '../src/core/units.js';
import { answersFromUnits, blindNumbers } from '../src/core/answers.js';
import { piecesOfAnswer, piecesText } from '../src/core/quotes.js';
import { Project } from '../src/core/project.js';

const raw = [
  { answerId: 'a1', personId: 's1', question: '1', background: { Fakultet: 'HF' }, text: 'Jeg jobbet med Kari.' },
  { answerId: 'a2', personId: 's2', question: '1', background: { Fakultet: 'SV' }, text: 'Vi diskuterte, "mye".' },
  { answerId: 'a3', personId: 's2', question: '2', background: { Fakultet: 'SV' }, text: 'Nyttig.' },
];
const units = buildParagraphUnits(raw);
const answers = answersFromUnits(units);

function setup() {
  const p = new Project();
  p.chooseMethod({ id: 'qca', kind: 'eloKyngas', called: 'categories', help: 'while', label: 'Qualitative content analysis' });
  p.codeAnswer('a1', 'samarbeid');
  p.codeAnswer('a2', 'samarbeid');
  p.codeAnswer('a3', 'nytte');
  p.categories.create('Working together').codes.push('samarbeid');
  p.writeCard('samarbeid', 'definition', 'Working with Kari or others');
  p.writeCard('samarbeid', 'example', 'a1');
  const texts = projectTexts(p, units);
  p.replaceWord(findWords(texts).find((r) => r.key === 'kari'), texts);
  const context = {
    answers, answersById: new Map(answers.map((a) => [a.id, a])), numbers: blindNumbers(answers.map((a) => a.personId)), groupNames: ['Fakultet'],
    shownAnswer: (a) => piecesText(piecesOfAnswer(p.deid, a.id, a.personId, a.text)),
  };
  return { p, context };
}

test('counts are students per group, answers per student, and codes per answer', () => {
  const { p, context } = setup();
  const { sheets, texts } = countSheets(p, context);
  const byGroup = sheets.find((s) => s.name === 'By group').rows;
  assert.deepEqual(byGroup[0], ['Category or code', 'Kind', 'HF (1 students, 1 with an answer opened for coding)', 'SV (1 students, 1 with an answer opened for coding)', 'All students (2, 2 with an answer opened for coding)']);
  assert.deepEqual(byGroup[1], ['Working together', 'Category', 1, 1, 2]);
  assert.deepEqual(byGroup.find((r) => r[0] === 'nytte'), ['nytte', 'Code', 0, 1, 1]);
  const byStudent = sheets.find((s) => s.name === 'By student').rows;
  assert.equal(byStudent.find((r) => r[1] === 's2')[4], 1);
  assert.deepEqual(sheets.find((s) => s.name === 'By answer').rows[1].slice(3), ['samarbeid', 'Working together']);
  assert.ok(texts.some((t) => t.where === 'code name' && t.text === 'nytte'));
});

test('the codebook shows definitions and the example answer with placeholders', () => {
  const { p, context } = setup();
  const { sheets, texts } = codebookSheets(p, context);
  const row = sheets[0].rows.find((r) => r[1] === 'samarbeid');
  assert.deepEqual(row, ['Working together', 'samarbeid', 'Working with [person 1] or others', '', 'Jeg jobbet med [person 1].', 'a1']);
  assert.ok(texts.some((t) => t.where === 'example answer'));
  assert.ok(sheets.some((s) => s.name === 'Categories'));
});

test('the audit trail reads by day and kind, with memos, and placeholders in', () => {
  const { p } = setup();
  p.writeMemo({ kind: 'project', ref: null }, 'Kari keeps coming up', 'the project');
  const { text } = trailText(p, { title: 'Audit trail' });
  assert.match(text, /\r\nMethod\r\n {2}\d\d:\d\d {2}Chose the method/);
  assert.match(text, /\r\nMemos\r\n {2}\d\d:\d\d {2}\[person 1\] keeps coming up/);
  assert.match(text, /\r\nDe-identification\r\n/);
  assert.ok(!/Kari/.test(text));
});

test('the answers file has one row per answer, embeddings only when asked for', () => {
  const { p, context } = setup();
  const { csv } = answerTable(p, context);
  const lines = csv.trim().split('\r\n');
  assert.equal(lines.length, 4);
  assert.equal(lines[0], 'answer_id,student,id_in_file,question,group_Fakultet,codes,categories,quotes,answer_shown');
  assert.match(lines[1], /^a1,\d+,s1,1,HF,samarbeid,Working together,0,Jeg jobbet med \[person 1\]\.$/);
  assert.match(lines[2], /"Vi diskuterte, ""mye""\."$/);
  const withVectors = answerTable(p, { ...context, vectors: answers.map(() => new Float32Array([0.5, -0.25])) }).csv.split('\r\n');
  assert.match(withVectors[0], /,v1,v2$/);
  assert.match(withVectors[1], /,0\.500000,-0\.250000$/);
  assert.match(settingsText({ draft: 'D', modelId: 'm', version: 'x', groupNames: [], vectors: false }), /No embeddings are included/);
  assert.equal(csvOf([['a;b']]), '"a;b"\r\n');
});
