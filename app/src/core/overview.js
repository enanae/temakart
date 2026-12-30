// The project overview (design round 9, direction B, 6 December 2026): the
// page a kept project opens on. It answers the questions of re-orientation
// after a break (what did I do last, where was I, what is the data like,
// how far have I come) from what the project already keeps: the audit
// trail, the coding times, the read answers and the codes. It adds no new
// kind of record. Pure functions: the page is ui/coding/homeTab.js.

import { isModelTrailLine } from './computerTools.js';
import { definesEachCode } from './kindRules.js';

// Entries closer together than this belong to one working session.
export const SESSION_GAP = 2 * 60 * 60 * 1000;

// The audit trail says what the method calls a code (Mayring: a category).
const trailPatterns = (noun) => {
  const code = [...new Set(['code', noun])].join('|');
  return {
    made: new RegExp(`^Made the (?:${code}) “(.+)”$`),
    removed: new RegExp(`^Removed the (?:${code}) “(.+)”$`),
    renamed: new RegExp(`^Renamed the (?:${code}) “(.+)” to “(.+)”$`),
    merged: new RegExp(`^Merged the (?:${code}) “(.+?)” into “(.+?)”`),
  };
};

// The codes made in a session that still exist at its end, under their
// latest names: a code made and removed again (or merged away) is not
// reported as made (live walk, 7 December 2026).
function codesStillMade(inSession, noun) {
  const { made: MADE, removed: REMOVED, renamed: RENAMED, merged: MERGED } = trailPatterns(noun);
  const made = [];
  for (const { text } of inSession) {
    const [, added] = text.match(MADE) ?? [];
    const [, removed] = text.match(REMOVED) ?? text.match(MERGED) ?? [];
    const [, from, to] = text.match(RENAMED) ?? [];
    if (added && !made.includes(added)) made.push(added);
    if (removed && made.includes(removed)) made.splice(made.indexOf(removed), 1);
    if (from && made.includes(from)) made[made.indexOf(from)] = to;
  }
  return made;
}

// The last working session, from the audit trail and the coding times:
// { start, end, minutes, answersCoded, answersAgain, codesMade: [names], codesUsed: [names as
// the coding times keep them, newest first], lastCodes: the first of these, lastSteps: [text] },
// or null for a project with no entries yet.
// codingTimes: { answerId: { code: milliseconds } }.
// noun: what the method calls a code in the audit trail.
export function lastSession(trail, codingTimes = {}, { gap = SESSION_GAP, noun = 'code' } = {}) {
  // What the computer wrote by itself on opening the file is nobody's work.
  const entries = trail.filter((entry) => !isModelTrailLine(entry.text));
  if (!entries.length) return null;
  // Round 78 re-measure (9 Dec): the audit trail names only new codes, so a
  // two-hour session spent coding with codes already made read as "about 7
  // minutes" beside "coded 206 answers". The session's span is taken from
  // the audit trail and the coding times together.
  const times = [...entries.map((e) => e.at), ...Object.values(codingTimes).flatMap((byCode) => Object.values(byCode))].filter(Number.isFinite).sort((a, b) => a - b);
  let first = times.length - 1;
  while (first > 0 && times[first] - times[first - 1] < gap) first -= 1;
  const start = times[first];
  const end = times.at(-1);
  const inSession = [...entries].filter((e) => e.at >= start).sort((a, b) => a.at - b.at);
  const coded = Object.values(codingTimes).map((byCode) => Object.values(byCode)).filter((at) => Math.max(...at) >= start);
  const answersCoded = coded.length;
  // Of these, the ones that had a code already (29 Dec 2026).
  const answersAgain = coded.filter((at) => Math.min(...at) < start).length;
  const codesMade = codesStillMade(inSession, noun);
  const codesUsed = codesUsedSince(codingTimes, start);
  // The same change made twice is said once.
  const lastSteps = [...new Set(inSession.reverse().map((e) => e.text))].slice(0, 3);
  return { start, end, minutes: Math.round((end - start) / 60000), answersCoded, answersAgain, codesMade, codesUsed, lastCodes: codesUsed.slice(0, LAST_CODES), lastSteps };
}

// The codes used last, each once. The coding times are kept per answer.
const LAST_CODES = 3;
function codesUsedSince(codingTimes, since) {
  const uses = Object.values(codingTimes).flatMap((byCode) => Object.entries(byCode)).filter(([, at]) => at >= since);
  return [...new Set(uses.sort((a, b) => b[1] - a[1]).map(([code]) => code))];
}

