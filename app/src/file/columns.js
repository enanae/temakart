// Guesses which columns hold what, so most people only have to check and
// confirm. Pure functions over plain rows.

const PERSON_NAMES = /intervju|interview|respond|person|deltaker|participant|informant/i;
const QUESTION_NAMES = /spørsmålsnr|question ?n|spm|question|spørsmål/i;
const ID_NAMES = /svarid|answer ?id|^id$/i;
const MAX_GROUP_VALUES = 12;

const cellText = (value) => String(value ?? '').trim();

function meanLength(rows, column) {
  return rows.reduce((sum, row) => sum + cellText(row[column]).length, 0) / rows.length;
}

function distinctCount(rows, column) {
  return new Set(rows.map((row) => cellText(row[column]))).size;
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

export function guessColumns(sheet) {
  const { columns, rows } = sheet;
  const text = [...columns].sort((a, b) => meanLength(rows, b) - meanLength(rows, a))[0];
  const person = firstMatch(columns, PERSON_NAMES, [text]);
  // Prefer a question number over the question text, when both exist.
  const questionNumber = columns.find((c) => /nr|number|no\b/i.test(c) && QUESTION_NAMES.test(c));
  const question = questionNumber ?? firstMatch(columns, QUESTION_NAMES, [text, person]);
  return { text, person, question };
}

// Background columns: few distinct values, so they work as groups to
// compare (faculty, gender, study year).
export function backgroundColumns(sheet, mapping) {
  const used = new Set(Object.values(mapping));
  return sheet.columns.filter((c) => {
    if (used.has(c) || ID_NAMES.test(c) || QUESTION_NAMES.test(c)) return false;
    const n = distinctCount(sheet.rows, c);
    return n >= 2 && n <= MAX_GROUP_VALUES;
  });
}

// Turns rows into answers, dropping empty ones. Without a person column,
// each row counts as its own person.
export function toAnswers(sheet, mapping, background) {
  return sheet.rows
    .map((row, i) => ({
      answerId: `R${i + 2}`, // the spreadsheet row number, header is row 1
      personId: mapping.person ? cellText(row[mapping.person]) : `Row ${i + 2}`,
      question: mapping.question ? cellText(row[mapping.question]) : '',
      text: cellText(row[mapping.text]),
      background: Object.fromEntries(background.map((c) => [c, cellText(row[c])])),
    }))
    .filter((answer) => answer.text.length > 0);
}

// The question text for each question value, when the sheet has both a
// number column and a text column for questions.
export function questionTexts(sheet, mapping) {
  const textColumn = sheet.columns.find((c) => c !== mapping.question && c !== mapping.text && QUESTION_NAMES.test(c));
  if (!mapping.question || !textColumn) return new Map();
  return new Map(sheet.rows.map((row) => [cellText(row[mapping.question]), cellText(row[textColumn])]));
}
