// Guesses which columns hold what, so most people only have to check and
// confirm. Pure functions over plain rows.
//
// Two shapes of sheet are read (epic "Read a survey export as it is", 8 Dec):
//   one answer per row   a question column says which question; one text
//                        column (interviews, the first test file)
//   one row per person   a survey export: each open question is its own
//                        column, so several text columns are read, and the
//                        column name is the question
// What each column is comes from columnKinds.js.
import { readKinds, GROUP_KINDS, saysNo } from './columnKinds.js';
import { columnLetter } from './grid.js';

const PERSON_NAMES = /intervju|interview|respond|person|deltaker|participant|informant/i;
const QUESTION_NAMES = /spørsmålsnr|question ?n|spm|question|spørsmål/i;
const ID_NAMES = /svarid|answer ?id|^id$/i;
// A question is read by default when most people answered it.
const MOST_ANSWERED = 0.5;

const cellText = (value) => String(value ?? '').trim();

function meanLength(rows, column) {
  return rows.reduce((sum, row) => sum + cellText(row[column]).length, 0) / rows.length;
}

// The answers sheet: the one with the most rows among sheets that hold
// real text. A sheet of whole interviews has more text but fewer rows, and
// one row per answer is what the tool reads best.
const MIN_MEAN_TEXT = 20;

export function guessSheet(sheets) {
  const longestMean = (s) => Math.max(...s.columns.map((c) => meanLength(s.rows, c)));
  const withText = sheets.filter((s) => longestMean(s) >= MIN_MEAN_TEXT);
  return [...(withText.length ? withText : sheets)].sort((a, b) => b.rows.length - a.rows.length)[0];
}

function firstMatch(columns, pattern, except = []) {
  return columns.find((c) => pattern.test(c) && !except.includes(c)) ?? '';
}

// The text columns read as answers. Saved setups from before 8 Dec have
// only `text`.
export const textsOf = (mapping) => (mapping.texts?.length ? mapping.texts : [mapping.text].filter(Boolean));

// Open questions, in sheet order: columns of long, mostly different texts.
export function openQuestions(sheet, kinds = readKinds(sheet)) {
  return kinds.filter((k) => k.kind === 'open').map((k) => ({ column: k.name, answered: k.filled, read: k.filled >= MOST_ANSWERED * sheet.rows.length }));
}

export function guessColumns(sheet, kinds = readKinds(sheet)) {
  const { columns, rows } = sheet;
  const kindOf = new Map(kinds.map((k) => [k.name, k.kind]));
  const longest = [...columns].sort((a, b) => meanLength(rows, b) - meanLength(rows, a))[0];
  // Prefer a question number over the question text, when both exist.
  const questionNumber = columns.find((c) => /nr|number|no\b/i.test(c) && QUESTION_NAMES.test(c));
  const question = questionNumber ?? firstMatch(columns, QUESTION_NAMES, [longest]);
  // With a question column there is one answer per row: one text column.
  // Without one, every open question most people answered is read.
  const open = question ? [] : openQuestions(sheet, kinds).filter((q) => q.read).map((q) => q.column);
  const texts = open.length ? open : [longest];
  const person = firstMatch(columns, PERSON_NAMES, texts)
    || (question ? '' : columns.find((c) => kindOf.get(c) === 'id' && !ID_NAMES.test(c)) ?? '');
  const consent = columns.find((c) => kindOf.get(c) === 'consent') ?? '';
  return { text: texts[0], texts, person, question, consent };
}

// Background columns: the variables that work as groups to compare
// (faculty, programme, study year, tick-box sets, rating statements, age
// in ranges). A set is one variable named by its stem.
export function backgroundColumns(sheet, mapping, kinds = readKinds(sheet, mapping.kinds)) {
  const used = new Set([...textsOf(mapping), mapping.person, mapping.question, mapping.consent].filter(Boolean));
  return kinds
    .filter((k) => GROUP_KINDS.includes(k.kind) && !k.columns.some((c) => used.has(c)))
    .filter((k) => !ID_NAMES.test(k.name) && !QUESTION_NAMES.test(k.name))
    .map((k) => k.name);
}

// Rows whose consent column says no (root cause 3). They are not read.
export function withoutConsent(sheet, mapping) {
  if (!mapping.consent) return 0;
  return sheet.rows.filter((row) => saysNo(row[mapping.consent])).length;
}

// Turns rows into answers, dropping empty ones. Without a person column,
// each row counts as its own person. One text column keeps the row number
// as the answer id (R5), as saved projects expect; several text columns
// use the cell's name (BM5), and the column name is the question.
export function toAnswers(sheet, mapping, background, kinds = readKinds(sheet, mapping.kinds)) {
  const texts = textsOf(mapping);
  const several = texts.length > 1;
  const valueOf = new Map(kinds.map((k) => [k.name, k.valueOf]));
  const read = (name, row) => (valueOf.get(name) ?? ((r) => cellText(r[name])))(row);
  const letters = new Map(texts.map((c) => [c, columnLetter(sheet.columns.indexOf(c))]));
  return sheet.rows.flatMap((row, i) => {
    if (mapping.consent && saysNo(row[mapping.consent])) return [];
    const personId = mapping.person ? cellText(row[mapping.person]) : `Row ${i + 2}`;
    const groups = Object.fromEntries(background.map((name) => [name, read(name, row)]));
    return texts.map((column) => ({
      answerId: several ? `${letters.get(column)}${i + 2}` : `R${i + 2}`, // the spreadsheet row number, header is row 1
      personId,
      question: several ? column : (mapping.question ? cellText(row[mapping.question]) : ''),
      text: cellText(row[column]),
      background: { ...groups },
    }));
  }).filter((answer) => answer.text.length > 0);
}

// The question text for each question value, when the sheet has both a
// number column and a text column for questions.
export function questionTexts(sheet, mapping) {
  const textColumn = sheet.columns.find((c) => c !== mapping.question && c !== mapping.text && QUESTION_NAMES.test(c));
  if (!mapping.question || !textColumn) return new Map();
  return new Map(sheet.rows.map((row) => [cellText(row[mapping.question]), cellText(row[textColumn])]));
}
