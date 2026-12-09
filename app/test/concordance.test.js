import { test } from 'node:test';
import assert from 'node:assert/strict';
import { keywordInContext, sortLines, ORDERS, splitUses, writtenOnly } from '../src/core/concordance.js';
import { wordFrequencies } from '../src/core/wordCounts.js';

const texts = [
  { text: 'Det tverrfaglige arbeidet var nytt.', personId: 's1', id: 'a1' },
  { text: 'Tverrfaglighet er vanskelig. Men tverrfag gir mye.', personId: 's2', id: 'a2' },
  { text: 'Eit tverrfagleg emne, sa [person 1].', personId: 's3', id: 'a3' },
  { text: 'Vi snakket om fag.', personId: 's3', id: 'a4' },
];

// Design round 63 (S4): a word matches whole; longer words only with a
// wildcard; with the project's word rule, its other forms too.
test('a word matches whole, in any case; a wildcard finds longer words', () => {
  const found = keywordInContext(texts, 'tverrfag');
  assert.deepEqual(found.lines.map((l) => l.match), ['tverrfag']);
  const wild = keywordInContext(texts, 'tverrfag*');
  assert.deepEqual(wild.lines.map((l) => l.match), ['tverrfaglige', 'Tverrfaglighet', 'tverrfag', 'tverrfagleg']);
  assert.equal(wild.uses, 4);
  assert.equal(wild.students, 3);
  assert.equal(keywordInContext(texts, 'fag').uses, 1, 'not inside a compound');
});

test('forms the person adds are found too', () => {
  assert.equal(keywordInContext(texts, 'tverrfaglig', ['tverrfagleg', 'tverrfaglige']).uses, 2);
});

test('with the word rule, the other forms of the word are found', () => {
  const head = (w) => (w.startsWith('tverrfagli') && w !== 'tverrfaglighet' ? 'tverrfaglig' : w);
  const found = keywordInContext(texts, 'tverrfaglig', [], head);
  assert.deepEqual(found.lines.map((l) => l.match), ['tverrfaglige']);
});

test('a line has the words before and after', () => {
  const [line] = keywordInContext(texts, 'arbeidet').lines;
  assert.deepEqual([line.before, line.match, line.after, line.id], ['Det tverrfaglige ', 'arbeidet', ' var nytt.', 'a1']);
});

test('lines sort by the nearest word before or after', () => {
  const { lines } = keywordInContext(texts, 'tverrfag*');
  assert.deepEqual(sortLines(lines, ORDERS.AFTER).map((l) => l.match), ['tverrfaglige', 'tverrfagleg', 'Tverrfaglighet', 'tverrfag']);
  assert.deepEqual(sortLines(lines, ORDERS.BEFORE).map((l) => l.match), ['Tverrfaglighet', 'tverrfaglige', 'tverrfagleg', 'tverrfag'], 'nothing before comes first');
});

test('the concordance says how many uses are the word as written and how many its other forms, as the word list counts them', () => {
  const more = [...texts, { text: 'Tverrfaglig og tverrfaglig igjen, sa vi.', personId: 's4', id: 'a5' }, { text: 'Det var tverrfaglige greier.', personId: 's1', id: 'a6' }];
  const head = (w) => (w === 'tverrfaglige' ? 'tverrfaglig' : w);
  const found = keywordInContext(more, 'tverrfaglig', [], head);
  const split = splitUses(found, 'tverrfaglig');
  assert.deepEqual(split.written, { uses: 2, students: 1 });
  assert.deepEqual(split.others, [{ form: 'tverrfaglige', uses: 2 }]);
  assert.equal(split.otherUses, 2);
  const listed = wordFrequencies(more, { head }).words.find((w) => w.word === 'tverrfaglig');
  assert.equal(listed.uses, found.uses, 'same number as in Word frequencies');
  assert.deepEqual(listed.forms, [{ form: 'tverrfaglig', uses: 2 }, { form: 'tverrfaglige', uses: 2 }], 'the row shows its forms');
  assert.equal(writtenOnly(found, 'tverrfaglig').uses, 2);
});

test('a form the person adds counts as written', () => {
  const found = keywordInContext(texts, 'tverrfaglig', ['tverrfagleg']);
  assert.equal(splitUses(found, 'tverrfaglig', ['tverrfagleg']).written.uses, 1);
});
