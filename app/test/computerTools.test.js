import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { cleanSeed, noteModel, setSeed, setUnit, modelVersion, DEFAULT_SEED } from '../src/core/computerTools.js';
import { fitFor } from '../src/ui/computerTools/modelPart.js';
import { MODELS } from '../src/embed/modelChoice.js';

const trail = (project) => project.history.about('computer').map((e) => e.text);

test('a new project counts whole answers with seed 42 and no model yet', () => {
  const { computerTools } = new Project();
  assert.deepEqual(computerTools, { unit: 'answer', seed: DEFAULT_SEED, model: null, groups: null, patterns: [] });
});

test('the settings survive saving and opening again', () => {
  const project = new Project();
  setUnit(project.computerTools, project.history, 'paragraph');
  setSeed(project.computerTools, project.history, '7');
  noteModel(project.computerTools, project.history, { id: 'nb-sbert-v2-base', version: '1bdb55d2dc71' }, 10);
  const again = Project.fromJSON(JSON.parse(JSON.stringify(project)));
  assert.deepEqual(again.computerTools, { unit: 'paragraph', seed: 7, model: { id: 'nb-sbert-v2-base', version: '1bdb55d2dc71' }, groups: null, patterns: [] });
});

test('only whole numbers from 0 to 2^31 - 1 are seeds', () => {
  assert.equal(cleanSeed('42'), 42);
  assert.equal(cleanSeed(' 0 '), 0);
  for (const bad of ['', 'abc', '1.5', '-1', String(2 ** 31), null]) assert.equal(cleanSeed(bad), null, bad);
});

test('model name, version, unit and seed go into the audit trail when they change', () => {
  const project = new Project();
  const minilm = { id: 'paraphrase-multilingual-MiniLM-L12-v2', version: modelVersion('66fc00f5f29afcaff34092e1bdd20008ca3918265a82fb9695a551e510cc4ebc') };
  assert.equal(noteModel(project.computerTools, project.history, minilm, 1200), true);
  assert.equal(noteModel(project.computerTools, project.history, minilm, 1200), false, 'the same model again writes nothing');
  assert.equal(noteModel(project.computerTools, project.history, { id: 'nb-sbert-v2-base', version: 'abc' }, 1200), true);
  assert.equal(setUnit(project.computerTools, project.history, 'answer'), false, 'already whole answers');
  assert.equal(setUnit(project.computerTools, project.history, 'sentence'), false, 'not offered');
  assert.equal(setUnit(project.computerTools, project.history, 'paragraph'), true);
  assert.equal(setSeed(project.computerTools, project.history, 'x'), false);
  assert.equal(setSeed(project.computerTools, project.history, 3), true);
  assert.deepEqual(trail(project), [
    'Embedding model: paraphrase-multilingual-MiniLM-L12-v2 (version 66fc00f5f29a), embedded 1,200 paragraphs',
    'Embedding model changed from paraphrase-multilingual-MiniLM-L12-v2 (version 66fc00f5f29a) to nb-sbert-v2-base (version abc); found the similar answers for 1,200 paragraphs again',
    'Computational tools: unit of analysis set to paragraphs',
    'Computational tools: random seed set to 3 (was 42)',
  ]);
});

test('the Norwegian model is offered only where it fits, and says why', () => {
  const nb = MODELS.find((m) => m.id === 'nb');
  assert.equal(nb.needsGb, 8);
  assert.equal(fitFor(nb, 4).allowed, false);
  assert.match(fitFor(nb, 4).note, /reports 4 GB.*8 GB or more/);
  assert.equal(fitFor(nb, 8).allowed, true);
  assert.equal(fitFor(nb, null).allowed, true, 'Safari and Firefox do not report memory');
  assert.match(fitFor(nb, null).note, /does not say/);
  for (const m of MODELS.filter((x) => !x.needsGb)) assert.deepEqual(fitFor(m, 2), { allowed: true, note: '' });
});

test('every model names its technical model, memory and speed', () => {
  for (const m of MODELS) for (const key of ['name', 'technical', 'reads', 'memory', 'speed', 'manifest']) assert.ok(m[key], `${m.id} ${key}`);
});
