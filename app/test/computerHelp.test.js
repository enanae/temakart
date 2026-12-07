// Design round 29: computer help in one home, the stops per method, the
// Nelson route's confirmation step, and the method section's lines on the
// computer help used.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { STOPS, stopOfKind, stopsOfFamily, MISLEADS, misleadsOf } from '../src/core/computerHelp.js';
import { presetFor, TOOLS } from '../src/core/methods.js';
import { computerHelpLines } from '../src/core/methodDraft.js';
import { WAYS } from '../src/core/readingWays.js';

test('the three stops run in time order: computer first, while you read, after you code', () => {
  assert.deepEqual(STOPS.map((s) => s.name), ['Computer first', 'While you read', 'After you code']);
});

test('each method says when the computer first suggests', () => {
  assert.equal(stopOfKind('gt', 'computational'), 'first');
  assert.equal(stopOfKind('gt', 'constructivist'), 'while');
  assert.equal(stopOfKind('ta', 'reflexive'), 'after');
  assert.equal(stopOfKind('ta', 'codebook'), 'while');
  assert.equal(stopOfKind('phen', 'marton'), 'after');
  assert.deepEqual(stopsOfFamily('gt'), ['first', 'while']);
  assert.deepEqual(stopsOfFamily('ta'), ['while', 'after']);
  assert.deepEqual(stopsOfFamily('phen'), ['after']);
});

test('every tool that can mislead is a known tool, with a short line', () => {
  const ids = new Set(TOOLS.map((t) => t.id));
  for (const [id, line] of Object.entries(MISLEADS)) {
    assert.ok(ids.has(id), id);
    assert.ok(line.split(/\s+/).length <= 10, `${id}: ${line}`);
  }
  assert.deepEqual(misleadsOf((id) => id === 'similar' || id === 'patterns'), ['patterns', 'similar']);
});

test('Nelson’s pattern confirmation checks the codes across all the answers (negative cases)', () => {
  const preset = presetFor('gt', 'computational');
  assert.deepEqual(preset.steps.find(([label]) => label === 'Pattern confirmation'), ['Pattern confirmation', 'negativeCases']);
  assert.equal(preset.tools.negativeCases.state, 'on');
  assert.equal(preset.tools.codeCards.state, 'away');
});

test('the method section names the reading order, codes applied from suggestions and the clustering settings', () => {
  const p = new Project();
  p.chooseMethod({ id: 'gt', kind: 'computational', called: 'categories', help: 'while', label: 'Grounded theory' });
  for (const id of ['a1', 'a2', 'a3']) p.readAnswers.add(id);
  p.readingWays.note('a1', WAYS.VARIATION);
  p.readingWays.note('a2', WAYS.VARIATION);
  p.readingWays.note('a3', WAYS.MIXED);
  p.history.add('Applied “samarbeid” to a similar answer (student 4)');
  p.history.add('Started the code “tid” from a computer suggestion: cluster 2 of 8');
  p.history.add('Code “tid” from a computer suggestion: applied it to 5 answers, said “not this” to 2');
  p.history.add('Clustering: k-means, 8 clusters, whole answers, seed 42: 8 clusters. Running again with another seed, 6 of 8 clusters stayed mostly the same (adjusted Rand index 0.71).');
  const text = computerHelpLines(p, { modelId: 'm' }).join(' ');
  assert.match(text, /Of the 3 answers I read, I first reached 2 answers by “Next most different”/);
  assert.match(text, /1 answer by “Next answer” \(a random order\)/);
  assert.match(text, /applied a code to 1 answer from the similar answers/);
  assert.match(text, /1 code started from a computer suggestion/);
  assert.match(text, /applied it to 5 answers and turned down 2 answers/);
  assert.match(text, /One clustering or topic model run was made: Clustering: k-means/);
  assert.match(text, /anchor the coder/);
});

test('a project with no computer help gets no lines about it', () => {
  const p = new Project();
  p.chooseMethod({ id: 'ta', kind: 'reflexive', called: 'themes', help: 'after', label: 'Thematic analysis' });
  assert.deepEqual(computerHelpLines(p, { modelId: null }), []);
});
