// Design round 48: quantitative content analysis measures each answer on
// variables. A variable has values that exclude each other, so an answer
// has at most one value of it (Neuendorf 2017, ch. 5; Riffe, Lacy, Watson
// and Fico 2019, ch. 4). Nothing new is stored: in this method a category
// is a variable and its codes are its values, numbered in their order.
// Codes outside a variable stay present-or-absent. Then the group table is
// a cross-tabulation, tested with chi-square and Cramér's V (Neuendorf
// 2017, ch. 8). Pure functions; no interview text.
import { sameName } from './names.js';
import { valueNumberOf, isOrdinal } from './categories.js';
import { rulesOf, JUDGES } from './kindRules.js';

export { isOrdinal };

export const usesVariables = (method) => method?.id === 'quant';

// Design round 57 (one model; expert review D8): values exclude each other
// wherever the kind's rules say so, not only in quantitative content
// analysis. Mayring's deductive kind has dimensions with values such as
// high, middle and low (Mayring 2014, scaling structuring).
export function exclusiveValues(method) {
  const rules = rulesOf(method);
  return rules.exclusive && rules.judges !== JUDGES.STUDENT;
}

// The variable (or dimension) a code is a value of, or null where its
// values do not exclude each other: every category in quantitative content
// analysis; a category marked so where the kind's rules allow it.
export function variableOf(project, code) {
  if (!exclusiveValues(project.method)) return null;
  const category = project.categories.categoryOf(code) ?? null;
  return usesVariables(project.method) || category?.exclusive ? category : null;
}

// The categories the coding screen shows as rows of values.
export function valueVariables(project) {
  if (!exclusiveValues(project.method)) return [];
  const all = project.categories.ordered().filter((c) => c.codes.length);
  return usesVariables(project.method) ? all : all.filter((c) => c.exclusive);
}

// The value's number, as in the codebook and the answers file. Since
// design round 51 a value keeps its number when others are taken out, so
// the numbers can have gaps; the values are always in number order.
export const valueNumber = (variable, code) => valueNumberOf(variable, code);

// Design round 59: a variable applies to the questions chosen for it, or
// to every question when none is chosen (an open-ended survey asks a
// different thing in each box; Neuendorf 2017, the unit and its variables).
export const questionsOfVariable = (variable) => (variable?.questions?.length ? variable.questions.map(String) : null);
export function appliesTo(variable, question) {
  const questions = questionsOfVariable(variable);
  return !questions || questions.includes(String(question));
}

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
// [{ id, name, values: [code], numbers: [value number], ordinal, yesNo }].
// A yes-or-no code is a variable with one value, present or absent.
// Values are in number order, lowest first for an ordinal variable.
export function measures(project) {
  const variables = project.categories.ordered().filter((c) => c.codes.length)
    .map((c) => ({ id: c.id, name: c.name, values: [...c.codes], numbers: c.codes.map((v) => valueNumberOf(c, v)), ordinal: isOrdinal(c), yesNo: false, questions: questionsOfVariable(c) }));
  const loose = project.categories.loose(project.codeNames())
    .map((code) => ({ id: `code:${code}`, name: code, values: [code], numbers: [1], ordinal: false, yesNo: true }));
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
  if (test.kind === 'tau') return `τb = ${test.tau < 0 ? '−' : ''}${noZero(Math.abs(test.tau), 2)}, z = ${test.z.toFixed(2)}, ${p}`;
  if (test.kind === 'kruskal') return `H(${test.df}) = ${test.H.toFixed(1)}, ${p}, ε² = ${noZero(test.epsilon2, 2)}`;
  if (test.kind === 'mann') return `U = ${Number.isInteger(test.U) ? test.U : test.U.toFixed(1)}, z = ${test.z.toFixed(2)}, ${p}, r = ${noZero(test.r, 2)}`;
  return `χ²(${test.df}) = ${test.chi2.toFixed(1)}, ${p}, Cramér’s V = ${noZero(test.v, 2)}`;
}

