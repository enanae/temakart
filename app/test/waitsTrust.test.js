// Design round 40 (round 13, cause 2): a wait you can trust. The work of
// finding similar answers is kept as it goes when the file is remembered,
// so a reload goes on from where it stopped; and every place that waits
// says so in one line.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { findMeaning, prepareCorpus } from '../src/core/readFile.js';
import { waitClock, waitingWords, MODEL_SHARE } from '../src/ui/computerWait.js';

const answers = ['aaaa', 'bbbb', 'cccc', 'dddd'].map((text, i) => ({ answerId: `R${i}`, personId: `P${i}`, question: 0, background: {}, text }));

// Reads each text as a one-number vector, one text per batch.
const fakeModel = () => ({
  modelId: async () => 'test-model',
  load: async (onBytes, onStarting) => { onBytes(1, 1); onStarting(); },
  read: async (texts, onProgress) => texts.map((t, k) => {
    const vector = Float32Array.of(t.charCodeAt(0), 1);
    onProgress(k + 1, texts.length, [k], (k + 1) / texts.length, [vector]);
    return vector;
  }),
  readOne: async () => Float32Array.of(0, 1),
});

// A browser store in memory: key -> vector.
const memoryReadings = (store = new Map()) => ({
  store,
  batches: [],
  async recall(keys) { return keys.map((k) => store.get(k) ?? null); },
  async remember(keys, vectors) { this.batches.push(keys.length); keys.forEach((k, i) => store.set(k, vectors[i])); },
  async forget(keys) { keys.forEach((k) => store.delete(k)); },
});

const progressLog = () => {
  const log = { model: 0, shares: [] };
  return {
    log,
    units() {}, modelReady() {}, keeping() {}, recalled() {}, neighbours() {}, failed(e) { throw e; },
    model() { log.model += 1; },
    modelStarting() { log.model += 1; },
    embedded(done, total, batch, share) { log.shares.push(share); },
  };
};

test('a remembered file keeps each batch of embeddings as soon as it is read', async () => {
  const readings = memoryReadings();
  const progress = progressLog();
  await findMeaning(prepareCorpus({ answers, questionTexts: new Map() }), { model: fakeModel(), remembering: true, owner: 'w', readings }, progress);
  assert.deepEqual(readings.batches.slice(0, 4), [1, 1, 1, 1], 'one write per batch, before the end');
  assert.equal(readings.store.size, 4);
});

test('a file that is not remembered keeps nothing as it goes', async () => {
  const readings = memoryReadings();
  await findMeaning(prepareCorpus({ answers, questionTexts: new Map() }), { model: fakeModel(), remembering: false, owner: 'w', readings }, progressLog());
  assert.equal(readings.store.size, 0);
});

test('after a reload the work goes on from the share already kept, never lower', async () => {
  // The first visit stopped after two of the four answers.
  const first = memoryReadings();
  const model = fakeModel();
  await findMeaning(prepareCorpus({ answers: answers.slice(0, 2), questionTexts: new Map() }), { model, remembering: true, owner: 'w', readings: first }, progressLog());
  const progress = progressLog();
  const readings = memoryReadings(first.store);
  await findMeaning(prepareCorpus({ answers, questionTexts: new Map() }), { model, remembering: null, owner: 'w', readings }, progress);
  const { shares } = progress.log;
  assert.equal(progress.log.model, 0, 'loading the model again does not move the share back');
  assert.equal(shares[0], 0.5, 'starts at the half already kept');
  assert.deepEqual(shares.slice(-2), [0.75, 1]);
  assert.ok(shares.every((s, i) => i === 0 || s >= shares[i - 1]), 'never goes down');
});

test('the meter and every waiting place say "ready in", not "left"', () => {
  let t = 0;
  const c = waitClock(() => t);
  c.note(MODEL_SHARE);
  t = 1000; c.note(0.25);
  t = 2000; c.note(0.3);
  t = 12000; c.note(0.38);
  assert.equal(waitingWords(c), 'Waits for the similar answers: 38%, ready in about 2 min');
});

// Eight different sentences said "not yet" in nine places (round 13).
// They now show the one waiting line (MeaningStatus.slot) instead.
test('no place words the wait in its own sentence', () => {
  const files = (dir) => readdirSync(dir).flatMap((f) => {
    const path = join(dir, f);
    return statSync(path).isDirectory() ? files(path) : path.endsWith('.js') ? [path] : [];
  });
  const own = /once the (similar answers|computer)|Ready once|still finding the similar|appears once the similar/;
  const found = files(new URL('../src', import.meta.url).pathname)
    .filter((path) => !path.endsWith('rememberChoice.js')) // "ready in seconds" next time: not a wait
    .filter((path) => readFileSync(path, 'utf8').split('\n').some((line) => !line.trim().startsWith('//') && own.test(line)));
  assert.deepEqual(found, []);
});
