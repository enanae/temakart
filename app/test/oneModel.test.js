// Design round 57: one model for every method. Judgements put a unit under
// a label; each kind is a rule set over that model.
import test from 'node:test';
import assert from 'node:assert/strict';
import { JudgementBook, ROLES } from '../src/core/judgements.js';
import { KIND_RULES, rulesOf, JUDGES } from '../src/core/kindRules.js';
import { METHODS } from '../src/core/methods.js';
import { Project } from '../src/core/project.js';

const allKinds = METHODS.flatMap((m) => m.kinds.map((k) => ({ id: m.id, kind: k.id, steps: k.steps })));

test('every kind of every method has a rule set, and no rule set is left over', () => {
  const ids = allKinds.map((k) => `${k.id}/${k.kind}`);
  assert.deepEqual(ids.filter((id) => !KIND_RULES[id]), []);
  assert.deepEqual(Object.keys(KIND_RULES).filter((id) => !ids.includes(id)), []);
  for (const r of Object.values(KIND_RULES)) {
    assert.ok(Object.values(JUDGES).includes(r.judges));
    assert.ok(['one', 'many'].includes(r.parents));
    assert.ok(r.levels >= 1 && r.levels <= 5);
  }
});

test('a kind whose route reviews themes against the answers may judge that an answer fits', () => {
  for (const k of allKinds.filter((k) => k.steps.some(([, tool]) => tool === 'reviewThemes'))) {
    assert.ok(rulesOf(k).roles.includes(ROLES.FITS), `${k.id}/${k.kind}`);
  }
});

test('a judgement is added once, found by its unit, and removed', () => {
  const book = new JudgementBook();
  assert.equal(book.add({ unit: { answer: 'a1' }, label: 'c1', role: ROLES.FITS }), true);
  assert.equal(book.add({ unit: { answer: 'a1' }, label: 'c1', role: ROLES.FITS }), false);
  book.add({ unit: { student: 's4' }, label: 'c1', role: 'primary' });
  assert.deepEqual(book.answersWith('c1', ROLES.FITS), ['a1']);
  assert.equal(book.where({ label: 'c1' }).length, 2);
  assert.equal(book.remove({ answer: 'a1' }, 'c1', ROLES.FITS), true);
  assert.equal(book.size, 1);
});

test('a project saved before the one model keeps its reviewing marks as judgements', () => {
  const old = { categories: {}, review: { t1: ['a1', 'a2'], t2: ['a3'] } };
  const project = new Project(old);
  assert.deepEqual(project.fitsOf('t1'), ['a1', 'a2']);
  assert.deepEqual(project.fitsOf('t2'), ['a3']);
  const saved = JSON.parse(JSON.stringify(project.toJSON()));
  assert.equal(saved.review, undefined);
  assert.deepEqual(new Project(saved).fitsOf('t1'), ['a1', 'a2']);
  assert.equal(new Project(saved).judgements.size, 3);
});

test('framework cells are judgements on the whole student, and old saved cells move in', () => {
  const project = new Project({ matrix: { cells: { s1: { 'shared language': 'agree on terms' } } } });
  assert.equal(project.matrix.summary('s1', 'Shared language'), 'agree on terms');
  const cell = project.judgements.where({ role: 'summary' })[0];
  assert.deepEqual(cell.unit, { student: 's1' });
  const saved = JSON.parse(JSON.stringify(project.toJSON()));
  assert.equal(saved.matrix, undefined);
  assert.equal(new Project(saved).matrix.summary('s1', 'shared language'), 'agree on terms');
});

test('a kind that judges whole students places each account once, counted by placement', async () => {
  const { placesAccounts } = await import('../src/core/accounts.js');
  assert.equal(placesAccounts({ id: 'phen', kind: 'akerlind' }), true);
  assert.equal(placesAccounts({ id: 'phen', kind: 'marton' }), false);
  const project = new Project({ method: { id: 'phen', kind: 'akerlind' } });
  const one = project.categories.create('Level one');
  const two = project.categories.create('Level two');
  assert.equal(project.countsByPlacement(), false);
  project.placeAccount('s1', one, 'Student 1');
  project.placeAccount('s1', two, 'Student 1');
  project.placeAccount('s2', two, 'Student 2');
  assert.equal(project.placementOf('s1'), two.id);
  assert.deepEqual([...project.placedIn(two)], ['s1', 's2']);
  assert.equal(project.placedIn(one).size, 0);
  assert.equal(project.countsByPlacement(), true);
  const again = new Project(JSON.parse(JSON.stringify(project.toJSON())));
  assert.equal(again.placementOf('s2'), two.id);
  project.placeAccount('s2', null, 'Student 2');
  assert.equal(project.placementOf('s2'), null);
});

