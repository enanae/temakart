// Design round 51: variables whose values are in order (ordinal), and
// value numbers that stay with their values. Reference values were
// checked against scipy.stats (kruskal, mannwhitneyu without continuity
// correction) and the Python krippendorff package (ordinal level).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { CategoryBook } from '../src/core/categories.js';
import { crossTab, measures, measureColumns, spssSyntax, kruskalWallis, mannWhitney, rankTest, medianPlaces, testLine } from '../src/core/variables.js';
import { krippendorffAlphaOrdinal, weightedKappa, variableAgreement } from '../src/core/agreement.js';
import { answerTable, codebookSheets, settingsText } from '../src/core/reportTables.js';

const QUANT = { id: 'quant', kind: 'krippendorff', called: 'codes' };

function usefulness(codes = {}) {
  const project = new Project({ method: QUANT, codes });
  const v = project.categories.create('Usefulness');
  for (const value of ['Not useful', 'Somewhat useful', 'Very useful']) project.categories.move(value, v.id);
  return { project, v };
}

test('a value keeps its number when another value is taken out, and a number is not used again', () => {
  const { project, v } = usefulness();
  const book = project.categories;
  book.move('Somewhat useful', null);
  assert.equal(book.numberOf(v, 'Very useful'), 3);
  book.move('Hardly useful', v.id);
  assert.equal(book.numberOf(v, 'Hardly useful'), 4);
  book.move('Somewhat useful', v.id);
  assert.equal(book.numberOf(v, 'Somewhat useful'), 5, 'coming back is a new value with a new number');
  assert.deepEqual(measures(project)[0].numbers, [1, 3, 4, 5]);
});

test('a project saved before round 51 keeps its numbers by place, and writes them down at the first change', () => {
  const old = CategoryBook.fromJSON({ categories: [{ id: 'c1', name: 'Tone', colour: 'x', codes: ['Positive', 'Neutral', 'Negative'], parent: null }], next: 2 });
  const tone = old.byId('c1');
  assert.equal(old.numberOf(tone, 'Negative'), 3);
  assert.equal(tone.numbers, undefined);
  old.move('Neutral', null);
  assert.deepEqual(tone.numbers, { positive: 1, negative: 3 });
  const again = CategoryBook.fromJSON(JSON.parse(JSON.stringify(old.toJSON())));
  assert.equal(again.numberOf(again.byId('c1'), 'Negative'), 3);
  again.move('Mixed', 'c1');
  assert.equal(again.numberOf(again.byId('c1'), 'Mixed'), 4);
});

test('a renamed value keeps its number; a merged value leaves and the code it joins takes a new number', () => {
  const { project, v } = usefulness();
  const book = project.categories;
  book.renameCode('Somewhat useful', 'Partly useful');
  assert.equal(book.numberOf(v, 'Partly useful'), 2);
  book.mergeCode('Very useful', 'Extremely useful');
  assert.equal(book.numberOf(v, 'Extremely useful'), 4);
  assert.equal(book.numberOf(v, 'Very useful'), null);
});

test('moving a value in an ordinal variable swaps two numbers, so the numbers follow the order', () => {
  const project = new Project({ method: QUANT });
  const book = project.categories;
  const v = book.create('Usefulness');
  for (const value of ['Very useful', 'Not useful', 'Somewhat useful']) book.move(value, v.id);
  book.setOrdinal(v, true);
  assert.equal(book.isOrdinal(v), true);
  assert.equal(book.moveValue(v, 'Not useful', -1), 'Very useful');
  assert.equal(book.moveValue(v, 'Not useful', -1), null, 'already the lowest');
  assert.equal(book.moveValue(v, 'Very useful', 1), 'Somewhat useful');
  assert.deepEqual(v.codes, ['Not useful', 'Somewhat useful', 'Very useful']);
  assert.deepEqual(v.codes.map((c) => book.numberOf(v, c)), [1, 2, 3]);
  book.setOrdinal(v, false);
  assert.equal(v.measurement, undefined);
});

test('Kruskal-Wallis and Mann-Whitney match scipy, with ties', () => {
  const kw = kruskalWallis([[0, 1, 2, 2], [0, 0, 1], [2, 2, 2, 1]]);
  assert.ok(Math.abs(kw.H - 4.50520833) < 1e-6);
  assert.ok(Math.abs(kw.p - 0.10512510) < 1e-6);
  assert.equal(kw.df, 2);
  assert.ok(Math.abs(kw.epsilon2 - kw.H / 10) < 1e-12);
  const mw = mannWhitney([0, 1, 2, 2, 2], [0, 0, 1, 0]);
  assert.equal(mw.U, 3); // the smaller U; scipy reports the other, 17 = 5 * 4 - 3
  assert.ok(Math.abs(mw.p - 0.06679807) < 1e-6);
  assert.equal(rankTest([[0, 1], [], [2, 2]]).kind, 'mann', 'two groups with students: Mann-Whitney');
  assert.equal(rankTest([[1, 1], [1]]), null, 'everyone has the same value');
  assert.equal(testLine({ kind: 'kruskal', H: 9.81, df: 2, p: 0.0074, epsilon2: 0.12 }), 'H(2) = 9.8, p = .007, ε² = .12');
  assert.equal(testLine({ kind: 'mann', U: 312.5, z: -2.104, p: 0.0354, r: 0.271 }), 'U = 312.5, z = -2.10, p = .035, r = .27');
  assert.deepEqual(medianPlaces([2, 0, 1]), [1]);
  assert.deepEqual(medianPlaces([0, 1, 2, 2]), [1, 2]);
  assert.deepEqual(medianPlaces([2, 2]), [2]);
});