// The codes used last, newest first, each with the answer it was last put
// on: { code, answerId }. A code taken off that answer since is left out.
export function usedLast(project, most) {
  const newest = new Map();
  for (const [answerId, times] of Object.entries(project.codingTimes.byAnswer)) {
    for (const code of project.codes.codesOf(answerId)) {
      const at = times[code.toLocaleLowerCase()];
      if (at !== undefined && !(newest.get(code)?.at >= at)) newest.set(code, { code, answerId, at });
    }
  }
  return [...newest.values()].sort((a, b) => b.at - a.at).slice(0, most).map(({ code, answerId }) => ({ code, answerId }));
}

export const wordCount = (text) => (String(text).match(/[\p{L}\p{N}]+/gu) ?? []).length;

const median = (sorted) => sorted[Math.floor(sorted.length / 2)] ?? 0;

// The median length of a student's whole interview in words (all their
// answers together), kept per list of answers.
const medians = new WeakMap();
export function medianInterviewWords(answers) {
  if (!medians.has(answers)) {
    const byPerson = new Map();
    for (const a of answers) byPerson.set(a.personId, (byPerson.get(a.personId) ?? 0) + wordCount(a.text));
    medians.set(answers, median([...byPerson.values()].sort((x, y) => x - y)));
  }
  return medians.get(answers);
}

// The data as one table: questions as columns, bands of students (in
// their blind numbers' order) as rows. Each cell counts answers, read and
// coded, with no interview text, so the table is safe on a shared screen
// before de-identification. Each question also has its totals and the
// median length of its answers in words.
// answers: [{ id, personId, question, text }]; numberOf(personId): the
// student's blind number ('007'); read and coded: Sets of answer ids.
// Round 9 follow-up (6 Dec): at most this many rows, so the table stays
// about one phone screen; a square then holds more students, in steps of 5.
export const GRID_ROWS = 8;
export function gridBand(students, rows = GRID_ROWS) {
  return Math.max(10, Math.ceil(students / rows / 5) * 5);
}

export function dataGrid(answers, numberOf, read, coded, band = 10) {
  const questions = [...new Set(answers.map((a) => a.question))];
  const people = [...new Set(answers.map((a) => a.personId))].sort((a, b) => Number(numberOf(a)) - Number(numberOf(b)));
  const count = (list) => ({ answers: list.length, read: list.filter((a) => read.has(a.id)).length, coded: list.filter((a) => coded.has(a.id)).length });
  const totals = questions.map((question) => {
    const list = answers.filter((a) => a.question === question);
    return { question, ...count(list), medianWords: median(list.map((a) => wordCount(a.text)).sort((x, y) => x - y)) };
  });
  const rows = [];
  for (let i = 0; i < people.length; i += band) {
    const group = new Set(people.slice(i, i + band));
    const cells = questions.map((question) => {
      const here = answers.filter((a) => a.question === question && group.has(a.personId));
      return { question, ...count(here), ids: here.map((a) => a.id) };
    });
    rows.push({ from: numberOf(people[i]), to: numberOf(people[Math.min(i + band, people.length) - 1]), cells });
  }
  return { questions, totals, rows };
}

// The counts a codebook review starts from.
// Plan 4, week 3 (teachers: Mayring 2014, Neuendorf 2017): a definition
// that only repeats the code's name ("Teamwork." for "teamwork", or "Talks
// about teamwork.") does not define it, so the codebook step's ring does
// not fill for it.
const plainWords = (text) => String(text ?? '').toLowerCase().replace(/[^\p{L}\p{N} ]+/gu, ' ').replace(/\b(talks?|says?|about|the|student|students|mentions?)\b/g, ' ').replace(/\s+/g, ' ').trim();
export function defines(code, definition) {
  const words = plainWords(definition);
  return Boolean(words) && words !== plainWords(code);
}

// Week 3 re-measure: the codes counted as the Codebook step counts them,
// those only in the codebook included, so its screen and the step list agree.
export function codebookCounts(project) {
  const names = project.codes.names();
  const every = project.codeNames?.() ?? names;
  const undefinedCodes = every.filter((code) => !defines(code, project.codeCards.of(code).definition)).length;
  return {
    codes: every.length,
    categories: project.categories.categories.length,
    loose: project.categories.loose(names).length,
    undefinedCodes,
    toDefine: definesEachCode(project.method) ? undefinedCodes : 0, // what is left as work
  };
}
