// Design round 48: quantitative content analysis measures each answer on
// variables. A variable has values that exclude each other, so an answer
// has at most one value of it (Neuendorf 2017, ch. 5; Riffe, Lacy, Watson
// and Fico 2019, ch. 4). Nothing new is stored: in this method a category
// is a variable and its codes are its values, numbered in their order.
// Codes outside a variable stay present-or-absent. Then the group table is
// a cross-tabulation, tested with chi-square and Cramér's V (Neuendorf
// 2017, ch. 8). Pure functions; no interview text.
import { sameName } from './names.js';

export const usesVariables = (method) => method?.id === 'quant';

// The variable a code is a value of, or null (also in every other method).
export function variableOf(project, code) {
  if (!usesVariables(project.method)) return null;
  return project.categories.categoryOf(code) ?? null;
}

// 1 for the first value, as in the codebook and the answers file.
export const valueNumber = (variable, code) => variable.codes.findIndex((c) => sameName(c, code)) + 1;

// The variable's value on the answer, or null when it has none.
export function valueOn(project, answerId, variable) {
  const codes = project.codes.codesOf(answerId);
  return variable.codes.find((value) => codes.some((c) => sameName(c, value))) ?? null;
}

// The other values of the code's variable that the answer has now: the
// ones that applying the code takes off.
export function otherValues(project, answerId, code) {
  const variable = variableOf(project, code);
  if (!variable) return [];
  const codes = project.codes.codesOf(answerId);
  return variable.codes.filter((value) => !sameName(value, code) && codes.some((c) => sameName(c, value)));
}

// Answers that have more than one value of the variable: coded before the
// code joined it. They keep both until coded again.
export function answersWithTwoValues(project, variable) {
  const seen = new Map();
  for (const value of variable.codes) for (const id of project.codes.answersWith(value)) seen.set(id, (seen.get(id) ?? 0) + 1);
  return [...seen.values()].filter((n) => n > 1).length;
}

// The variables, then the codes in none, as rows of a cross-tabulation:
// [{ id, name, values: [code], yesNo }]. A yes-or-no code is a variable
// with one value, present or absent.
export function measures(project) {
  const variables = project.categories.ordered().filter((c) => c.codes.length)
    .map((c) => ({ id: c.id, name: c.name, values: [...c.codes], yesNo: false }));
  const loose = project.categories.loose(project.codeNames())
    .map((code) => ({ id: `code:${code}`, name: code, values: [code], yesNo: true }));
  return [...variables, ...loose];
}

// Upper tail of the chi-square distribution: Q(df/2, x/2), the regularised
// upper incomplete gamma function (Numerical Recipes, 6.2).
function logGamma(z) {
  const c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5];
  let x = z; let y = z; let tmp = x + 5.5;
  tmp -= (x + 0.5) * Math.log(tmp);
  let ser = 1.000000000190015;
  for (const k of c) ser += k / ++y;
  return -tmp + Math.log((2.5066282746310005 * ser) / x);
}
function upperGamma(a, x) {
  if (x <= 0) return 1;
  const lg = logGamma(a);
  if (x < a + 1) {
    let sum = 1 / a; let term = sum;
    for (let n = 1; n < 500; n += 1) { term *= x / (a + n); sum += term; if (Math.abs(term) < Math.abs(sum) * 1e-14) break; }
    return 1 - sum * Math.exp(-x + a * Math.log(x) - lg);
  }
  let b = x + 1 - a; let c = 1e300; let d = 1 / b; let h = d;
  for (let i = 1; i < 500; i += 1) {
    const an = -i * (i - a);
    b += 2;
    d = an * d + b; if (Math.abs(d) < 1e-300) d = 1e-300;
    c = b + an / c; if (Math.abs(c) < 1e-300) c = 1e-300;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < 1e-14) break;
  }
  return Math.exp(-x + a * Math.log(x) - lg) * h;
}
export const chiSquareP = (x, df) => Math.min(1, Math.max(0, upperGamma(df / 2, x / 2)));

