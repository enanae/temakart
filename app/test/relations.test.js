import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RelationBook, relationWords, RELATES_TO, hasCoreCategory } from '../src/core/relations.js';
import { Project } from '../src/core/project.js';

const code = (ref) => ({ kind: 'code', ref });
const name = (thing) => `“${thing.ref}”`;

test('each grounded theory kind offers its own relation words, "relates to" last', () => {
  assert.equal(relationWords({ id: 'gt', kind: 'straussian' })[1], 'is an action or interaction in');
  assert.ok(relationWords({ id: 'gt', kind: 'classic' }).includes('varies with'));
  assert.equal(relationWords({ id: 'gt', kind: 'constructivist' }).at(-1), RELATES_TO);
  assert.deepEqual(relationWords({ id: 'hyb' }), [RELATES_TO]);
  assert.equal(hasCoreCategory({ id: 'gt' }), true);
  assert.equal(hasCoreCategory({ id: 'hyb' }), false);
});

test('a relation needs two different things and is not added twice', () => {
  const book = new RelationBook();
  assert.throws(() => book.add(code('tid'), 'relates to', code('Tid')));
  book.add(code('tid'), 'relates to', code('samarbeid'));
  assert.throws(() => book.add(code('tid'), 'relates to', code('samarbeid')));
  assert.equal(book.relations.length, 1);
});

test('renamed codes keep their relations; removed categories take theirs along', () => {
  const book = new RelationBook();
  book.add(code('tid'), 'is a cause of', { kind: 'category', ref: 'c1' });
  book.core = code('tid');
  book.moveCode('tid', 'tidsbruk');
  assert.equal(book.relations[0].from.ref, 'tidsbruk');
  assert.equal(book.core.ref, 'tidsbruk');
  book.dropCategory('c1');
  assert.equal(book.relations.length, 0);
});

test('memos are sorted with move up and move down, unsorted ones after', () => {
  const book = new RelationBook();
  const memos = [{ id: 'm1' }, { id: 'm2' }, { id: 'm3' }];
  assert.equal(book.moveMemo(memos, 'm1', -1), false);
  assert.equal(book.moveMemo(memos, 'm3', -1), true);
  assert.deepEqual(book.sortedMemos(memos).map((m) => m.id), ['m1', 'm3', 'm2']);
  assert.deepEqual(book.sortedMemos([...memos, { id: 'm4' }]).map((m) => m.id), ['m1', 'm3', 'm2', 'm4']);
});

test('a project keeps relations, the core category and the memo order, with a memo on both ends', () => {
  const project = new Project();
  project.method = { id: 'gt', kind: 'classic', called: 'categories', tools: {}, added: [] };
  project.addRelation(code('tid'), 'is a condition for', code('samarbeid'), name, 'Tid kommer først.');
  project.setCoreCategory(code('samarbeid'), name);
  const memo = project.memos.memos[0];
  assert.deepEqual([memo.about.ref, memo.also[0].ref], ['tid', 'samarbeid']);
  const again = new Project(JSON.parse(JSON.stringify(project.toJSON())));
  assert.equal(again.relations.relations[0].words, 'is a condition for');
  assert.equal(again.relations.core.ref, 'samarbeid');
  assert.ok(project.history.toJSON().some((e) => /Related “tid” is a condition for “samarbeid”/.test(e.text ?? JSON.stringify(e))));
});
