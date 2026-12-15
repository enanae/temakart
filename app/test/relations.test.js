import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RelationBook, relationWords, RELATES_TO, hasCoreCategory } from '../src/core/relations.js';
import { Project } from '../src/core/project.js';

const code = (ref) => ({ kind: 'code', ref });
const name = (thing) => `“${thing.ref}”`;

test('each grounded theory kind offers its own relation words, "relates to" last, except constructivist where it is first', () => {
  assert.equal(relationWords({ id: 'gt', kind: 'straussian' })[1], 'is an action or interaction in');
  assert.ok(relationWords({ id: 'gt', kind: 'classic' }).includes('varies with'));
  assert.equal(relationWords({ id: 'gt', kind: 'constructivist' })[0], RELATES_TO, 'constructivist: your own words first (Charmaz 2014)');
  assert.equal(relationWords({ id: 'gt', kind: 'classic' }).at(-1), RELATES_TO);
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

test('selective coding codes for the core category, the codes under it and the ticked ones', () => {
  const project = new Project();
  const main = project.categories.create('Working together');
  const sub = project.categories.create('Time', main.id);
  main.codes.push('samarbeid');
  sub.codes.push('tid');
  for (const [id, c] of [['a1', 'samarbeid'], ['a2', 'tid'], ['a3', 'fagspråk'], ['a4', 'kaffe']]) project.codeAnswer(id, c);
  project.setCoreCategory({ kind: 'category', ref: main.id }, name);
  project.markRelatedToCore('fagspråk', true);
  assert.deepEqual(project.relations.selectiveCodes(project.categories, project.codes.names()).sort(), ['fagspråk', 'samarbeid', 'tid']);
  project.renameCode('fagspråk', 'språk');
  assert.ok(project.relations.isRelated('språk'));
  project.notRelevantToCore('a4', 'student 4');
  const again = new Project(JSON.parse(JSON.stringify(project.toJSON())));
  assert.ok(again.relations.notRelevant.has('a4'));
  assert.ok(again.relations.isRelated('språk'));
});

test('theoretical saturation is marked with a memo saying why, and can be taken back', () => {
  const project = new Project();
  const category = project.categories.create('Working together');
  project.markSaturated(category, 'The last 60 answers added no new properties.');
  assert.ok(project.saturated[category.id]);
  assert.equal(project.memos.about('category', category.id)[0].text, 'The last 60 answers added no new properties.');
  project.unmarkSaturated(category);
  assert.equal(project.saturated[category.id], undefined);
  assert.equal(new Project(JSON.parse(JSON.stringify(project.toJSON()))).memos.size, 1);
});

test('reviewing themes keeps, takes an answer out of or moves a code on one answer', () => {
  const project = new Project();
  const theme = project.categories.create('Working together');
  theme.codes.push('samarbeid');
  for (const id of ['a1', 'a2', 'a3']) project.codeAnswer(id, 'samarbeid');
  project.reviewFits(theme, 'a1', 'student 1');
  project.reviewNotFit(theme, 'a2', ['samarbeid'], 'student 2');
  assert.ok(project.codeNames().includes('samarbeid'));
  project.reviewMove(theme, 'a3', 'samarbeid', 'tid', 'student 3');
  assert.deepEqual(project.fitsOf(theme.id), ['a1']);
  assert.deepEqual(project.codes.codesOf('a2'), []);
  assert.deepEqual(project.codes.codesOf('a3'), ['tid']);
  assert.deepEqual(new Project(JSON.parse(JSON.stringify(project.toJSON()))).fitsOf(theme.id), ['a1']);
});

test('comparing a category counts the codes in the categories under it, as the board does', async () => {
  const { answersOf } = await import('../src/ui/coding/relateTab.js');
  const { CategoryBook } = await import('../src/core/categories.js');
  const book = new CategoryBook();
  const top = book.create('Working across fields');
  const sub = book.create('Group set-up', top.id);
  top.codes.push('language');
  sub.codes.push('assigned groups');
  const coded = { language: ['a1'], 'assigned groups': ['a2'] };
  const project = { categories: book, codes: { answersWith: (c) => coded[c] ?? [] } };
  assert.deepEqual([...answersOf(project, { kind: 'category', ref: top.id })].sort(), ['a1', 'a2']);
  assert.deepEqual([...answersOf(project, { kind: 'category', ref: sub.id })], ['a2']);
});
