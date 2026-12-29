// Epic D0, framework method: the framework matrix (Gale et al.
// 2013). One row per student, one column per code of the working
// analytical framework, and in each cell a short summary the person
// writes while charting. Codes are grouped by category: the
// method keeps one sheet per category. A cell is kept by student and code
// name, never with interview text: the summary is the person's own words.
import { placeholderNote } from './deidentify.js';
import { sameName } from './names.js';
import { JudgementBook } from './judgements.js';
import { groupKeyOf, LEFT_OUT } from './columnsTogether.js';
import { idForFile } from './besideAnswers.js';
import { lettersFor, withoutWho } from './forReaders.js';
import { studentsReadForCoding } from './readForCoding.js';
import { quoteText } from './quotes.js';

export const SUMMARY = 'summary';

// Design round 64 (F7): the study's questions are the first columns of the
// framework, above the codes. Rapid qualitative analysis (Hamilton 2013;
// Gale et al. 2019) charts a summary per case and question or
// domain without line-by-line coding; with a few fixed questions, they are
// the natural framework. A question column is a label 'question:<text>'.
export const QUESTION_COLUMN = 'question:';
export const questionColumn = (question) => `${QUESTION_COLUMN}${question}`;
export const isQuestionColumn = (label) => String(label).startsWith(QUESTION_COLUMN);
export const columnName = (label) => (isQuestionColumn(label) ? String(label).slice(QUESTION_COLUMN.length) : label);

// The questions of the file, in file order (answers with a question).
export function questionsOf(answers = []) {
  return [...new Set(answers.map((a) => a.question).filter((q) => q != null && String(q).trim()))].map(String);
}

// Whether the answer belongs in the column: its question for a question
// column, else it has the code.
const inColumn = (project, answer, label) => (isQuestionColumn(label)
  ? String(answer.question ?? '') === columnName(label) && Boolean(answer.text?.trim())
  : project.codes.codesOf(answer.id).some((c) => sameName(c, label)));

// Since design round 57 a cell is a judgement in the one store: the whole
// student (unit) under a code (label), with the summary as its value.
// Saved projects from before kept { cells: { personId: { code: summary } } }.
export class FrameworkMatrix {
  constructor(book = new JudgementBook()) {
    this.book = book;
  }

  static fromJSON(json, book = new JudgementBook()) {
    const matrix = new FrameworkMatrix(book);
    for (const [personId, row] of Object.entries(json?.cells ?? {})) {
      for (const [code, text] of Object.entries(row)) matrix.set(personId, code, String(text));
    }
    return matrix;
  }

  cellOf(personId, code) {
    return this.book.where({ role: SUMMARY }).find((j) => j.unit.student === String(personId) && sameName(j.label, code)) ?? null;
  }

  summary(personId, code) {
    return this.cellOf(personId, code)?.value ?? '';
  }

  // Returns true when the summary changed. An empty summary clears the cell.
  set(personId, code, text) {
    const clean = text.trim();
    if (this.summary(personId, code) === clean) return false;
    const cell = this.cellOf(personId, code);
    if (cell) this.book.remove(cell.unit, cell.label, SUMMARY);
    if (clean) this.book.add({ unit: { student: personId }, label: code, role: SUMMARY, value: clean });
    return true;
  }

  // Story B1: the cell is judged again as it stands (its time is now).
  restamp(personId, code) {
    const cell = this.cellOf(personId, code);
    if (!cell) return false;
    this.book.remove(cell.unit, cell.label, SUMMARY);
    this.book.add({ unit: cell.unit, label: cell.label, role: SUMMARY, value: cell.value });
    return true;
  }

  // Cells follow a code that is renamed, or merged into another. Where
  // both codes have a summary for a student, both are kept, one after the
  // other, so no summary is lost.
  moveCode(from, to) {
    for (const { personId } of this.all().filter((cell) => sameName(cell.code, from))) {
      const old = this.summary(personId, from);
      if (sameName(from, to)) {
        this.set(personId, from, '');
        this.set(personId, to, old);
        continue;
      }
      const there = this.summary(personId, to);
      this.set(personId, from, '');
      this.set(personId, to, there ? `${there}\n${old}` : old);
    }
  }

