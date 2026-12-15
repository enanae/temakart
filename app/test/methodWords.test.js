// Design round 36 (round 12, cause 5): each variant's steps say what its own
// sources say, and fit interviews and short survey answers alike.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { routeOf } from '../src/core/route.js';
import { METHODS } from '../src/core/methods.js';

const withMethod = (id, kind) => {
  const project = new Project();
  project.chooseMethod({ id, kind, called: 'categories', help: 'after', label: `${id}, ${kind}` });
  return project;
};
const purposeOf = (id, kind, label) => routeOf(withMethod(id, kind)).find((s) => s.label === label)?.purpose ?? '';

test('constructivist grounded theory needs no core category and no coding family', () => {
  const relate = purposeOf('gt', 'constructivist', 'Theoretical coding');
  assert.doesNotMatch(relate, /core category/);
  assert.match(relate, /in your own words or with theoretical codes if they fit/);
  assert.match(purposeOf('gt', 'constructivist', 'Initial coding'), /incident by incident in short ones/);
});

test('saturation steps say the curve shows code saturation only', () => {
  for (const kind of ['constructivist', 'straussian', 'classic']) {
    assert.match(purposeOf('gt', kind, 'Theoretical sampling and saturation'), /shows code saturation only/, kind);
  }
});

test('a fixed codebook stays fixed in coding reliability and quantitative content analysis', () => {
  assert.doesNotMatch(purposeOf('quant', 'krippendorff', 'Code all answers'), /adding codes/);
  assert.match(purposeOf('ta', 'reliability', 'Code all answers'), /codebook the two coders agreed on/);
  assert.doesNotMatch(purposeOf('ta', 'codebook', 'Coding and revising the template'), /own words/);
});

test('no step speaks of transcripts or checking every answer', () => {
  for (const m of METHODS) {
    for (const k of m.kinds) {
      for (const step of routeOf(withMethod(m.id, k.id))) {
        assert.doesNotMatch(`${step.label} ${step.purpose}`, /transcript|against every answer|across all the answers/i, `${m.id}/${k.id} ${step.label}`);
      }
      assert.doesNotMatch(k.does ?? '', /transcript/i, `${m.id}/${k.id} choice`); // a note may name a source's own stage (Gale: transcription)
      assert.doesNotMatch(k.note ?? '', /across all the answers/i, `${m.id}/${k.id} note`);
    }
  }
});

test('Straussian: categories before axial coding, then selective coding; a project saved on the old route keeps its step (routes version 12)', async () => {
  const { moveSavedStep } = await import('../src/core/stepMigration.js');
  const { presetFor } = await import('../src/core/methods.js');
  assert.deepEqual(routeOf(withMethod('gt', 'straussian')).filter((s) => s.number).map((s) => s.label),
    ['De-identify', 'Open coding', 'Categories', 'Axial coding', 'Selective coding', 'Theoretical sampling and saturation', 'Report']);
  const preset = presetFor('gt', 'straussian');
  for (const tool of ['relate', 'categories', 'newCodesCurve']) {
    const project = { method: { id: 'gt', kind: 'straussian', called: preset.called, tools: {} }, help: preset.help };
    const old = routeOf(project, { before11: true });
    project.step = old.findIndex((s) => s.tool === tool);
    moveSavedStep(project, Date.now(), 11);
    assert.equal(routeOf(project)[project.step].tool, tool, tool);
    const saved12 = { ...project, step: 2 };
    moveSavedStep(saved12, Date.now(), 12);
    assert.equal(saved12.step, 2, 'work saved with routes version 12 is not moved');
  }
});

test('Fereday tests the codebook before coding all answers; Mayring inductive forms categories while coding', () => {
  assert.match(purposeOf('hyb', 'fereday', 'Test the codes with a second coder'), /^A second coder applies the codebook to a few answers/);
  assert.match(purposeOf('hyb', 'fereday', 'Code with the codebook'), /^Code all answers with the tested codebook/);
  const categories = purposeOf('qca', 'mayringInductive', 'Main categories');
  assert.match(categories, /^Optional: .*main categories/);
  assert.doesNotMatch(categories, /Put codes that share a meaning together/);
});
