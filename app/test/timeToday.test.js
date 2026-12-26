import test from 'node:test';
import assert from 'node:assert/strict';
import { readingMinutes, codingPace, plansFor, aboutWords, WORDS_A_MINUTE } from '../src/core/timeToday.js';

const MINUTE = 60_000;
const answerOf = (words) => ({ text: Array(words).fill('ord').join(' ') });
// Codes given at these minutes, one answer each.
const codedAt = (minutes) => Object.fromEntries(minutes.map((m, i) => [`a${i}`, { kode: m * MINUTE }]));
const everyMinute = (n, from = 0) => Array.from({ length: n }, (_, i) => from + i);

test('reading time comes from the words left', () => {
  assert.equal(readingMinutes([answerOf(WORDS_A_MINUTE), answerOf(WORDS_A_MINUTE * 2)]), 3);
  assert.equal(readingMinutes([]), 0);
});

test('a time is said as people say it, and only where it needs planning', () => {
  assert.equal(aboutWords(3), '');
  assert.equal(aboutWords(23), 'about 25 minutes');
  assert.equal(aboutWords(61), 'about 1 hour');
  assert.equal(aboutWords(90), 'about 1 and a half hours');
  assert.equal(aboutWords(174), 'about 3 hours');
});

test('no pace is said until ten answers are coded', () => {
  assert.equal(codingPace(codedAt(everyMinute(9))), null);
  assert.equal(codingPace(codedAt(everyMinute(10))), 1);
  assert.equal(codingPace({}), null);
});

test('a break between two answers does not count in the pace', () => {
  assert.equal(codingPace(codedAt([...everyMinute(6), ...everyMinute(6, 600)])), 1);
});

test('one code given to many answers at once is not a pace', () => {
  assert.equal(codingPace(codedAt(Array(40).fill(1))), null);
});

test('an answer coded again later keeps the time of its first code', () => {
  const byAnswer = codedAt(everyMinute(10));
  byAnswer.a0.annen = 900 * MINUTE;
  assert.equal(codingPace(byAnswer), 1);
});

test('the whole and a part of it use one speed', () => {
  const each = 1.2; // 200 students take 4 hours
  const [plan] = plansFor({ each, left: 200 }).filter((p) => p.minutes === 60);
  assert.equal(plan.count, 50);
});

test('only times shorter than what is left, and long enough for one, are offered', () => {
  const minutes = (work) => plansFor(work).map((p) => p.minutes);
  assert.deepEqual(minutes({ each: 1, left: 40 }), [15, 30]);
  assert.deepEqual(minutes({ each: 50, left: 40 }), [60, 120]);
  assert.deepEqual(minutes({ each: 1, left: 0 }), []);
});

test('before there is a pace the times are offered without a number', () => {
  assert.deepEqual(plansFor({ each: null, left: 40 }).map((p) => p.count), [null, null, null, null, null]);
  assert.deepEqual(plansFor({ each: null, left: 5 }), []);
});