  // Every summary, for the check before export: [{ personId, code, text }].
  all() {
    return this.book.where({ role: SUMMARY }).map((j) => ({ personId: j.unit.student, code: j.label, text: j.value }));
  }

  // { personId: { code: summary } }, as the matrix reads.
  get cells() {
    const cells = {};
    for (const { personId, code, text } of this.all()) (cells[personId] ??= {})[code] = text;
    return cells;
  }
}

// The working framework as the matrix shows it: each category with its codes,
// then the codes in no category yet. [{ category: … | null, codes }].
// With answers, the questions are one more sheet ({ byQuestion: true,
// codes: question columns }); charting can start there, before any code.
// Returning-user walk (9 Dec, cause 1): it comes last, so the framework's
// own categories lead once they exist (Gale et al. 2013: one chart per
// category, students by codes).
export function matrixSheetsOf(project, answers = null) {
  const codes = project.codeNames();
  const categories = project.categories.categories
    .map((category) => ({ category, codes: codes.filter((code) => category.codes.some((c) => sameName(c, code))) }))
    .filter((sheet) => sheet.codes.length);
  const loose = project.categories.loose(codes);
  const questions = answers ? questionsOf(answers).map(questionColumn) : [];
  return [
    ...categories,
    ...(loose.length ? [{ category: null, codes: loose }] : []),
    ...(questions.length ? [{ category: null, byQuestion: true, codes: questions }] : []),
  ];
}

// Which sheet: the same name for it in charting, interpreting and the report.
export const sheetKey = ({ category, byQuestion = false }) => (byQuestion ? 'questions' : category ? `category:${category.id}` : 'loose');

// True when a cell under a question column holds a summary.
export const chartedByQuestion = (project) => project.matrix.all().some((cell) => isQuestionColumn(cell.code));

// The students whose answers have the code (or answer the question of a
// question column), in file order, each with those answers:
// [{ personId, answers }]. answers: in file order.
export function studentsWithCode(project, answers, code) {
  const byStudent = new Map();
  for (const answer of answers) {
    if (!inColumn(project, answer, code)) continue;
    if (!byStudent.has(answer.personId)) byStudent.set(answer.personId, []);
    byStudent.get(answer.personId).push(answer);
  }
  return [...byStudent].map(([personId, list]) => ({ personId, answers: list }));
}

// The words behind a student's cell, in the order they were said: the parts
// that carry the code, or the whole answer where the code is on all of it
// (or the column is a question). answers: the student's answers in the
// column. [{ answerId, personId, from, to }].
export function codedWordsOf(project, answers, label) {
  return answers.flatMap(({ id, personId, text }) => {
    const whole = { answerId: id, personId, from: 0, to: text.length };
    if (isQuestionColumn(label) || project.codes.wholeCodesOf(id).some((c) => sameName(c, label))) return [whole];
    return project.codes.segmentsOf(id).filter((s) => s.codes.some((c) => sameName(c, label)))
      .map(({ from, to }) => ({ ...whole, from, to })).sort((a, b) => a.from - b.from);
  });
}

// Below this many words, a student's coded answers are already as short
// as a summary, so their own words stand in the cell until the researcher
// writes one (short survey answers, design round 11).
export const OWN_WORDS_BELOW = 12;

// The student's own words for a cell: their answers with the code, joined,
// when together they have fewer than OWN_WORDS_BELOW words; else null.
export function ownWordsOf(answers) {
  const text = answers.map((a) => a.text.trim()).filter(Boolean).join(' · ');
  const words = text.match(/[\p{L}\p{N}]+/gu)?.length ?? 0;
  return words > 0 && words < OWN_WORDS_BELOW ? text : null;
}

