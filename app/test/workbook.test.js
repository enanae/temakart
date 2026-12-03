import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readSheets } from '../src/file/workbook.js';

const csv = 'Person,Svar\nP1,Vi måtte forklare begrepene på nytt\nP2,Ærlig talt forsto jeg bare halvparten\n';
const bytes = (text) => new TextEncoder().encode(text).buffer;

test('a UTF-8 CSV without a byte-order mark keeps æ, ø and å', () => {
  const [sheet] = readSheets(bytes(csv));
  assert.equal(sheet.rows[0].Svar, 'Vi måtte forklare begrepene på nytt');
  assert.equal(sheet.rows[1].Svar, 'Ærlig talt forsto jeg bare halvparten');
});

test('a UTF-8 CSV with a byte-order mark still reads the same', () => {
  const [sheet] = readSheets(bytes(`﻿${csv}`));
  assert.deepEqual(sheet.columns, ['Person', 'Svar']);
  assert.equal(sheet.rows[0].Svar, 'Vi måtte forklare begrepene på nytt');
});

test('a Latin-1 CSV is still read', () => {
  const latin1 = Uint8Array.from('Person,Svar\nP1,På tvers av fag\n', (c) => c.charCodeAt(0));
  const [sheet] = readSheets(latin1.buffer);
  assert.equal(sheet.rows[0].Svar, 'På tvers av fag');
});
