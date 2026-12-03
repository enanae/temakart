import { test } from 'node:test';
import assert from 'node:assert/strict';
import { groupCopies, ModelClient } from '../src/embed/modelClient.js';

test('repeated texts are grouped, so each is read once', () => {
  const { unique, copiesOf } = groupCopies(['a', 'b', 'a', 'c', 'b']);
  assert.deepEqual(unique, ['a', 'b', 'c']);
  assert.deepEqual(copiesOf, [[0, 2], [1, 4], [3]]);
});

// Stands in for the model worker: "reads" a text as a vector holding its
// length, two texts per batch, the way the real worker answers.
class FakeWorker {
  static made = 0;
  constructor() { FakeWorker.made++; this.seen = []; }
  postMessage(message) {
    this.seen.push(message);
    queueMicrotask(() => this.answer(message));
  }
  answer(message) {
    if (message.type === 'load') {
      this.onmessage({ data: { type: 'bytes', received: 5, total: 5 } });
      this.onmessage({ data: { type: 'starting' } });
      this.onmessage({ data: { type: 'network', counts: { otherSiteRequests: 0, bytesSent: 0 } } });
      this.onmessage({ data: { type: 'ready' } });
      return;
    }
    for (let start = 0; start < message.texts.length; start += 2) {
      const indexes = [start, start + 1].filter((i) => i < message.texts.length);
      this.onmessage({ data: { type: 'batch', indexes, vectors: indexes.map((i) => Float32Array.of(message.texts[i].length)) } });
    }
    this.onmessage({ data: { type: 'finished' } });
  }
  terminate() {}
}

globalThis.document = { baseURI: 'http://localhost/' };
globalThis.Worker = FakeWorker;

test('the client loads the model once and returns vectors in the original order', async () => {
  const reports = [];
  const client = new ModelClient({ addReport: (counts) => reports.push(counts) });
  const steps = [];
  await client.load((received, total) => steps.push(`${received}/${total}`), () => steps.push('starting'));
  await client.load();
  assert.deepEqual(steps, ['5/5', 'starting']);
  assert.equal(FakeWorker.made, 1);
  assert.equal(reports.length, 1, 'the worker\'s network counts reach the page');

  const progress = [];
  const vectors = await client.read(['aa', 'b', 'aa', 'cccc'], (done, total) => progress.push(`${done}/${total}`));
  assert.deepEqual(vectors.map((v) => v[0]), [2, 1, 2, 4]);
  assert.deepEqual(client.worker.seen.at(-1).texts, ['aa', 'b', 'cccc'], 'the repeated text is sent once');
  assert.deepEqual(progress, ['3/4', '4/4']);
});

test('a failure inside the worker reaches the caller as an error', async () => {
  const client = new ModelClient({ addReport() {} });
  const worker = client.ensureWorker();
  worker.answer = () => worker.onmessage({ data: { type: 'failed', message: 'no memory' } });
  await assert.rejects(client.load(), /no memory/);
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

test('a worker that fails to start gets one fresh try', async () => {
  const client = new ModelClient({ addReport() {} });
  const first = client.ensureWorker();
  first.answer = () => first.onerror({ preventDefault() {}, message: '' });
  const before = FakeWorker.made;
  await client.load();
  assert.equal(FakeWorker.made, before + 1, 'a second worker was started');
});
