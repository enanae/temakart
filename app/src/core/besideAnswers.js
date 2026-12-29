// What stands beside every answer: the background columns the person chose to
// show, and the id from the data file. De-identify looked only at the answers
// until 29 Dec 2026, so "Alta" could be replaced in a quote and still stand
// under it (backlog 26.5). A column is looked at when one of its values is on
// the lists of names, places and institutions, or looks like a course code,
// and when fewer than five students share a value (small groups; the UK Data
// Service and Sikt both advise a wider category there).
//
// A column is decided on as a whole: with only one value covered, the reader
// works it out from the others. A value shows as [group 1], the same for every
// student in the group. Placeholders in the answers are numbered within one
// student's answers, so a [place 1] here would look like the [place 1] in the
// quote above it.
import { keyOf, reasonsFor } from './identifyingWords.js';
import { Ticks, groupValues, NONE } from './ticks.js';

export const FEW_STUDENTS = 5;

const WORDS = /[\p{L}\p{N}][\p{L}\p{N}-]*/gu;
const POINTS_TO_SOMEONE = new Set(['name', 'surname', 'place', 'institution', 'course']);
const reasonsIn = (value) => [...new Set([...value.matchAll(WORDS)].flatMap((m) => reasonsFor(m[0], m.index === 0)).filter((reason) => POINTS_TO_SOMEONE.has(reason)))];

// The values of one column, in the file's order, with how many students each
// has: [{ value, students, reasons }].
function valuesOf(answers, name) {
  const people = new Map();
  for (const { personId, background } of answers) {
    for (const value of groupValues(background?.[name])) {
      if (value === NONE) continue;
      if (!people.has(value)) people.set(value, new Set());
      people.get(value).add(personId);
    }
  }
  return [...people].map(([value, ids]) => ({ value, students: ids.size, reasons: reasonsIn(value) }));
}

// The columns beside the answers: [{ name, values, reasons, few }], few being the
// values that fewer than five students share. answers: [{ personId, background }].
export const columnsBeside = (answers, names) => names.map((name) => {
  const values = valuesOf(answers, name);
  return { name, values, reasons: [...new Set(values.flatMap((v) => v.reasons))], few: values.filter((v) => v.students < FEW_STUDENTS) };
});

// Those that can identify a student on their own, to decide on.
const isAsked = ({ reasons, few }) => reasons.length > 0 || few.length > 0;
export const columnsToCheck = (answers, names) => columnsBeside(answers, names).filter(isAsked);

// An id such as "kari.nordmann@uni.no" or "Interview Kari.docx" names the
// student. Only names on the lists count, and only where a word of the id is
// one, so "INT-001" and "a3kari9x" are left alone.
const ID_WORDS = /\p{L}+/gu;
const standsAlone = (id, { index, 0: word }) => !/\p{N}/u.test(id[index - 1] ?? '') && word.length > 2;
const isNamed = (id) => id.includes('@') || [...id.matchAll(ID_WORDS)].some((m) => standsAlone(id, m) && reasonsFor(m[0], false).some((r) => r === 'name' || r === 'surname'));
export const idsNameStudents = (answers) => [...new Set(answers.map((a) => String(a.personId)))].some(isNamed);

const REPLACE = 'replace';
const NOT = 'not';

// The person's decisions on the columns, kept with the project:
// { column: { choice, numbers: { value: n }, labels: { value: label } } }.
export class ColumnDecisions {
  constructor(json = {}) { this.byName = structuredClone(json); }

  toJSON() { return this.byName; }

  isChecked(name) { return Boolean(this.byName[name]) && !this.byName[name].unchecked; }

  isReplaced(name) { return this.byName[name]?.choice === REPLACE; }

  // column: from columnsToCheck.
  replace({ name, values }) {
    const numbers = Object.fromEntries(values.map(({ value }, i) => [value, i + 1]));
    this.byName = { ...this.byName, [name]: { choice: REPLACE, numbers, labels: {} } };
  }

  markNotIdentifying({ name }) { this.byName = { ...this.byName, [name]: { choice: NOT } }; }

  undo(name) {
    const { [name]: _gone, ...rest } = this.byName;
    this.byName = rest;
  }

