import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CodeBook } from '../src/core/codes.js';
import { ProjectHistory } from '../src/core/history.js';
import { Project, HELP } from '../src/core/project.js';
import { answersFromUnits, answerVectors, blindNumbers } from '../src/core/answers.js';
import { VarietyTracker, varietyWords } from '../src/core/variety.js';

test('an answer can have several codes; a code is reused whatever its capitals', () => {
  const book = new CodeBook();
  assert.equal(book.add('B14', ' Nytt blikk '), 'Nytt blikk');
  assert.equal(book.add('C14', 'nytt blikk'), 'Nytt blikk');
  assert.equal(book.add('B14', 'tid'), 'tid');
  assert.equal(book.add('B14', 'TID'), null);
  assert.deepEqual(book.codesOf('B14'), ['Nytt blikk', 'tid']);
  assert.throws(() => book.add('B14', '  '), /Type a code/);
});

test('codes count students, not answers', () => {
  const book = new CodeBook({ B14: ['tid'], C14: ['tid'], B15: ['tid', 'språk'] });
  const student = { B14: 'HF-1-01', C14: 'HF-1-01', B15: 'HF-1-02' };
  assert.deepEqual(book.countsByStudent((id) => student[id]), [{ code: 'tid', students: 2 }, { code: 'språk', students: 1 }]);
});

test('removing the last code of an answer leaves no empty entry', () => {
  const book = new CodeBook({ B14: ['tid'] });
  book.remove('B14', 'TID');
  assert.deepEqual(book.toJSON(), {});
});

test('the project history keeps entries with time and an optional why', () => {
  const history = new ProjectHistory();
  history.add('First', { at: 1 });
  history.add('Second', { at: 2, note: '  because  ' });
  assert.deepEqual(history.newestFirst(), [{ at: 2, text: 'Second', note: 'because' }, { at: 1, text: 'First' }]);
});

test('choosing a method and changing how the computer helps is written to the history', () => {
  const project = new Project();
  assert.equal(project.chosen, false);
  const qca = { id: 'qca', kind: 'eloKyngas', called: 'categories', label: 'Qualitative content analysis, Elo and Kyngäs' };
  project.chooseMethod({ ...qca, help: HELP.AFTER }, 'HF talks about growth');
  project.chooseMethod({ ...qca, help: HELP.WHILE });
  assert.equal(project.help, HELP.WHILE);
  assert.deepEqual(project.history.entries.map((e) => e.text), [
    'Chose the method: Qualitative content analysis, Elo and Kyngäs',
    'Chose when the computer helps: After I have coded',
    'Wrote down my preconceptions',
    'Changed the method: Qualitative content analysis, Elo and Kyngäs',
    'Switched when the computer helps to: While I read',
  ]);
  const again = Project.fromJSON(JSON.parse(JSON.stringify(project)));
  assert.equal(again.expectation.text, 'HF talks about growth');
  assert.equal(again.history.size, 5);
});

test('paragraphs join back into whole answers, in file order', () => {
  const units = [
    { id: 'B14-P1', answerId: 'B14', personId: 'HF-1-01', question: 'a', background: {}, text: 'One.' },
    { id: 'B14-P2', answerId: 'B14', personId: 'HF-1-01', question: 'a', background: {}, text: 'Two.' },
    { id: 'C14', answerId: 'C14', personId: 'HF-1-01', question: 'b', background: {}, text: 'Three.' },
  ];
  const answers = answersFromUnits(units);
  assert.deepEqual(answers.map((a) => [a.id, a.text, a.unitIndexes]), [['B14', 'One.\n\nTwo.', [0, 1]], ['C14', 'Three.', [2]]]);
  const [v] = answerVectors(answers, [[1, 0], [0, 1], [1, 0]]);
  assert.ok(Math.abs(v[0] - Math.SQRT1_2) < 1e-6 && Math.abs(v[1] - Math.SQRT1_2) < 1e-6);
});

test('blind numbers are stable and do not follow the file order', () => {
  const ids = Array.from({ length: 30 }, (_, i) => `HF-1-${String(i + 1).padStart(2, '0')}`);
  const numbers = blindNumbers(ids);
  assert.deepEqual(blindNumbers([...ids].reverse()), numbers);
  assert.equal(new Set(numbers.values()).size, 30);
  assert.notDeepEqual(ids.map((id) => numbers.get(id)), ids.map((_, i) => String(i + 1).padStart(3, '0')));
});

