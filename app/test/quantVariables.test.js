// Design round 48: quantitative content analysis measures answers on
// variables with values that exclude each other, tests groups with
// chi-square, and writes a file SPSS and R can read.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Project } from '../src/core/project.js';
import { chiSquare, chiSquareP, testLine, crossTab, measures, otherValues, columnName, measureColumns, spssSyntax, answersWithTwoValues } from '../src/core/variables.js';
import { variableAgreement, nominalKappa } from '../src/core/agreement.js';
import { answerTable, codebookSheets } from '../src/core/reportTables.js';
import { groupWords } from '../src/core/methods.js';
import { sourceOf } from './sourceText.js';

const QUANT = { id: 'quant', kind: 'krippendorff', called: 'codes' };

function quantProject(codes = {}) {
  const project = new Project({ method: QUANT, codes });
  const tone = project.categories.create('Tone');
  for (const v of ['Positive', 'Neutral', 'Negative']) project.categories.move(v, tone.id);
  return { project, tone };
}

test('chi-square matches a worked example, with Cramér’s V and the p of the upper tail', () => {
  // 2 x 3 table, by hand: expected 12 12 16 / 18 18 24, chi-square 13.194
  const test1 = chiSquare([[20, 10, 10], [10, 20, 30]]);
  assert.equal(test1.df, 2);
  assert.ok(Math.abs(test1.chi2 - 13.194444) < 1e-4);
  assert.ok(Math.abs(test1.p - Math.exp(-13.194444 / 2)) < 1e-6); // df 2: p = e^(-x/2)
  assert.ok(Math.abs(test1.v - Math.sqrt(13.194444 / 100)) < 1e-6);
  assert.equal(test1.reliable, true);
  // Known critical values: chi-square 3.841 with df 1 and 9.488 with df 4 are p = .05.
  assert.ok(Math.abs(chiSquareP(3.841459, 1) - 0.05) < 1e-5);
  assert.ok(Math.abs(chiSquareP(9.487729, 4) - 0.05) < 1e-5);
  assert.equal(testLine({ chi2: 13.94, df: 4, p: 0.0076, v: 0.241 }), 'χ²(4) = 13.9, p = .008, Cramér’s V = .24');
});

test('chi-square leaves out empty rows and columns, needs two of each, and flags small expected counts', () => {
  assert.equal(chiSquare([[3, 0], [0, 0]]), null);
  const small = chiSquare([[2, 1, 0], [1, 3, 0], [0, 0, 0]]);
  assert.equal(small.cells, 4);
  assert.equal(small.low, 4);
  assert.equal(small.reliable, false);
});

test('in quantitative content analysis an answer has one value per variable', () => {
  const { project } = quantProject();
  project.codeAnswer('A1', 'Neutral');
  project.codeAnswer('A1', 'time');
  assert.deepEqual(otherValues(project, 'A1', 'Positive'), ['Neutral']);
  project.codeAnswer('A1', 'Positive');
  assert.deepEqual(project.codes.codesOf('A1').sort(), ['Positive', 'time']);
  // Other methods keep codes in a category side by side.
  const other = new Project({ method: { id: 'qca', kind: 'eloKyngas', called: 'categories' } });
  const c = other.categories.create('Tone');
  other.categories.move('a', c.id); other.categories.move('b', c.id);
  other.codeAnswer('A1', 'a'); other.codeAnswer('A1', 'b');
  assert.equal(other.codes.codesOf('A1').length, 2);
});

test('a category is called a variable in this method only', () => {
  assert.equal(groupWords(QUANT).one, 'variable');
  assert.equal(groupWords({ id: 'qca', called: 'categories' }).one, 'category');
});

test('answers coded before a code joined a variable are counted, to be coded again', () => {
  const project = new Project({ method: QUANT, codes: { A1: ['Positive', 'Negative'], A2: ['Positive'] } });
  const tone = project.categories.create('Tone');
  project.categories.move('Positive', tone.id); project.categories.move('Negative', tone.id);
  assert.equal(answersWithTwoValues(project, tone), 1);
});

