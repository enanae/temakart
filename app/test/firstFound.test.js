// Plan 4 week 5: similar answers within a minute on a slow laptop. During a
// first sample they need only the sample's embeddings, so those are found
// first; the lists must be the very ones the whole file would give.
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseHTML } from 'linkedom';
import { FirstUnits } from '../src/core/firstUnits.js';
import { ModelClient } from '../src/embed/modelClient.js';
import { batchesOf } from '../src/embed/batches.js';
import { findMeaning, prepareCorpus } from '../src/core/readFile.js';
import { setText } from '../src/ui/dom.js';
import { codingScreen } from './lib/screen.js';

// A model worker that answers only when told to.
class HeldWorker {
  constructor() { HeldWorker.last = this; this.held = []; this.seen = []; }
  postMessage(message) {
    if (message.type === 'load') { setTimeout(() => this.onmessage({ data: { type: 'ready' } }), 0); return; }
    this.held.push(message.texts);
    this.seen.push(message.texts);
  }
  async answer() {
    const texts = this.held.shift();
    this.onmessage({ data: { type: 'vectors', vectors: texts.map((t) => Float32Array.of(t.length)) } });
    await new Promise((resolve) => { setTimeout(resolve, 0); });
  }
  terminate() {}
}

async function heldClient() {
  globalThis.document ??= { baseURI: 'http://localhost/' };
  globalThis.Worker = HeldWorker;
  const client = new ModelClient({ addReport() {} });
  await client.load();
  return { client, worker: HeldWorker.last };
}

const lengths = Array.from({ length: 24 }, (_, i) => 'x'.repeat(i + 1)); // six batches of four

test('the worker always has the next batch, and its replies keep their order', async () => {
  const { client, worker } = await heldClient();
  const reading = client.read(lengths);
  assert.equal(worker.held.length, 2, 'one to read and the next');
  while (worker.held.length) await worker.answer();
  assert.deepEqual((await reading).map((v) => v[0]), lengths.map((t) => t.length));
});

test('texts can be put first while the reading runs, and no batch changes', async () => {
  const { client, worker } = await heldClient();
  const reading = client.read(lengths);
  client.readFirst(new Set([22]));
  while (worker.held.length) await worker.answer();
  await reading;
  assert.ok(worker.seen[2].includes(lengths[22]), 'the first batch not handed out yet');
  const usual = batchesOf(lengths).map((batch) => batch.map((i) => lengths[i]).join());
  assert.deepEqual(worker.seen.map(String).sort(), usual.sort(), 'the same batches, only reordered');
});

test('the share of the first paragraphs grows to 1 with them, whatever the rest', () => {
  const first = new FirstUnits();
  const texts = ['a', 'bb', 'ccc', 'dddd'];
  assert.equal(first.share(texts, () => true), null, 'nothing goes first');
  first.set(new Set([1, 3]));
  assert.equal(first.share(texts, (i) => i === 0 || i === 2), 0);
  assert.equal(first.share(texts, (i) => i !== 0), 1);
});

test('nothing is kept in the browser before there is saved work to own it', async () => {
  const answers = ['aaaa', 'bbbb'].map((text, i) => ({ answerId: `R${i}`, personId: `P${i}`, question: 0, background: {}, text }));
  const written = [];
  const readings = { recall: async (keys) => keys.map(() => null), remember: async (keys) => { written.push('embeddings'); }, forget: async () => {} };
  const model = {
    modelId: async () => 'test-model',
    load: async () => {},
    read: async (texts, onProgress) => { const vectors = texts.map(() => Float32Array.of(1, 0)); onProgress(2, 2, [0, 1], 1, vectors); return vectors; },
  };
  const progress = { modelReady() {}, keeping() {}, recalled() {}, neighbours() {}, model() {}, modelStarting() {}, embedded() {} };
  let allow;
  const mayKeep = new Promise((resolve) => { allow = resolve; });
  const corpus = prepareCorpus({ answers, questionTexts: new Map() });
  const done = findMeaning(corpus, { model, remembering: true, owner: 'w', readings, onKeep: () => written.push('file'), mayKeep }, progress);
  const found = () => corpus.found?.every(Boolean);
  for (let waited = 0; waited < 2000 && !found(); waited += 20) await new Promise((resolve) => { setTimeout(resolve, 20); });
  assert.ok(found(), 'the reading itself does not wait');
  assert.deepEqual(written, []);
  allow();
  await done;
  assert.ok(written.includes('file') && written.includes('embeddings'));
});

test('writing the same words again does not count as a change to the page', () => {
  const { document } = parseHTML('<p>Waits</p>');
  const line = document.querySelector('p');
  const before = line.firstChild;
  setText(line, 'Waits');
  assert.equal(line.firstChild, before);
  setText(line, 'Ready');
  assert.equal(line.textContent, 'Ready');
});

// Each answer's embedding is a direction on a half circle.
const vectorFor = (i) => { const a = (i * 7919) % 180 * (Math.PI / 180); return Float32Array.of(Math.cos(a), Math.sin(a)); };
const people = Array.from({ length: 60 }, (_, i) => ({ person: `S${i}`, text: `Answer number ${i}. It has two sentences.` }));

test('during a first sample the similar answers show once the sample is found, and stay the same', async () => {
  const { ws } = await codingScreen({ method: { id: 'ta', kind: 'codebook', help: 'while' }, answers: people, step: 'readCode' });
  const sample = ws.firstUnits();
  assert.equal(sample.size, 6, 'a tenth of the students');
  const { corpus } = ws;
  const inSample = [...sample];
  ws.current = inSample[0];
  inSample.slice(1).forEach((i) => { corpus.found[i] = vectorFor(i); });
  assert.equal(ws.useFound(), false, 'one of the sample is missing');
  ws.render();
  assert.ok(ws.container.querySelector('[data-waits-first]'), 'the wait is for the sample only');
  corpus.found[inSample[0]] = vectorFor(inSample[0]);
  assert.equal(ws.useFound(), true);
  ws.showFound();
  assert.equal(ws.container.querySelectorAll('.nearCard').length, 5);
  assert.equal(ws.hasMeaning, false, 'tools that need the whole file still wait');
  assert.equal(ws.useFound(), false, 'shown once');
  const early = inSample.map((i) => ws.similarTo(i));
  // The "Similar to" row is there before the first code, so applying one
  // while the list shows does not push the list down.
  assert.equal(ws.container.querySelectorAll('.centreSwitch').length, 1);
  assert.equal(ws.container.querySelectorAll('[data-centre]').length, 1);

  const all = people.map((_, i) => vectorFor(i));
  corpus.addMeaning(all, all.map(() => []));
  ws.meaningReady();
  assert.deepEqual(inSample.map((i) => ws.similarTo(i)), early);
});

test('an answer outside the sample, and the remaining answers, wait for the whole file', async () => {
  const { ws } = await codingScreen({ method: { id: 'ta', kind: 'codebook', help: 'while' }, answers: people, step: 'readCode' });
  const sample = ws.firstUnits();
  for (const i of sample) ws.corpus.found[i] = vectorFor(i);
  ws.useFound();
  const outside = people.findIndex((_, i) => !sample.has(i));
  assert.equal(ws.similarReady(outside), false);
  ws.project.codeRemainingAnswers();
  assert.equal(ws.similarReady([...sample][0]), false, 'now picked from every answer');
  assert.equal(ws.firstUnits(), null);
});