test('next most different is the unread answer furthest from everything read', () => {
  const at = (deg) => [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)];
  const tracker = new VarietyTracker([at(0), at(10), at(90), at(45)], [0], 0.7);
  assert.equal(tracker.mostDifferent(), 2);
  tracker.markRead(2);
  assert.equal(tracker.mostDifferent(), 3);
  assert.ok(tracker.likeSeen() > 0.9); // 10° and 45°: cos 45° is 0.707, just "similar"
});

test('the variety words never say done or give a number', () => {
  for (const share of [0, 0.5, 1]) assert.doesNotMatch(varietyWords(share, 5), /\d|done|complete/i);
});

test('codes move into categories and back; categories count students', async () => {
  const { CategoryBook } = await import('../src/core/categories.js');
  const book = new CategoryBook();
  const self = book.create('Changing as a person');
  const work = book.create('Ready for working life');
  assert.deepEqual([self.colour, work.colour], ['--hl1', '--hl2']);
  book.move('nytt blikk', self.id);
  book.move('jobb', work.id);
  book.move('jobb', self.id);
  assert.deepEqual(self.codes, ['nytt blikk', 'jobb']);
  assert.deepEqual(book.loose(['nytt blikk', 'jobb', 'tid']), ['tid']);
  book.move('jobb', null);
  assert.equal(book.categoryOf('jobb'), null);
  const answers = { 'nytt blikk': ['B14', 'C14', 'B15'] };
  const students = book.students(self, (code) => answers[code] ?? [], (id) => ({ B14: 'A', C14: 'A', B15: 'B' })[id]);
  assert.equal(students.size, 2);
});

test('no limit on top-level categories: past ten, colours repeat as evenly as they can; names are unique', async () => {
  const { CategoryBook } = await import('../src/core/categories.js');
  const book = new CategoryBook();
  for (let n = 1; n <= 10; n++) book.create(`C${n}`);
  assert.equal(new Set(book.top.map((c) => c.colour)).size, 10, 'the first ten all differ');
  const eleventh = book.create('C11');
  assert.equal(eleventh.colour, book.top[0].colour, 'the eleventh reuses the first colour');
  for (const n of [12, 13, 14, 15, 16, 17, 18, 19, 20]) book.create(`C${n}`);
  const uses = Object.values(book.top.reduce((m, c) => ({ ...m, [c.colour]: (m[c.colour] ?? 0) + 1 }), {}));
  assert.ok(Math.max(...uses) - Math.min(...uses) <= 1, `even spread: ${uses}`);
  const under = book.create('Under', book.top[0].id);
  assert.equal(under.colour, book.top[0].colour);
  book.setParent(under, null);
  assert.equal(book.top.length, 21);
  book.remove(book.top[0]);
  assert.throws(() => new CategoryBook().create(' '), /name/);
  const two = new CategoryBook();
  two.create('A');
  assert.throws(() => two.create('a'), /already/);
});

test('a project saved with six colours: repeats get a free colour, the first keeps its own', async () => {
  const { CategoryBook } = await import('../src/core/categories.js');
  const saved = [1, 2, 3].map((n) => ({ id: `c${n}`, name: `C${n}`, colour: n === 3 ? '--hl1' : `--hl${n}`, codes: [], difference: '', parent: null }));
  const book = CategoryBook.fromJSON({ categories: [...saved, { ...saved[2], id: 'c4', name: 'Under C3', parent: 'c3' }] });
  assert.deepEqual(book.categories.map((c) => c.colour), ['--hl1', '--hl2', '--hl3', '--hl3']);
});

test('a line between two categories exists only when its text is written', async () => {
  const { CategoryBook } = await import('../src/core/categories.js');
  const book = new CategoryBook();
  const [a, b, c] = ['A', 'B', 'C'].map((n) => book.create(n));
  book.setPair(b, a, 'now vs. later');
  assert.deepEqual(book.allPairs().map((p) => p.text), ['now vs. later', '', '']);
  const removed = book.remove(a);
  assert.equal(book.allPairs().length, 1);
  book.restore(removed);
  assert.equal(book.pairText(a, b), 'now vs. later');
  assert.equal(c.colour, '--hl3');
  assert.equal(CategoryBook.fromJSON(JSON.parse(JSON.stringify(book))).categories.length, 3);
});