test('measures: variables first, then each code in no variable as a yes-or-no code', () => {
  const { project } = quantProject({ A1: ['Positive', 'time'] });
  assert.deepEqual(measures(project).map((m) => [m.name, m.yesNo]), [['Tone', false], ['time', true]]);
});

test('the cross-tab counts answers, and has no test where a student has more than one', () => {
  const { project } = quantProject({ a1: ['Positive'], a2: ['Positive'], b1: ['Negative'], b2: ['Neutral'], c1: ['Neutral'] });
  const answers = [
    { id: 'a1', personId: 'p1', question: '1' }, { id: 'a2', personId: 'p1', question: '2' },
    { id: 'b1', personId: 'p2', question: '1' }, { id: 'b2', personId: 'p2', question: '2' },
    { id: 'c1', personId: 'p3', question: '1' },
  ];
  const groups = [{ key: 'H', students: ['p1', 'p3'] }, { key: 'S', students: ['p2'] }];
  const isRead = (id) => project.codes.codesOf(id).length > 0;
  const tone = measures(project)[0];
  const one = crossTab(project, tone, { answers, groups, isRead, question: '1' });
  assert.equal(one.once, true);
  assert.deepEqual(one.rows.map((r) => r.counts), [[1, 0], [1, 0], [0, 1]]);
  assert.deepEqual(one.totals, [2, 1]);
  const all = crossTab(project, tone, { answers, groups, isRead, question: null });
  assert.equal(all.once, false);
  assert.equal(all.test, null);
  // Plan 5, week 4: the counts add up to the codebook's number of answers.
  assert.deepEqual(all.rows.map((r) => r.counts), [[2, 0], [1, 1], [0, 1]]);
  assert.deepEqual(all.totals, [3, 2]);
});

test('agreement per variable: nominal kappa and alpha over the values, no value as a value of its own (review Q1)', () => {
  const mine = { 1: ['Positive'], 2: ['Neutral'], 3: ['Negative'], 4: ['Positive'], 5: [] };
  const theirs = { 1: ['Positive'], 2: ['Neutral'], 3: ['Neutral'], 4: ['Positive'], 5: ['Positive'] };
  const [tone] = variableAgreement(mine, theirs, [{ name: 'Tone', values: ['Positive', 'Neutral', 'Negative'] }]);
  // Answer 5: one coding has no value, the other "Positive": a disagreement.
  assert.equal(tone.answers, 5);
  assert.equal(tone.agreement, 0.6);
  assert.equal(tone.oneEmpty, 1);
  assert.deepEqual(tone.rarest, { value: 'Negative', n: 1 });
  const k = nominalKappa([['p', 'p'], ['n', 'n'], ['x', 'n'], ['p', 'p']]);
  // observed .75, expected .5*.5 + .25*.5 + .25*0 = .375
  assert.ok(Math.abs(k.kappa - (0.75 - 0.375) / 0.625) < 1e-9);
  assert.ok(tone.alpha > 0 && tone.alpha < 1);
  // Leaving the variable empty where the partner gave a value lowers alpha.
  const [same] = variableAgreement({ ...mine, 5: ['Positive'] }, theirs, [{ name: 'Tone', values: ['Positive', 'Neutral', 'Negative'] }]);
  assert.ok(same.alpha > tone.alpha);
});

test('column names suit SPSS and R, and stay unique', () => {
  const taken = new Set(['answer_id']);
  assert.equal(columnName('Hvem får nytte', 'v_', taken), 'v_hvem_far_nytte');
  assert.equal(columnName('Ærlig tone', 'v_', taken), 'v_aerlig_tone');
  assert.equal(columnName('Hvem får nytte!', 'v_', taken), 'v_hvem_far_nytte_2');
});

