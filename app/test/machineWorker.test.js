// Backlog 2.6: the machine-coding check (six trainings, 1 to 8 s on a weak
// laptop at real size) runs in the background worker, never on the page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { machineCheck } from '../src/core/machineCoding.js';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('the coding view hands the check to the worker', () => {
  const view = read('../src/ui/coding/machineView.js');
  assert.doesNotMatch(view, /\bmachineCheck\(/);
  assert.match(view, /runJob\(\{ task: 'machineCheck'/);
  assert.match(view, /ws\.machineRunning === variable\.id \? ' disabled'/);
});

test('the worker runs it', () => {
  const worker = read('../src/map/mapWorker.js');
  assert.match(worker, /if \(task === 'machineCheck'\) return machineCheck\(\{ labelled, left, classes, codable \}\)/);
});

test('what the worker sends back survives the copy to the page', () => {
  const rows = Array.from({ length: 40 }, (_, i) => ({ x: Float32Array.from([i % 2, 1 - (i % 2), 0.1]), label: i % 2, strata: ['Group 1'] }));
  const check = machineCheck({ labelled: rows, left: [Float32Array.from([1, 0, 0.1])], classes: ['a', 'b'], codable: [true, true] });
  const copy = structuredClone(check);
  assert.deepEqual(copy.curve, check.curve);
  assert.equal(copy.best, check.best);
  assert.deepEqual(copy.left, check.left);
});
