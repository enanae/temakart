// Which step Continue suggests, and the reason beside it (29 Dec 2026,
// backlog 31.3 and 31.9).
import test from 'node:test';
import assert from 'node:assert/strict';
import { codingScreen, madeUp, press } from './lib/screen.js';
import { suggestedStep, stepsToGoOnWith } from '../src/ui/suggestedStep.js';

const REFLEXIVE = { id: 'ta', kind: 'reflexive' };
const STRAUSSIAN = { id: 'gt', kind: 'straussian' };

function code(project, count, name = 'cooperation') {
  for (const id of madeUp().map((_, i) => `a${i}`).slice(0, count)) {
    project.openForCoding(id);
    project.judgedAnswers.add(id);
    project.codeAnswer(id, name);
  }
}

async function stoppedOn(method, label, setUp) {
  const deidentified = (project) => { project.deid.columns.markNotIdentifying({ name: 'Faculty' }); setUp(project); };
  const screen = await codingScreen({ method, answers: madeUp(), step: label, setUp: deidentified });
  const { ws, project } = screen;
  const at = (name) => ws.routeNav.steps.findIndex((step) => step.label === name || step.tool === name);
  ws.workStep = at(label);
  project.workStep = ws.workStep;
  project.workedSteps.add(ws.routeNav.steps[ws.workStep].label);
  return { ...screen, at, suggested: () => suggestedStep(ws, ws.workStep) };
}

const grouped = (project, codes) => {
  const category = project.categories.create('Working together');
  codes.forEach((name) => project.categories.move(name, category.id));
  return category;
};

test('answers never opened come before a report that is begun, with the reason beside', async () => {
  const { at, suggested } = await stoppedOn(REFLEXIVE, 'report', (p) => {
    for (const { id } of madeUp().map((_, i) => ({ id: `a${i}` }))) p.familiarisation.seen.add(id);
    code(p, 5);
    grouped(p, ['cooperation']);
  });
  assert.deepEqual([suggested().at, suggested().why], [at('readCode'), '3 answers left']);
});

test('a category that is not saturated comes before the report, by its name', async () => {
  const { project, at, suggested } = await stoppedOn(STRAUSSIAN, 'report', (p) => {
    code(p, 8);
    const category = grouped(p, ['cooperation']);
    p.writeMemo({ kind: 'category', ref: category.id }, 'They share the work', 'the category');
    p.workedSteps.add('Axial coding');
    p.workedSteps.add('Selective coding');
  });
  assert.deepEqual([suggested().at, suggested().why], [at('newCodesCurve'), '“Working together” is not saturated']);
  project.saturated[project.categories.categories[0].id] = { at: 1 };
  assert.deepEqual([suggested().at, suggested().why], [at('report'), 'where you stopped']);
});

test('grounded theory with every category saturated asks for no more answers', async () => {
  const { project, at, suggested } = await stoppedOn(STRAUSSIAN, 'report', (p) => {
    code(p, 4);
    const category = grouped(p, ['cooperation']);
    p.writeMemo({ kind: 'category', ref: category.id }, 'They share the work', 'the category');
    p.workedSteps.add('Axial coding');
    p.workedSteps.add('Selective coding');
  });
  assert.equal(suggested().at, at('readCode'));
  project.saturated[project.categories.categories[0].id] = { at: 1 };
  assert.equal(suggested().at, at('report'));
});

test('codes in no theme suggest nothing: they may stay outside', async () => {
  const { at, suggested } = await stoppedOn(REFLEXIVE, 'categories', (p) => {
    for (const i of madeUp().keys()) p.familiarisation.seen.add(`a${i}`);
    code(p, 8);
    code(p, 1, 'time');
    grouped(p, ['cooperation']);
  });
  assert.deepEqual([suggested().at, suggested().why], [at('categories'), 'where you stopped']);
});

test('work with something left goes on, though an earlier step is open', async () => {
  const { ws, at, suggested } = await stoppedOn(REFLEXIVE, 'readCode', (p) => code(p, 3));
  assert.deepEqual([suggested().at, suggested().why], [at('readCode'), '4 answers left']);
  assert.ok(stepsToGoOnWith(ws, ws.workStep).some((one) => one.at === at('familiarisation')), 'the earlier one stands under it');
});

test('a small change in a finished step does not lead to a step that nobody can count', async () => {
  const { at, suggested } = await stoppedOn(REFLEXIVE, 'familiarisation', (p) => {
    for (const i of madeUp().keys()) p.familiarisation.seen.add(`a${i}`);
    code(p, 8);
    Object.assign(grouped(p, ['cooperation']), { difference: 'What they do together', definition: 'What they do together' });
    for (const label of ['Thematic map', 'Reviewing themes', 'Defining and naming themes', 'Writing up']) p.workedSteps.add(label);
  });
  assert.equal(suggested().at, at('report'));
});

test('focused coding is suggested with the answers never opened, and the step names the same number', async () => {
  const { ws, project, $, at, suggested } = await stoppedOn({ id: 'gt', kind: 'constructivist' }, 'report', (p) => { code(p, 4); code(p, 1, 'time'); p.chooseFocusedCode('time'); });
  assert.deepEqual([suggested().at, suggested().why], [at('focusedCoding'), '4 answers not opened yet']);
  ws.routeNav.open(at('focusedCoding'), ws);
  assert.match($('.recodeCard')?.previousElementSibling.textContent ?? '', /with no focused code yet: 4 not opened yet, 3 coded/);
  assert.equal(project.focused.chosen.length, 1);
});

test('a step worked on that nobody can count says so under Your steps', async () => {
  const { ws, $$ } = await stoppedOn(STRAUSSIAN, 'report', (p) => { code(p, 8); grouped(p, ['cooperation']); p.workedSteps.add('Axial coding'); });
  ws.showTab('home');
  const axial = $$('.homeRouteList .stop').find((stop) => /Axial coding/.test(stop.textContent));
  assert.match(axial.textContent, /Started$/);
});

test('the Overview gives one list: the suggested step, where the person stopped, then the rest', async () => {
  const { ws, $, $$, at } = await stoppedOn(REFLEXIVE, 'report', (p) => { code(p, 5); grouped(p, ['cooperation']); });
  ws.showTab('home');
  const rows = $$('.goOnWith li').map((row) => row.textContent);
  assert.match(rows[0], /^Continue at Step 2: Familiarisation/);
  assert.match(rows[1], /Step 8: Writing up.*where you stopped/);
  assert.equal(rows.length, 3);
  assert.match($('.homeWhere').textContent, /more steps?, under Your steps/);
  press($('#homeCarryOn'));
  assert.equal(ws.routeNav.current, at('familiarisation'));
});
