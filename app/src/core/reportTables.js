// Epic D2, D3, D5 and D6: the other files the Report step saves. Each
// builder returns what the file holds, with placeholders in, and the texts
// for the check before export (B3): { sheets | text, texts: [{ text,
// where }] }. Everything the person wrote passes through De-identify's
// placeholders too. Pure functions; the screen saves the result.
import { writesDefinitions, ideaLabel } from './themeTexts.js';
import { placeholderNote } from './deidentify.js';
import { sameName } from './names.js';
import { studentsReadForCoding } from './readForCoding.js';
import { groupStudents } from './groups.js';
import { groupKeyOf, LEFT_OUT } from './columnsTogether.js';
import { idForFile, withoutNamedIds } from './besideAnswers.js';
import { cooccurrenceRows } from './cooccurrence.js';
import { withoutWho } from './forReaders.js';
import { inMethodWords, startsFromCodebook } from './methods.js';
import { measureColumns, spssSyntax, usesVariables } from './variables.js';
import { analysisRows, csvCells, HEAD } from './analysisTable.js';
import { enoughInWords } from './enough.js';

// Design round 47: sheet names and the app's own column heads say the
// method's own word (theme, category of description). Names users typed,
// such as codes and groups, are never changed.
const HEADS = new Set(['Category', 'Categories', 'Category or code', 'Code', 'Codes', 'Codes together']);
function inOwnWords(sheets, method) {
  const w = (t) => (HEADS.has(t) ? inMethodWords(t, method) : t);
  return sheets.map((s) => ({ ...s, name: w(s.name), rows: s.rows.map((row, i) => (i === 0 || row.includes('Category') ? row.map((c, j) => (i === 0 || (c === 'Category' && j === 1) ? w(c) : c)) : row)) }));
}

const isoDay = (at) => new Date(at).toISOString().slice(0, 10);
const time = (at) => new Date(at).toISOString().slice(11, 16);
const longDay = (at) => new Date(at).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

function collector() {
  const texts = [];
  const seen = new Set();
  const add = (text, where) => {
    if (!text || seen.has(`${where}\n${text}`)) return text;
    seen.add(`${where}\n${text}`);
    texts.push({ text, where });
    return text;
  };
  return { texts, add };
}

// The categories an answer is in, through its codes, with every category
// above them (an answer in a subcategory is in its main category too).
const categoriesOf = (project, answerId) => {
  const book = project.categories;
  const found = new Set();
  for (const code of project.codes.codesOf(answerId)) {
    for (const place of book.categoriesOf(code)) for (let c = place; c; c = book.parentOf(c)) found.add(c);
  }
  return book.ordered().filter((c) => found.has(c));
};

const SMALL_GROUPS = 'All groups of fewer than five students';

