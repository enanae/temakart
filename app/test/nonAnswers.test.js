// Design round "Short answers and non-answers" (9 Dec 2026, round 17
// cause B): only a person can tell a non-answer ("vet ikke") from a short
// real answer ("Uenighet"). No length rule leaves answers out of a
// computer tool; the person sets non-answers aside where a computer list
// shows them, and every tool leaves exactly those out.
import test from 'node:test';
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
  const tab = source('ui/coding/flaggedTab.js');
  assert.match(tab, /const NON_ANSWER = \['Non-answer', 'nonAnswer', '0'\]/);
  for (const list of ['SUGGESTION_DECISIONS = \\[', 'NEGATIVE_DECISIONS = \\(code\\) => \\[', 'OUTLIER_DECISIONS = \\(ws\\) => \\[']) {
    assert.match(tab, new RegExp(`${list}[^\\n]*NON_ANSWER`), list);
  }
  assert.match(tab, /0: \['nonAnswer'\]/);
});

test('similar answers and the lists leave set-aside answers out', () => {
  assert.match(source('ui/coding/codingWorkspace.js'), /set\.has\(j\) \? -Infinity/);
  assert.match(source('ui/coding/workspace/negativeCases.js'), /\.\.\.left\]/);
});

test('transcription marks are not counted as words', () => {
  assert.deepEqual(wordsOf('Nei, det var vel det. (ler) [uhørbart] (pause)'), ['nei', 'det', 'var', 'vel', 'det']);
  assert.deepEqual(wordsOf('Gruppa (ikke alle) jobbet'), ['gruppa', 'ikke', 'alle', 'jobbet']);
});
