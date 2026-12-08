// Method variants item 4: a kept clustering or topic run counted by group.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { clusterRows, clustersViewLabel } from '../src/ui/coding/clustersView.js';

test('the kept run gives one row per cluster, named where the person named it, with its students', () => {
  const project = new Project({});
  const units = ['a1', 'a2', 'a3', 'a4'].map((id, i) => ({ id: `${id}-1`, answerId: id, personId: `p${i % 2}`, question: '1', text: 'x' }));
  const corpus = { units, vectors: null, questionName: () => '' };
  project.computerTools.groups = { kind: 'topic', unit: 'answer', labels: [0, 0, 1, 1], check: { matches: [1, 0.2], same: 1, ari: 0 }, question: null, at: 9 };
  project.computerTools.patterns = [{ id: 'p', name: 'Time', k: 0, runAt: 9, answerIds: ['a1', 'a2'], categoryId: null }];
  const { rows, covered, noun } = clusterRows({ corpus, project }, project.computerTools.groups);
  assert.equal(noun, 'topic');
  assert.deepEqual(rows.map((r) => [r.name, r.stable, [...r.students].sort()]), [['Time', true, ['p0', 'p1']], ['Topic 2', false, ['p0', 'p1']]]);
  assert.equal(covered.size, 2);
  assert.equal(clustersViewLabel(project.computerTools.groups), 'Topics by group');
});
