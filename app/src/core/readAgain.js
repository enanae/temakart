// Reading coded answers again, picked at random (plan 10, session 2A, 30 Dec
// 2026). After an hour of going back, nine of nine simulated users still did
// not know whether their coding was thorough: they knew what they had added,
// and not what that said about the answers they had not looked at. A random
// few say something about all of them (sampling inspection), whether the
// person changes much or nothing.
//
// The codes stay in view. In a reading test the changes then told a hurried
// project (6, 5 and 12 of 30 answers) from a thorough one (0, 0 and 5). Coded
// afresh with the codes hidden, both looked alike.
//
// Nothing here says that coding is thorough, or right: it holds what this
// person changed when reading again.
import { randomPlace } from './answers.js';
import { count } from './counted.js';
import { UNCODED } from './uncoded.js';

// Answers opened without a code are read again in the same way, on their own
// (in eleven of eleven simulated sessions people read some of those too): counted
// together, the many with nothing to code would hide what the others show.

// The Read choice (project.codingPattern) that reads the coded ones.
export const READ_AGAIN = 'readAgain';
export const CODED = 'coded';
export const WITHOUT_CODE = 'uncoded';

// Which of the two the person is reading, or null.
export function readingAgainNow({ codingPattern, readAgain }) {
  if (codingPattern === READ_AGAIN) return CODED;
  return codingPattern === UNCODED && readAgain[WITHOUT_CODE] ? WITHOUT_CODE : null;
}

const TEN = 10;
// After ten, two of three simulated readers of the hurried project had met one
// change and would have stopped; after thirty all three read on.
export const FIRST_PLACES = 30;

// Where codes are decided or tested in another way: with exclusive values or
// blind reliability tests (Krippendorff 2019; Boyatzis 1998), by constant
// comparison and theoretical sampling (grounded theory), across the whole pool
// of accounts (phenomenography, Åkerlind 2012), or by word (summative).
const METHODS_WITH_OTHER_WAYS = new Set(['quant', 'gt', 'phen', 'sum']);
export const suitsReadingAgain = (method) => Boolean(method) && !METHODS_WITH_OTHER_WAYS.has(method.id) && method.kind !== 'reliability';

// project.readAgain: { coded, uncoded }, each null until it is begun, then
// { at, more, drawn: [{ id, added, removed, done, before }] }
// more: places asked for after all were filled. done: open long enough to be
// read, or changed. before: the codes it had when it was opened, while it is
// open. was: the same, kept once they were changed: an answer that has them
// back, as after Undo, was not changed.
export const startedReadingAgain = (at = Date.now()) => ({ at, more: 0, drawn: [] });
export const readAgainFrom = (saved) => Object.fromEntries([CODED, WITHOUT_CODE].map((which) => [which, Array.isArray(saved?.[which]?.drawn) ? saved[which] : null]));
const begun = ({ readAgain }) => Object.values(readAgain).filter(Boolean);

const PART = '\u0000'; // between a code and the part of the answer it is on
const codesNow = ({ codes }, id) => [
  ...codes.wholeCodesOf(id),
  ...codes.segmentsOf(id).flatMap(({ from, to, codes: names }) => names.map((name) => `${name}${PART}${from}-${to}`)),
];

const sameCodes = (one, other) => one.length === other.length && one.every((code) => other.includes(code));

// { added, removed, done } as it is now, also for the answer that is open.
export function stateOf(project, entry) {
  const now = entry.was || entry.before ? codesNow(project, entry.id) : null;
  if (entry.was && sameCodes(now, entry.was)) return { ...entry, added: false, removed: false };
  if (!entry.before) return entry;
  const added = entry.added || now.some((code) => !entry.before.includes(code));
  const removed = entry.removed || entry.before.some((code) => !now.includes(code));
  return { ...entry, added, removed, done: entry.done || added || removed };
}

const isChanged = ({ added, removed }) => Boolean(added || removed);

export function openAgain(project, id, which) {
  const { drawn } = project.readAgain[which];
  const entry = drawn.find((other) => other.id === id);
  if (entry) entry.before = codesNow(project, id);
  else drawn.push({ id, before: codesNow(project, id) });
}

// Left, or open long enough to be read: { read }.
export function settleAgain(project, id, { read = false, leave = true } = {}) {
  for (const sample of begun(project)) {
    sample.drawn = sample.drawn.map((entry) => {
      if (entry.id !== id || !entry.before) return entry;
      const { before, ...state } = stateOf(project, entry);
      return { ...state, done: state.done || read, ...(isChanged(state) ? { was: state.was ?? before } : {}), ...(leave ? {} : { before }) };
    });
  }
}

// A code renamed or merged elsewhere is no change of the answer that is open.
export function renameInReadAgain(project, old, name) {
  const renamed = (code) => {
    const [itsName, ...part] = code.split(PART);
    return [itsName === old ? name : itsName, ...part].join(PART);
  };
  for (const entry of begun(project).flatMap(({ drawn }) => drawn)) {
    entry.before &&= entry.before.map(renamed);
    entry.was &&= entry.was.map(renamed);
  }
}

