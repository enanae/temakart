// How long the work takes, in the unit people plan their day in (plan 10,
// third round, 25 Dec 2026). New users were told "1,182 answers left" and
// "195 students to read", which nobody can turn into time.
// Two estimates, and nothing more than they can carry:
// - Reading comes from the words left. Adults read about 238 words a minute
//   (Brysbaert 2019, 190 studies). Lower here, for care, pauses and memos.
//   The whole and today's part use this one speed, so the two agree.
// - Coding comes from the person's own pace, once there is one. There is no
//   total for coding: how long it takes differs too much between people.
import { wordCount } from './overview.js';

export const WORDS_A_MINUTE = 150;
const MINUTE = 60_000;
const PAUSE = 5 * MINUTE; // a longer gap between two answers was a break
export const PACE_FROM = 10; // answers coded before a pace is said
const PACE_OF = 30; // the pace is that of the last ones
// The part of the time planned for coding: the breaks left out of the pace
// take time too.
export const CODING_SHARE = 0.75;

export const TIMES = [15, 30, 45, 60, 120];

const wordsIn = new WeakMap(); // answer -> its words, counted once
const words = (answer) => {
  if (!wordsIn.has(answer)) wordsIn.set(answer, wordCount(answer.text));
  return wordsIn.get(answer);
};

export const readingMinutes = (answers) => answers.reduce((sum, a) => sum + words(a), 0) / WORDS_A_MINUTE;

// Minutes from one coded answer to the next, breaks left out; null until
// enough answers are coded. byAnswer: core/codingTimes.js.
export function codingPace(byAnswer) {
  const first = Object.values(byAnswer).map((times) => Math.min(...Object.values(times))).sort((a, b) => a - b);
  const gaps = first.slice(1).map((at, i) => at - first[i]).filter((gap) => gap >= 1000 && gap <= PAUSE).slice(-PACE_OF);
  if (gaps.length < PACE_FROM - 1) return null;
  return gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length / MINUTE;
}

// Rounded down: a plan should fit in its time.
const inFives = (n) => (n < 5 ? Math.floor(n) : Math.floor(n / 5) * 5);

// How many to plan for in this many minutes, at this many minutes each.
export const planFor = (minutes, each) => inFives(minutes / each);

// The times worth offering: long enough for one, too short for all that is
// left. each: minutes for one with the share above in it; null while there is
// no pace yet, when each time is offered without a number.
export function plansFor({ each, left }) {
  if (each === null) return left > PACE_FROM ? TIMES.map((minutes) => ({ minutes, count: null })) : [];
  return TIMES.map((minutes) => ({ minutes, count: planFor(minutes, each) })).filter(({ count }) => count >= 1 && count < left);
}

// "about 3 hours", "about 1 and a half hours", "about 25 minutes"; '' for
// what is over before it needs planning.
export function aboutWords(minutes) {
  if (minutes < 8) return '';
  if (minutes < 53) return `about ${Math.round(minutes / 5) * 5} minutes`;
  if (minutes < 75) return 'about 1 hour';
  if (minutes < 105) return 'about 1 and a half hours';
  return `about ${Math.round(minutes / 60).toLocaleString('en-GB')} hours`;
}

export const timeWords = (minutes) => (minutes < 60 ? `${minutes} minutes` : minutes === 60 ? '1 hour' : `${minutes / 60} hours`);
