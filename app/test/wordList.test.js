// Design round 59: one word list with wildcards anywhere, read by every
// word tool (concordance, term check, frequencies, keyness, topic models).
import test from 'node:test';
import assert from 'node:assert/strict';
import { headOf, isForm } from '../src/core/wordList.js';
import { keywordInContext, splitUses } from '../src/core/concordance.js';
import { wordFrequencies } from '../src/core/wordCounts.js';
import { bagOfWords } from '../src/core/topicModels.js';
import { wordOfUse } from '../src/core/termCheck.js';

const texts = [
  { text: 'Gruppearbeid og samarbeid var bra.', personId: 'p1', id: 'a1' },
  { text: 'Samarbeidet med team-leder gikk fint.', personId: 'p2', id: 'a2' },
];

test('a wildcard anywhere finds compounds the word is not at the start of', () => {
  const found = keywordInContext(texts, 'samarbeid', ['*arbeid']);
  assert.deepEqual(found.lines.map((l) => l.match.toLowerCase()), ['gruppearbeid', 'samarbeid']);
  const split = splitUses(found, 'samarbeid', ['*arbeid']);
  assert.equal(split.written.uses, 2, 'gruppearbeid matches the whole form *arbeid; samarbeidet is not found without a wildcard or the word rule');
  assert.equal(isForm('*arbeid', 'Gruppearbeid'), true);
  assert.equal(isForm('*arbeid', 'arbeidet'), false);
});

test('frequencies and topic models count forms under the head word', () => {
  const head = headOf({ samarbeid: ['*arbeid', 'samarbeidet'] });
  const { words } = wordFrequencies(texts, { head });
  assert.equal(words.find((w) => w.word === 'samarbeid').uses, 3);
  assert.equal(words.find((w) => w.word === 'gruppearbeid'), undefined);
  const bag = bagOfWords(texts.map((t) => t.text), new Set(), head);
  assert.ok(!bag.vocabulary.includes('gruppearbeid'));
  assert.equal(headOf({})('ord'), 'ord');
});

test('the term check puts a use under the wildcard form it matches', () => {
  assert.equal(wordOfUse(['samarbeid', '*arbeid'], 'gruppearbeid'), '*arbeid');
  assert.equal(wordOfUse(['samarbeid', '*arbeid'], 'samarbeidet'), 'samarbeid');
});
