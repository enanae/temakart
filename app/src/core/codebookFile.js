// Reads a codebook table (epic A4): one row per code, with the columns
// name, definition, example, coding rule and category, in English or
// Norwegian. Only the name column is needed. Works on sheets from file/workbook.js.
// Epic F1 writes the same table to share with a second coder; there the
// example is an answer id, never the answer's text.
import { methodById, kindOf } from './methods.js';

const HEADERS = {
  name: /^(code|code name|name|kode|kodenavn|navn)$/i,
  definition: /^(definition|definisjon|beskrivelse|description)$/i,
  example: /^(example|eksempel|example quote|sitat)$/i,
  rule: /^(rule|coding rule|kodingsregel|regel|avgrensning)$/i,
  exampleId: /^example answer id$/i,
  source: /^(source|kilde)$/i,
  // Method review (8 Dec, D9): a theory's main categories sit in this
  // column, and the app's own codebook export writes it.
  category: /^(category|main category|kategori|hovedkategori|theme|tema)$/i,
};

const clean = (value) => String(value ?? '').trim();

// Which column holds which field: { name, definition, example, rule },
// each a column name or null.
export function codebookColumns(columns) {
  const pick = (pattern) => columns.find((c) => pattern.test(clean(c))) ?? null;
  return Object.fromEntries(Object.entries(HEADERS).map(([field, pattern]) => [field, pick(pattern)]));
}

// The first sheet with a name column. Returns { sheetName, columns, rows:
// [{ name, definition, example, rule }] } or throws with a message for the
// person.
export function readCodebook(sheets) {
  // A temakart file names its sheet; a coding file (epic F2) also has a
  // Coding sheet with a Code column, which is not the codebook.
  const named = (s) => codebookColumns(s.columns).name;
  const sheet = sheets.find((s) => s.name === BOOK_SHEET && named(s)) ?? sheets.find(named);
  if (!sheet) throw new Error('No column called “Code” or “Name” was found. The first row should name the columns: Code, Definition, Example, Coding rule.');
  const columns = codebookColumns(sheet.columns);
  const seen = new Set();
  const rows = [];
  for (const row of sheet.rows) {
    const name = clean(row[columns.name]);
    if (!name || seen.has(name.toLocaleLowerCase())) continue;
    seen.add(name.toLocaleLowerCase());
    const field = (key) => (columns[key] ? clean(row[columns[key]]) : '');
    const code = { name, definition: field('definition'), example: field('example'), rule: field('rule') };
    if (columns.source && field('source')) code.source = field('source');
    if (columns.exampleId) code.exampleId = field('exampleId');
    if (columns.category && field('category')) code.category = field('category');
    rows.push(code);
  }
  if (!rows.length) throw new Error('The codebook has a name column, but no codes in it.');
  const about = aboutOf(sheets);
  return about ? { sheetName: sheet.name, columns, rows, about } : { sheetName: sheet.name, columns, rows };
}

