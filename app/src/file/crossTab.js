// Reads a sheet laid out for people rather than one answer per row: a
// "cross-tab" such as a survey summary, where
//   - one header row repeats the prompt names (advantages | disadvantages)
//     once per group,
//   - the row next to it names each group once, over its block (HF, SV, MN),
//   - column A holds section labels further down (1.year, 2.year),
//   - each row then holds one person per group block.
// Title and note rows above the header are left out.
//
// Pure functions over the raw grid (rows of cells), so they can be tested
// without a browser.
import { columnLetter } from './grid.js';

const SCAN_ROWS = 30;
const MAX_GROUP_NAME = 40;
// A column of codes typed by hand next to the answers ("KODER", "Codes").
const CODES_HEADER = /^(koder?|codes?)$/i;

const cellText = (value) => String(value ?? '').trim();
const textAt = (grid, r, c) => cellText(grid[r]?.[c]);
const sameName = (a, b) => a.toLowerCase() === b.toLowerCase();

// The default names for the three groups. The person can rename them.
export const DEFAULT_NAMES = Object.freeze({ group: 'Faculty', section: 'Year', prompt: 'Prompt' });

function width(grid) {
  return Math.max(0, ...grid.map((row) => row.length));
}

// A header row has at least one name that appears in two or more columns.
function repeatedNames(grid, r) {
  const counts = new Map();
  for (let c = 0; c < width(grid); c++) {
    const name = textAt(grid, r, c);
    if (name && !CODES_HEADER.test(name)) counts.set(name.toLowerCase(), (counts.get(name.toLowerCase()) ?? 0) + 1);
  }
  return [...counts.values()].some((n) => n >= 2);
}

// Splits the header into blocks, one per group name on the group row.
// Returns null unless every block holds the same prompts in the same order.
function blocksFrom(grid, promptRow, groupRow) {
  const columns = [];
  for (let c = 0; c < width(grid); c++) {
    if (textAt(grid, promptRow, c)) columns.push(c);
  }
  const blocks = [];
  for (const c of columns) {
    const group = textAt(grid, groupRow, c);
    if (group) {
      if (group.length > MAX_GROUP_NAME) return null;
      blocks.push({ group, prompts: [], codesColumn: null });
    }
    const block = blocks.at(-1);
    if (!block) continue; // prompt columns before the first group name
    const header = textAt(grid, promptRow, c);
    if (CODES_HEADER.test(header)) { block.codesColumn = c; block.codesHeader = header; }
    else block.prompts.push({ column: c, prompt: header });
  }
  // Group names must sit only over prompt columns.
  for (let c = 0; c < width(grid); c++) {
    if (textAt(grid, groupRow, c) && !textAt(grid, promptRow, c)) return null;
  }
  if (blocks.length < 2) return null;
  const order = (block) => block.prompts.map((p) => p.prompt.toLowerCase()).join('\n');
  if (!blocks[0].prompts.length || blocks.some((b) => order(b) !== order(blocks[0]))) return null;
  return blocks;
}

function findHeader(grid) {
  const last = Math.min(SCAN_ROWS, grid.length - 1);
  for (let promptRow = 0; promptRow < last; promptRow++) {
    if (!repeatedNames(grid, promptRow)) continue;
    for (const groupRow of [promptRow + 1, promptRow - 1]) {
      if (groupRow < 0) continue;
      const blocks = blocksFrom(grid, promptRow, groupRow);
      if (blocks) return { promptRow, groupRow, blocks };
    }
  }
  return null;
}

const pad = (n) => String(n).padStart(2, '0');

// Section numbers come from the label ("2.year" -> 2) when every label has
// its own number, and from the order of the sections otherwise.
function numberSections(sections) {
  const fromLabels = sections.map((s) => s.label.match(/\d+/)?.[0]);
  const usable = fromLabels.every(Boolean) && new Set(fromLabels).size === fromLabels.length;
  sections.forEach((s, i) => { s.number = usable ? Number(fromLabels[i]) : i + 1; });
}