// Kendall's tau-b for a table of two ordered variables (rows and columns
// lowest first), with ties; z from the variance of S with ties (Kendall
// 1970; Agresti 2010, ch. 7), two-sided p. Returns { kind: 'tau', tau, z,
// p, n } or null when either variable has one value only.
export function kendallTauB(table) {
  const R = table.length;
  const C = table[0]?.length ?? 0;
  const n = table.flat().reduce((a, b) => a + b, 0);
  let S = 0;
  for (let i = 0; i < R; i += 1) for (let j = 0; j < C; j += 1) {
    const here = table[i][j];
    if (!here) continue;
    for (let k = i + 1; k < R; k += 1) for (let l = 0; l < C; l += 1) {
      if (l > j) S += here * table[k][l];
      else if (l < j) S -= here * table[k][l];
    }
  }
  const rowsN = table.map((r) => r.reduce((a, b) => a + b, 0));
  const colsN = Array.from({ length: C }, (_, j) => table.reduce((a, r) => a + r[j], 0));
  const pairs = (t) => (t * (t - 1)) / 2;
  const n0 = pairs(n);
  const n1 = rowsN.reduce((a, t) => a + pairs(t), 0);
  const n2 = colsN.reduce((a, u) => a + pairs(u), 0);
  if (n0 === n1 || n0 === n2) return null;
  const tau = S / Math.sqrt((n0 - n1) * (n0 - n2));
  const sum = (list, f) => list.reduce((a, t) => a + f(t), 0);
  const v0 = n * (n - 1) * (2 * n + 5);
  const vt = sum(rowsN, (t) => t * (t - 1) * (2 * t + 5));
  const vu = sum(colsN, (u) => u * (u - 1) * (2 * u + 5));
  const v1 = sum(rowsN, (t) => t * (t - 1)) * sum(colsN, (u) => u * (u - 1));
  const v2 = sum(rowsN, (t) => t * (t - 1) * (t - 2)) * sum(colsN, (u) => u * (u - 1) * (u - 2));
  const variance = (v0 - vt - vu) / 18 + v1 / (2 * n * (n - 1)) + (n > 2 ? v2 / (9 * n * (n - 1) * (n - 2)) : 0);
  const z = variance > 0 ? S / Math.sqrt(variance) : 0;
  return { kind: 'tau', tau, z, p: chiSquareP(z * z, 1), n };
}

// ---- rank tests for ordinal variables (design round 51) ----
// samples: one array per group of places in the order (0 lowest). Ranks
// are mid-ranks for ties.
function midRanks(all) {
  const sorted = all.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]);
  const ranks = new Array(all.length);
  let tieTerm = 0;
  for (let i = 0; i < sorted.length;) {
    let j = i;
    while (j + 1 < sorted.length && sorted[j + 1][0] === sorted[i][0]) j += 1;
    const t = j - i + 1;
    tieTerm += t ** 3 - t;
    for (let k = i; k <= j; k += 1) ranks[sorted[k][1]] = (i + j) / 2 + 1;
    i = j + 1;
  }
  return { ranks, tieTerm };
}

// Kruskal-Wallis H with the correction for ties, df = groups - 1, p from
// chi-square; effect size ε² = H / (N - 1) (Kruskal and Wallis 1952;
// Siegel and Castellan 1988, 8.3; Tomczak and Tomczak 2014). Groups with
// no one in them are left out. Returns null with fewer than two groups.
export function kruskalWallis(samples) {
  const kept = samples.filter((s) => s.length);
  if (kept.length < 2) return null;
  const all = kept.flat();
  const N = all.length;
  const { ranks, tieTerm } = midRanks(all);
  let at = 0; let sum = 0;
  for (const s of kept) {
    let r = 0;
    for (let k = 0; k < s.length; k += 1) r += ranks[at + k];
    at += s.length;
    sum += (r * r) / s.length;
  }
  const correction = 1 - tieTerm / (N ** 3 - N);
  if (correction <= 0) return null; // every student has the same value
  const H = ((12 / (N * (N + 1))) * sum - 3 * (N + 1)) / correction;
  const df = kept.length - 1;
  return { kind: 'kruskal', H, df, p: chiSquareP(H, df), epsilon2: H / (N - 1), n: N, smallest: Math.min(...kept.map((s) => s.length)) };
}