// D2: counts of students per group, and codes per student and per answer.
// context: { answers, numbers, groupNames, leaveOut (groups left out beside a
// student, and counted together in one column) }.
export function countSheets(project, { answers, numbers, groupNames, leaveOut = new Set() }) {
  const isLeftOut = (p) => leaveOut.has(groupKeyOf(p.background, groupNames));
  const groupsBeside = (p) => groupNames.map((n) => (isLeftOut(p) ? LEFT_OUT : String(p.background?.[n] || '(none)')));
  const read = studentsReadForCoding(project, answers);
  const { texts, add } = collector();
  const own = (text, where) => add(project.deid.shown(text, null), where);
  const codes = project.codes.names();
  const categories = project.categories.categories;
  const people = [...new Map(answers.map((a) => [a.personId, a])).values()];
  const answersOf = (personId) => answers.filter((a) => a.personId === personId);
  const hasCode = (answer, code) => project.codes.codesOf(answer.id).some((c) => sameName(c, code));
  const inCategory = (answer, category) => categoriesOf(project, answer.id).includes(category);
  const things = [
    ...categories.map((c) => ({ name: own(c.name, 'category name'), kind: 'Category', has: (a) => inCategory(a, c) })),
    ...codes.map((code) => ({ name: own(code, 'code name'), kind: 'Code', has: (a) => hasCode(a, code) })),
  ];
  const sheets = [];
  if (groupNames.length) {
    const groups = groupStudents(people.filter((p) => !isLeftOut(p)).map((a) => ({ id: a.personId, groups: a.background ?? {} })), groupNames);
    // A column for one student would tell which row by student is theirs.
    const inSmallGroups = people.filter(isLeftOut).map((p) => p.personId);
    if (inSmallGroups.length) groups.push({ label: SMALL_GROUPS, students: inSmallGroups });
    // Design round 14: counted as in the app, out of the students read.
    const readIn = (ids) => ids.filter((id) => read.has(id));
    const withIt = (thing, ids) => readIn(ids).filter((id) => answersOf(id).some(thing.has)).length;
    const everyone = people.map((p) => p.personId);
    sheets.push({ name: 'By group', rows: [
      ['Category or code', 'Kind', ...groups.map((g) => `${g.label} (${g.students.length} students, ${readIn(g.students).length} with an answer opened for coding)`), `All students (${everyone.length}, ${readIn(everyone).length} with an answer opened for coding)`],
      ...things.map((t) => [t.name, t.kind, ...groups.map((g) => withIt(t, g.students)), withIt(t, everyone)]),
    ] });
  }
  sheets.push({ name: 'By student', rows: [
    ['Student', 'Id in the file', ...groupNames, ...things.map((t) => `${t.name} (${t.kind.toLowerCase()})`)],
    ...people.map((p) => [`Student ${numbers.get(p.personId)}`, idForFile(p), ...groupsBeside(p),
      ...things.map((t) => answersOf(p.personId).filter(t.has).length)]),
  ] });
  sheets.push({ name: 'By answer', rows: [
    ['Answer id', 'Student', 'Id in the file', 'Codes', 'Categories'],
    ...answers.map((a) => [a.id, `Student ${numbers.get(a.personId)}`, idForFile(a),
      project.codes.codesOf(a.id).map((c) => own(c, 'code name')).join('; '),
      categoriesOf(project, a.id).map((c) => own(c.name, 'category name')).join('; ')]),
  ] });
  // Design round 44: which codes occur together.
  if (codes.length > 1) sheets.push({ name: 'Codes together', rows: cooccurrenceRows(codes, (code) => project.codes.answersWith(code)).map((row, i) => (i === 0 ? row.map((c, j) => (j ? own(c, 'code name') : c)) : [own(row[0], 'code name'), ...row.slice(1)])) });
  sheets.push({ name: 'About', rows: [
    ['About', ''],
    ['Codes together', 'Each cell counts the answers that have both codes, on the whole answer or on any part of it (code co-occurrence). The diagonal counts the answers with the code. It shows where codes meet, not why.'],
    ['By group', 'Each cell counts students with at least one answer that has the category or code, out of the students in the group with an answer opened for coding, as in the app. Each column name shows the group size and how many students in it have an answer opened for coding. Groups of fewer than five students are counted together unless you chose to show their columns.'],
    ['By student', 'Each cell counts that student\'s answers with the category or code.'],
    ['De-identification', placeholderNote({ columns: true })],
  ] });
  return { sheets: inOwnWords(sheets, project.method), texts };
}

