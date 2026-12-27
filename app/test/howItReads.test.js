import test from 'node:test';
import assert from 'node:assert/strict';
import { measuredPairs, neverSimilar } from '../src/core/howItReads.js';

const unit = (x, y) => { const l = Math.hypot(x, y); return [x / l, y / l]; };

test('an answer no other answer counts among its closest is found', () => {
  // three answers close together, one far off; one similar answer each
  const vectors = [unit(1, 0), unit(1, 0.05), unit(1, 0.3), unit(-1, 0.05)];
  assert.deepEqual(neverSimilar(vectors, ['a', 'b', 'c', 'd'], 1), [3]);
});

test('answers by the same student never count as each other\'s similar answers', () => {
  const vectors = [unit(1, 0), unit(1, 0.01), unit(0, 1)];
  // a's only other-student answer is c, and b's too; c's closest is b
  assert.deepEqual(neverSimilar(vectors, ['s1', 's1', 's2'], 1), [0]);
});

test('every measured pair says whether the model works or misses, with its score', () => {
  const norwegian = measuredPairs('nb-sbert-v2-base').pairs;
  const full = measuredPairs('paraphrase-multilingual-MiniLM-L12-v2').pairs;
  assert.notDeepEqual(norwegian, full, 'each model has scores of its own');
  for (const m of [...norwegian, ...full]) {
    assert.equal(typeof m.works, 'boolean');
    assert.ok(m.score > -1 && m.score < 1);
    assert.ok(m.what.endsWith('.'));
  }
});
