// Design round 50 (round 15, cause 2): tools that define a method sit open
// in the step where that method does the job, not behind a fold, a switch
// or another method's step.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Project } from '../src/core/project.js';
import { crossMeasures, measures } from '../src/core/variables.js';

const QUANT = { id: 'quant', kind: 'krippendorff', called: 'codes' };
const read = (path) => fs.readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8');

test('codes together: one measure against another counts answers with both', () => {
  const project = new Project({ method: QUANT, codes: {
    a: ['Positive', 'Career'], b: ['Positive'], c: ['Negative', 'Career'], d: ['Negative', 'Career'], e: ['Neutral'],
  } });
  const tone = project.categories.create('Tone');
  for (const v of ['Positive', 'Neutral', 'Negative']) project.categories.move(v, tone.id);
  const list = measures(project);
  const toneM = list.find((m) => m.name === 'Tone');
  const career = list.find((m) => m.name === 'Career');
  const answers = ['a', 'b', 'c', 'd', 'e'].map((id, k) => ({ id, personId: `p${k}`, question: 1 }));
  const tab = crossMeasures(project, toneM, career, { answers, isRead: () => true });
  assert.deepEqual(tab.columns, ['With it', 'Without it']);
  assert.deepEqual(tab.rows.map((r) => [r.label, ...r.counts]), [['Positive', 1, 1], ['Neutral', 0, 1], ['Negative', 2, 0]]);
  assert.deepEqual(tab.totals, [3, 2]);
  assert.equal(tab.once, true);
  const twice = crossMeasures(project, toneM, career, { answers: answers.map((a) => ({ ...a, personId: 'same' })), isRead: () => true });
  assert.equal(twice.once, false, 'no test when one student has several answers in the table');
  assert.equal(twice.test, null);
});

test('grounded theory: definition and properties sit open on the category, outside Details', () => {
  const src = read('ui/coding/categoriesTab.js');
  const card = src.slice(src.indexOf('function categoryCard'), src.indexOf('function board'));
  assert.match(card, /const open = Boolean\(propertiesLabel\(ws\.project\.method\)\)/);
  assert.ok(card.indexOf('catAspects') < card.indexOf('<details'), 'the open part comes before the fold');
});

test('two coders: the scores table shows before the partner file, with no switch', () => {
  const src = read('ui/coding/codersTab.js');
  assert.doesNotMatch(src, /alphaSwitch/);
  assert.match(src, /scoresToCome\(ws\)/);
  assert.match(src, /Cohen’s kappa/);
});

test('quantitative content analysis: another code can be the columns in the counting step', () => {
  assert.match(read('ui/coding/compareTab.js'), /switcher\(ws, againstButton\(ws\)/);
  assert.match(read('ui/coding/variablesView.js'), /Another code \(co-occurrence\)/);
});

// Backlog 6.6: two ordinal variables together get Kendall's tau-b.
test('codes together: two ordinal variables are tested with Kendall’s tau-b, not chi-square', () => {
  const codes = {};
  const levels = ['Low', 'Mid', 'High'];
  const pairs = [[0, 0], [0, 0], [0, 1], [1, 1], [1, 1], [1, 2], [2, 2], [2, 2], [2, 1], [0, 0], [1, 1], [2, 2]];
  pairs.forEach(([x, y], k) => { codes[`a${k}`] = [`Effort ${levels[x]}`, `Grade ${levels[y]}`]; });
  const project = new Project({ method: QUANT, codes });
  for (const name of ['Effort', 'Grade']) {
    const v = project.categories.create(name);
    for (const level of levels) project.categories.move(`${name} ${level}`, v.id);
    v.measurement = 'ordinal';
  }
  const list = measures(project);
  const [effort, grade] = ['Effort', 'Grade'].map((n) => list.find((m) => m.name === n));
  const answers = pairs.map((_, k) => ({ id: `a${k}`, personId: `p${k}`, question: 1 }));
  const tab = crossMeasures(project, effort, grade, { answers, isRead: () => true });
  assert.equal(tab.test.kind, 'tau');
  assert.ok(tab.test.tau > 0.6);
  const nominal = crossMeasures(project, { ...effort, ordinal: false }, grade, { answers, isRead: () => true });
  assert.ok('chi2' in nominal.test);
});
