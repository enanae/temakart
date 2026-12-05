// Epic D0, framework method: the framework matrix (Gale and colleagues
// 2013). One row per student, one column per code of the working
// analytical framework, and in each cell a short summary the person
// writes while charting. Codes are grouped by theme (category): the
// method keeps one sheet per theme. A cell is kept by student and code
// name, never with interview text: the summary is the person's own words.
import { sameName } from './names.js';
import { groupKeyOf, LEFT_OUT } from './exportCheck.js';

export class FrameworkMatrix {
  // cells: { personId: { code: summary } }
  constructor({ cells = {} } = {}) {
    this.cells = Object.fromEntries(Object.entries(cells).map(([personId, row]) => [personId, { ...row }]));
  }

  static fromJSON(json) { return new FrameworkMatrix(json ?? {}); }

  keyOf(personId, code) { return Object.keys(this.cells[personId] ?? {}).find((k) => sameName(k, code)) ?? null; }

  summary(personId, code) {
    const key = this.keyOf(personId, code);
    return key ? this.cells[personId][key] : '';
  }

  // Returns true when the summary changed. An empty summary clears the cell.
  set(personId, code, text) {
    const clean = text.trim();
    if (this.summary(personId, code) === clean) return false;
    const row = { ...(this.cells[personId] ?? {}) };
    const key = this.keyOf(personId, code);
    if (key) delete row[key];
    if (clean) row[code] = clean;
    if (Object.keys(row).length) this.cells[personId] = row;
    else delete this.cells[personId];
    return true;
  }

  // Cells follow a code that is renamed, or merged into another. Where
  // both codes have a summary for a student, both are kept, one after the
  // other, so no summary is lost.
  moveCode(from, to) {
    for (const personId of Object.keys(this.cells)) {
      const old = this.summary(personId, from);
      if (!old || sameName(from, to)) {
        if (old) this.rekey(personId, from, to);
        continue;
      }
      const there = this.summary(personId, to);
      this.set(personId, from, '');
      this.set(personId, to, there ? `${there}\n${old}` : old);
    }
  }

  rekey(personId, from, to) {
    const key = this.keyOf(personId, from);
    const text = this.cells[personId][key];
    delete this.cells[personId][key];
    this.cells[personId][to] = text;
  }

  // Every summary, for the check before export: [{ personId, code, text }].
  all() {
    return Object.entries(this.cells).flatMap(([personId, row]) => Object.entries(row).map(([code, text]) => ({ personId, code, text })));
  }

  toJSON() { return { cells: this.cells }; }
}

// The working framework as the matrix shows it: each theme with its codes,
// then the codes in no theme yet. [{ theme: category | null, codes }].
export function matrixSheetsOf(project) {
  const codes = project.codeNames();
  const themes = project.categories.categories
    .map((theme) => ({ theme, codes: codes.filter((code) => theme.codes.some((c) => sameName(c, code))) }))
    .filter((sheet) => sheet.codes.length);
  const loose = project.categories.loose(codes);
  return loose.length ? [...themes, { theme: null, codes: loose }] : themes;
}

// The students whose answers have the code, in file order, each with
// those answers: [{ personId, answers }]. answers: in file order.
export function studentsWithCode(project, answers, code) {
  const byStudent = new Map();
  for (const answer of answers) {
    if (!project.codes.codesOf(answer.id).some((c) => sameName(c, code))) continue;
    if (!byStudent.has(answer.personId)) byStudent.set(answer.personId, []);
    byStudent.get(answer.personId).push(answer);
  }
  return [...byStudent].map(([personId, list]) => ({ personId, answers: list }));
}

// How far charting has come for a code: cells with a summary, out of the
// students with the code.
export function chartedOf(project, answers, code) {
  const students = studentsWithCode(project, answers, code);
  return { charted: students.filter((s) => project.matrix.summary(s.personId, code)).length, of: students.length };
}