// Returns the layout of a cross-tab sheet, or null when the sheet is an
// ordinary table (or anything else this reader does not recognise).
// origin: where the grid starts in the sheet, so cell names match Excel.
export function findCrossTab(sheet) {
  const { grid } = sheet;
  const origin = sheet.origin ?? { row: 0, col: 0 };
  const header = findHeader(grid);
  if (!header) return null;
  const { promptRow, groupRow, blocks } = header;
  const firstData = Math.max(promptRow, groupRow) + 1;
  const labelColumn = 0;
  if (blocks[0].prompts[0].column === labelColumn) return null; // no room for section labels

  const sections = [];
  const students = [];
  let emptyCells = 0;
  for (let r = firstData; r < grid.length; r++) {
    const label = textAt(grid, r, labelColumn);
    if (label || !sections.length) sections.push({ label, row: r, students: [] });
    const section = sections.at(-1);
    for (const block of blocks) {
      const answers = block.prompts.map(({ column, prompt }) => ({ column, prompt, text: textAt(grid, r, column) }));
      const filled = answers.filter((a) => a.text);
      if (!filled.length) continue;
      emptyCells += answers.length - filled.length;
      const student = { group: block.group, section, row: r, answers: filled, codes: block.codesColumn === null ? '' : textAt(grid, r, block.codesColumn) };
      section.students.push(student);
      students.push(student);
    }
  }
  const used = sections.filter((s) => s.students.length);
  if (!students.length || !used.some((s) => s.label)) return null;
  numberSections(used);
  const counters = new Map();
  for (const student of students) {
    const key = `${student.group}\n${student.section.number}`;
    counters.set(key, (counters.get(key) ?? 0) + 1);
    student.id = `${student.group}-${student.section.number}-${pad(counters.get(key))}`;
  }

  const headerTop = Math.min(promptRow, groupRow);
  const titleRows = grid.slice(0, headerTop).filter((row) => row.some((cell) => cellText(cell))).length;
  return {
    sheetName: sheet.name,
    grid,
    origin,
    promptRow,
    groupRow,
    firstData,
    labelColumn,
    blocks,
    sections: used,
    students,
    groups: blocks.map((b) => b.group),
    prompts: blocks[0].prompts.map((p) => p.prompt),
    hasCodes: blocks.some((b) => b.codesColumn !== null),
    codesHeader: blocks.find((b) => b.codesColumn !== null)?.codesHeader ?? '',
    titleRows,
    headerTop,
    emptyCells,
    answerCount: students.reduce((sum, s) => sum + s.answers.length, 0),
  };
}

// The name Excel shows for a cell of the grid, such as "D15".
export function cellName(layout, r, c) {
  return `${columnLetter(c + layout.origin.col)}${r + layout.origin.row + 1}`;
}

// Group names the person chose; empty fields fall back to the defaults.
export function groupNames(names = {}) {
  const pick = (key) => cellText(names[key]) || DEFAULT_NAMES[key];
  return { group: pick('group'), section: pick('section'), prompt: pick('prompt') };
}

// One answer per filled cell, in the shape the rest of the app reads.
// The cell name is the answer's id, so saved work stays tied to the cell.
export function crossTabAnswers(layout, names) {
  const { group, section } = groupNames(names);
  return layout.students.flatMap((student) => student.answers.map((answer) => ({
    answerId: cellName(layout, student.row, answer.column),
    personId: student.id,
    question: answer.prompt,
    text: answer.text,
    background: { [group]: student.group, [section]: student.section.label },
  })));
}

// Students per group and section, for the summary table.
export function studentCounts(layout) {
  return layout.sections.map((section) => ({
    label: section.label,
    counts: layout.groups.map((group) => section.students.filter((s) => s.group === group).length),
  }));
}

function blockAt(layout, c) {
  return layout.blocks.find((b) => b.codesColumn === c || b.prompts.some((p) => p.column === c));
}

// What the app makes of one cell, for the "point at a cell" preview.
// Returns { kind, ... } where kind is one of answer, empty, prompt, group,
// section, codes, title or outside.
export function describeCell(layout, r, c) {
  const name = cellName(layout, r, c);
  const text = textAt(layout.grid, r, c);
  if (r < layout.headerTop) return { kind: 'title', name, text };
  if (r === layout.promptRow) {
    if (!text) return { kind: 'outside', name, text };
    return CODES_HEADER.test(text) ? { kind: 'codes', name, text } : { kind: 'prompt', name, text };
  }
  if (r === layout.groupRow) return text ? { kind: 'group', name, text } : { kind: 'outside', name, text };
  if (c === layout.labelColumn) {
    const section = layout.sections.find((s) => s.row === r);
    return section && text ? { kind: 'section', name, text, students: section.students.length } : { kind: 'outside', name, text };
  }
  const block = blockAt(layout, c);
  const student = block && layout.students.find((s) => s.row === r && s.group === block.group);
  if (!student) return { kind: 'outside', name, text };
  if (block.codesColumn === c) return { kind: 'codes', name, text, student };
  const answer = student.answers.find((a) => a.column === c);
  const prompt = block.prompts.find((p) => p.column === c).prompt;
  if (!answer) return { kind: 'empty', name, text, student, prompt };
  const others = student.answers.filter((a) => a !== answer).map((a) => ({ name: cellName(layout, r, a.column), prompt: a.prompt }));
  return { kind: 'answer', name, text, student, prompt, others };
}

// Codes typed in a KODER column: split on commas and line breaks.
export function splitCodes(text) {
  return String(text ?? '').split(/[,\n]/).map((c) => c.replace(/^[-•*\s]+/, '').trim()).filter(Boolean);
}

// Codes from a sheet with a KODER column (codesLayout), attached to the
// students of the sheet being read (layout). Students are matched by their
// number and must have the same answers, so codes never land on the wrong
// student. Returns [{ studentId, answerIds, codes }] for students with codes.
export function codesForStudents(layout, codesLayout) {
  if (!codesLayout?.hasCodes) return [];
  const answersOf = (student) => student.answers.map((a) => a.text).join('\n');
  const byId = new Map(codesLayout.students.map((s) => [s.id, s]));
  return layout.students.flatMap((student) => {
    const coded = byId.get(student.id);
    if (!coded || answersOf(coded) !== answersOf(student)) return [];
    const codes = splitCodes(coded.codes);
    if (!codes.length) return [];
    return [{ studentId: student.id, answerIds: student.answers.map((a) => cellName(layout, student.row, a.column)), codes }];
  });
}