// D3: the codebook, for an appendix. The example answer is shown with its
// placeholders. answersById: Map of answers.
export function codebookSheets(project, { answersById, shownAnswer, leaveOutWho = false }) {
  const { texts, add } = collector();
  const plain = leaveOutWho ? withoutWho([...answersById.values()]) : (text) => text;
  const own = (text, where) => add(plain(project.deid.shown(text ?? '', null)), where);
  const codes = project.codeNames();
  // Design round 48: a quantitative codebook is a coding form: variables,
  // their value numbers, and the unit of analysis.
  const quant = usesVariables(project.method);
  // Design round 54: kinds that start from a codebook say where each code
  // came from (Hsieh and Shannon 2005; Fereday and Muir-Cochrane 2006).
  const origin = startsFromCodebook(project.method);
  const rowOf = (code) => {
    const card = project.codeCards.of(code);
    const example = card.example && answersById.get(card.example);
    const category = project.categories.categoryOf(code);
    // Design round 51: the value's own number, and the variable's level of
    // measurement (Neuendorf 2017, ch. 5).
    const level = category ? (project.categories.isOrdinal(category) ? 'Ordinal' : 'Nominal') : 'Present or absent';
    return [category ? own(category.name, 'category name') : '', own(code, 'code name'), ...(quant ? [category ? project.categories.numberOf(category, code) : '', level] : []), own(card.definition, 'code definition'),
      own(card.rule, 'coding rule'), example ? add(shownAnswer(example), 'example answer') : '', ...(leaveOutWho ? [] : [card.example ?? '']), ...(origin ? [card.fromCodebook ? 'Codebook' : 'Answers'] : [])];
  };
  // In quantitative content analysis a variable's values are in number order.
  const inCategory = (c) => (quant ? c.codes.map((v) => codes.find((code) => sameName(code, v))).filter(Boolean) : codes.filter((code) => project.categories.categoryOf(code) === c));
  const ordered = [...project.categories.ordered().flatMap(inCategory),
    ...codes.filter((code) => !project.categories.categoryOf(code))];
  const sheets = [{ name: 'Codebook', rows: [['Category', 'Code', ...(quant ? ['Value number', 'Level of measurement'] : []), 'Definition', 'Coding rule', 'Example answer', ...(leaveOutWho ? [] : ['Example answer id']), ...(origin ? ['Came from'] : [])], ...ordered.map(rowOf)] }];
  if (quant) sheets.push({ name: 'About', rows: [['About', ''], ['Unit of analysis', 'One answer: one student’s answer to one question, as a row of the data file. Each answer is coded on every variable.'], ['Variables', 'An answer has one value of each variable, numbered as in the Value number column. A value keeps its number when other values are removed, so numbers can have gaps. A code in no variable is present (1) or absent (0).'], ['Level of measurement', 'Nominal: the values have no order. Ordinal: the values are in order, lowest number lowest (Stevens 1946).']] });
  const book = project.categories;
  // Design round 44: grounded theory categories have a definition and
  // properties with their ranges.
  const withProperties = book.categories.some((c) => book.propertiesOf(c).length);
  const withDefinitions = writesDefinitions(project.method);
  const categories = book.ordered().map((c) => [own(c.name, 'category name'), book.parentOf(c) ? own(book.parentOf(c).name, 'category name') : '', own(c.difference, 'what sets a category apart'), ...(withDefinitions ? [own(c.definition, 'definition of a theme')] : []),
    ...(withProperties ? [own(book.propertiesLine(c), 'category properties')] : []), c.codes.length]);
  if (categories.length) sheets.push({ name: 'Categories', rows: [['Category', 'Grouped under', withProperties ? 'Definition' : ideaLabel(project.method), ...(withDefinitions ? ['Definition'] : []), ...(withProperties ? ['Properties and dimensions'] : []), 'Codes'], ...categories] });
  const versions = codes.flatMap((code) => project.codeCards.of(code).versions.map((v) => [own(code, 'code name'), isoDay(v.at), own(v.definition, 'code definition'), own(v.rule, 'coding rule')]));
  if (versions.length) sheets.push({ name: 'Codebook versions', rows: [['Code', 'Date', 'Definition', 'Coding rule'], ...versions] });
  // Design round 58: each saved round or version, category by category, so
  // a thesis can show how the analysis changed (thematic map 1, 2, 3).
  const saved = project.rounds.flatMap((r) => r.saved.categories.map((c) => [r.n, isoDay(r.at), own(r.note ?? '', 'round note'), own(c.name, 'category name'), own((withDefinitions && c.definition) || (c.difference ?? ''), 'what sets a category apart'), c.codes.map((code) => own(code, 'code name')).join('; ')]));
  if (saved.length) sheets.push({ name: 'Saved versions', rows: [['Version', 'Date', 'Note', 'Category', 'Description', 'Codes'], ...saved] });
  const shown = ordered.map((code) => project.codeCards.of(code).example).find((id) => id && answersById.has(id));
  const sample = shown ? { text: shownAnswer(answersById.get(shown)), who: `Example answer id: ${shown}`, without: '' } : null;
  return { sheets: inOwnWords(sheets, project.method), texts, sample };
}

