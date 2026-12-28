// Design round "Short answers and non-answers" (9 Dec 2026, round 17
// cause B): only a person can tell a non-answer ("vet ikke") from a short
// real answer ("Uenighet"). No length rule leaves answers out of a
// computer tool; the person sets non-answers aside where a computer list
// shows them, and every tool leaves exactly those out.
import test from 'node:test';
import { SUGGESTION_DECISIONS, NEGATIVE_DECISIONS, OUTLIER_DECISIONS } from '../src/ui/coding/flagParts.js';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JudgementBook } from '../src/core/judgements.js';
import { nonAnswerIds, markRelevance, wholeUnit, partUnit, UNIT_ROLES, REASONS } from '../src/core/meaningUnits.js';
import { wordsOf } from '../src/core/keyness.js';

const source = (file) => readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8');

test('the non-answers are the whole answers judged not relevant as non-answers', () => {
  const book = new JudgementBook();
  markRelevance(book, wholeUnit('a1'), UNIT_ROLES.NOT_RELEVANT, REASONS.NON_ANSWER);
  markRelevance(book, wholeUnit('a2'), UNIT_ROLES.NOT_RELEVANT, REASONS.OFF_TOPIC);
  markRelevance(book, partUnit({ answerId: 'a3', id: 's1' }), UNIT_ROLES.NOT_RELEVANT, REASONS.NON_ANSWER);
  assert.deepEqual([...nonAnswerIds(book)], ['a1']);
});

test('no computer list leaves answers out by their length', () => {
  for (const file of ['core/challenge.js', 'core/unusual.js']) {
    assert.doesNotMatch(source(file), /MIN_WORDS|saysEnough/, file);
  }
  assert.doesNotMatch(source('core/wordCounts.js'), /saysEnough|MEANING_FLOOR/);
});

test('Suggestions, Least typical and Outliers each offer Non-answer, on key 0', () => {
  const nonAnswer = ['Non-answer', 'nonAnswer', '0'];
  for (const [name, list] of [['Suggestions', SUGGESTION_DECISIONS], ['Least typical', NEGATIVE_DECISIONS('teamwork')], ['Outliers', OUTLIER_DECISIONS({ routeNav: { nameOf: () => 'Coding' } })]]) {
    assert.ok(list.some((d) => d.join() === nonAnswer.join()), name);
  }
  assert.match(source('ui/coding/flaggedTab.js'), /nonAnswer: press\('nonAnswer'\)/); // key 0 means non-answer on every screen (ui/keys.js)
});

test('similar answers and the lists leave set-aside answers out', () => {
  assert.match(source('ui/coding/codingWorkspace.js'), /nonAnswers = this\.nonAnswerIndexes\(\)[\s\S]*allowed = [^\n]*!nonAnswers\.has\(j\)/);
  assert.match(source('ui/coding/workspace/negativeCases.js'), /\.\.\.left\]/);
});

test('transcription marks are not counted as words', () => {
  assert.deepEqual(wordsOf('Nei, det var vel det. (ler) [uhørbart] (pause)'), ['nei', 'det', 'var', 'vel', 'det']);
  assert.deepEqual(wordsOf('Gruppa (ikke alle) jobbet'), ['gruppa', 'ikke', 'alle', 'jobbet']);
});

test('a cluster run leaves the non-answers out and keeps which, so its numbers stay true', async () => {
  const { itemsOfQuestion } = await import('../src/ui/computerTools/items.js');
  const { runToKeep } = await import('../src/core/groupRuns.js');
  const what = { items: [{ answerId: 'a', question: '1' }, { answerId: 'b', question: '1' }, { answerId: 'c', question: '2' }], vectors: [[1], [2], [3]], meta: (i) => `m${i}` };
  const kept = itemsOfQuestion(what, '1', ['b']);
  assert.deepEqual(kept.items.map((x) => x.answerId), ['a']);
  assert.deepEqual(kept.vectors, [[1]]);
  assert.deepEqual(itemsOfQuestion(what, null, ['a']).fullIndex, [1, 2]);
  assert.equal(itemsOfQuestion(what, null).fullIndex, null);
  assert.deepEqual(runToKeep('cluster', { settings: {}, unit: 'answer', labels: [], check: {}, left: ['b'] }).left, ['b']);
  const part = source('ui/computerTools/groupsPart.js');
  assert.doesNotMatch(part, /itemsOfQuestion\(itemsFor\([^)]*\), r(un)?\.question\)/, 'a kept run is rebuilt with its own left list');
  assert.match(part, /data-ct-non-answer/);
});