// Plan 4, week 3 (teachers, two rounds; Gale et al. 2013: charting
// summarises): a cell is charted only when it holds a summary in the
// researcher's words. The student's own words of a short answer still
// show in the cell, but do not count; nor does a summary copied word for
// word from the answer (the "pasting instead of charting" mistake). A
// short summary that keeps the student's words is charting, as Gale asks.
export const COPIED_WORDS = 8;
const plain = (text) => String(text ?? '').toLocaleLowerCase('nb').replace(/[“”"«»'’‘]/g, '').replace(/\s+/g, ' ').trim();
export function copiedFrom(summary, answers = []) {
  const s = plain(summary);
  if ((s.match(/[\p{L}\p{N}]+/gu)?.length ?? 0) < COPIED_WORDS) return false;
  return answers.some((a) => plain(a.text).includes(s));
}

// What a student's cell for the code holds: 'charted', 'copied' (a
// summary copied from the answer), 'own' (no summary; the short answer's
// own words stand in) or 'none' (no summary).
export function cellState(project, { personId, answers }, code) {
  const text = project.matrix.summary(personId, code);
  if (text) return copiedFrom(text, answers) ? 'copied' : 'charted';
  return ownWordsOf(answers) ? 'own' : 'none';
}

export function isCharted(project, student, code) {
  return cellState(project, student, code) === 'charted';
}

// How far charting has come for a code: charted cells, out of the
// students with the code.
export function chartedOf(project, answers, code) {
  const students = studentsWithCode(project, answers, code);
  return { charted: students.filter((s) => isCharted(project, s, code)).length, of: students.length };
}

// The same for a sheet (a category's codes), or every sheet: the one count of
// "charted" that the charting step, its step mark and the Report all use.
export function chartedIn(project, answers, codes) {
  return codes.map((code) => chartedOf(project, answers, code)).reduce((sum, c) => ({ charted: sum.charted + c.charted, of: sum.of + c.of }), { charted: 0, of: 0 });
}

// What a cell holds in the report and the spreadsheet. A student without
// the code has an empty cell, as in the method: nothing was indexed there.
export const CELL = Object.freeze({ NOT_INDEXED: '', NOT_CHARTED: '(no summary yet)' });
const quoted = (text) => `“${text}”`;

// A student's answers in a column.
export const answersIn = (project, answers, personId, label) => answers.filter((a) => a.personId === personId && inColumn(project, a, label));

// The matrix as sheets, for the Report step and the spreadsheet: one per
// category, every read student as a row (expert review F8: a student with
// nothing on a category keeps an empty row, which the method reads). context:
// { answers, numbers, groupNames }. shown(text): the person's text with
// its placeholders. Returns [{ key, name, category, labels, codes, rows: [{
// personId, student, groups, states, texts, cells: [text] }] }]. A text is
// what the cell itself says; a cell adds the quote chosen for it, as the
// file writes it.
export function matrixTables(project, { answers, numbers, groupNames, leaveOut = new Set() }, shown = (text) => text) {
  // shown(text, where): where says what the text is, for the check.
  const people = new Map();
  for (const answer of answers) if (!people.has(answer.personId)) people.set(answer.personId, answer);
  const theirs = (personId, code) => answersIn(project, answers, personId, code);
  const has = (personId, code) => theirs(personId, code).length > 0;
  const read = studentsReadForCoding(project, answers);
  // F9: the quotes chosen from a student's answers with the code.
  const quoteOf = (personId, code) => {
    const ids = new Set(theirs(personId, code).map((a) => a.id));
    const quote = project.quotes?.quotes.find((q) => ids.has(q.answerId));
    if (!quote) return '';
    const answer = answers.find((a) => a.id === quote.answerId);
    return ` · Quote: ${quoted(shown(quoteText(project.deid, quote, answer.text), 'quote'))}`;
  };
  // F7: the question sheet shows once a question cell is charted.
  const sheets = matrixSheetsOf(project, chartedByQuestion(project) ? answers : null);
  return sheets.map(({ category, codes, byQuestion = false }) => {
    const rows = [...people.values()].filter((p) => read.has(p.personId)).map((p) => {
      const { personId } = p;
      const states = codes.map((code) => (has(personId, code) ? cellState(project, { personId, answers: theirs(personId, code) }, code) : ''));
      const texts = codes.map((code, k) => {
        if (!states[k]) return CELL.NOT_INDEXED;
        if (states[k] === 'none') return CELL.NOT_CHARTED;
        return states[k] === 'own' ? quoted(shown(ownWordsOf(theirs(personId, code)), 'answer in the framework matrix')) : shown(project.matrix.summary(personId, code), 'summary in the framework matrix');
      });
      return {
        personId,
        idInFile: idForFile(p),
        student: `Student ${numbers.get(personId)}`,
        groups: groupNames.map((name) => (leaveOut.has(groupKeyOf(p.background, groupNames)) ? LEFT_OUT : String(p.background?.[name] || '(none)'))),
        states,
        texts,
        cells: codes.map((code, k) => `${texts[k]}${states[k] && states[k] !== 'own' ? quoteOf(personId, code) : ''}`),
      };
    });
    const name = byQuestion ? 'By question' : category ? shown(category.name, 'category name') : 'Codes in no category yet';
    return { key: sheetKey({ category, byQuestion }), name, category, byQuestion, labels: codes, codes: codes.map((code) => (byQuestion ? columnName(code) : shown(code, 'code name'))), rows };
  });
}

// Sheet names in a workbook: at most 31 characters, none of : \ / ? * [ ],
// and each one different.
export function sheetNames(names) {
  const used = new Set();
  return names.map((name) => {
    const base = name.replace(/[:\\/?*[\]]/g, ' ').trim().slice(0, 28) || 'Category';
    let candidate = base;
    for (let n = 2; used.has(candidate.toLocaleLowerCase('nb')); n += 1) candidate = `${base} ${n}`;
    used.add(candidate.toLocaleLowerCase('nb'));
    return candidate;
  });
}

// The first row with words in it, as the check before saving shows it.
function sampleRow(tables) {
  const row = tables.flatMap((t) => t.rows).find((r) => r.cells.some(Boolean));
  if (!row) return null;
  return { text: row.cells.find(Boolean), who: [row.student, row.idInFile, ...row.groups].join(', '), without: 'A letter for this student, such as “Student A”' };
}

// The spreadsheet: one sheet per category, as Gale et al. lay it
// out, and an About sheet. Returns { sheets, texts } (texts for the check
// before export).
export function matrixWorkbook(project, context) {
  const { leaveOutWho = false } = context;
  const plain = leaveOutWho ? withoutWho(context.answers) : (text) => text;
  const texts = [];
  const shown = (text, where) => {
    const out = plain(project.deid.shown(text, null));
    texts.push({ text: out, where });
    return out;
  };
  const tables = matrixTables(project, context, shown);
  const names = sheetNames(tables.map((t) => t.name));
  const letters = leaveOutWho ? lettersFor(tables.flatMap((t) => t.rows.map((r) => r.personId)), context.random) : null;
  const sheets = tables.map((t, i) => ({ name: names[i], rows: letters ? [
    ['Student', ...t.codes],
    ...[...letters].flatMap(([personId, letter]) => t.rows.filter((r) => r.personId === personId).map((r) => [letter, ...r.cells])),
  ] : [
    ['Student', 'Id in the file', ...context.groupNames, ...t.codes],
    ...t.rows.map((r) => [r.student, r.idInFile, ...r.groups, ...r.cells]),
  ] }));
  sheets.push({ name: 'About', rows: [
    ['About', ''],
    ['Framework matrix', 'One sheet per category, one row per student with an answer opened for coding, one column per code. Each cell is the researcher’s summary of what the student said about the code (charting, Gale et al. 2013).'],
    ...(tables.some((t) => t.byQuestion) ? [['By question', 'One column per question of the study. Each cell is the researcher’s summary of the student’s answer to the question, charted without line-by-line coding (rapid qualitative analysis, Hamilton 2013).']] : []),
    ['Empty cell', 'None of the student’s answers has the code (not indexed), or they are not opened for coding yet.'],
    ['Text in quotation marks', `The student’s own words: their answers with the code have fewer than ${OWN_WORDS_BELOW} words, so they stand in the cell until a summary is written. They do not count as charted.`],
    [CELL.NOT_CHARTED, 'The student’s answers have the code, but no summary was written yet.'],
    ...(letters ? [['Letters', 'Each student has a letter, the same on every sheet and in no order. Student numbers, ids and background information are left out; the researcher’s project keeps them.']] : []),
    ['De-identification', placeholderNote({ columns: !letters })],
  ] });
  // The answers of the students named beside a group, for the check.
  const named = new Set(tables.flatMap((t) => t.rows.map((r) => r.personId)));
  return { sheets, texts, quoted: context.answers.filter((a) => named.has(a.personId)), sample: sampleRow(tables) };
}
