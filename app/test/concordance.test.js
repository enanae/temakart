import { test } from 'node:test';
import assert from 'node:assert/strict';
import { keywordInContext, sortLines, ORDERS } from '../src/core/concordance.js';

const texts = [
  { text: 'Det tverrfaglige arbeidet var nytt.', personId: 's1', id: 'a1' },
  { text: 'Tverrfaglighet er vanskelig. Men tverrfag gir mye.', personId: 's2', id: 'a2' },
  { text: 'Eit tverrfagleg emne, sa [person 1].', personId: 's3', id: 'a3' },
  { text: 'Vi snakket om fag.', personId: 's3', id: 'a4' },
];

test('a word matches at the start of longer words, in any case, and counts uses and students', () => {
  const found = keywordInContext(texts, 'tverrfag');
  assert.deepEqual(found.lines.map((l) => l.match), ['tverrfaglige', 'Tverrfaglighet', 'tverrfag', 'tverrfagleg']);
  assert.equal(found.uses, 4);
  assert.equal(found.students, 3);
  assert.equal(keywordInContext(texts, 'fag').uses, 1, 'not inside a compound');
});

test('forms the person adds are found too', () => {
  assert.equal(keywordInContext(texts, 'tverrfaglig', ['tverrfagleg']).uses, 3);
});

test('a line has the words before and after', () => {
  const [line] = keywordInContext(texts, 'arbeidet').lines;
  assert.deepEqual([line.before, line.match, line.after, line.id], ['Det tverrfaglige ', 'arbeidet', ' var nytt.', 'a1']);
});

test('lines sort by the nearest word before or after', () => {
  const { lines } = keywordInContext(texts, 'tverrfag');
  assert.deepEqual(sortLines(lines, ORDERS.AFTER).map((l) => l.match), ['tverrfaglige', 'tverrfagleg', 'Tverrfaglighet', 'tverrfag']);
  assert.deepEqual(sortLines(lines, ORDERS.BEFORE).map((l) => l.match), ['Tverrfaglighet', 'tverrfaglige', 'tverrfagleg', 'tverrfag'], 'nothing before comes first');
});