// Mann-Whitney U for two groups, normal approximation with the correction
// for ties and no continuity correction (as SPSS's asymptotic p), r = |z|
// / √N (Mann and Whitney 1947; Siegel and Castellan 1988, 6.6; Rosenthal
// 1991).
export function mannWhitney(a, b) {
  if (!a.length || !b.length) return null;
  const N = a.length + b.length;
  const { ranks, tieTerm } = midRanks([...a, ...b]);
  const r1 = ranks.slice(0, a.length).reduce((x, y) => x + y, 0);
  const u1 = r1 - (a.length * (a.length + 1)) / 2;
  const U = Math.min(u1, a.length * b.length - u1);
  const variance = ((a.length * b.length) / 12) * ((N + 1) - tieTerm / (N * (N - 1)));
  if (variance <= 0) return null;
  const z = (U - (a.length * b.length) / 2) / Math.sqrt(variance);
  return { kind: 'mann', U, z, p: chiSquareP(z * z, 1), r: Math.abs(z) / Math.sqrt(N), n: N, smallest: Math.min(a.length, b.length) };
}

// One test per ordinal variable: Mann-Whitney U for two groups with
// students, Kruskal-Wallis H for more.
export function rankTest(samples) {
  const kept = samples.filter((s) => s.length);
  if (kept.length < 2) return null;
  return kept.length === 2 ? mannWhitney(kept[0], kept[1]) : kruskalWallis(kept);
}

// The median place of a sample: one place, or two when it falls between
// them ([low, high]); null for an empty sample.
export function medianPlaces(sample) {
  if (!sample.length) return null;
  const s = [...sample].sort((x, y) => x - y);
  const mid = s.length / 2;
  return s.length % 2 ? [s[Math.floor(mid)]] : [...new Set([s[mid - 1], s[mid]])];
}

