import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { newCodesCurve } from '../src/core/saturation.js';
import { ReadingWays, WAYS } from '../src/core/readingWays.js';

// Codes answers a0..a(n-1) in order, one minute apart; codesFor(i) gives
// the codes for answer i.
function coded(n, codesFor) {
  const project = new Project();
  for (let i = 0; i < n; i++) for (const code of codesFor(i)) project.codeAnswer(`a${i}`, code, 1000 + i * 60000);
  return project;
}

test('new codes are counted per step, at the answer that used them first', () => {
  const project = coded(45, (i) => (i < 5 ? [`early ${i}`] : i === 30 ? ['late', 'early 1'] : ['early 0']));
  const curve = newCodesCurve(project, 20);
  assert.equal(curve.answers, 45);
  assert.deepEqual(curve.steps.map((s) => [s.from, s.to, s.codes.length]), [[1, 20, 5], [21, 40, 1], [41, 45, 0]]);
  assert.deepEqual(curve.steps[1].codes, ['late']);
  assert.deepEqual(curve.steps[1].brought, [{ answerId: 'a30', codes: ['late'] }]);
});

test('the step size can be changed and must be a whole number', () => {
  const project = coded(30, (i) => [`c${i % 12}`]);
  assert.deepEqual(newCodesCurve(project, 10).steps.map((s) => s.codes.length), [10, 2, 0]);
  assert.throws(() => newCodesCurve(project, 0));
});

test('a code given again to an earlier answer counts where it was first used in time', () => {
  const project = coded(25, (i) => [`c${i}`]);
  project.codeAnswer('a0', 'c24', 99999999); // later, back on the first answer
  const curve = newCodesCurve(project, 20);
  assert.ok(curve.steps[1].codes.includes('c24'));
});

test('codes from before times were kept are left out and counted', () => {
  const project = new Project({ codes: { old: ['from before'] } });
  project.codeAnswer('a1', 'new', 5);
  const curve = newCodesCurve(project);
  assert.equal(curve.untimed, 1);
  assert.equal(curve.answers, 1);
});

test('a renamed code keeps the time it was first used', () => {
  const project = coded(3, (i) => [i === 0 ? 'first name' : 'other']);
  project.renameCode('first name', 'second name');
  assert.deepEqual(newCodesCurve(project).steps[0].codes, ['other', 'second name']);
});

test('only the first way an answer was reached counts', () => {
  const ways = new ReadingWays();
  ways.note('a', WAYS.VARIATION);
  ways.note('a', WAYS.MIXED);
  ways.note('b', WAYS.MIXED);
  assert.deepEqual(ways.countOf(['a', 'b', 'c']), { variation: 1, mixed: 1, other: 0, unknown: 1 });
  assert.deepEqual(ReadingWays.fromJSON(ways.toJSON()).countOf(['a']), { variation: 1, mixed: 0, other: 0, unknown: 0 });
});

test('grounded theory opens the curve as its Saturation step; elsewhere it is one switch away', async () => {
  const { routeOf, toolSwitches } = await import('../src/core/route.js');
  const withMethod = (id, kind) => {
    const project = new Project();
    project.chooseMethod({ id, kind, called: 'categories', help: 'after', label: id });
    return project;
  };
  const gt = routeOf(withMethod('gt', 'constructivist')).find((s) => s.tool === 'newCodesCurve');
  assert.deepEqual([gt.label, gt.home.tab], ['Theoretical sampling and saturation', 'saturation']);
  const qca = withMethod('qca', 'eloKyngas');
  assert.ok(!routeOf(qca).some((s) => s.tool === 'newCodesCurve'));
  assert.equal(toolSwitches(qca).find((t) => t.id === 'newCodesCurve').on, false);
  qca.switchTool('newCodesCurve', true, { name: 'Saturation curve (new codes)' });
  assert.ok(routeOf(qca).some((s) => s.tool === 'newCodesCurve'));
  const reflexive = toolSwitches(withMethod('ta', 'reflexive')).find((t) => t.id === 'newCodesCurve');
  assert.match(reflexive.reason, /Braun and Clarke/);
});

test('the loop counts new codes in the last 20 answers coded, not a short last step', async () => {
  const { newInLast } = await import('../src/core/saturation.js');
  const project = coded(25, (i) => [`c${i}`]);
  assert.deepEqual(newInLast(project, 20), { answers: 20, codes: 20 });
});

test('category rows place each new code and each card change on the curve axis', async () => {
  const { categoryRows, CHANGE } = await import('../src/core/saturation.js');
  const project = coded(30, (i) => (i === 25 ? ['late'] : [`c${i % 3}`]));
  const cat = project.categories.create('Cooperation');
  project.categories.move('c0', cat.id);
  project.categories.move('late', cat.id);
  project.codeCards.set('c0', 'definition', 'Working with others');
  project.codeCards.commit('c0', 1000 + 10 * 60000 + 1); // just after answer 11 was coded
  const { answers, rows } = categoryRows(project);
  assert.equal(answers, 30);
  const [row, loose] = rows;
  assert.equal(row.name, 'Cooperation');
  assert.deepEqual([row.lastNew.code, row.lastNew.place, row.lastNew.answerId], ['late', 26, 'a25']);
  assert.deepEqual([row.lastCard.code, row.lastCard.place], ['c0', 11]);
  assert.deepEqual(row.changes.map((c) => c.kind), [CHANGE.NEW, CHANGE.CARD, CHANGE.NEW]);
  assert.deepEqual([loose.id, loose.codes], [null, 2]);
});

test('backlog 6.4: in grounded theory with focused codes, only focused codes count as not in a category', async () => {
  const { categoryRows } = await import('../src/core/saturation.js');
  const project = coded(10, (i) => [`c${i % 4}`]);
  project.method = { id: 'gt', kind: 'constructivist', called: null, tools: {}, added: [] };
  project.chooseFocusedCode('c0');
  project.chooseFocusedCode('c1');
  const cat = project.categories.create('Cooperation');
  project.categories.move('c0', cat.id);
  const loose = categoryRows(project).rows.find((r) => r.id === null);
  assert.equal(loose.codes, 1, 'c1 is focused and not in a category; c2 and c3 are initial codes, hidden on the grouping screen too');
  project.method = { id: 'ta', kind: 'reflexive', called: null, tools: {}, added: [] };
  assert.equal(categoryRows(project).rows.find((r) => r.id === null).codes, 3, 'other methods count every code');
});
