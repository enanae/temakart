// Reads a codebook table (epic A4): one row per code, with the columns
// name, definition, example and coding rule, in English or Norwegian. Only
// the name column is needed. Works on sheets from file/workbook.js.
const HEADERS = {
  name: /^(code|code name|name|kode|kodenavn|navn)$/i,
  definition: /^(definition|definisjon|beskrivelse|description)$/i,
  example: /^(example|eksempel|example quote|sitat)$/i,
  rule: /^(rule|coding rule|kodingsregel|regel|avgrensning)$/i,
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
  const sheet = sheets.find((s) => codebookColumns(s.columns).name);
  if (!sheet) throw new Error('No column called “Code” or “Name” was found. The first row should name the columns: Code, Definition, Example, Coding rule.');
  const columns = codebookColumns(sheet.columns);
  const seen = new Set();
  const rows = [];
  for (const row of sheet.rows) {
    const name = clean(row[columns.name]);
    if (!name || seen.has(name.toLocaleLowerCase())) continue;
    seen.add(name.toLocaleLowerCase());
    const field = (key) => (columns[key] ? clean(row[columns[key]]) : '');
    rows.push({ name, definition: field('definition'), example: field('example'), rule: field('rule') });
  }
  if (!rows.length) throw new Error('The codebook has a name column, but no codes in it.');
  return { sheetName: sheet.name, columns, rows };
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