test('the answers file gets a column per variable and per code, with an SPSS labels file', () => {
  const { project } = quantProject({ A1: ['Negative', 'time'], A2: ['Positive'] });
  const answers = [{ id: 'A1', personId: 'p1', background: {} }, { id: 'A2', personId: 'p2', background: {} }, { id: 'A3', personId: 'p3', background: {} }];
  const { csv, syntax } = answerTable(project, { answers, numbers: new Map([['p1', 1], ['p2', 2], ['p3', 3]]), groupNames: [], shownAnswer: () => '' });
  const [head, r1, r2, r3] = csv.trim().split('\r\n');
  assert.match(head, /,v_tone,c_time$/);
  assert.match(r1, /,3,1$/);
  assert.match(r2, /,1,0$/);
  assert.match(r3, /,,0$/);
  assert.match(syntax, /VALUE LABELS\r\n {2}v_tone 1 'Positive' 2 'Neutral' 3 'Negative'\r\n {2}\/c_time 0 'Absent' 1 'Present'\./);
  assert.equal(spssSyntax(measureColumns(new Project({ method: { id: 'qca' } }))), '');
});

test('the codebook appendix has value numbers and the unit of analysis', () => {
  const { project } = quantProject({ A1: ['Neutral'] });
  project.defineCode?.('Positive');
  const { sheets } = codebookSheets(project, { answersById: new Map(), shownAnswer: () => '' });
  assert.deepEqual(sheets[0].rows[0].slice(0, 3), ['Variable', 'Code', 'Value number']);
  assert.ok(sheets.some((s) => s.name === 'About' && s.rows.some((r) => r[0] === 'Unit of analysis')));
});

test('the coding step shows each variable as a radio group with its values', () => {
  const source = sourceOf('ui/coding/readCodeTab.js');
  assert.match(source, /role="radiogroup"/);
  assert.match(source, /role="radio"/);
});

test('one code has one count: answers in the codebook, the coding form and the tables (plan 5, week 4)', async () => {
  const { codeCount, codeCountWords, countWords } = await import('../src/ui/coding/codeCount.js');
  const { project } = quantProject({ a1: ['Positive'], a2: ['Positive'], b1: ['Positive'] });
  const ws = { project, studentOf: (id) => id[0] };
  assert.equal(codeCount(ws, 'Positive'), 3);
  assert.equal(countWords(ws, 3), '3 answers');
  assert.equal(codeCountWords(ws, 'Positive'), '3 answers from 2 students');
  project.method = { id: 'fw', kind: 'gale' };
  assert.equal(codeCountWords(ws, 'Positive'), '2 students');
});

test('a group of few answers has a mark and no share in the table of one variable, and the bars are explained', async () => {
  const { codingScreen } = await import('./lib/screen.js');
  const answers = Array.from({ length: 14 }, (_, i) => ({ text: `answer ${i}`, group: i < 3 ? 'Small' : 'Large' }));
  const { ws, screen, project } = await codingScreen({ method: { id: 'quant', kind: 'krippendorff' }, step: 'compare', answers });
  ws.answers.forEach(({ id }, i) => project.codeAnswer(id, i % 2 ? 'high' : 'low'));
  const load = project.categories.create('Workload');
  for (const code of ['high', 'low']) project.categories.move(code, load.id);
  ws.variableShown = load.id;
  ws.render();
  const heads = [...screen.querySelectorAll('.crossTab thead th')];
  const small = heads.findIndex((th) => /Small/.test(th.textContent));
  assert.ok(heads[small].querySelector('.tooFew'));
  assert.equal(heads.filter((th) => th.querySelector('.tooFew')).length, 1);
  const cells = [...screen.querySelectorAll('.crossTab tbody tr')].map((tr) => tr.children[small].textContent);
  assert.ok(cells.every((text) => /^\d+$/.test(text.trim())), cells.join());
  assert.match(screen.querySelector('.gmKey').textContent, /share and its 95 % interval.*under 5 answers, no share/);
});
