// Epic "Read a survey export as it is" (8 Dec 2026): the made-up twin of
// the autumn survey (test-data/survey-autumn, one row per student, 69
// columns) is read as two open questions per student, with programme,
// tick-box sets, statements and age as attributes, dates as dates, and
// the rows without consent left out.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readSheets, excelDate, isDateFormat } from '../src/file/workbook.js';
import { readKinds } from '../src/file/columnKinds.js';
import { guessColumns, backgroundColumns, toAnswers, withoutConsent } from '../src/file/columns.js';
import { columnsSessionKey } from '../src/core/session.js';
import { Project } from '../src/core/project.js';
import { methodDraft } from '../src/core/methodDraft.js';

const file = (path) => readSheets(readFileSync(new URL(path, import.meta.url)).buffer);
const [survey] = file('../../test-data/survey-autumn/survey-autumn-test.xlsx');
const kinds = readKinds(survey);
const kindOf = (name) => kinds.find((k) => k.name === name)?.kind;

test('every column of the survey export gets the kind it has', () => {
  assert.equal(kindOf('$submission_id'), 'id');
  assert.equal(kindOf('$created'), 'date');
  assert.equal(kindOf('studprog'), 'category');
  assert.equal(kindOf('retning'), 'set');
  assert.equal(kinds.find((k) => k.name === 'retning').columns.length, 15);
  assert.equal(kindOf('tverrerf'), 'set');
  assert.equal(kinds.filter((k) => k.kind === 'scale').length, 36);
  assert.equal(kindOf('tverr.fordel'), 'open');
  assert.equal(kindOf('tverr.ulempe'), 'open');
  assert.equal(kindOf('alder'), 'number');
  assert.equal(kindOf('samtykke'), 'consent');
});

test('both open questions are read for each student who consented', () => {
  const mapping = guessColumns(survey);
  assert.deepEqual(mapping.texts, ['tverr.fordel', 'tverr.ulempe']);
  assert.equal(withoutConsent(survey, mapping), 2);
  const answers = toAnswers(survey, mapping, backgroundColumns(survey, mapping));
  assert.equal(new Set(answers.map((a) => a.personId)).size, 313);
  assert.deepEqual([...new Set(answers.map((a) => a.question))], ['tverr.fordel', 'tverr.ulempe']);
  const attributes = backgroundColumns(survey, mapping);
  assert.ok(attributes.includes('studprog') && attributes.includes('retning') && attributes.includes('alder'));
  assert.ok(!attributes.includes('retning.hum') && !attributes.includes('samtykke') && !attributes.includes('$created'));
});

test('dates show as the date, not the number Excel keeps', () => {
  assert.match(survey.rows[0].$created, /^2026-\d\d-\d\d \d\d:\d\d$/);
  assert.equal(excelDate(46267), '2026-09-02');
  assert.ok(isDateFormat('yyyy-mm-dd hh:mm') && isDateFormat('[$-414]dd.mm.yyyy') && !isDateFormat('0.00') && !isDateFormat('General'));
});

test('the interview file reads as before: one answer column, person, question', () => {
  const [interviews] = file('../../test-data/studentintervjuer_tverrfaglighet.xlsx');
  const mapping = guessColumns(interviews);
  assert.deepEqual([mapping.text, mapping.person, mapping.question, mapping.consent], ['Svar', 'IntervjuID', 'Spørsmålsnr', '']);
  assert.equal(columnsSessionKey('f', mapping), 'f:Svar:IntervjuID');
  assert.equal(toAnswers(interviews, mapping, [])[0].answerId, 'R2');
});

test('a survey read with several questions has its own saved-work key', () => {
  assert.equal(columnsSessionKey('f', { text: 'a', texts: ['a', 'b'], person: 'id' }), 'f:a+b:id');
  assert.equal(columnsSessionKey('f', { text: 'a', person: 'id' }), 'f:a:id');
});

test('the methods section draft says how many rows were left out for consent', () => {
  const facts = { answers: 626, students: 313, groupNames: [], toolOn: () => false, version: 'test', consent: { column: 'samtykke', rows: 2 } };
  const text = methodDraft(new Project(), facts).map((s) => s.text).join(' ');
  assert.match(text, /2 rows where the consent question \(samtykke\) was answered no were left out before reading\./);
});
