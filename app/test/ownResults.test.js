// Plan 8, part 3: agreement per theme, the decision on a pattern, the first
// sample in grounded theory, and each method's own result in the draft.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { bringInPartner, setSample, testedWhen, themeAgreementOf } from '../src/core/coders.js';
import { patternsOf, namePattern, PATTERN_CHOICE } from '../src/core/patterns.js';
import { methodDraft, placesToWrite } from '../src/core/methodDraft.js';
import { routeOf } from '../src/core/route.js';
import { bracketOf } from '../src/core/firstSample.js';
import { moveSavedStep } from '../src/core/stepMigration.js';

const IDS = Array.from({ length: 40 }, (_, i) => `R${i}`);
const FACTS = { answers: IDS.length, students: IDS.length, groupNames: [], toolOn: () => false };
const group = (project, name, codes) => { const c = project.categories.create(name); c.codes.push(...codes); return c; };
const projectOf = (id, kind) => Project.fromJSON({ method: { id, kind, called: 'categories' } });
const draftOf = (project) => methodDraft(project, FACTS).map((s) => s.text).join(' ');
const toolsOf = (project) => routeOf(project).map((s) => s.tool);

test('two coders can agree on the theme and differ on the code', () => {
  const project = projectOf('ta', 'reliability');
  setSample(project, IDS, 20);
  const { ids } = project.coders.sample;
  ids.forEach((id, k) => { project.codeAnswer(id, k % 2 ? 'time' : 'money'); project.readAnswers.add(id); });
  group(project, 'Resources', ['time', 'hours']);
  group(project, 'Rare', ['luck']);
  bringInPartner(project, { coder: 'Kari', coding: Object.fromEntries(ids.map((id, k) => [id, [k % 2 ? 'hours' : 'money']])), book: null }, 'k.xlsx');
  const [resources, rare] = themeAgreementOf(project);
  assert.deepEqual([resources.code, resources.alpha, resources.both], ['Resources', 1, 10]);
  assert.equal(rare?.alpha ?? null, null, 'too few answers to judge');
  assert.doesNotMatch(testedWhen(project, 40), /not how they are grouped/);
  assert.match(draftOf(project), /Agreement per theme.*“Resources” 1\.00/);
  assert.match(draftOf(project), /\[Say which coding the results use/);
  project.method.kind = 'codebook';
  assert.deepEqual(themeAgreementOf(project), []);
});

test('a pattern keeps its test and the decision on it, until it is renamed', () => {
  const raw = { id: 'p1', name: 'Shared words', k: 0, runAt: 1, answerIds: ['a'], test: { alpha: 0.41, n: 40, pass: false, inPattern: null, left: 5 }, decision: { choice: PATTERN_CHOICE.READING, why: 'clear on reading' } };
  const [pattern] = patternsOf([raw]);
  assert.equal(pattern.test.alpha, 0.41);
  assert.equal(pattern.decision.why, 'clear on reading');
  assert.equal(patternsOf([{ ...raw, decision: { choice: 'maybe' } }])[0].decision, undefined);
  const project = projectOf('gt', 'computational');
  project.computerTools.patterns = [pattern];
  assert.match(draftOf(project), /it could for 0 of the 1 pattern tested \(“Shared words” alpha 0\.41 on 40 answers\)/);
  assert.match(draftOf(project), /I judged 1 found by reading, not confirmed/);
  namePattern({ patterns: [pattern], categories: { byId: () => null }, history: { add() {} } }, { run: { at: 1 }, k: 0, name: 'Other', answerIds: ['a'] });
  assert.equal(pattern.test, undefined);
  assert.equal(pattern.decision, undefined);
});

test('grounded theory starts on a first sample, and goes on the way each kind does', () => {
  const footOf = (kind) => bracketOf(routeOf(projectOf('gt', kind)), true).foot;
  for (const kind of ['classic', 'straussian']) {
    const project = projectOf('gt', kind);
    project.ensureFirstSample(IDS);
    assert.ok(project.activeSample, kind);
  }
  assert.ok(!footOf('classic'), 'selective coding takes on the remaining answers');
  assert.ok(footOf('straussian'));
});

test('the draft names the core category and counts the relations’ evidence', () => {
  const project = projectOf('gt', 'classic');
  project.codeAnswer('R1', 'words');
  const a = group(project, 'Finding words', ['words']);
  const b = group(project, 'Trust', []);
  project.relations.core = { kind: 'category', ref: a.id };
  project.relations.add({ kind: 'category', ref: a.id }, 'relates to', { kind: 'category', ref: b.id });
  assert.match(draftOf(project), /The core category was “Finding words”\. \[Say why/);
  assert.match(draftOf(project), /I wrote 1 relation between/);
});

test('Mayring’s draft counts the coding guideline and asks about categories added from the data', () => {
  const project = projectOf('dca', 'mayringDeductive');
  project.codeAnswer('R1', 'time');
  project.codeCards.set('time', 'definition', 'Hours spent');
  assert.match(draftOf(project), /Of the 1 category in the coding guideline, 1 had a definition, 0 an anchor example and 0 a coding rule/);
  assert.match(draftOf(project), /\[1 category was added from the data: say when/);
});

test('themes and main categories come before the coding, and an older project keeps its step', () => {
  for (const [id, kind, before] of [['ta', 'reliability', 'intercoder'], ['dca', 'mayringDeductive', 'readCode']]) {
    const tools = toolsOf(projectOf(id, kind));
    assert.ok(tools.indexOf('categories') < tools.indexOf(before), `${id}/${kind}`);
    const old = tools.filter((t) => t !== 'categories');
    old.splice(id === 'ta' ? old.indexOf('readCode') + 1 : old.findIndex((t) => ['compare', 'report'].includes(t)), 0, 'categories');
    for (const tool of ['codeCards', 'intercoder', 'readCode', 'categories', 'report'].filter((t) => old.includes(t))) {
      const project = projectOf(id, kind);
      project.step = old.indexOf(tool);
      moveSavedStep(project, Date.now(), 22);
      assert.equal(toolsOf(project)[project.step], tool, `${id}/${kind} ${tool}`);
    }
  }
});

test('Tjora’s draft counts the concepts, not one for every code group', () => {
  const project = projectOf('gt', 'tjora');
  project.codeAnswer('R1', 'time');
  group(project, 'Hours', ['time']).difference = 'Time as a debt between students';
  group(project, 'Rooms', []);
  assert.match(draftOf(project), /From the code groups I developed 1 concept\. \[Say what each concept is, and how you tested the codes/);
  assert.doesNotMatch(draftOf(project), /an inductive approach|what sets them apart/);
});

test('what follows the first sample is said as each method does it', () => {
  const after = (id, kind) => {
    const project = projectOf(id, kind);
    project.ensureFirstSample(IDS);
    project.codeAnswer('R1', 'time');
    project.firstSample.done = true;
    return draftOf(project);
  };
  assert.match(after('dca', 'mayringDeductive'), /whether you then coded all the answers again from the beginning/);
  assert.match(after('gt', 'straussian'), /went on with the remaining answers\. \[Say which answers you chose to code next/);
  assert.match(after('hyb', 'fereday'), /Fereday and Muir-Cochrane 2006, stage 2\); I then went on with the remaining answers\..*39 answers are not opened for coding yet/);
});

test('the check against the answers is counted in the draft', () => {
  const project = projectOf('phen', 'marton');
  project.codeAnswer('R1', 'time');
  const category = group(project, 'A course to get through', ['time']);
  project.reviewBorderline(category, 'R1', 'Student 1');
  assert.match(draftOf(project), /checked 1 answer in one [a-z ]+ \(Marton 1986\); 1 was borderline\. \[Say what you moved/);
});

test('in a method that starts from a codebook, codes no answer has yet can be grouped', () => {
  const mayring = projectOf('dca', 'mayringDeductive');
  mayring.defineCode('Transformation');
  assert.deepEqual(mayring.codesToGroup(), ['Transformation']);
  const reflexive = projectOf('ta', 'reflexive');
  reflexive.defineCode('Unused');
  assert.deepEqual(reflexive.codesToGroup(), []);
});

test('a placeholder from De-identify is not a part to write', () => {
  assert.equal(placesToWrite('Placeholders such as [person 1]. [Say why.]').length, 1);
});

test('both of Mayring’s analyses ask for his three units', () => {
  for (const [id, kind] of [['dca', 'mayringDeductive'], ['qca', 'mayringInductive']]) {
    assert.match(draftOf(projectOf(id, kind)), /coding unit, context unit and recording unit/, kind);
  }
  assert.doesNotMatch(draftOf(projectOf('qca', 'eloKyngas')), /recording unit/);
});