test('challenge: close but not coded, and coded but unlike the others', async () => {
  const { closeButNotCoded, codedButUnlike } = await import('../src/core/challenge.js');
  const at = (deg) => [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)];
  const vectors = [at(0), at(5), at(10), at(80), at(12), at(90)];
  // 0, 1, 2 and 3 have the code; 3 is far from the rest.
  const close = closeButNotCoded(vectors, [0, 1, 2, 3], 0.7, new Set());
  assert.deepEqual(close.map((c) => c.index), [4, 5]);
  assert.equal(close[0].nearest, 2);
  assert.deepEqual(closeButNotCoded(vectors, [0, 1, 2, 3], 0.7, new Set([4, 5])), []);
  assert.deepEqual(codedButUnlike(vectors, [0, 1, 2, 3]).map((c) => c.index), [3]);
  assert.deepEqual(codedButUnlike(vectors, [0, 1, 2, 3], new Set([3])), []);
  assert.deepEqual(codedButUnlike(vectors, [0, 1, 2, 5]).map((c) => c.index), [5], 'a short answer far from the rest is flagged like any other');
  assert.deepEqual(codedButUnlike(vectors, [0, 3]), [], 'too few to compare');
});

test('groups count students, out of those read in the group, and groups with few read are marked', async () => {
  const { groupStudents, countByGroup } = await import('../src/core/groups.js');
  const students = [
    ...Array.from({ length: 13 }, (_, i) => ({ id: `HF${i}`, groups: { Faculty: 'HF', Year: i < 5 ? '1' : '2' } })),
    { id: 'MN0', groups: { Faculty: 'MN', Year: '1' } },
  ];
  const byFaculty = groupStudents(students, ['Faculty']);
  assert.deepEqual(byFaculty.map((g) => [g.label, g.students.length]), [['HF', 13], ['MN', 1]]);
  assert.deepEqual(groupStudents(students, ['Faculty', 'Year']).map((g) => g.label), ['HF · 1', 'HF · 2', 'MN · 1']);
  const allRead = new Set(students.map((s) => s.id));
  const counts = countByGroup(byFaculty, new Set(['HF1', 'HF2']), allRead);
  assert.deepEqual(counts.map(({ count, read, size, small }) => [count, read, size, small]), [[2, 13, 13, false], [0, 1, 1, true]]);
  // A student nobody has read is not counted as saying nothing.
  const fewRead = countByGroup(byFaculty, new Set(['HF1']), new Set(['HF1', 'HF2']));
  assert.deepEqual(fewRead.map(({ count, read }) => [count, read]), [[1, 2], [0, 0]]);
});

test('switching the help keeps what was read and the place', async () => {
  const { placeInAnswers, placeInParagraphs } = await import('../src/core/answers.js');
  const units = [
    { id: 'B14#1', answerId: 'B14' }, { id: 'B14#2', answerId: 'B14' },
    { id: 'C14#1', answerId: 'C14' }, { id: 'B15#1', answerId: 'B15' },
  ];
  const toParagraphs = placeInParagraphs(units, new Set(['B14', 'C14']), 'C14');
  assert.deepEqual([...toParagraphs.read], ['B14#1', 'B14#2', 'C14#1']);
  assert.equal(toParagraphs.current, 'C14#1');
  const toAnswers = placeInAnswers(units, new Set(['B14#2', 'B15#1']), 'B15#1');
  assert.deepEqual([...toAnswers.read], ['B14', 'B15']);
  assert.equal(toAnswers.current, 'B15');
  assert.equal(placeInParagraphs(units, new Set(), null).current, null);
});

test('the mixed order is the same every time and holds every answer once', async () => {
  const { mixedOrder } = await import('../src/core/answers.js');
  const ids = Array.from({ length: 40 }, (_, i) => `B${14 + i}`);
  const order = mixedOrder(ids);
  assert.deepEqual(order, mixedOrder(ids));
  assert.deepEqual([...order].sort((a, b) => a - b), ids.map((_, i) => i));
  assert.notDeepEqual(order, ids.map((_, i) => i));
});
