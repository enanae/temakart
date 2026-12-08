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
  assert.deepEqual(guessColumns(sheet), { text: 'Svar', texts: ['Svar'], person: 'IntervjuID', question: 'Spørsmålsnr', consent: '' });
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

// Epic "Read a survey export as it is" (8 Dec): one row per person, each
// open question its own column, tick boxes, rating statements, consent.
const said = ['Man lærer å se ting fra flere sider og blir mer nysgjerrig', 'Det tar lang tid å bli enige om hva oppgaven egentlig er', 'Jeg fikk venner fra andre studier og nye ideer til oppgaven', 'Kommunikasjonen kan være vanskelig når fagspråket er ulikt', 'Bedre løsninger fordi flere perspektiver blir tatt med i arbeidet', 'Noen gjør mer enn andre i gruppa og det blir urettferdig'];
const survey = {
  name: 'Export',
  columns: ['$submission_id', 'studprog', 'retning.hum', 'retning1.eng', 'S1', 'S2', 'S3', 'fordel', 'ulempe', 'alder', 'samtykke'],
  rows: Array.from({ length: 12 }, (_, i) => ({
    $submission_id: `4719${i}`,
    studprog: ['ped', 'geo', 'inf'][i % 3],
    'retning.hum': i % 2 ? '1' : '0',
    'retning1.eng': i % 4 === 0 ? '1' : '0',
    S1: String(1 + (i % 5)), S2: String(1 + ((i + 1) % 5)), S3: String(1 + ((i + 2) % 5)),
    fordel: `${said[i % 6]} (${i})`,
    ulempe: i === 3 ? '' : `${said[(i + 3) % 6]} [${i}]`,
    alder: String(19 + i * 2),
    samtykke: i === 5 ? 'nei' : 'ja',
  })),
};

test('a survey export reads every open question most people answered, its id and its consent column', () => {
  assert.deepEqual(guessColumns(survey), { text: 'fordel', texts: ['fordel', 'ulempe'], person: '$submission_id', question: '', consent: 'samtykke' });
});

test('tick boxes are one group, rating statements and age are groups, ids and consent are not', () => {
  assert.deepEqual(backgroundColumns(survey, guessColumns(survey)), ['studprog', 'retning', 'S1', 'S2', 'S3', 'alder']);
});

test('each open question becomes an answer of the same person, named by its cell; no-consent rows are left out', () => {
  const mapping = guessColumns(survey);
  const answers = toAnswers(survey, mapping, backgroundColumns(survey, mapping));
  assert.equal(answers.length, 12 * 2 - 2 - 1);
  assert.deepEqual(answers.slice(0, 2).map((a) => [a.answerId, a.personId, a.question]), [['H2', '47190', 'fordel'], ['I2', '47190', 'ulempe']]);
  assert.ok(!answers.some((a) => a.personId === '47195'));
  assert.equal(String(answers[0].background.retning), 'eng');
  assert.equal(String(answers[2].background.retning), 'hum');
});

test('a saved setup from before 8 Dec, with one text column, reads as before', () => {
  const answers = toAnswers(survey, { text: 'fordel', person: '', question: '' }, []);
  assert.equal(answers.length, 12);
  assert.equal(answers[0].answerId, 'R2');
});

test('short export names are read too: samtyk is a consent column', async () => {
  const { readKinds } = await import('../src/file/columnKinds.js');
  const rows = Array.from({ length: 10 }, (_, i) => ({ samtyk: i === 4 ? 'nei' : 'ja' }));
  assert.equal(readKinds({ columns: ['samtyk'], rows })[0].kind, 'consent');
});