  // labels: { value: what the person typed }. An empty label goes back to the
  // numbered placeholder. Values with the same label are one group from now on.
  relabel(name, labels) {
    const typed = Object.entries(labels).map(([value, label]) => [value, label.trim()]).filter(([, label]) => label);
    this.byName = { ...this.byName, [name]: { ...this.byName[name], labels: Object.fromEntries(typed) } };
  }

  // A copy where every column nobody has decided on is replaced too, for the
  // report and saved files.
  withUncheckedCovered(columns) {
    const copy = new ColumnDecisions(this.byName);
    for (const column of columns.filter(({ name }) => !this.isChecked(name))) {
      copy.replace(column);
      copy.byName[column.name].unchecked = true;
    }
    return copy;
  }

  labelFor(name, value) {
    const { numbers, labels } = this.byName[name];
    // A value that came with a later version of the file gets the next number.
    numbers[value] ??= Math.max(0, ...Object.values(numbers)) + 1;
    return Object.hasOwn(labels, value) ? labels[value] : `[group ${numbers[value]}]`;
  }

  // One student's value as a reader sees it.
  shown(name, value) {
    if (!this.isReplaced(name) || !String(value ?? '')) return value;
    if (value instanceof Ticks) return new Ticks([...new Set(value.labels.map((label) => this.labelFor(name, label)))]);
    return this.labelFor(name, String(value));
  }

  // Whether a reader can read anything in this column, and what: a numbered
  // placeholder says nothing about the student, a label the person wrote does.
  isReadable(name) { return !this.isReplaced(name) || Object.keys(this.byName[name].labels).length > 0; }

  readable(name, value) {
    if (!this.isReplaced(name)) return String(value ?? '');
    const { labels } = this.byName[name];
    const values = value instanceof Ticks ? value.labels : [String(value ?? '')];
    return values.map((one) => (Object.hasOwn(labels, one) ? labels[one] : '')).join('; ');
  }

  // A copy with one more column replaced, to see what that would change.
  withReplaced(name) {
    const copy = new ColumnDecisions(this.byName);
    copy.replace({ name, values: [] });
    return copy;
  }

  // Text the app wrote about a group ("Studiested: Alta") as a reader sees it.
  shownInText(text) {
    return Object.keys(this.byName).filter((name) => this.isReplaced(name)).reduce((line, name) => Object.keys(this.byName[name].numbers)
      .sort((a, b) => b.length - a.length)
      .reduce((so, value) => so.replaceAll(`${name}: ${value}`, `${name}: ${this.labelFor(name, value)}`), line), text);
  }

  // Values that are readable in this column although the same word is replaced
  // in the answers. isReplacedWord(key): from Deidentification.
  readableHere({ name, values }, isReplacedWord) {
    if (!this.isChecked(name) || this.isReplaced(name)) return [];
    return values.map(({ value }) => value).filter((value) => isReplacedWord(keyOf(value)));
  }
}

// The answers as a reader sees what stands beside them. personId stays the
// key everything is found by; idInFile is what may be shown, null when the ids
// name students. columns: ColumnDecisions.
export function answersForReaders(answers, columns) {
  const named = idsNameStudents(answers);
  return answers.map((answer) => ({
    ...answer,
    idInFile: named ? null : String(answer.personId),
    background: Object.fromEntries(Object.entries(answer.background ?? {}).map(([name, value]) => [name, columns.shown(name, value)])),
  }));
}

// What a file says in the place of an id that names the student.
export const ID_LEFT_OUT = 'left out: names the student';
export const idForFile = (answer) => (answer.idInFile === null ? ID_LEFT_OUT : String(answer.idInFile ?? answer.personId));

// Takes ids that name students out of text the app wrote ("student
// kari@uni.no" becomes "student 046"). numbers: personId -> number.
const escaped = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export function withoutNamedIds(answers, numbers) {
  const ids = [...new Set(answers.map((a) => String(a.personId)))].filter(isNamed).sort((a, b) => b.length - a.length);
  if (!ids.length) return (text) => text;
  const pattern = new RegExp(`(?<![\\p{L}\\p{N}])(?:student )?(${ids.map(escaped).join('|')})(?![\\p{L}\\p{N}])`, 'gu');
  return (text) => text.replace(pattern, (_, id) => `student ${numbers.get(id) ?? ''}`.trim());
}