// Thirty places, and ten more for as long as the last ten held a change: the
// places left empty show that reading on still changes something (a run of
// answers that adds nothing, as in Guest, Namey and Chen 2020; the length of
// the run is a choice and guarantees nothing).
function placesFor(read, more, all) {
  let places = FIRST_PLACES;
  const heldChange = (to) => read.slice(to - TEN, to).some(isChanged);
  while (read.length >= places && heldChange(places)) places += TEN;
  return Math.min(all, Math.max(places, more));
}

// How many answers there are to pick from: those of its kind now, and those
// read again that have changed kind since.
function answersToPick({ codes, readAnswers }, which, drawn) {
  const isOfKind = (id) => (codes.codesOf(id).length > 0) === (which === CODED);
  const inAll = which === CODED ? codes.byAnswer.size : [...readAnswers].filter(isOfKind).length;
  return inAll + drawn.filter(({ id }) => !isOfKind(id)).length;
}

// { drawn, read, places, of, done, changed, isFull } or null before it is begun.
// read: those that were open long enough, in order; the others fill no place.
export function readAgainSoFar(project, which = CODED) {
  const sample = project.readAgain[which];
  if (!sample) return null;
  const drawn = sample.drawn.map((entry) => stateOf(project, entry));
  const read = drawn.filter(({ done }) => done);
  const of = answersToPick(project, which, drawn);
  const places = placesFor(read, sample.more, of);
  return { drawn, read, places, of, done: read.length, changed: read.filter(isChanged).length, isFull: read.length >= places };
}

function firstDrawn(ids, seed) {
  const places = new Map(ids.map((id) => [id, randomPlace(`${seed} ${id}`)]));
  return ids.reduce((first, id) => (places.get(id) < places.get(first) ? id : first));
}

// The answer to read next, or null when every place is filled: one not read
// again yet, in an order drawn at the start, then one left too soon. Never the
// one that is open: there would be no move to it, and it would get no mark.
export function nextAgain(project, ids, current, which = CODED) {
  const { drawn, places } = readAgainSoFar(project, which);
  const picked = new Set(drawn.map(({ id }) => id));
  const left = ids.filter((id) => !picked.has(id) && id !== current);
  if (drawn.length < places && left.length) return firstDrawn(left, project.readAgain[which].at);
  return drawn.find(({ id, done }) => !done && id !== current)?.id ?? null;
}

export function askForMore(project, which) {
  const sample = project.readAgain[which];
  sample.more = sample.drawn.length + TEN;
}

// What was done, in the same words in the audit trail and the methods section.
const wordsOf = {
  [CODED]: ({ changed }) => (changed ? `changed the codes of ${changed}` : 'changed no codes'),
  [WITHOUT_CODE]: ({ changed }) => `coded ${changed || 'none'} of them`,
};
const inWords = (soFar, which) => wordsOf[which](soFar);

// For the methods section: what was done, and nothing on what it proves.
export function readAgainSentences(project) {
  return [[CODED, 'coded answers', ', with their codes in view'], [WITHOUT_CODE, 'answers without a code', '']]
    .map(([which, name, how]) => ({ which, name, how, soFar: readAgainSoFar(project, which) }))
    .filter(({ soFar }) => soFar?.done)
    .map(({ which, name, how, soFar }) => `I read ${soFar.done} of the ${soFar.of.toLocaleString('en-GB')} ${name} again, picked at random${how}, and ${inWords(soFar, which)}.`);
}

// One line in the audit trail for all of it, kept up to date.
const ANSWERS = {
  [CODED]: ['coded answer', 'coded answers'],
  [WITHOUT_CODE]: ['answer without a code', 'answers without a code'],
};
const HOW = ' again, picked at random: ';
export const answersReadAgain = ({ done }, which) => count(done, ...ANSWERS[which]);
const isTrailOf = (which, { text }) => ANSWERS[which].some((name) => text.includes(`${name}${HOW}`));
export function recordReadAgain(project, which) {
  const soFar = readAgainSoFar(project, which);
  if (!soFar?.done) return;
  const text = `Read ${answersReadAgain(soFar, which)}${HOW}${inWords(soFar, which)}`;
  const line = project.history.entries.findLast((entry) => entry.at >= project.readAgain[which].at && isTrailOf(which, entry));
  if (line) Object.assign(line, { text, at: Date.now() });
  else project.history.add(text);
}

// Reading time at a speed few people reach, so that no reader is told off:
// adults read about 238 words a minute (Brysbaert 2019).
const FAST_WORDS_A_MINUTE = 450;
export const fastestReading = (words) => Math.min(20_000, Math.max(1500, (60_000 * words) / FAST_WORDS_A_MINUTE));
