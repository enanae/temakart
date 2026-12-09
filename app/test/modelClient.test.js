import { test } from 'node:test';
import assert from 'node:assert/strict';
import { groupCopies, ModelClient } from '../src/embed/modelClient.js';
import { modelThreads } from '../src/embed/threads.js';
import { batchesOf, batchWork, BATCH_SIZE } from '../src/embed/batches.js';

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

test('the model uses several cores only on a cross-origin isolated page, at most 4', () => {
  assert.equal(modelThreads({ crossOriginIsolated: false, navigator: { hardwareConcurrency: 8 } }), 1);
  assert.equal(modelThreads({ crossOriginIsolated: true, navigator: { hardwareConcurrency: 2 } }), 2, 'a weak laptop');
  assert.equal(modelThreads({ crossOriginIsolated: true, navigator: { hardwareConcurrency: 12 } }), 4);
  assert.equal(modelThreads({ crossOriginIsolated: true, navigator: {} }), 1);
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
const embedded = (worker) => worker.seen.filter((m) => m.type === 'embed').flatMap((m) => m.texts);

test('the client loads the model once and returns vectors in the original order', async () => {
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

test('a newer read stops the one before', async () => {
  const client = new ModelClient({ addReport() {} });
  await client.load();
  const old = client.read(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i']);
  const next = client.read(['zz']);
  await assert.rejects(old, { name: 'Error', message: 'stopped for a newer file' });
  assert.deepEqual((await next).map((v) => v[0]), [2]);
});

test('a failure inside the worker reaches the caller as an error', async () => {
  const answer = FakeWorker.prototype.answer;
  FakeWorker.prototype.answer = function fail() { this.onmessage({ data: { type: 'failed', message: 'no memory' } }); };
  try {
    await assert.rejects(new ModelClient({ addReport() {} }).load(), /no memory/);
  } finally {
    FakeWorker.prototype.answer = answer;
  }
});

test('a worker that fails to start gets one fresh try', async () => {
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


// Backlog 1.9: how far the reading has got is measured in the model's work,
// so the time left does not jump when the long texts come last.
test('the share read grows by the model\'s work per batch, not by characters', async () => {
  const client = new ModelClient({ addReport() {} });
  await client.load();
  const texts = ['a', 'b', 'c', 'd', 'x'.repeat(3000)];
  const shares = [];
  await client.read(texts, (done, total, batch, share) => shares.push(share));
  const first = batchWork(['a', 'b', 'c', 'd']);
  const last = batchWork(['x'.repeat(3000)]);
  assert.equal(shares.length, 2);
  assert.ok(Math.abs(shares[0] - first / (first + last)) < 1e-9);
  assert.equal(shares[1], 1);
  assert.ok(shares[0] > 4 / 3004 * 10, 'four short texts are far more than their share of characters');
});
