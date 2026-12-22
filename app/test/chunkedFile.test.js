// The model comes in parts; one busy answer from the host must not cost the
// person the similar answers.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchPieces } from '../src/embed/chunkedFile.js';

const NO_WAIT = [0, 0];
const entry = { parts: ['a', 'b'], bytes: 4 };
const answering = (statuses) => {
  const asked = [];
  const getPart = async (part) => {
    asked.push(part);
    const status = statuses.shift() ?? 200;
    return new Response(status === 200 ? new Uint8Array([1, 2]) : null, { status });
  };
  return { asked, getPart };
};

test('a part the host was too busy for is asked for again', async () => {
  const { asked, getPart } = answering([200, 503, 503, 200]);
  const pieces = await fetchPieces(entry, undefined, getPart, NO_WAIT);
  assert.equal(pieces.reduce((n, p) => n + p.length, 0), 4);
  assert.deepEqual(asked, ['a', 'b', 'b', 'b']);
});

test('it gives up after the third try, and at once when the part is missing', async () => {
  const busy = answering([503, 503, 503]);
  await assert.rejects(fetchPieces(entry, undefined, busy.getPart, NO_WAIT), /Could not load a \(503\)/);
  assert.equal(busy.asked.length, 3);
  const missing = answering([404]);
  await assert.rejects(fetchPieces(entry, undefined, missing.getPart, NO_WAIT), /404/);
  assert.equal(missing.asked.length, 1);
});