test('where the kind allows it, a code sits in several categories and moves out of one at a time', async () => {
  const { CategoryBook } = await import('../src/core/categories.js');
  assert.equal(rulesOf({ id: 'ta', kind: 'reflexive' }).parents, 'many');
  assert.equal(rulesOf({ id: 'qca', kind: 'eloKyngas' }).parents, 'one');
  const book = new CategoryBook();
  const a = book.create('Working together');
  const b = book.create('Learning to argue');
  book.move('argue across fields', a.id);
  assert.equal(book.alsoIn('argue across fields', b.id), true);
  assert.equal(book.alsoIn('argue across fields', b.id), false);
  assert.deepEqual(book.categoriesOf('argue across fields').map((c) => c.name), ['Working together', 'Learning to argue']);
  book.renameCode('argue across fields', 'arguing across fields');
  assert.deepEqual(a.codes, ['arguing across fields']);
  assert.deepEqual(b.codes, ['arguing across fields']);
  book.move('arguing across fields', null, a.id);
  assert.deepEqual(book.categoriesOf('arguing across fields').map((c) => c.name), ['Learning to argue']);
  book.move('arguing across fields', a.id);
  assert.deepEqual(book.categoriesOf('arguing across fields').map((c) => c.name), ['Working together']);
});

test('an experienced researcher changes two rules; each change is in the audit trail and the draft', async () => {
  const { methodDraft } = await import('../src/core/methodDraft.js');
  const project = new Project({ method: { id: 'qca', kind: 'eloKyngas', called: 'categories' } });
  assert.equal(project.categories.maxLevels(), 3);
  assert.equal(project.setRule('parents', 'many'), true);
  assert.equal(project.setRule('parents', 'many'), false);
  assert.equal(project.setRule('levels', 5), true);
  assert.equal(project.categories.maxLevels(), 5);
  const a = project.categories.create('A');
  const b = project.categories.create('B', a.id);
  const c = project.categories.create('C', b.id);
  assert.ok(project.categories.create('D', c.id));
  const again = new Project(JSON.parse(JSON.stringify(project.toJSON())));
  assert.deepEqual(again.ruleChanges, { parents: 'many', levels: 5 });
  assert.equal(again.categories.maxLevels(), 5);
  assert.ok(project.history.entries.some((e) => /a code can sit in more than one category/.test(e.text)));
  const text = methodDraft(project, { answers: 1, students: 1, groupNames: [], toolOn: () => false }).map((s) => s.text).join(' ');
  assert.match(text, /A code could sit in more than one category\./);
  assert.match(text, /up to 5 levels/);
  project.setRule('parents', 'one');
  assert.deepEqual(project.ruleChanges, { levels: 5 });
  assert.equal(new Project({ method: { id: 'ta', kind: 'codebook' } }).categories.maxLevels(), 5);
});

test('Mayring deductive: a category marked as a scale takes one value per answer; other categories do not', async () => {
  const { variableOf, valueVariables } = await import('../src/core/variables.js');
  const project = new Project({ method: { id: 'dca', kind: 'mayringDeductive' } });
  const scale = project.categories.create('Self-confidence');
  const theme = project.categories.create('Reasons');
  for (const v of ['low', 'middle', 'high']) project.categories.move(v, scale.id);
  for (const v of ['career', 'curiosity']) project.categories.move(v, theme.id);
  project.codeAnswer('a1', 'career');
  project.codeAnswer('a1', 'curiosity');
  project.codeAnswer('a1', 'low');
  project.codeAnswer('a1', 'high');
  assert.equal(variableOf(project, 'low'), null);
  assert.deepEqual(project.codes.codesOf('a1').sort(), ['career', 'curiosity', 'high', 'low']);
  project.categories.setExclusive(scale, true);
  assert.equal(variableOf(project, 'low'), scale);
  assert.deepEqual(valueVariables(project), [scale]);
  project.codeAnswer('a2', 'low');
  project.codeAnswer('a2', 'middle');
  project.codeAnswer('a2', 'career');
  project.codeAnswer('a2', 'curiosity');
  assert.deepEqual(project.codes.codesOf('a2').sort(), ['career', 'curiosity', 'middle']);
  assert.equal(new Project(JSON.parse(JSON.stringify(project.toJSON()))).categories.byId(scale.id).exclusive, true);
  const quant = new Project({ method: { id: 'quant', kind: 'krippendorff' } });
  const v = quant.categories.create('Benefit');
  quant.categories.move('yes', v.id);
  assert.equal(variableOf(quant, 'yes'), v);
});