// D5: the audit trail as a readable document, by day and by kind, with
// memos where they were written.
const KINDS = [
  ['method', 'Method'],
  ['deidentify', 'De-identification'],
  ['quote', 'Quotes for the report'],
  ['export', 'Files saved'],
  ['map', 'Map of all answers'],
  ['corpus', 'Corpus tools'],
  ['matrix', 'Framework matrix'],
  [null, 'Coding and categories'],
];

// Which steps are not done, for the supervisor or examiner who reads the file
// (backlog 29.3). own(text, where): the person's words, as a file holds them.
function stepsNotDone({ notDone = [], leftOut = [], enough = [] }, own) {
  const named = ({ label, reason }) => (reason ? `${label} (${own(reason, 'reason for leaving a step out')})` : label);
  return [
    ...(notDone.length ? [`Steps not started: ${notDone.join(', ')}.`] : []),
    ...(enough.length ? [`Steps the researcher decided were enough: ${enoughInWords(enough, (reason) => own(reason, 'reason why a step is enough'))}.`] : []),
    ...(leftOut.length ? [`Steps left out: ${leftOut.map(named).join(', ')}.`] : []),
  ];
}

export function trailText(project, { title, answers = [], numbers = new Map(), leaveOutWho = false, draftFacts = {} }) {
  const { texts, add } = collector();
  const plain = leaveOutWho ? withoutWho(answers) : (text) => text;
  const beside = withoutNamedIds(answers, numbers);
  const own = (text, where) => add(plain(project.deid.shown(project.deid.columns.shownInText(beside(text)), null)), where);
  const entries = [
    ...project.history.entries.map((e) => ({ ...e, kind: KINDS.some(([k]) => k === e.about) ? e.about : null })),
    ...project.memos.memos.map((m) => ({ at: m.at, kind: 'memo', text: m.text, memo: true })),
  ].sort((a, b) => a.at - b.at);
  const days = new Map();
  for (const entry of entries) {
    const day = isoDay(entry.at);
    if (!days.has(day)) days.set(day, []);
    days.get(day).push(entry);
  }
  const lines = [title, `${entries.length} entries, from the project's audit trail. Times are UTC.`, ...stepsNotDone(draftFacts, own), ''];
  for (const list of days.values()) {
    lines.push('', longDay(list[0].at).toUpperCase());
    for (const [kind, name] of [...KINDS, ['memo', 'Memos']]) {
      const here = list.filter((e) => e.kind === kind);
      if (!here.length) continue;
      lines.push('', inMethodWords(name, project.method));
      for (const e of here) {
        lines.push(`  ${time(e.at)}  ${own(e.text, e.memo ? 'memo' : 'audit trail')}`);
        if (e.note) lines.push(`         Why: ${own(e.note, 'note in the audit trail')}`);
        if (e.flag) lines.push(`         Note: ${e.flag}`);
      }
    }
  }
  if (leaveOutWho) lines.push('', 'Student numbers and ids are left out of this file. The researcher’s project keeps them.');
  return { text: `${lines.join('\r\n')}\r\n`, texts };
}