// What a cell holds in the report and the spreadsheet. A student without
// the code has an empty cell, as in the method: nothing was indexed there.
export const CELL = Object.freeze({ NOT_INDEXED: '', NOT_CHARTED: '(no summary yet)' });

// The matrix as sheets, for the Report step and the spreadsheet: one per
// theme, students with at least one of its codes as rows. context:
// { answers, numbers, groupNames }. shown(text): the person's text with
// its placeholders. Returns [{ name, theme, codes, rows: [{ personId,
// student, groups, cells: [text] }] }].
export function matrixTables(project, { answers, numbers, groupNames, leaveOut = new Set() }, shown = (text) => text) {
  // shown(text, where): where says what the text is, for the check.
  const people = new Map();
  for (const answer of answers) if (!people.has(answer.personId)) people.set(answer.personId, answer);
  const has = (personId, code) => answers.some((a) => a.personId === personId && project.codes.codesOf(a.id).some((c) => sameName(c, code)));
  return matrixSheetsOf(project).map(({ theme, codes }) => {
    const rows = [...people.values()].filter((p) => codes.some((code) => has(p.personId, code))).map((p) => ({
      personId: p.personId,
      student: `Student ${numbers.get(p.personId)}`,
      groups: groupNames.map((name) => (leaveOut.has(groupKeyOf(p.background, groupNames)) ? LEFT_OUT : p.background?.[name] || '(none)')),
      cells: codes.map((code) => {
        if (!has(p.personId, code)) return CELL.NOT_INDEXED;
        const text = project.matrix.summary(p.personId, code);
        return text ? shown(text, 'summary in the framework matrix') : CELL.NOT_CHARTED;
      }),
    }));
    return { name: theme ? shown(theme.name, 'category name') : 'Codes in no theme yet', theme, codes: codes.map((code) => shown(code, 'code name')), rows };
  });
}

// Sheet names in a workbook: at most 31 characters, none of : \ / ? * [ ],
// and each one different.
export function sheetNames(names) {
  const used = new Set();
  return names.map((name) => {
    const base = name.replace(/[:\\/?*[\]]/g, ' ').trim().slice(0, 28) || 'Theme';
    let candidate = base;
    for (let n = 2; used.has(candidate.toLocaleLowerCase('nb')); n += 1) candidate = `${base} ${n}`;
    used.add(candidate.toLocaleLowerCase('nb'));
    return candidate;
  });
}

// The spreadsheet: one sheet per theme, as Gale and colleagues lay it
// out, and an About sheet. Returns { sheets, texts } (texts for the check
// before export).
export function matrixWorkbook(project, context) {
  const texts = [];
  const shown = (text, where) => {
    const out = project.deid.shown(text, null);
    texts.push({ text: out, where });
    return out;
  };
  const tables = matrixTables(project, context, shown);
  const names = sheetNames(tables.map((t) => t.name));
  const sheets = tables.map((t, i) => ({ name: names[i], rows: [
    ['Student', 'Id in the file', ...context.groupNames, ...t.codes],
    ...t.rows.map((r) => [r.student, r.personId, ...r.groups, ...r.cells]),
  ] }));
  sheets.push({ name: 'About', rows: [
    ['About', ''],
    ['Framework matrix', 'One sheet per theme, one row per student with at least one code of the theme, one column per code. Each cell is the researcher’s summary of what the student said about the code (charting, Gale and colleagues 2013).'],
    ['Empty cell', 'The student’s answers have no such code (not indexed).'],
    [CELL.NOT_CHARTED, 'The student’s answers have the code, but no summary was written yet.'],
    ['De-identification', 'Names and details that could identify a student are shown as placeholders such as [person 1].'],
  ] });
  // The answers of the students named beside a group, for the check.
  const named = new Set(tables.flatMap((t) => t.rows.map((r) => r.personId)));
  return { sheets, texts, quoted: context.answers.filter((a) => named.has(a.personId)) };
}
