// Design round 5, option A: categories at up to three levels.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CategoryBook, MAX_LEVELS } from '../src/core/categories.js';
import { levelName } from '../src/core/methods.js';
import { Project } from '../src/core/project.js';
import { quotesByCategory, numberTree, studentsIn } from '../src/core/report.js';

function tree() {
  const book = new CategoryBook();
  const main = book.create('Learning across fields');
  const generic = book.create('Language between fields', main.id);
  const sub = book.create('Glossaries', generic.id);
  sub.codes.push('ordliste');
  generic.codes.push('fagspråk');
  return { book, main, generic, sub };
}

test('a category under another takes its top colour, and counts its codes upward', () => {
  const { book, main, generic, sub } = tree();
  assert.equal(sub.colour, main.colour);
  assert.deepEqual(book.allCodes(main), ['fagspråk', 'ordliste']);
  assert.equal(book.heightOf(main), 3);
  assert.equal(book.depthOf(sub), 2);
  assert.deepEqual(book.ordered().map((c) => c.name), ['Learning across fields', 'Language between fields', 'Glossaries']);
  const students = book.students(main, (code) => (code === 'ordliste' ? ['a1'] : ['a2']), (id) => id);
  assert.equal(students.size, 2);
});

test('never under itself or its own, and at most three levels', () => {
  const { book, main, generic, sub } = tree();
  assert.throws(() => book.setParent(main, sub.id));
  assert.throws(() => book.create('Too deep', sub.id), /At most 3 levels/);
  const other = book.create('Working together');
  assert.ok(!book.placesFor(other).includes(sub)); // would make a fourth level
  assert.ok(book.placesFor(other).includes(generic));
  book.setParent(other, generic.id);
  assert.equal(other.colour, main.colour);
  book.setParent(other, null);
  assert.notEqual(other.colour, main.colour);
  assert.equal(MAX_LEVELS, 3);
});

test('removing a category moves the ones under it up a level', () => {
  const { book, main, generic, sub } = tree();
  const removed = book.remove(generic);
  assert.equal(sub.parent, main.id);
  assert.deepEqual(removed.children, [sub.id]);
  const top = book.remove(main);
  assert.equal(sub.parent, null);
  assert.equal(sub.colour, main.colour);
  assert.deepEqual(top.children, [sub.id]);
});

test('level names come from the method and the height of the tree', () => {
  assert.equal(levelName({ id: 'qca', kind: 'eloKyngas', called: 'categories' }, 3, 1), 'generic category');
  assert.equal(levelName({ id: 'ta', kind: 'reflexive', called: 'themes' }, 2, 1), 'subtheme');
  assert.equal(levelName({ id: 'ta', kind: 'reflexive', called: 'themes' }, 3, 0), 'overarching theme');
  assert.equal(levelName({ id: 'qca', kind: 'graneheim', called: 'categories' }, 3, 0), 'theme');
  assert.equal(levelName({ id: 'ta', called: 'themes' }, 1, 0), null);
});

test('the report numbers the tree and shows each quote once', () => {
  const project = new Project();
  const { book } = tree();
  project.categories = book;
  project.codeAnswer('x1', 'ordliste');
  assert.deepEqual([...numberTree(book).values()], ['1', '1.1', '1.1.1']);
  const { groups } = quotesByCategory(project);
  assert.deepEqual(groups.map((g) => [g.number, g.depth]), [['1', 0], ['1.1', 1], ['1.1.1', 2]]);
  assert.equal(studentsIn(project, book.top[0], () => 'p1'), 1);
});

test('levels survive saving', () => {
  const project = new Project();
  const main = project.categories.create('A');
  project.categories.create('B', main.id);
  const again = new Project(JSON.parse(JSON.stringify(project.toJSON())));
  assert.equal(again.categories.childrenOf(again.categories.byId(main.id)).length, 1);
});
