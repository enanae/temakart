// The two files that go to a second coder (codebook and coding file) are
// covered here, once, as they leave: every word that De-identify replaced or
// nobody has checked shows as a placeholder in each cell the person wrote
// (codes, definitions, rules, categories, patterns, memos). A new column is
// covered unless it is named below (daily phrasing check, 22 Dec 2026: the
// files were saved as written while the privacy text said otherwise).
//
// Two coders' codes are matched by name, and the number in a placeholder
// changes as words are checked. So a covered name keeps the form it was first
// sent with (CoderWork.sent), and the file says which name each form stands
// for by a fingerprint only someone with the data file can match.
import { ABOUT_SHEET, TERMS_SHEET } from './codebookFile.js';
import { DEID_SHEET, fingerprintOf } from './sharedDeid.js';

// Search terms are looked up in the answers, so they go as written; the
// About sheet and the panel say so.
const NAMES_SHEET = 'Names with placeholders';
const HEAD = ['Name in this file', 'Name fingerprint'];
const AS_WRITTEN = new Set([ABOUT_SHEET, TERMS_SHEET, DEID_SHEET, NAMES_SHEET]);
const NOT_WORDS = new Set(['Answer id', 'Answer fingerprint', 'Example answer id', 'Start', 'End', 'Unit kind', 'Unit', 'Label kind', 'Role', 'By', 'When', 'In the cluster', 'Fits the name', 'About', 'Discussed', 'Reflexive journal']);
// Columns that hold a name or an id, by what the cell before it says.
const NAMED = { Label: 'Label kind', On: 'About' };
const WRITTEN_KINDS = new Set(['code', 'category', 'theory', 'relation', 'other']);

const lower = (text) => text.toLocaleLowerCase('nb');

function holdsWords(head, kind, cell) {
  if (typeof cell !== 'string' || !cell || NOT_WORDS.has(head)) return false;
  return !NAMED[head] || (WRITTEN_KINDS.has(kind) && !cell.startsWith('unit:'));
}

// The names two files are matched by.
function namesOf(project) {
  return [...new Set([
    ...project.codeNames(),
    ...project.categories.categories.map((c) => c.name),
    ...project.theories.theories.map((t) => t.name),
    ...(project.computerTools?.patterns ?? []).map((p) => p.name).filter(Boolean),
  ])];
}

// { name: its covered form } for the names that change. Two names that
// would look the same are told apart by a number, so no code is lost. A form
// sent earlier is kept unless a word in it has to be covered since then.
function coveredNames(project) {
  const { deid, coders: { sent } } = project;
  const names = namesOf(project);
  const kept = (name) => (sent[name] !== undefined && deid.shown(sent[name], null) === sent[name] ? sent[name] : undefined);
  const changes = (name) => kept(name) !== undefined || deid.shown(name, null) !== name;
  const taken = new Set([...names.filter((name) => !changes(name)), ...Object.values(sent)].map(lower));
  const covered = new Map();
  for (const name of names.filter(changes)) {
    const form = deid.shown(name, null);
    let own = kept(name) ?? form;
    for (let n = 2; kept(name) === undefined && taken.has(lower(own)); n += 1) own = `${form} (${n})`;
    taken.add(lower(own));
    covered.set(name, own);
  }
  return covered;
}

// "code: A | category: B", each name on its own.
const eachSubject = (cell, change) => cell.split(' | ').map((part) => {
  const [, kind, name] = part.match(/^(\w+): ([^]*)$/) ?? [];
  return WRITTEN_KINDS.has(kind) ? `${kind}: ${change(name)}` : part;
}).join(' | ');

const changeCell = (head, kind, cell, change) => {
  if (!holdsWords(head, kind, cell)) return cell;
  return head === 'Also about' ? eachSubject(cell, change) : change(cell);
};

// sheets: [{ name, rows }] with the heads first, as they are written.
// project.deid must cover unchecked words (ui/shownText.js). Returns the
// sheets as they may leave, and { name: covered form } for namesSheet.
export function coveredSheets(project, sheets) {
  const { deid } = project;
  const names = coveredNames(project);
  const cover = (text) => names.get(text) ?? deid.shown(text, null);
  const covered = sheets.map((sheet) => {
    if (AS_WRITTEN.has(sheet.name)) return sheet;
    const [heads, ...rows] = sheet.rows;
    const kindOf = (row, head) => row[heads.indexOf(NAMED[head])];
    return { ...sheet, rows: [heads, ...rows.map((row) => row.map((cell, k) => changeCell(heads[k], kindOf(row, heads[k]), cell, cover)))] };
  });
  return { sheets: covered, names };
}

// Which name each covered form stands for, by fingerprint, or null. secret:
// the data file's, from answerFingerprints. The project keeps the forms.
export async function namesSheet(project, names, secret) {
  if (!names.size) return null;
  Object.assign(project.coders.sent, Object.fromEntries(names));
  const rows = await Promise.all([...names].map(async ([name, form]) => [form, await fingerprintOf(secret, lower(name))]));
  return { name: NAMES_SHEET, rows: [HEAD, ...rows] };
}

// sheets: from readSheets. The same sheets, with this project's own names
// where the file has a covered form of one: by its fingerprint, or because
// this project sent that form in an earlier file.
export async function inOwnWords(project, sheets, secret) {
  const mine = new Map(await Promise.all(namesOf(project).map(async (name) => [await fingerprintOf(secret, lower(name)), name])));
  const own = new Map(Object.entries(project.coders.sent).map(([name, form]) => [lower(form), name]));
  for (const row of sheets.find((s) => s.name === NAMES_SHEET)?.rows ?? []) {
    // A form the file explains is never taken for another name of ours.
    const form = lower(String(row[HEAD[0]]));
    const name = mine.get(row[HEAD[1]]);
    if (name) own.set(form, name); else own.delete(form);
  }
  const back = (text) => own.get(lower(text)) ?? text;
  return sheets.map((sheet) => (AS_WRITTEN.has(sheet.name) ? sheet : {
    ...sheet,
    rows: sheet.rows.map((row) => Object.fromEntries(Object.entries(row).map(([head, cell]) => [head, changeCell(head, row[NAMED[head]], cell, back)]))),
  }));
}
