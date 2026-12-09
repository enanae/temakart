// Round 16 cause B4: the answers in front of the person can be read first,
// but only by moving whole batches forward. The batches themselves stay as
// they were, so every vector, and so every similar answer, is the same
// (PR 176: new batches padded differently and moved the neighbours).
import test from 'node:test';
import assert from 'node:assert/strict';
import { batchesOf } from '../src/embed/batches.js';
import { groupCopies, firstBatches } from '../src/embed/modelClient.js';

test('batches holding a text in front go first, and no batch changes', () => {
  const texts = ['a', 'bb', 'ccc', 'dddd', 'eeeee', 'ffffff', 'ggggggg', 'hhhhhhhh', 'bb'];
  const { unique, copiesOf } = groupCopies(texts);
  const usual = batchesOf(unique);
  const first = firstBatches(usual, copiesOf, new Set([7]));
  assert.deepEqual(first[0], usual[1], 'the batch holding text 7 comes first');
  assert.deepEqual([...first].sort().map(String), [...usual].sort().map(String), 'the same batches, only reordered');
});