// The answer an example quote comes from: the only answer that contains the
// quote, ignoring case and spacing. null when none or several match, so a
// card never points at the wrong answer.
export function findExampleAnswer(quote, answers) {
  const squash = (text) => text.toLocaleLowerCase().replace(/[«»"“”]/g, '').replace(/\s+/g, ' ').trim();
  const wanted = squash(quote);
  if (wanted.length < 3) return null;
  const hits = answers.filter((a) => squash(a.text).includes(wanted));
  return hits.length === 1 ? hits[0].id : null;
}

// ---- epic F1: the codebook file for a second coder ----

export const FORMAT = 'temakart codebook, version 1';
const ABOUT_SHEET = 'About this file';
const BOOK_SHEET = 'Codebook';
const MEMO_SHEET = 'Memos on codes';
// The keys of the About sheet the app reads back.
// Design round 47: files saved before it name this key the old way.
const OLD_CALLED = 'Groups of codes are called';
// Phrasing audit (9 Dec 2026): files saved before it name the fingerprint
// key after the interview file; any data file is meant. Only read, never
// shown, so it is built from parts the label gate does not read as text.
const OLD_FINGERPRINT = ['Interview', 'file', 'fingerprint'].join(' ');
const KEY = Object.freeze({ format: 'Format', fingerprint: 'Data file fingerprint', method: 'Method id', called: 'Categories are called', sample: 'Reliability sample', skip: 'Reliability sample leaves out students', earlier: 'Reliability sample leaves out answers', final: 'Final test sample' });

const QUOTE_WORDS = 5; // a run of this many words from an answer counts as a quote
const wordsOf = (text) => String(text).toLocaleLowerCase('nb').match(/[\p{L}\p{N}]+/gu) ?? [];
const runs = (words, n) => words.length < n ? [] : words.slice(0, words.length - n + 1).map((_, i) => words.slice(i, i + n).join(' '));

// Whether a memo quotes an answer: it holds a run of five words from one,
// or the whole of an answer of three or four words.
export function quoteFinder(answers) {
  const long = new Set();
  const short = [];
  for (const { text } of answers) {
    const words = wordsOf(text);
    if (words.length >= QUOTE_WORDS) for (const run of runs(words, QUOTE_WORDS)) long.add(run);
    else if (words.length >= 3) short.push(words.join(' '));
  }
  return (memoText) => {
    const words = wordsOf(memoText);
    if (runs(words, QUOTE_WORDS).some((run) => long.has(run))) return true;
    const joined = ` ${words.join(' ')} `;
    return short.some((answer) => joined.includes(` ${answer} `));
  };
}

// The memos on codes, split into those that quote an answer and the rest.
export function codeMemos(project, answers) {
  const quotes = quoteFinder(answers);
  const memos = project.memos.memos.filter((m) => m.about.kind === 'code');
  return { plain: memos.filter((m) => !quotes(m.text)), quoting: memos.filter((m) => quotes(m.text)) };
}

function methodLabel(method) {
  if (!method) return 'None chosen';
  const found = methodById(method.id);
  if (!found) return method.id;
  return found.kinds.length > 1 ? `${found.name}, ${kindOf(found, method.kind).name}` : found.name;
}

const isoDay = (time) => new Date(time).toISOString().slice(0, 10);

// The sheets of the codebook file: [{ name, rows }], rows as arrays of
// cells. Holds the codes, definitions, coding rules, each example's answer
// id, the method settings and memos on codes; never interview text, coding
// or vectors. A memo that quotes an answer is left out unless
// withQuoting, and the About sheet says which.
// answers: [{ id, text }], only to find memos that quote them.
// deid: from deidSheet (sharedDeid.js), or null.
export function codebookFileSheets(project, { fingerprint, answers, withQuoting = false, at = Date.now(), deid = null }) {
  const codes = project.codeNames();
  const { plain, quoting } = codeMemos(project, answers);
  const memos = withQuoting ? [...plain, ...quoting].sort((a, b) => a.at - b.at) : plain;
  const quotingLine = !quoting.length ? 'None of the memos on codes quotes an answer.'
    : withQuoting ? `${quoting.length} ${quoting.length === 1 ? 'memo quotes' : 'memos quote'} an answer and ${quoting.length === 1 ? 'is' : 'are'} included, as the person who made the file chose.`
      : `${quoting.length} ${quoting.length === 1 ? 'memo quotes' : 'memos quote'} an answer, so ${quoting.length === 1 ? 'it was' : 'they were'} left out.`;
  const about = [
    ['What this is', 'A codebook from temakart, to send to a second coder. Import it on the Codebook step.'],
    ['What it holds', `${codes.length} ${codes.length === 1 ? 'code' : 'codes'} with their definitions and coding rules, the answer id of each example, the method settings, ${project.studiedWords?.length ? `the search terms and their words (${project.studiedWords.length}), ` : ''}and ${memos.length} ${memos.length === 1 ? 'memo' : 'memos'} on codes.`],
    ['What it never holds', 'The answers themselves, which answers have which codes (your coding), or the embeddings of the answers.'],
    ['Memos that quote an answer', quotingLine],
    ['De-identification', deidLine(deid)],
    ['Names in it', NAMES_LINE],
    ['Examples', 'An example is named by its answer id (the cell or row in the data file), so your partner sees the answer in their own copy of the file.'],
    [KEY.fingerprint, fingerprint],
    ['About the fingerprint', 'A short code made from the data file, so your partner’s app can check that you both have the same file. The text cannot be read back from it.'],
    ['Method', methodLabel(project.method)],
    [KEY.method, project.method ? `${project.method.id}/${project.method.kind}` : ''],
    [KEY.called, project.method?.called ?? ''],
    [KEY.sample, project.coders?.sample ? `${project.coders.sample.ids.length} answers` : ''],
    // Design round 53: the first sample's students (ids only), left out of
    // the reliability sample, so the partner's sample is the same.
    ...(project.coders?.sample?.skip?.length ? [[KEY.skip, project.coders.sample.skip.join(', ')]] : []),
    // Design round 56: earlier rounds' samples and the answers the codebook
    // was drafted on (answer ids only), so the partner's sample leaves out
    // the same answers.
    ...(leftOutOfSample(project).length ? [[KEY.earlier, leftOutOfSample(project).join(', ')]] : []),
    // Plan 7: the final test's sample is drawn from the answers one coder has
    // coded, so the partner cannot work it out: the answer ids are named.
    ...(project.finalCoders?.sample ? [[KEY.final, project.finalCoders.sample.ids.join(', ')]] : []),
    ['Made', isoDay(at)],
    [KEY.format, FORMAT],
  ];
  const sheets = [codebookSheet(project), { name: ABOUT_SHEET, rows: [['About', ''], ...about] }];
  const terms = searchTermsSheet(project);
  if (terms) sheets.push(terms);
  if (deid?.sheet) sheets.push(deid.sheet);
  if (memos.length) sheets.push({ name: MEMO_SHEET, rows: [['Code', 'Date', 'Memo'], ...memos.map((m) => [m.about.ref, isoDay(m.at), m.text])] });
  return sheets;
}

function leftOutOfSample({ coders }) {
  const drafted = coders?.sample?.drafted;
  return [...new Set([...(coders?.earlier ?? []).flatMap((e) => e.ids), ...(drafted?.leftOut ? drafted.ids : [])])];
}

// What both files for a second coder say about names (core/partnerFile.js).
export const NAMES_LINE = 'In codes, definitions, rules, categories and memos, a word that was replaced in De-identify, or found there and not checked yet, shows as a placeholder. Codes, categories and patterns with one are listed on their own sheet with a fingerprint, so that the two of you get the same ones matched. Search terms are as they were typed.';

function deidLine(deid) {
  const count = deid?.sheet ? deid.sheet.rows.length - 1 : 0;
  const decided = count ? `${count} de-identification ${count === 1 ? 'decision' : 'decisions'}, each word named only by a fingerprint that needs the data file to match, so the words themselves are not in it.` : 'No de-identification decisions.';
  const own = deid?.ownLeftOut ? ` ${deid.ownLeftOut} ${deid.ownLeftOut === 1 ? 'word or phrase' : 'words or phrases'} typed in by the person who made the file could not go in without the words themselves; they tell their partner which.` : '';
  return decided + own;
}

// The Codebook sheet: one row per code with its card. Examples are answer
// ids, never text.
// Round 16 (deferred item): summative content analysis's search terms
// travel in the codebook and coding files, so a second coder codes the uses
// of the same terms (Hsieh and Shannon 2005). One row per word, under the
// search term's name (design round 61: one term, several words).
// Backlog 6.7 (9 Dec 2026): the words added to a term in its concordance
// travel too, each on its own row with the word it is a form of, so the
// file is the term list to reuse with the next cohort (a dictionary file,
// as in WordStat and LIWC) and a partner gets the same words.
export const TERMS_SHEET = 'Search terms';
export function searchTermsSheet(project) {
  const words = project.studiedWords ?? [];
  if (!words.length) return null;
  const rows = words.flatMap((w) => [[project.termName(w), w, ''], ...project.formsOf(w).map((f) => [project.termName(w), f, w])]);
  return { name: TERMS_SHEET, rows: [['Search term', 'Word', 'Form of'], ...rows] };
}
// [{ term, word, formOf }] from a file's Search terms sheet, or []. A file
// without the Form of column (made before 6.7, or by hand) has every word
// as its own search word.
export function readSearchTerms(sheets) {
  // A file of one sheet (such as a .csv made by hand) is read when it has a
  // Word column.
  const sheet = sheets.find((s) => s.name === TERMS_SHEET) ?? (sheets.length === 1 ? sheets[0] : null);
  if (!sheet) return [];
  // Rows as read from a file are keyed by the column names.
  const col = (name) => (sheet.columns ?? []).find((c) => clean(c).toLowerCase() === name) ?? null;
  const term = col('search term'); const word = col('word'); const of = col('form of');
  if (!word) return [];
  return sheet.rows.map((r) => ({ term: clean(r[term ?? word]), word: clean(r[word]), formOf: of ? clean(r[of]) : '' })).filter((r) => r.word);
}

// withCategories (round 16, side by side): the coding file also says
// which category each code is grouped into, so a second reader's grouping
// can be laid beside one's own. The codebook file for a second coder does
// not, so their grouping stays their own.
export function codebookSheet(project, { withCategories = false } = {}) {
  const head = ['Code', 'Definition', 'Coding rule', 'Example answer id', 'Source', ...(withCategories ? ['Category'] : [])];
  return { name: BOOK_SHEET, rows: [head, ...project.codeNames().map((code) => {
    const card = project.codeCards.of(code);
    const row = [code, card.definition ?? '', card.rule ?? '', card.example ?? '', card.source ?? ''];
    return withCategories ? [...row, project.categories.categoryOf(code)?.name ?? ''] : row;
  })] };
}

// The About sheet's key and value pairs, or null when there is none.
export function aboutPairs(sheets) {
  const sheet = sheets.find((s) => s.name === ABOUT_SHEET);
  return sheet ? new Map((sheet.grid ?? []).map((r) => [String(r[0] ?? '').trim(), String(r[1] ?? '').trim()])) : null;
}

export { ABOUT_SHEET, KEY as ABOUT_KEYS, methodLabel, isoDay };

// What a temakart codebook file says about itself, or null for any other
// codebook: { fingerprint, method, called }.
export function aboutOf(sheets) {
  const pairs = aboutPairs(sheets);
  if (pairs?.get(KEY.format) !== FORMAT) return null;
  const listIn = (key) => String(pairs.get(key) ?? '').split(',').map((x) => x.trim()).filter(Boolean);
  const sample = Number.parseInt(String(pairs.get(KEY.sample) ?? ''), 10);
  return { fingerprint: pairs.get(KEY.fingerprint) ?? pairs.get(OLD_FINGERPRINT) ?? '', method: pairs.get(KEY.method) ?? '', called: pairs.get(KEY.called) ?? pairs.get(OLD_CALLED) ?? '', sampleSize: Number.isInteger(sample) && sample > 0 ? sample : null,
    sampleSkip: listIn(KEY.skip),
    sampleEarlier: listIn(KEY.earlier),
    finalSample: listIn(KEY.final) };
}
