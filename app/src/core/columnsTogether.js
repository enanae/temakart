// What the background columns say together (backlog 32.1, 29 Dec 2026). Each
// column can be harmless while the three of them point to one student. De-identify
// looked at one column at a time, and the small groups were counted only when a
// file was saved. The rule is the threshold rule of statistical disclosure
// control (k-anonymity, Samarati and Sweeney 1998): fewer than five students
// with the same values. It says nothing about the words of an answer.
//
// Only what a reader can read counts: a value that shows as [group 1] is not
// known, a label of the person's own is. Nobody has to decide: until the person
// says otherwise, the columns are left out for the students in small groups
// (local suppression), as words not checked yet are covered.
import { FEW_STUDENTS } from './besideAnswers.js';

// The key of a student's group, from the group columns shown in the file.
export const groupKeyOf = (background, groupNames) => groupNames.map((name) => `${name}: ${background?.[name] || '(none)'}`).join(' · ');

export const LEFT_OUT = 'left out: a group of fewer than five students';

// One column cannot make a group together with itself: its own small groups
// are decided on as a column.
const FEWEST_COLUMNS = 2;

// answers: [{ personId, background }] with the values of the data file; names:
// the columns shown beside an answer; columns: ColumnDecisions, with the
// columns not decided on covered. Returns { names: the columns a reader can
// read, small: how many students are in a small group, alone, total, fewest: how
// many students the smallest group has, isSmall(answer) }.
export function columnsTogether(answers, names, columns) {
  const readable = names.filter((name) => columns.isReadable(name));
  const keyOf = (answer) => JSON.stringify(readable.map((name) => columns.readable(name, answer.background?.[name])));
  const groups = new Map();
  for (const answer of answers) {
    const key = keyOf(answer);
    if (!groups.has(key)) groups.set(key, new Set());
    groups.get(key).add(answer.personId);
  }
  const counted = readable.length >= FEWEST_COLUMNS;
  const sizeOf = (answer) => groups.get(keyOf(answer))?.size ?? 0;
  const studentsWith = (fits) => (counted ? new Set(answers.filter((a) => fits(sizeOf(a))).map((a) => a.personId)).size : 0);
  return {
    names: readable,
    small: studentsWith((size) => size < FEW_STUDENTS),
    alone: studentsWith((size) => size === 1),
    fewest: Math.min(...[...groups.values()].map((students) => students.size)),
    total: new Set(answers.map((a) => a.personId)).size,
    isSmall: (answer) => counted && sizeOf(answer) < FEW_STUDENTS,
  };
}

// How many students are left in small groups if one more column is replaced
// with placeholders.
export const smallWithout = (answers, names, columns, name) => columnsTogether(answers, names, columns.withReplaced(name)).small;

// The person chose to show the columns for the students in small groups too.
// It stands only for what they were told: other columns, or more students in
// small groups, and the columns are left out again. shown: { names, small }.
export const isShownAnyway = (shown, together) => Boolean(shown) && together.small <= shown.small && together.names.join('\n') === shown.names.join('\n');

// The groups a file leaves out, as keys of groupKeyOf. answers: as in the data
// file, asShown: the same answers as a reader sees them, in the same order;
// kept: groups the person kept one by one in an earlier version.
export function groupsToLeaveOut(answers, asShown, names, together, kept = {}) {
  const keys = asShown.filter((_, i) => together.isSmall(answers[i])).map(({ background }) => groupKeyOf(background, names));
  return new Set(keys.filter((key) => kept[key] !== 'keep'));
}

export const listedNames = (names) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]);

// What stands beside a quote about a student's groups: [[name, value]] as
// texts. Columns that are left out are named once, not one by one.
export const groupTexts = (groups) => (groups.length && groups.every(([, value]) => value === LEFT_OUT) ? [`${listedNames(groups.map(([name]) => name))} ${LEFT_OUT}`] : groups.map(([name, value]) => `${name}: ${value}`));