// D6: one row per answer for other tools, and a settings file beside it.
// vectors: null, or one Float32Array per answer when the person chose to
// include them.
const csvCell = (value) => {
  const text = String(value ?? '');
  return /[",\r\n;]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};
export const csvOf = (rows) => `${rows.map((r) => r.map(csvCell).join(',')).join('\r\n')}\r\n`;

export function answerTable(project, { answers, numbers, groupNames, shownAnswer, vectors = null, leaveOut = new Set() }) {
  const { texts, add } = collector();
  const own = (text) => add(project.deid.shown(text, null), 'code or category name');
  const head = ['answer_id', 'student', 'id_in_file', 'question', ...groupNames.map((n) => `group_${n}`), 'codes', 'categories', 'quotes', 'answer_shown'];
  // Design round 48: a column per variable and per yes-or-no code.
  const measured = measureColumns(project, new Set(head));
  head.push(...measured.map((c) => c.column));
  const dims = vectors?.[0]?.length ?? 0;
  for (let d = 0; d < dims; d += 1) head.push(`v${d + 1}`);
  const rows = answers.map((a, i) => {
    const hidden = leaveOut.has(groupKeyOf(a.background, groupNames));
    return [a.id, numbers.get(a.personId), idForFile(a), a.question ?? '', ...groupNames.map((n) => (hidden ? 'left out' : String(a.background?.[n] || ''))),
      project.codes.codesOf(a.id).map(own).join('; '), categoriesOf(project, a.id).map((c) => own(c.name)).join('; '),
      project.quotes.ofAnswer(a.id).length, add(shownAnswer(a), 'answer'),
      ...measured.map((c) => c.valueOf(a.id)),
      ...(dims ? [...vectors[i]].map((v) => v.toFixed(6)) : [])];
  });
  for (const c of measured) { own(c.label); for (const [, label] of c.values) own(label); }
  const syntax = spssSyntax(measured, (t) => project.deid.shown(t, null));
  return { csv: csvOf([head, ...rows]), texts, syntax, measured: measured.length, ordinal: measured.filter((c) => c.ordinal).map((c) => ({ column: c.column, numbers: c.values.map(([n]) => n) })) };
}

// Design round 57 (one model): the analysis table, one row per judgement,
// so the chain from data to result reads across one row (Graneheim and
// Lundman 2004, table 1). It replaces the coded-segments file (design
// round 6): parts of answers are rows here too. Since design round 64 the
// rows come from analysisTable.js, the same rows the screen shows: every
// meaning unit (a whole answer or a part) with its words as shown
// (shownPart, placeholders in), its condensed meaning unit, and one row per
// code and place, with subcategory, category and theme in columns of their
// own. role: relevant or not relevant (value: the reason) for a unit
// judged without a code; fits, primary, summary for other judgements.
export function judgementTable(project, { answers, numbers, shownPart }) {
  const { texts, add } = collector();
  const own = (text, where) => add(project.deid.shown(text, null), where);
  const part = (a, s) => shownPart(a, s);
  const rows = analysisRows(project, { answers, numbers, own: (text, where) => (where === 'meaning unit' ? add(text, 'coded segment') : own(text, where)), part });
  return { csv: csvOf([HEAD, ...rows.map(csvCells)]), texts, rows: rows.length };
}

export function settingsText({ draft, modelId, version, groupNames, vectors, measured = 0, ordinal = [], at = Date.now() }) {
  return [
    'Settings for the answers file from temakart',
    `Made: ${isoDay(at)}, temakart version ${version}`,
    '',
    'Columns: answer_id and id_in_file are from the data file (an id that names the student is left out); student is the student’s number in this project;',
    `group_ columns: ${groupNames.length ? groupNames.join(', ') : 'none'}; codes and categories are separated by "; ";`,
    'quotes: how many quotes were chosen from the answer; answer_shown: the answer with placeholders for the words replaced in De-identify and for words found there but not checked yet.',
    'codes: every code of the answer, on the whole answer or on part of it. Every code is also in the analysis-table file, one row per judgement: a code on a whole answer or on part of one (with start and end as character places in the answer), a theme an answer fits, a student’s account placed in a category, a framework cell.',
    ...(measured ? ['v_ columns: one per variable, its value number (empty: no value); c_ columns: one per code in no variable, 1 present, 0 absent. The labels are in the .sps file beside it, for SPSS; R reads the CSV as it is (read.csv). One answer is one unit of analysis.'] : []),
    // Design round 51: ordinal columns, and how R reads them in order.
    ...(ordinal.length ? [`Ordinal v_ columns (values in order, lowest number lowest): ${ordinal.map((c) => c.column).join(', ')}. The .sps file marks them ORDINAL. In R: ${ordinal.map((c) => `d$${c.column} <- factor(d$${c.column}, levels = c(${c.numbers.join(', ')}), ordered = TRUE)`).join('; ')}`] : []),
    vectors ? `v1 to vN: the embedding of each answer from ${modelId}, the mean of its paragraphs, scaled to length 1.` : 'No embeddings are included.',
    '',
    'Methods section draft, as written in the Report step:',
    '',
    draft,
    '',
  ].join('\r\n');
}
