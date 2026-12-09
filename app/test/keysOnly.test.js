// Plan 2, C7: the keyboard-only pass reports each job in one line.
import test from 'node:test';
import assert from 'node:assert/strict';
import { keysLine } from '../scripts/lib/keysOnly.mjs';

test('a job done by keys says which keys; one that failed says why', () => {
  assert.equal(keysLine({ name: 'Next answer (J)', ok: true, keys: 'Esc, J' }), 'ok  Next answer (J): Esc, J');
  assert.equal(keysLine({ name: 'Open Help (Tab)', ok: false, keys: '', note: 'Tab never reaches Help' }), 'NO  Open Help (Tab) (Tab never reaches Help)');
});
