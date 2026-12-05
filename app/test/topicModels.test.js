import { test } from 'node:test';
import assert from 'node:assert/strict';
import { topicsWithCheck, bagOfWords } from '../src/core/topicModels.js';
import { collocations, coOccurrence } from '../src/core/collocations.js';
import { seeded } from '../src/core/wholeLayout.js';
import { Project } from '../src/core/project.js';
import { noteTopicRun, settingsOfTopicRun } from '../src/core/computerTools.js';

// Two clear topics in short made-up answers.
function answers() {
  const random = seeded(9);
  const a = ['lab', 'måling', 'forsøk', 'data', 'utstyr'];
  const b = ['gruppe', 'samarbeid', 'møte', 'diskusjon', 'roller'];
  const pick = (words) => Array.from({ length: 6 }, () => words[Math.floor(random() * words.length)]).join(' ');
  return [...Array.from({ length: 30 }, () => pick(a)), ...Array.from({ length: 30 }, () => pick(b))];
}

test('words in fewer than 3 texts or in more than half are left out', () => {
  const { vocabulary } = bagOfWords(['lab felles sjelden', 'felles xx', 'felles yy', 'lab zz', 'lab ww', 'bb felles', 'cc']);
  assert.deepEqual(vocabulary, ['lab']);
});

for (const method of ['lda', 'nmf', 'gsdmm']) {
  test(`${method} finds two clear topics, the same way twice, and checks itself`, () => {
    const texts = answers();
    const run = topicsWithCheck(texts, { method, k: 2, seed: 42 });
    const again = topicsWithCheck(texts, { method, k: 2, seed: 42 });
    assert.deepEqual(run.labels, again.labels);
    assert.equal(run.groups.length, 2);
    assert.ok(run.check.ari > 0.8, `ARI ${run.check.ari}`);
    const first = new Set(run.labels.slice(0, 30));
    assert.equal(first.size, 1);
    assert.ok(run.words[run.labels[0]].some((w) => ['lab', 'måling', 'forsøk', 'data', 'utstyr'].includes(w)));
  });
}

test('too few words for the topics asked for says so', () => {
  assert.throws(() => topicsWithCheck(['a b', 'a b', 'a b'], { method: 'lda', k: 5, seed: 1 }), /too few for 5 topics/);
});

test('collocations need 3 sightings by 2 students, and log-Dice never passes 14', () => {
  const texts = [
    { text: 'tverrfaglig samarbeid var bra', personId: 'a' },
    { text: 'tverrfaglig samarbeid igjen', personId: 'a' },
    { text: 'mer tverrfaglig samarbeid', personId: 'b' },
    { text: 'samarbeid alene', personId: 'c' },
    { text: 'bare én gang: rart ord', personId: 'd' },
  ];
  const pairs = collocations(texts, new Set(['var', 'mer', 'bare']));
  assert.equal(pairs.length, 1);
  assert.deepEqual([pairs[0].a, pairs[0].b].sort(), ['samarbeid', 'tverrfaglig']);
  assert.equal(pairs[0].count, 3);
  assert.equal(pairs[0].students, 2);
  assert.ok(pairs[0].logDice <= 14);
  const { network } = coOccurrence(texts, new Set());
  assert.equal(network.find((n) => n.word === 'samarbeid').partners[0].word, 'tverrfaglig');
});

test('a topic model run is written in the audit trail with its settings and stability', () => {
  const project = new Project();
  const run = { ...topicsWithCheck(answers(), { method: 'gsdmm', k: 4, seed: 42 }), settings: { method: 'gsdmm', k: 4, seed: 42 }, unit: 'answer' };
  noteTopicRun(project.history, run, 0);
  assert.match(settingsOfTopicRun(run), /^GSDMM .*at most 4 topics, whole answers, seed 42$/);
  assert.match(project.history.about('computer')[0].text, /^Topic model: GSDMM.*adjusted Rand index/);
});
