// Plan 2, C1: the numbers of the mouse and keys probe (scripts/lib/ergonomics.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { widthAlong, move, measureJob, jobLine, CODING_JOBS } from '../scripts/lib/ergonomics.mjs';

const box = (x, y, w, h, key = null) => ({ x, y, w, h, key });

test('a target is as wide as its side along the line the pointer comes in on', () => {
  const from = box(0, 0, 10, 10);
  assert.equal(widthAlong(from, box(200, -10, 80, 30)), 80); // from the left: its width
  assert.equal(widthAlong(from, box(-35, 200, 80, 30)), 30); // from above: its height
  const slant = widthAlong(from, box(100, 100, 10, 10));
  assert.ok(Math.abs(slant - 10 * Math.SQRT2) < 1e-9); // corner to corner of a square
});

test("a move's Fitts index is log2(distance / width + 1)", () => {
  const m = move(box(0, 0, 10, 10), box(300, 0, 100, 10));
  assert.equal(m.distance, 345); // centres 5 and 350
  assert.ok(Math.abs(m.fitts - Math.log2(345 / 100 + 1)) < 1e-9);
});

test('a job adds up its moves, presses and hand switches', () => {
  const code = CODING_JOBS.find((j) => j.id === 'code');
  const field = box(0, 0, 400, 40);
  const r = measureJob(code, [field, box(420, 0, 100, 40), box(600, 400, 120, 32, 'Control+ArrowDown'), field]);
  assert.equal(r.presses, 2); // Add code, Next answer; typing is not a press
  assert.equal(r.handSwitches, 2); // keys -> mouse at Add code, mouse -> keys back in the field
  assert.equal(r.keyboardPath, true); // Enter applies the code, Next answer has a key
  assert.equal(r.smallFrequent, 1); // Next answer is 32 px tall
  assert.ok(r.travel > 0 && r.fitts > 0);
  assert.match(jobLine(r), /^Code an answer and go on: 2 presses, \d+ px, [\d.]+ bits, 2 hand switches, shortcut: yes, 1 target under 40 px$/);
});

test('a job with a control the screen lacks says which, and counts nothing', () => {
  const help = CODING_JOBS.find((j) => j.id === 'help');
  const r = measureJob(help, [box(0, 0, 400, 40), null]);
  assert.deepEqual(r.missing, ['Help']);
  assert.equal(r.travel, undefined);
  assert.equal(jobLine(r), 'Open Help: not on this screen (Help)');
});

test('a pressed control without a key leaves the job without a keyboard path', () => {
  const memo = CODING_JOBS.find((j) => j.id === 'memo');
  assert.equal(measureJob(memo, [box(0, 0, 400, 40), box(0, 100, 120, 44)]).keyboardPath, false);
});
