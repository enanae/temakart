import { test } from 'node:test';
import assert from 'node:assert/strict';
import { guessHeaderRow, sheetFromGrid, columnLetter } from '../src/file/grid.js';

const header = ['SvarID', 'IntervjuID', 'Svar', 'Fakultet'];
const row = (n) => [`S${n}`, `INT-${n}`, `Svar nummer ${n}`, 'Humaniora'];

test('column names on the first row are found as before', () => {
  const sheet = sheetFromGrid('Svar', [header, row(1), row(2)]);
  assert.equal(sheet.headerRow, 0);
  assert.deepEqual(sheet.columns, header);
  assert.equal(sheet.rows[1].Svar, 'Svar nummer 2');
});

test('a title row and an empty row above the column names are skipped', () => {
  const grid = [['Intervjuer om tverrfaglighet, våren 2026'], [], header, row(1), row(2)];
  assert.equal(guessHeaderRow(grid), 2);
  assert.deepEqual(sheetFromGrid('Svar', grid).columns, header);
});

test('the person can choose another column-name row', () => {
  const sheet = sheetFromGrid('Svar', [header, row(1), row(2)], 1);
  assert.deepEqual(sheet.columns, row(1));
  assert.equal(sheet.rows.length, 1);
});

test('unnamed columns get their letter, repeated names a number, never __EMPTY', () => {
  const sheet = sheetFromGrid('S', [['Svar', '', 'Svar'], ['a', 'b', 'c']]);
  assert.deepEqual(sheet.columns, ['Svar', 'Column B', 'Svar (2)']);
});

test('empty rows are left out of the rows but counted', () => {
  const sheet = sheetFromGrid('S', [header, row(1), ['', '', '', ''], row(2), []]);
  assert.equal(sheet.rows.length, 2);
  assert.equal(sheet.dataRows, 4);
});

test('column letters go past Z', () => {
  assert.deepEqual([0, 25, 26, 27].map(columnLetter), ['A', 'Z', 'AA', 'AB']);
});
