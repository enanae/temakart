// Expert review leftovers (8 Dec 2026): F3 word test, F10 blind check result.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wordTest } from '../src/core/clusterWords.js';
import { checkFit } from '../src/core/patterns.js';

test('F3: a pattern word is counted on answers inside and outside the pattern', () => {
  const items = [
    { text: 'samarbeid med andre fag', personId: 'a' },
    { text: 'samarbeid gir nye ideer', personId: 'b' },
    { text: 'samarbeid er viktig', personId: 'c' },
    { text: 'lite tid til lesing', personId: 'd' },
    { text: 'mye lesing og tid', personId: 'e' },
    { text: 'samarbeid og lesing tar tid', personId: 'f' },
  ];
  const rows = wordTest(items, [0, 1, 2], [3, 4, 5]);
  const row = rows.find((r) => r.word === 'samarbeid');
  assert.deepEqual(row, { word: 'samarbeid', inside: { uses: 3, of: 3 }, outside: { uses: 1, of: 3 } });
});

test('F10: the blind check result splits decisions by inside and outside the pattern', () => {
  const pattern = { answerIds: ['a', 'b', 'c'], checked: { a: true, b: false, x: true, y: false } };
  assert.deepEqual(checkFit(pattern), { inside: { fits: 1, of: 2 }, outside: { fits: 1, of: 2 } });
  assert.deepEqual(checkFit({ answerIds: [] }), { inside: { fits: 0, of: 0 }, outside: { fits: 0, of: 0 } });
});

// Expert review GT16: memos sorted into piles under the categories.
test('GT16: a memo starts in the pile of its category, moves to another, and moves within its pile', async () => {
  const { CategoryBook } = await import('../src/core/categories.js');
  const { RelationBook } = await import('../src/core/relations.js');
  const categories = new CategoryBook();
  const a = categories.create('Belonging');
  const b = categories.create('Doubt');
  const memos = [
    { id: 'm1', about: { kind: 'category', ref: a.id } },
    { id: 'm2', about: { kind: 'project', ref: null } },
    { id: 'm3', about: { kind: 'category', ref: a.id } },
  ];
  const book = new RelationBook();
  const ids = () => book.piles(memos, categories).map((p) => p.memos.map((m) => m.id));
  assert.deepEqual(ids(), [['m1', 'm3'], [], ['m2']]);
  assert.equal(book.putInPile(memos[1], b.id, categories), true);
  assert.deepEqual(ids(), [['m1', 'm3'], ['m2'], []]);
  assert.equal(book.moveMemo(memos, 'm3', -1, categories), true);
  assert.deepEqual(ids(), [['m3', 'm1'], ['m2'], []]);
  assert.equal(book.moveMemo(memos, 'm3', -1, categories), false);
  assert.deepEqual(new RelationBook(JSON.parse(JSON.stringify(book))).memoPiles, { m2: b.id });
});

// Expert review F15: in the framework method Indexing is where the first
// sample ends; the loop is Coding and the working framework only.
test('F15: framework indexing starts the remaining answers, outside the loop', async () => {
  const { presetFor } = await import('../src/core/methods.js');
  const { Project } = await import('../src/core/project.js');
  const { routeOf } = await import('../src/core/route.js');
  const route = (id, kind) => { const p = new Project(); p.chooseMethod({ id, kind, called: 'categories', help: 'after', label: id }); return routeOf(p); };
  assert.deepEqual(route('fw', 'gale').filter((s) => s.allAnswers).map((s) => s.label), ['Indexing']);
  assert.deepEqual(route('ta', 'reflexive').filter((s) => s.allAnswers), []);
  const { loop } = presetFor('fw', 'gale');
  assert.deepEqual([loop.from, loop.to], [1, 2]);
});

// Design round 60, expert review Q14 and P7: a memo can record a
// discussion with a colleague, and the methods draft counts them.
test('Q14: memos discussed with a colleague are kept and counted in the methods draft', async () => {
  const { Project } = await import('../src/core/project.js');
  const { methodDraft } = await import('../src/core/methodDraft.js');
  const project = new Project();
  project.writeMemo({ kind: 'project', ref: null }, 'Supervisor asked whether two categories are one.', 'the project', [], { discussed: true });
  project.writeMemo({ kind: 'project', ref: null }, 'My own note.', 'the project');
  assert.deepEqual(project.memos.memos.map((m) => Boolean(m.discussed)), [true, false]);
  const again = Project.fromJSON ? Project.fromJSON(JSON.parse(JSON.stringify(project))) : null;
  if (again) assert.equal(again.memos.memos[0].discussed, true);
  const facts = { answers: 3, students: 2, modelId: null, groupNames: [], toolOn: () => false, version: 'abc1234' };
  const text = methodDraft(project, facts).map((x) => x.text).join(' ');
  assert.match(text, /1 memo records a discussion of the analysis with a colleague/);
});

// Round 16 walk, cause 4: Graneheim and Lundman's latent themes run
// through categories and lead the report; grounded theory kinds name their
// own result with their own source.
test('round 16 cause 4: latent themes and each grounded theory kind’s result', async () => {
  const { Project } = await import('../src/core/project.js');
  const { findingSubjects } = await import('../src/core/findings.js');
  const p = new Project();
  p.chooseMethod({ id: 'qca', kind: 'graneheim', called: 'categories', help: 'after', label: 'Qualitative content analysis' });
  const c = p.categories.create('Learning');
  const t = p.addLatentTheme('Seeing from outside');
  assert.throws(() => p.addLatentTheme('seeing from outside'), /already/);
  assert.equal(p.toggleLatentThemeCategory(t, c), true);
  assert.deepEqual(findingSubjects(p).map((s) => s.name), ['Seeing from outside']);
  const { productName } = await import('../src/core/report.js');
  assert.equal(productName(p), 'Themes and categories with quotes');
  const again = new Project(JSON.parse(JSON.stringify(p)));
  assert.deepEqual(again.findings.themes[0].categories, [c.id]);
  p.removeLatentTheme(t);
  assert.deepEqual(findingSubjects(p), []);
  const gt = (kind) => { const q = new Project(); q.chooseMethod({ id: 'gt', kind, called: 'categories', help: 'after', label: 'Grounded theory' }); return findingSubjects(q)[0]; };
  assert.match(gt('constructivist').prompt, /Charmaz 2014/);
  assert.match(gt('straussian').prompt, /Strauss and Corbin 1990/);
  assert.match(gt('classic').prompt, /Glaser 1978/);
  assert.equal(gt('computational'), undefined);
});