// The cross-tabulation of one measure by group. answers: [{ id, personId,
// question }]; groups from groups.js; isRead(answerId). question: one
// question's value, or null for all questions.
// Rows: one per value; for a yes-or-no code, "With it" and "Without it".
// With one question each student counts once, so the cells count
// students and the test runs. With all questions a student can be in
// several cells, so there is no test.
// Returns { rows: [{ label, number, counts: [n per group] }], totals,
// test, once, noValue: [students read with no value, per group] or null }; for an ordinal variable (design round 51) the test is a
// rank test and medians: [[value] per group, two values when the median
// falls between them, or null].
export function crossTab(project, measure, { answers, groups, isRead, question = null }) {
  const groupOf = new Map();
  groups.forEach((g, k) => { for (const id of g.students) groupOf.set(id, k); });
  const inScope = answers.filter((a) => (question === null || a.question === question) && appliesTo(measure, a.question) && isRead(a.id) && groupOf.has(a.personId));
  const perStudent = new Map(); // personId -> answers in scope
  for (const a of inScope) perStudent.set(a.personId, [...(perStudent.get(a.personId) ?? []), a]);
  const once = [...perStudent.values()].every((list) => list.length === 1);
  const has = (a, code) => project.codes.codesOf(a.id).some((c) => sameName(c, code));
  const countWhere = (test) => groups.map((_, k) => [...perStudent.entries()].filter(([id, list]) => groupOf.get(id) === k && list.some(test)).length);
  const rows = measure.yesNo
    ? [{ label: 'With it', number: 1, counts: countWhere((a) => has(a, measure.values[0])) },
      { label: 'Without it', number: 0, counts: countWhere((a) => !has(a, measure.values[0])) }]
    : measure.values.map((value, k) => ({ label: value, number: measure.numbers?.[k] ?? k + 1, counts: countWhere((a) => has(a, value)) }));
  const totals = groups.map((_, k) => [...perStudent.keys()].filter((id) => groupOf.get(id) === k
    && (measure.yesNo || perStudent.get(id).some((a) => measure.values.some((v) => has(a, v))))).length);
  // Design round 54 (expert review Q2): every variable is exhaustive, so
  // students read with no value of it are counted and shown, not dropped
  // silently; they stay out of the percentages and the test.
  const noValue = measure.yesNo ? null : groups.map((_, k) => [...perStudent.keys()].filter((id) => groupOf.get(id) === k).length - totals[k]);
  if (measure.ordinal && !measure.yesNo) {
    // Design round 51: the place in the order of each student's value, per
    // group; a rank test and medians use the order.
    const samples = groups.map((_, k) => [...perStudent.entries()].filter(([id]) => groupOf.get(id) === k)
      .map(([, list]) => measure.values.findIndex((v) => list.some((a) => has(a, v)))).filter((place) => place >= 0));
    const medians = samples.map((sample) => medianPlaces(sample)?.map((place) => measure.values[place]) ?? null);
    return { rows, totals, test: once ? rankTest(samples) : null, once, medians, noValue };
  }
  const test = once ? chiSquare(rows.map((r) => r.counts)) : null;
  return { rows, totals, test, once, noValue };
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
  const inScope = answers.filter((a) => (question === null || a.question === question) && appliesTo(rowMeasure, a.question) && appliesTo(colMeasure, a.question) && isRead(a.id));
  const perStudent = new Map();
  for (const a of inScope) perStudent.set(a.personId, (perStudent.get(a.personId) ?? 0) + 1);
  const once = [...perStudent.values()].every((n) => n === 1);
  const has = (a, code) => project.codes.codesOf(a.id).some((c) => sameName(c, code));
  const sides = (m) => (m.yesNo
    ? [{ label: 'With it', number: 1, test: (a) => has(a, m.values[0]) }, { label: 'Without it', number: 0, test: (a) => !has(a, m.values[0]) }]
    : m.values.map((value, k) => ({ label: value, number: m.numbers?.[k] ?? k + 1, test: (a) => has(a, value) })));
  const columns = sides(colMeasure);
  const rows = sides(rowMeasure).map((r) => ({ label: r.label, number: r.number, counts: columns.map((c) => inScope.filter((a) => r.test(a) && c.test(a)).length) }));
  const totals = columns.map((c) => inScope.filter((a) => c.test(a) && (rowMeasure.yesNo || rowMeasure.values.some((v) => has(a, v)))).length);
  // Backlog 6.6: two ordinal variables are tested on their order with
  // Kendall's tau-b, which a chi-square test ignores (as design round 51
  // did for an ordinal variable by group). Rows and columns are in value
  // order, lowest first.
  const ordered = rowMeasure.ordinal && colMeasure.ordinal && !rowMeasure.yesNo && !colMeasure.yesNo;
  const test = once ? (ordered ? kendallTauB(rows.map((r) => r.counts)) : chiSquare(rows.map((r) => r.counts))) : null;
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
// Returns [{ column, label, values: [[number, label]], ordinal, valueOf(answerId) }].
export function measureColumns(project, taken = new Set()) {
  if (!usesVariables(project.method)) return [];
  return measures(project).map((m) => (m.yesNo
    ? { column: columnName(m.name, 'c_', taken), label: m.name, values: [[0, 'Absent'], [1, 'Present']], valueOf: (id) => (project.codes.hasCode(id, m.values[0]) ? 1 : 0) }
    : { column: columnName(m.name, 'v_', taken), label: m.name, values: m.values.map((v, k) => [m.numbers[k], v]), ordinal: m.ordinal, valueOf: (id) => { const n = m.values.findIndex((v) => project.codes.hasCode(id, v)); return n < 0 ? '' : m.numbers[n]; } }));
}

function levelLines(columns) {
  const ordinal = columns.filter((c) => c.ordinal).map((c) => c.column);
  const nominal = columns.filter((c) => !c.ordinal).map((c) => c.column);
  const parts = [ordinal.length ? `${ordinal.join(' ')} (ORDINAL)` : '', nominal.length ? `${nominal.join(' ')} (NOMINAL)` : ''].filter(Boolean);
  return ['VARIABLE LEVEL', `  ${parts.join('\r\n  /')}.`];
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
    // Design round 51: the level of measurement of each column.
    ...levelLines(columns),
    'EXECUTE.',
    '',
  ].join('\r\n');
}