test('the analysis table holds every kind of judgement in one row each', async () => {
  const { judgementTable } = await import('../src/core/reportTables.js');
  const project = new Project({ method: { id: 'ta', kind: 'reflexive' } });
  const a = project.categories.create('Working together');
  const b = project.categories.create('Learning to argue');
  project.categories.move('argue', a.id);
  project.categories.alsoIn('argue', b.id);
  project.codeAnswer('A1', 'argue');
  project.reviewFits(a, 'A1', 'Student 1');
  project.matrix.set('P1', 'argue', 'argues across fields');
  project.judgements.add({ unit: { student: 'P1' }, label: b.id, role: 'primary' });
  const answers = [{ id: 'A1', personId: 'P1', question: 'Q2', text: 'Vi lærte å argumentere.' }];
  const { csv, rows } = judgementTable(project, { answers, numbers: new Map([['P1', '001']]), shownPart: () => '' });
  // Design round 64: one row per code and place, the levels in columns.
  assert.equal(rows, 5);
  const lines = csv.trim().split('\r\n').slice(1);
  assert.equal(lines[0], '001,Q2,A1,whole answer,,,,,argue,,Working together,,,,');
  assert.equal(lines[1], '001,Q2,A1,whole answer,,,,,argue,,Learning to argue,,,,');
  assert.ok(lines.some((l) => l.startsWith('001,Q2,A1,whole answer,,,,,Working together,,Working together,,fits,,you')));
  assert.ok(lines.some((l) => l === '001,,,whole student,,,,,argue,,Working together,,summary,argues across fields,you'));
  assert.ok(lines.some((l) => l === '001,,,whole student,,,,,Learning to argue,,Learning to argue,,primary,,you'));
});

test('Fereday: a summary of every answer to one question is a judgement on the question', async () => {
  const { judgementTable } = await import('../src/core/reportTables.js');
  const project = new Project({ method: { id: 'hyb', kind: 'fereday' } });
  assert.equal(project.setQuestionSummary('Q2', ' Most name shared projects. ', 'Question 2'), true);
  assert.equal(project.questionSummary('Q2'), 'Most name shared projects.');
  assert.equal(project.setQuestionSummary('Q2', 'Most name shared projects; few name grades.', 'Question 2'), true);
  assert.equal(project.judgements.where({ role: 'summary' }).length, 1);
  const again = new Project(JSON.parse(JSON.stringify(project.toJSON())));
  assert.equal(again.questionSummary('Q2'), 'Most name shared projects; few name grades.');
  assert.ok(project.history.entries.some((e) => e.text === 'Changed the summary of “Question 2”'));
  const { csv } = judgementTable(project, { answers: [], numbers: new Map(), shownPart: () => '' });
  assert.match(csv, /\r\n,Q2,,every answer to the question,,,,,,,,,summary,"Most name shared projects; few name grades\.",you\r\n$/);
  project.setQuestionSummary('Q2', '', 'Question 2');
  assert.equal(project.judgements.size, 0);
});

test('Marton: a borderline answer is kept aside, counts as checked, and is a row in the analysis table', () => {
  const project = new Project({ method: { id: 'phen', kind: 'marton' } });
  assert.ok(rulesOf(project.method).roles.includes(ROLES.BORDERLINE));
  const level = project.categories.create('Learning to argue');
  project.reviewFits(level, 'a1', 'Student 1');
  project.reviewBorderline(level, 'a2', 'Student 2');
  assert.deepEqual(project.fitsOf(level.id), ['a1']);
  assert.deepEqual(project.borderlineOf(level.id), ['a2']);
  assert.deepEqual([...project.checkedIn(level.id)], ['a1', 'a2']);
  assert.equal(rulesOf({ id: 'ta', kind: 'reflexive' }).roles.includes(ROLES.BORDERLINE), false);
});
