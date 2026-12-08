// Design round 39 (7 Dec 2026): theoretical sampling in the grounded
// theory saturation step, and the student's whole account beside the
// answer on the coding step.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { sampleIds, sampleOf, SAMPLE } from '../src/core/theoreticalSampling.js';
import { Project } from '../src/core/project.js';

const unit = (x, y) => { const l = Math.hypot(x, y); return [x / l, y / l]; };
const answers = [
  { id: 'a', background: { Faculty: 'HF' } },
  { id: 'b', background: { Faculty: 'HF' } },
  { id: 'c', background: { Faculty: 'MN' } },
  { id: 'd', background: { Faculty: 'MN' } },
  { id: 'e', background: { Faculty: 'HF' } },
];
const vectors = [unit(1, 0), unit(1, 0.1), unit(1, 0.2), unit(0, 1), unit(1, 0.5)];

test('a sample is the closest answers not read and not coded, closest first', () => {
  assert.deepEqual(sampleIds({ vectors, answers, coded: [0], read: new Set() }), ['b', 'c', 'e', 'd']);
  assert.deepEqual(sampleIds({ vectors, answers, coded: [0], read: new Set(['b']), size: 2 }), ['c', 'e']);
});

test('a sample can keep to one group, to see how far a category varies', () => {
  assert.deepEqual(sampleIds({ vectors, answers, coded: [0], read: new Set(), group: { by: 'Faculty', value: 'MN' } }), ['c', 'd']);
});

test('no coded answers, no sample', () => {
  assert.deepEqual(sampleIds({ vectors, answers, coded: [], read: new Set() }), []);
});

test('the project keeps the sample, reads it, and writes the memo and the audit trail line', () => {
  const project = new Project();
  const category = project.categories.create('Learning other ways of thinking');
  project.sampleFor(category, { group: { by: 'Faculty', value: 'MN' }, ids: ['c', 'd'], memo: 'Does it hold outside the humanities?' });
  assert.equal(project.codingPattern, SAMPLE);
  assert.deepEqual(project.codingSample.ids, ['c', 'd']);
  assert.equal(project.memos.about('category', category.id).length, 1);
  assert.match(project.history.entries.at(-1).text, /Theoretical sampling for the category “Learning other ways of thinking”: 2 closest answers not yet read, from Faculty: MN/);
  const again = new Project(JSON.parse(JSON.stringify(project.toJSON())));
  assert.deepEqual(again.codingSample, project.codingSample);
  assert.equal(sampleOf({ nonsense: true }), null);
});

test('the renamed grounded theory step keeps its mark', () => {
  const project = new Project({ workedSteps: ['Theoretical saturation'], visitedSteps: ['Theoretical saturation', 'Open coding'] });
  assert.ok(project.workedSteps.has('Theoretical sampling and saturation'));
  assert.ok(project.visitedSteps.has('Open coding'));
});

test('the saturation step offers theoretical sampling and says honestly what it can mean here', () => {
  const src = fs.readFileSync(new URL('../src/ui/coding/saturationTab.js', import.meta.url), 'utf8');
  assert.match(src, /data-sample=/);
  assert.match(src, /Your file is fixed: you cannot ask new questions or new students/);
});

// Expert review GT4: a sample can read the edge of the category's
// neighbourhood, farthest first, to see where it varies or does not hold.
test('an edge sample takes the far end of the neighbourhood, farthest first', () => {
  assert.deepEqual(sampleIds({ vectors, answers, coded: [0], read: new Set(), size: 1, toward: 'edge' }), ['e']);
  assert.deepEqual(sampleIds({ vectors, answers, coded: [0], read: new Set(), size: 2, toward: 'edge' }), ['d', 'e']);
  assert.equal(sampleOf({ categoryId: 'c1', ids: [], toward: 'edge' }).toward, 'edge');
  assert.equal(sampleOf({ categoryId: 'c1', ids: [] }).toward, 'close');
});