test('ordinal alpha matches the krippendorff package; quadratic-weighted kappa matches the formula', () => {
  const a = [0, 1, 2, 2, null, 0, 1, 2];
  const b = [0, 2, 2, 1, 1, 0, 1, null];
  assert.ok(Math.abs(krippendorffAlphaOrdinal(a.map((x, i) => [x, b[i]]), [0, 1, 2]).alpha - 0.7708333) < 1e-6);
  const pairs = a.map((x, i) => [x, b[i]]).filter(([x, y]) => x !== null && y !== null);
  assert.ok(Math.abs(weightedKappa(pairs, 3).kappa - 0.75) < 1e-9);
});

test('agreement on an ordinal variable counts a near miss as less wrong than a far one', () => {
  const values = ['Not useful', 'Somewhat useful', 'Very useful'];
  const mine = { 1: ['Not useful'], 2: ['Somewhat useful'], 3: ['Very useful'], 4: ['Very useful'], 5: ['Not useful'], 6: ['Somewhat useful'] };
  const near = { 1: ['Not useful'], 2: ['Very useful'], 3: ['Very useful'], 4: ['Somewhat useful'], 5: ['Not useful'], 6: ['Somewhat useful'] };
  const far = { 1: ['Not useful'], 2: ['Somewhat useful'], 3: ['Not useful'], 4: ['Very useful'], 5: ['Very useful'], 6: ['Somewhat useful'] };
  const [n] = variableAgreement(mine, near, [{ name: 'U', values, ordinal: true }]);
  const [f] = variableAgreement(mine, far, [{ name: 'U', values, ordinal: true }]);
  assert.equal(n.ordinal, true);
  assert.equal(n.agreement, f.agreement, 'the same number of exact matches');
  assert.ok(n.alpha > f.alpha && n.kappa > f.kappa);
  const [nominal] = variableAgreement(mine, near, [{ name: 'U', values }]);
  assert.equal(nominal.ordinal, false);
});

test('Variables by group: an ordinal variable gets medians and a rank test in place of chi-square', () => {
  const coded = { a: ['Not useful'], b: ['Somewhat useful'], c: ['Very useful'], d: ['Very useful'], e: ['Not useful'], f: ['Not useful'] };
  const { project, v } = usefulness(coded);
  const answers = Object.keys(coded).map((id, k) => ({ id, personId: `p${k}`, question: '1' }));
  const groups = [{ key: 'H', students: ['p0', 'p1', 'p2', 'p3'] }, { key: 'S', students: ['p4', 'p5'] }];
  const isRead = () => true;
  const nominal = crossTab(project, measures(project)[0], { answers, groups, isRead, question: '1' });
  assert.equal(nominal.medians, undefined);
  assert.ok('chi2' in nominal.test);
  project.categories.setOrdinal(v, true);
  const ordinal = crossTab(project, measures(project)[0], { answers, groups, isRead, question: '1' });
  assert.equal(ordinal.test.kind, 'mann');
  assert.deepEqual(ordinal.medians, [['Somewhat useful', 'Very useful'], ['Not useful']]);
});

test('the answers file and codebook carry the numbers, the level, and the R line for ordered values', () => {
  const { project, v } = usefulness({ A1: ['Very useful'], A2: ['Not useful'], A3: ['Somewhat useful'] });
  project.categories.move('Somewhat useful', null);
  project.categories.setOrdinal(v, true);
  const columns = measureColumns(project);
  assert.deepEqual(columns[0].values, [[1, 'Not useful'], [3, 'Very useful']]);
  assert.equal(columns[0].ordinal, true);
  const syntax = spssSyntax(columns);
  assert.match(syntax, /VARIABLE LEVEL\r\n {2}v_usefulness \(ORDINAL\)\r\n {2}\/c_somewhat_useful \(NOMINAL\)\./);
  const answers = [{ id: 'A1', personId: 'p1', background: {} }, { id: 'A2', personId: 'p2', background: {} }];
  const table = answerTable(project, { answers, numbers: new Map([['p1', 1], ['p2', 2]]), groupNames: [], shownAnswer: () => '' });
  assert.match(table.csv.trim().split('\r\n')[1], /,3,0$/);
  assert.deepEqual(table.ordinal, [{ column: 'v_usefulness', numbers: [1, 3] }]);
  const settings = settingsText({ draft: '', modelId: 'm', version: '1', groupNames: [], vectors: false, measured: 2, ordinal: table.ordinal, at: 0 });
  assert.match(settings, /factor\(d\$v_usefulness, levels = c\(1, 3\), ordered = TRUE\)/);
  const sheet = codebookSheets(project, { answersById: new Map(), shownAnswer: () => '' }).sheets[0];
  const head = sheet.rows[0];
  const at = head.indexOf('Level of measurement');
  assert.equal(head[at - 1], 'Value number');
  assert.deepEqual(sheet.rows.slice(1).map((r) => [r[1], r[at - 1], r[at]]), [['Not useful', 1, 'Ordinal'], ['Very useful', 3, 'Ordinal'], ['Somewhat useful', '', 'Present or absent']]);
});

// Backlog 6.6: two ordinal variables together are tested on their order.
test('Kendall’s tau-b of a table matches the pairs counted one by one, and its sign follows the order', async () => {
  const { kendallTauB } = await import('../src/core/variables.js');
  const table = [[10, 5, 2], [4, 8, 6], [1, 3, 9]];
  const result = kendallTauB(table);
  assert.equal(result.kind, 'tau');
  assert.ok(Math.abs(result.tau - 0.47906) < 1e-4);
  assert.ok(result.p < 0.001 && result.z > 3.5 && result.z < 3.9);
  assert.ok(kendallTauB(table.map((r) => [...r].reverse())).tau < 0);
  assert.equal(kendallTauB([[3, 4, 5]]), null, 'one row: no test');
});
