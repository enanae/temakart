import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ThemeBook, proposalsFor, peopleCount } from '../src/core/themes.js';

const neighboursById = new Map([
  ['a', [['b', 0.9], ['c', 0.5]]],
  ['d', [['c', 0.6], ['e', 0.4]]],
]);

test('a new theme gets the next highlighter and its first answer', () => {
  const book = new ThemeBook();
  const first = book.create('Clashing terms', 'a');
  const second = book.create('Workload');
  assert.equal(first.colour, '--hl1');
  assert.equal(second.colour, '--hl2');
  assert.deepEqual(book.themesOf('a').map((t) => t.name), ['Clashing terms']);
});

test('proposals add up closeness to all confirmed answers', () => {
  const theme = new ThemeBook().create('T', 'a');
  theme.add('d');
  assert.deepEqual(proposalsFor(theme, neighboursById), ['c', 'b', 'e']);
});

test('a "no" is remembered and never proposed again', () => {
  const theme = new ThemeBook().create('T', 'a');
  theme.rejectProposal('b');
  assert.deepEqual(proposalsFor(theme, neighboursById), ['c']);
});

test('a confirmed proposal is marked as coming from the tool', () => {
  const theme = new ThemeBook().create('T', 'a');
  theme.confirmProposal('b');
  assert.ok(theme.has('b') && theme.proposed.has('b'));
  theme.remove('b');
  assert.ok(!theme.proposed.has('b'));
});

test('a theme book survives a save and load as JSON', () => {
  const book = new ThemeBook();
  book.create('T', 'a').rejectProposal('x');
  const again = ThemeBook.fromJSON(JSON.parse(JSON.stringify(book.toJSON())));
  assert.ok(again.themes[0].has('a'));
  assert.ok(again.themes[0].rejected.has('x'));
});

test('people are counted once, however many of their answers are in', () => {
  const theme = new ThemeBook().create('T', 'a');
  theme.add('b');
  theme.add('c');
  const units = new Map([['a', { personId: 'P1' }], ['b', { personId: 'P1' }], ['c', { personId: 'P2' }]]);
  assert.equal(peopleCount(theme, units), 2);
});