// Pearson's chi-square test of independence on a table of counts (rows
// are values, columns are groups). Rows and columns that are all zero are
// left out. Returns null when fewer than two rows or columns are left.
// low: cells whose expected count is under 5, out of cells; with more than
// a fifth of them low the test is not reliable (Cochran 1954).
export function chiSquare(table) {
  const rowsKept = table.filter((row) => row.some((n) => n > 0));
  const colsKept = rowsKept.length ? rowsKept[0].map((_, j) => j).filter((j) => rowsKept.some((row) => row[j] > 0)) : [];
  const t = rowsKept.map((row) => colsKept.map((j) => row[j]));
  if (t.length < 2 || colsKept.length < 2) return null;
  const rowSums = t.map((row) => row.reduce((a, b) => a + b, 0));
  const colSums = colsKept.map((_, j) => t.reduce((a, row) => a + row[j], 0));
  const n = rowSums.reduce((a, b) => a + b, 0);
  let chi2 = 0; let low = 0;
  for (let i = 0; i < t.length; i += 1) {
    for (let j = 0; j < colsKept.length; j += 1) {
      const expected = (rowSums[i] * colSums[j]) / n;
      if (expected < 5) low += 1;
      chi2 += (t[i][j] - expected) ** 2 / expected;
    }
  }
  const df = (t.length - 1) * (colsKept.length - 1);
  const cells = t.length * colsKept.length;
  return { chi2, df, p: chiSquareP(chi2, df), v: Math.sqrt(chi2 / (n * (Math.min(t.length, colsKept.length) - 1))), n, low, cells, reliable: low <= cells / 5 };
}

// "χ²(4) = 13.9, p = .008, Cramér’s V = .24", as APA writes it.
const noZero = (x, places) => x.toFixed(places).replace(/^0\./, '.').replace(/^-0\./, '-.');
export function testLine(test) {
  const p = test.p < 0.001 ? 'p < .001' : `p = ${noZero(test.p, 3)}`;
  return `χ²(${test.df}) = ${test.chi2.toFixed(1)}, ${p}, Cramér’s V = ${noZero(test.v, 2)}`;
}

// The cross-tabulation of one measure by group. answers: [{ id, personId,
// question }]; groups from groups.js; isRead(answerId). question: one
// question's value, or null for all questions.
// Rows: one per value; for a yes-or-no code, "With it" and "Without it".
// With one question each student counts once, so the cells count
// students and the test runs. With all questions a student can be in
// several cells, so there is no test.
// Returns { rows: [{ label, number, counts: [n per group] }], totals,
// test, once }.
export function crossTab(project, measure, { answers, groups, isRead, question = null }) {
  const groupOf = new Map();
  groups.forEach((g, k) => { for (const id of g.students) groupOf.set(id, k); });
  const inScope = answers.filter((a) => (question === null || a.question === question) && isRead(a.id) && groupOf.has(a.personId));
  const perStudent = new Map(); // personId -> answers in scope
  for (const a of inScope) perStudent.set(a.personId, [...(perStudent.get(a.personId) ?? []), a]);
  const once = [...perStudent.values()].every((list) => list.length === 1);
  const has = (a, code) => project.codes.codesOf(a.id).some((c) => sameName(c, code));
  const countWhere = (test) => groups.map((_, k) => [...perStudent.entries()].filter(([id, list]) => groupOf.get(id) === k && list.some(test)).length);
  const rows = measure.yesNo
    ? [{ label: 'With it', number: 1, counts: countWhere((a) => has(a, measure.values[0])) },
      { label: 'Without it', number: 0, counts: countWhere((a) => !has(a, measure.values[0])) }]
    : measure.values.map((value, k) => ({ label: value, number: k + 1, counts: countWhere((a) => has(a, value)) }));
  const totals = groups.map((_, k) => [...perStudent.keys()].filter((id) => groupOf.get(id) === k
    && (measure.yesNo || perStudent.get(id).some((a) => measure.values.some((v) => has(a, v))))).length);
  const test = once ? chiSquare(rows.map((r) => r.counts)) : null;
  return { rows, totals, test, once };
}

