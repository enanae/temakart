// Design round 45: Åkerlind's dimensions of variation in the outcome space.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CategoryBook } from '../src/core/categories.js';

test('dimensions: added, named once, cells per category, kept when saved, removed', () => {
  const book = new CategoryBook();
  const a = book.create('Add-on');
  const b = book.create('Integration');
  const who = book.addDimension('  Who learns ');
  assert.equal(who.name, 'Who learns');
  assert.throws(() => book.addDimension('who learns'), /already a dimension/);
  assert.throws(() => book.addDimension(' '), /Name the dimension/);
  book.setDimensionCell(who, a.id, 'the student alone');
  book.setDimensionCell(who, b.id, 'the field too');
  book.setDimensionCell(who, b.id, '  ');
  const again = CategoryBook.fromJSON(JSON.parse(JSON.stringify(book.toJSON())));
  assert.deepEqual(again.dimensions, [{ id: who.id, name: 'Who learns', cells: { [a.id]: 'the student alone' } }]);
  again.removeDimension(again.dimensionById(who.id));
  assert.deepEqual(again.dimensions, []);
  assert.deepEqual(CategoryBook.fromJSON({}).dimensions, [], 'older projects have none');
});
