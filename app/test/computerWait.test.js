// Design round 34: the time left while the computer finds similar answers.
import test from 'node:test';
import assert from 'node:assert/strict';
import { waitClock, leftWords, howFar, MODEL_SHARE } from '../src/ui/computerWait.js';

const fakeClock = () => {
  let t = 0;
  const c = waitClock(() => t);
  return { c, at: (ms, share) => { t = ms; c.note(share); } };
};

test('the time left is unknown while the model loads and for the first seconds of the embedding', () => {
  const { c, at } = fakeClock();
  at(0, 0.05);
  at(10000, MODEL_SHARE);
  assert.equal(c.msLeft(), null);
  at(11000, 0.3);
  at(13000, 0.35);
  assert.equal(c.msLeft(), null, 'under 4 s of embedding');
  assert.equal(howFar(c), '35%');
});

test('once the speed is known, the time left comes from the embedding speed only', () => {
  const { c, at } = fakeClock();
  at(0, MODEL_SHARE); // loading the model took no time here
  at(1000, 0.25); // the embedding starts: its first part warms up
  at(2000, 0.3); // the speed is measured from here
  at(12000, 0.38); // 0.08 per 10 s from 0.3 -> 77.5 s for the last 0.62
  assert.equal(Math.round(c.msLeft()), 77500);
  assert.equal(howFar(c), '38%, ready in about 2 min');
  at(52000, 0.8);
  assert.equal(howFar(c), '80%, ready in under a minute');
});

test('words for the time left', () => {
  assert.equal(leftWords(null), null);
  // Design round 40: "ready in", so it is not read as time left to code.
  assert.equal(leftWords(59000), 'ready in under a minute');
  assert.equal(leftWords(61000), 'ready in about 2 min');
  assert.equal(leftWords(180000), 'ready in about 3 min');
});

test('a new run starts the clock again', () => {
  const { c, at } = fakeClock();
  at(0, 0.3);
  at(1000, 0.35);
  at(10000, 0.6);
  assert.notEqual(c.msLeft(), null);
  at(11000, 0.05);
  assert.equal(c.msLeft(), null);
});

// Backlog 1.9 (round 17 walk: "about 2 min", "under a minute", "about 4 min").
test('the warm-up at the start of the embedding is not used to measure the speed', () => {
  const { c, at } = fakeClock();
  at(0, MODEL_SHARE);
  at(5000, 0.21); // a slow first batch
  at(10000, 0.22);
  assert.equal(c.msLeft(), null, 'still in the first 3% of the embedding');
});

test('the minutes said go down, or up only when the speed really changed', () => {
  const { c, at } = fakeClock();
  at(0, MODEL_SHARE);
  at(1000, 0.25);
  at(2000, 0.3);
  at(12000, 0.4); // 0.01 a second: just under 60 s left
  assert.equal(howFar(c), '40%, ready in under a minute');
  at(13000, 0.405); // a slow batch: 62 s left, "about 2 min" by the rounding
  assert.equal(howFar(c), '40%, ready in under a minute', 'one minute up is the rounding, not news');
  at(41000, 0.42); // much slower now: about 4 min
  assert.match(howFar(c), /ready in about [4-9] min/, 'a real slow-down is said');
});
