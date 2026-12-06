import { test } from 'node:test';
import assert from 'node:assert/strict';
import { groupCopies, ModelClient, workerCount } from '../src/embed/modelClient.js';
import { batchesOf, BATCH_SIZE } from '../src/embed/batches.js';

test('repeated texts are grouped, so each is read once', () => {
  const { unique, copiesOf } = groupCopies(['a', 'b', 'a', 'c', 'b']);
  assert.deepEqual(unique, ['a', 'b', 'c']);
  assert.deepEqual(copiesOf, [[0, 2], [1, 4], [3]]);
});

test('texts are read shortest first, a few at a time', () => {
  const texts = ['ccccc', 'a', 'dddddd', 'bb', 'eeeeeee'];
  assert.equal(BATCH_SIZE, 4);
  assert.deepEqual(batchesOf(texts), [[1, 3, 0, 2], [4]]);
});

test('a second worker only on a computer with memory to spare', () => {
  assert.equal(workerCount({ hardwareConcurrency: 8, deviceMemory: 8 }), 2);
  assert.equal(workerCount({ hardwareConcurrency: 8, deviceMemory: 4 }), 1, 'Chrome on a 4 GB laptop');
  assert.equal(workerCount({ hardwareConcurrency: 2, deviceMemory: 8 }), 1, 'two cores: the page needs one');
  assert.equal(workerCount({ hardwareConcurrency: 6 }), 1, 'an iPhone: Safari does not tell its memory');
  assert.equal(workerCount({ hardwareConcurrency: 10 }), 2, 'a Mac with Safari');
});

// Stands in for the model worker: "reads" a text as a vector holding its
// length, the way the real worker answers one batch.
class FakeWorker {
  static made = [];
  constructor() { FakeWorker.made.push(this); this.seen = []; }
  postMessage(message) {
    this.seen.push(message);
    setTimeout(() => this.answer(message), 0);
  }
  answer(message) {
    if (message.type === 'load') {
      this.onmessage({ data: { type: 'bytes', received: 5, total: 5 } });
      this.onmessage({ data: { type: 'starting' } });
      this.onmessage({ data: { type: 'network', counts: { otherSiteRequests: 0, bytesSent: 0 } } });
      this.onmessage({ data: { type: 'ready' } });
      return;
    }
    this.onmessage({ data: { type: 'vectors', vectors: message.texts.map((t) => Float32Array.of(t.length)) } });
  }
  terminate() {}
}

globalThis.document = { baseURI: 'http://localhost/' };
globalThis.Worker = FakeWorker;
const computer = (navigator) => Object.defineProperty(globalThis, 'navigator', { value: navigator, configurable: true });
const embedded = (worker) => worker.seen.filter((m) => m.type === 'embed').flatMap((m) => m.texts);
const settle = () => new Promise((resolve) => setTimeout(resolve, 20));

test('the client loads the model once and returns vectors in the original order', async () => {
  computer({ hardwareConcurrency: 2 });
  FakeWorker.made = [];
  const reports = [];
  const client = new ModelClient({ addReport: (counts) => reports.push(counts) });
  const steps = [];
  await client.load((received, total) => steps.push(`${received}/${total}`), () => steps.push('starting'));
  await client.load();
  assert.deepEqual(steps, ['5/5', 'starting']);
  assert.equal(FakeWorker.made.length, 1);
  assert.equal(reports.length, 1, 'the worker\'s network counts reach the page');

  const progress = [];
  const vectors = await client.read(['aa', 'b', 'aa', 'cccc'], (done, total) => progress.push(`${done}/${total}`));
  assert.deepEqual(vectors.map((v) => v[0]), [2, 1, 2, 4]);
  assert.deepEqual(embedded(FakeWorker.made[0]), ['b', 'aa', 'cccc'], 'the repeated text is sent once, shortest first');
  assert.deepEqual(progress, ['4/4']);
});

test('with memory to spare, two workers share the batches and give the same vectors', async () => {
  computer({ hardwareConcurrency: 8, deviceMemory: 8 });
  FakeWorker.made = [];
  const client = new ModelClient({ addReport() {} });
  await client.load();
  await settle(); // the second worker starts after the first
  assert.equal(FakeWorker.made.length, 2);
  const texts = Array.from({ length: 20 }, (_, i) => 'x'.repeat(i + 1));
  const vectors = await client.read(texts);
  assert.deepEqual(vectors.map((v) => v[0]), texts.map((t) => t.length));
  const [first, second] = FakeWorker.made.map(embedded);
  assert.ok(first.length && second.length, 'both workers read');
  assert.equal(first.length + second.length, 20, 'each text once');
});

test('a newer read stops the one before', async () => {
  computer({ hardwareConcurrency: 2 });
  const client = new ModelClient({ addReport() {} });
  await client.load();
  const old = client.read(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i']);
  const next = client.read(['zz']);
  await assert.rejects(old, { name: 'Error', message: 'stopped for a newer file' });
  assert.deepEqual((await next).map((v) => v[0]), [2]);
});

test('a failure inside the worker reaches the caller as an error', async () => {
  computer({ hardwareConcurrency: 2 });
  const answer = FakeWorker.prototype.answer;
  FakeWorker.prototype.answer = function fail() { this.onmessage({ data: { type: 'failed', message: 'no memory' } }); };
  try {
    await assert.rejects(new ModelClient({ addReport() {} }).load(), /no memory/);
  } finally {
    FakeWorker.prototype.answer = answer;
  }
});

test('a worker that fails to start gets one fresh try', async () => {
  computer({ hardwareConcurrency: 2 });
  FakeWorker.made = [];
  const answer = FakeWorker.prototype.answer;
  FakeWorker.prototype.answer = function crash(message) {
    if (FakeWorker.made.length === 1) this.onerror({ preventDefault() {}, message: '' });
    else answer.call(this, message);
  };
  try {
    await new ModelClient({ addReport() {} }).load();
    assert.equal(FakeWorker.made.length, 2, 'a second worker was started');
  } finally {
    FakeWorker.prototype.answer = answer;
  }
});

test('progress calls reach every listener that has the method, including late ones', async () => {
  const { fanOut } = await import('../src/core/fanOut.js');
  const seen = [];
  const progress = fanOut({ embedded: (d) => seen.push(`a${d}`) });
  progress.embedded(1);
  progress.add({ embedded: (d) => seen.push(`b${d}`), failed: () => seen.push('b failed') });
  progress.embedded(2);
  progress.failed();
  assert.deepEqual(seen, ['a1', 'a2', 'b2', 'b failed']);
});

test('time left follows the share of work done', async () => {
  const { timeLeft } = await import('../src/ui/meaningStatus.js');
  assert.equal(timeLeft(0, 0.25, 10000), 30, 'a quarter done in 10 s leaves 30 s');
  assert.equal(timeLeft(0, 0, 10000), null, 'no estimate before any work is done');
});
