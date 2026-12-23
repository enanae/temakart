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

test('a theme name can only be used once, whatever the case', () => {
  const book = new ThemeBook();
  book.create('Workload');
  assert.throws(() => book.create(' workload '), /already a theme called/);
  assert.throws(() => book.create('   '), /a name for the (code|theme) first/);
  assert.equal(book.themes.length, 1);
});

test('a theme can be renamed, but not to a name another theme has', () => {
  const book = new ThemeBook();
  const a = book.create('Workloda');
  book.create('Clashing terms');
  book.rename(a, 'Workload');
  assert.equal(a.name, 'Workload');
  book.rename(a, 'workload'); // its own name in other letters is fine
  assert.throws(() => book.rename(a, 'Clashing terms'), /already a theme called/);
});

test('a deleted theme comes back in its place, and its colour is free meanwhile', () => {
  const book = new ThemeBook();
  book.create('A', 'x');
  const b = book.create('B');
  book.create('C');
  const removed = book.remove(b);
  assert.equal(book.create('D').colour, '--hl2');
  book.themes.pop();
  book.restore(removed);
  assert.deepEqual(book.themes.map((t) => t.name), ['A', 'B', 'C']);
});

test('themes eleven to twenty are striped, so no two of the first twenty look the same', () => {
  const book = new ThemeBook();
  for (let k = 0; k < 20; k++) book.create(`T${k}`);
  const looks = new Set(book.themes.map((t) => `${t.colour}/${t.striped}`));
  assert.equal(looks.size, 20);
  assert.equal(book.themes[10].colour, '--hl1');
  assert.equal(book.themes[10].striped, true);
});
