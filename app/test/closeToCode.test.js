import test from 'node:test';
import assert from 'node:assert/strict';
import { searchVector, closestAnswers, searchedWith } from '../src/core/closeToCode.js';

const unit = (...v) => { const l = Math.hypot(...v); return Float32Array.from(v.map((x) => x / l)); };

test('a code with neither a definition nor coded answers is not searched', () => {
  assert.equal(searchVector(null, []), null);
});

test('the definition and the coded answers count equally, however many answers', () => {
  const search = searchVector(unit(1, 0), [unit(0, 1), unit(0, 1), unit(0, 1)]);
  assert.ok(Math.abs(search[0] - search[1]) < 1e-6);
  assert.ok(Math.abs(Math.hypot(...search) - 1) < 1e-6);
});

test('answers come closest first, and skipped ones are left out', () => {
  const vectors = [unit(1, 0), unit(0, 1), unit(1, 1)];
  const found = closestAnswers(vectors, unit(1, 0.2), new Set([0]));
  assert.deepEqual(found.map((f) => f.index), [2, 1]);
});

test('the search is described in words', () => {
  assert.equal(searchedWith(true, 0), 'its definition');
  assert.equal(searchedWith(true, 1), 'its definition and the answer that has it');
  assert.equal(searchedWith(false, 3), 'the 3 answers that have it');
});

test('the search waits for the similar answers, then runs and is written to the audit trail once', async () => {
  const { codingScreen, madeUp } = await import('./lib/screen.js');
  const { ws } = await codingScreen({ method: { id: 'dca', kind: 'hsiehShannon' }, answers: madeUp(), step: 'Code the answers',
    setUp: (p) => { p.codes.add('a0', 'tid'); p.codes.add('a1', 'tid'); } });
  await ws.findCloseToCode('tid');
  assert.equal(ws.closeSearch.state, 'waiting', 'no similar answers yet: nothing is searched');
  ws.variety = {}; // the computer has read every answer
  ws.vectors = Array.from({ length: 8 }, (_, i) => Float32Array.from([1, i / 8, 0]));
  ws.readOne = async () => Float32Array.from([1, 0, 0]);
  await ws.findCloseToCode('tid');
  assert.equal(ws.closeSearch.state, 'ready');
  assert.equal(ws.closeSearch.hits.length, 6, 'the 6 answers without the code');
  const lines = () => ws.project.history.entries.filter((e) => /^Searched for answers close to the code “tid”/.test(e.text)).length;
  assert.equal(lines(), 1);
  ws.closeSearch = null;
  await ws.findCloseToCode('tid');
  assert.equal(lines(), 1, 'the same search again adds no second line');
  assert.match(ws.closeSearchLabel(), /^Find answers close to this code( in “.+”)?$/);
});
