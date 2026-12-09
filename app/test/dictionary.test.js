// Design round 61 (8 Dec 2026): a search term in summative content analysis
// is a dictionary entry with its own name, and its count is checked on a
// blind, mixed sample. The marks live in the shared judgement store.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ROLES } from '../src/core/judgements.js';
import { Project } from '../src/core/project.js';
import { methodDraft } from '../src/core/methodDraft.js';
import { CHECK_HALF, drawTermSample, termCheckOf, termCheckSentence, termLabel, termWords, usesByWord, wordOfUse } from '../src/core/termCheck.js';

const facts = { answers: 100, students: 20, groupNames: [], toolOn: () => false, version: 'test' };
const summative = () => {
  const p = new Project();
  p.chooseMethod({ id: 'sum', kind: 'hsiehShannon', called: 'categories', help: 'after', label: 'sum' });
  p.studyWord('samarbeid');
  p.addWordForm('samarbeid', 'team');
  return p;
};
const sample = [{ id: 'a1', hit: true }, { id: 'a2', hit: true }, { id: 'b1', hit: false }, { id: 'b2', hit: false }];

test('a use belongs to the word of the term it is, or is a form of (design round 63)', () => {
  const head = (w) => ({ samarbeidet: 'samarbeid', teamet: 'team' }[w] ?? w);
  assert.equal(wordOfUse(['sam', 'samarbeid'], 'Samarbeidet', head), 'samarbeid');
  assert.equal(wordOfUse(['sam', 'samarbeid'], 'Samarbeidet'), 'sam', 'no prefix match: the term’s own word when nothing fits');
  const { list, answers } = usesByWord(['samarbeid', 'team'], [{ match: 'samarbeid', id: 1 }, { match: 'teamet', id: 2 }, { match: 'team', id: 2 }], (l) => l.id, head);
  assert.deepEqual(list, [{ word: 'samarbeid', uses: 1 }, { word: 'team', uses: 2 }]);
  assert.equal(answers.get('team').size, 1);
});

test('the blind sample takes at most ten of each half and mixes them', () => {
  const hits = Array.from({ length: 30 }, (_, i) => `h${i}`);
  const others = Array.from({ length: 4 }, (_, i) => `o${i}`);
  const drawn = drawTermSample(hits, others);
  assert.equal(drawn.filter((x) => x.hit).length, CHECK_HALF);
  assert.equal(drawn.filter((x) => !x.hit).length, 4);
  assert.equal(new Set(drawn.map((x) => x.id)).size, drawn.length);
});

test('a term keeps its own name, and an empty name gives the word back', () => {
  const p = summative();
  assert.deepEqual(termWords(p, 'samarbeid'), ['samarbeid', 'team']);
  assert.ok(p.nameTerm('samarbeid', 'Cooperation'));
  assert.equal(p.termName('samarbeid'), 'Cooperation');
  assert.ok(p.nameTerm('samarbeid', ' '));
  assert.equal(p.termName('samarbeid'), 'samarbeid');
});

test('marks are judgements, fits and does not fit exclude each other, and the result is worked out', () => {
  const p = summative();
  p.nameTerm('samarbeid', 'Cooperation');
  p.startTermCheck('samarbeid', sample, termWords(p, 'samarbeid'));
  p.markTermAnswer('samarbeid', 'a1', true);
  p.markTermAnswer('samarbeid', 'a1', false);
  const label = termLabel('samarbeid');
  assert.equal(p.judgements.where({ label }).length, 1);
  assert.ok(p.judgements.find({ answer: 'a1' }, label, ROLES.DOES_NOT_FIT));
  p.markTermAnswer('samarbeid', 'a1', null);
  assert.equal(p.judgements.where({ label }).length, 0);
  for (const [id, fits] of [['a1', true], ['a2', false], ['b1', true], ['b2', false]]) p.markTermAnswer('samarbeid', id, fits);
  const check = termCheckOf(p, 'samarbeid');
  assert.ok(check.done);
  assert.deepEqual(check.hits, { fits: 1, no: 1, of: 2 });
  assert.deepEqual(check.others, { fits: 1, no: 1, of: 2 });
  assert.equal(p.termChecks.samarbeid.precision, undefined, 'precision is never stored');
  assert.match(termCheckSentence('Cooperation', check.words, check), /1 of 2 answers with a hit fit it, and so did 1 of 2 answers without a hit/);
});

test('the bar is set before the first mark only, and a new sample clears the old marks', () => {
  const p = summative();
  p.startTermCheck('samarbeid', sample, termWords(p, 'samarbeid'));
  assert.throws(() => p.setTermBar('samarbeid', 3));
  assert.ok(p.setTermBar('samarbeid', 2));
  p.markTermAnswer('samarbeid', 'a1', true);
  assert.equal(p.setTermBar('samarbeid', 1), false);
  p.startTermCheck('samarbeid', sample, termWords(p, 'samarbeid'));
  assert.equal(p.judgements.where({ label: termLabel('samarbeid') }).length, 0);
  assert.equal(termCheckOf(p, 'samarbeid').bar, null);
});

test('a check goes old when the words change, and the draft says so', () => {
  const p = summative();
  p.nameTerm('samarbeid', 'Cooperation');
  p.startTermCheck('samarbeid', sample, termWords(p, 'samarbeid'));
  for (const x of sample) p.markTermAnswer('samarbeid', x.id, x.hit);
  let text = methodDraft(p, facts).map((s) => s.text).join(' ');
  assert.match(text, /The search term “Cooperation” \(samarbeid, team\) was checked on a blind random sample/);
  assert.doesNotMatch(text, /Its words changed/);
  p.addWordForm('samarbeid', 'sammen');
  assert.ok(termCheckOf(p, 'samarbeid').stale);
  text = methodDraft(p, facts).map((s) => s.text).join(' ');
  assert.match(text, /Its words changed after the check/);
});

test('names, samples and marks survive saving', () => {
  const p = summative();
  p.nameTerm('samarbeid', 'Cooperation');
  p.startTermCheck('samarbeid', sample, termWords(p, 'samarbeid'));
  p.markTermAnswer('samarbeid', 'a2', false);
  const again = Project.fromJSON(JSON.parse(JSON.stringify(p.toJSON())));
  assert.equal(again.termName('samarbeid'), 'Cooperation');
  assert.equal(termCheckOf(again, 'samarbeid').hits.no, 1);
});