// Design round 50: which codes occur together, as a cross-tabulation of
// one measure against another (code co-occurrence; Neuendorf 2017, ch. 8).
// The cells count answers read that have both values, since codes meet in
// an answer. Rows and columns as in crossTab: one per value, or "With it"
// and "Without it" for a yes-or-no code. The test runs only when each
// student has one answer in scope (one question chosen), so the answers
// are independent. Returns { rows, columns: [label], totals: [n per
// column], test, once, n }.
export function crossMeasures(project, rowMeasure, colMeasure, { answers, isRead, question = null }) {
  const inScope = answers.filter((a) => (question === null || a.question === question) && isRead(a.id));
  const perStudent = new Map();
  for (const a of inScope) perStudent.set(a.personId, (perStudent.get(a.personId) ?? 0) + 1);
  const once = [...perStudent.values()].every((n) => n === 1);
  const has = (a, code) => project.codes.codesOf(a.id).some((c) => sameName(c, code));
  const sides = (m) => (m.yesNo
    ? [{ label: 'With it', number: 1, test: (a) => has(a, m.values[0]) }, { label: 'Without it', number: 0, test: (a) => !has(a, m.values[0]) }]
    : m.values.map((value, k) => ({ label: value, number: k + 1, test: (a) => has(a, value) })));
  const columns = sides(colMeasure);
  const rows = sides(rowMeasure).map((r) => ({ label: r.label, number: r.number, counts: columns.map((c) => inScope.filter((a) => r.test(a) && c.test(a)).length) }));
  const totals = columns.map((c) => inScope.filter((a) => c.test(a) && (rowMeasure.yesNo || rowMeasure.values.some((v) => has(a, v)))).length);
  const test = once ? chiSquare(rows.map((r) => r.counts)) : null;
  return { rows, columns: columns.map((c) => c.label), totals, test, once, n: inScope.length };
}

// ---- the answers file for SPSS and R (design round 48) ----
// A column name SPSS and R both accept: letters, digits and _, starting
// with a letter, at most 64 characters; æ ø å become ae o a.
const ASCII = { æ: 'ae', ø: 'o', å: 'a', Æ: 'Ae', Ø: 'O', Å: 'A', ß: 'ss' };
export function columnName(name, prefix, taken) {
  const plain = name.replace(/[æøåÆØÅß]/g, (c) => ASCII[c]).normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  const base = `${prefix}${plain || 'x'}`.slice(0, 60);
  let column = base;
  for (let k = 2; taken.has(column); k += 1) column = `${base}_${k}`;
  taken.add(column);
  return column;
}

// The columns a quantitative project adds to the answers file: one per
// variable (its value number, empty for no value) and one per yes-or-no
// code (1 present, 0 absent). taken: column names already used.
// Returns [{ column, label, values: [[number, label]], valueOf(answerId) }].
export function measureColumns(project, taken = new Set()) {
  if (!usesVariables(project.method)) return [];
  return measures(project).map((m) => (m.yesNo
    ? { column: columnName(m.name, 'c_', taken), label: m.name, values: [[0, 'Absent'], [1, 'Present']], valueOf: (id) => (project.codes.hasCode(id, m.values[0]) ? 1 : 0) }
    : { column: columnName(m.name, 'v_', taken), label: m.name, values: m.values.map((v, k) => [k + 1, v]), valueOf: (id) => { const n = m.values.findIndex((v) => project.codes.hasCode(id, v)); return n < 0 ? '' : n + 1; } }));
}

// SPSS syntax that labels those columns after the file is opened.
// shown(text): the text with placeholders.
export function spssSyntax(columns, shown = (t) => t) {
  const q = (text) => `'${shown(text).replace(/'/g, "''")}'`;
  if (!columns.length) return '';
  return [
    '* Labels for the answers file from temakart (design round 48).',
    '* Open the answers CSV first (File > Import Data > CSV), then run this syntax.',
    '* Variables: value numbers; empty means no value. Codes: 1 present, 0 absent.',
    'VARIABLE LABELS',
    `  ${columns.map((c) => `${c.column} ${q(c.label)}`).join('\r\n  /')}.`,
    'VALUE LABELS',
    `  ${columns.map((c) => `${c.column} ${c.values.map(([n, label]) => `${n} ${q(label)}`).join(' ')}`).join('\r\n  /')}.`,
    'EXECUTE.',
    '',
  ].join('\r\n');
}
