import { test } from 'node:test';
import assert from 'node:assert/strict';
import { guessSheet, guessColumns, backgroundColumns, toAnswers, questionTexts } from '../src/file/columns.js';

const long = 'Dette er et ganske langt svar om hvordan det var å jobbe sammen med andre fag.';
const sheet = {
  name: 'Svar',
  columns: ['SvarID', 'IntervjuID', 'Spørsmålsnr', 'Spørsmål', 'Svar', 'Fakultet'],
  rows: [
    { SvarID: 'S1', IntervjuID: 'INT-1', Spørsmålsnr: 1, Spørsmål: 'Hva?', Svar: long, Fakultet: 'Humaniora' },
    { SvarID: 'S2', IntervjuID: 'INT-1', Spørsmålsnr: 2, Spørsmål: 'Hvorfor?', Svar: '', Fakultet: 'Humaniora' },
    { SvarID: 'S3', IntervjuID: 'INT-2', Spørsmålsnr: 1, Spørsmål: 'Hva?', Svar: 'Kort svar.', Fakultet: 'Medisin' },
  ],
};

test('the sheet with the most text is picked', () => {
  const guide = { name: 'Guide', columns: ['Spørsmål'], rows: [{ Spørsmål: 'Hva?' }] };
  assert.equal(guessSheet([guide, sheet]).name, 'Svar');
});

test('columns are guessed from names and text length', () => {
  assert.deepEqual(guessColumns(sheet), { text: 'Svar', person: 'IntervjuID', question: 'Spørsmålsnr' });
});

test('background columns are the few-valued ones, not ids or questions', () => {
  assert.deepEqual(backgroundColumns(sheet, guessColumns(sheet)), ['Fakultet']);
});

test('empty answers are dropped and rows keep their spreadsheet row number', () => {
  const mapping = guessColumns(sheet);
  const answers = toAnswers(sheet, mapping, ['Fakultet']);
  assert.deepEqual(answers.map((a) => a.answerId), ['R2', 'R4']);
  assert.deepEqual(answers[1], { answerId: 'R4', personId: 'INT-2', question: '1', text: 'Kort svar.', background: { Fakultet: 'Medisin' } });
});

test('question numbers map to question text', () => {
  assert.equal(questionTexts(sheet, guessColumns(sheet)).get('2'), 'Hvorfor?');
});
