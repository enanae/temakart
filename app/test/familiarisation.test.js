import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { interviewsOf, orderInterviews, ORDERS, Familiarisation, runsOf, nextToRead, orderAnswers } from '../src/core/familiarisation.js';
import { routeOf } from '../src/core/route.js';

const answer = (id, personId, faculty) => ({ id, personId, question: 'q1', background: { Fakultet: faculty }, text: 'x' });
const answers = [answer('a1', 's1', 'HF'), answer('a2', 's1', 'HF'), answer('a3', 's2', 'HF'), answer('a4', 's3', 'MN'), answer('a5', 's4', 'SV'), answer('a6', 's5', 'MN')];

test('interviews keep all of a student’s answers, in file order', () => {
  const list = interviewsOf(answers);
  assert.deepEqual(list.map((i) => i.personId), ['s1', 's2', 's3', 's4', 's5']);
  assert.deepEqual(list[0].answers.map((a) => a.id), ['a1', 'a2']);
});

test('a spread across groups takes turns between the groups', () => {
  const spread = orderInterviews(interviewsOf(answers), ORDERS.SPREAD).map((i) => i.personId);
  assert.deepEqual(spread, ['s1', 's3', 's4', 's2', 's5']);
  assert.deepEqual(orderInterviews(interviewsOf(answers), ORDERS.FILE).map((i) => i.personId), ['s1', 's2', 's3', 's4', 's5']);
});

test('interviews read, the order and memos on an interview are kept; the order goes in the audit trail', () => {
  const p = new Project();
  p.familiarisation.open('s3');
  p.setFamiliarisationOrder(ORDERS.SPREAD);
  p.writeMemo({ kind: 'interview', ref: 's3' }, 'First ideas', 'student 3’s interview');
  const again = Project.fromJSON(JSON.parse(JSON.stringify(p)));
  assert.equal(again.familiarisation.current, 's3');
  assert.ok(again.familiarisation.read.has('s3'));
  assert.equal(again.familiarisation.order, ORDERS.SPREAD);
  assert.equal(again.memos.about('interview', 's3').length, 1);
  assert.match(again.history.entries.map((e) => e.text).join('\n'), /spread across groups, group names hidden/);
});

test('Familiarisation is a numbered step that comes before coding, in the methods that name it', () => {
  const p = new Project();
  p.chooseMethod({ id: 'ta', kind: 'reflexive', called: 'themes', help: 'after', label: 'ta' });
  const steps = routeOf(p);
  const fam = steps.findIndex((s) => s.tool === 'familiarisation');
  assert.ok(steps[fam].number);
  assert.ok(fam < steps.findIndex((s) => s.tool === 'readCode'));
});

test('design round 18: a question\'s answers fold into clusters, most typical first', async () => {
  const { clustersOf, Familiarisation, ORDERS, MIN_CLUSTERED } = await import('../src/core/familiarisation.js');
  const unit = (v) => { const n = Math.hypot(...v); return v.map((x) => x / n); };
  // Three directions, fifteen answers each (k = 45 / 15 = 3), with a little noise.
  const answers = Array.from({ length: 45 }, (_, i) => ({ id: `a${i}`, text: `answer ${i}` }));
  const vectors = new Map(answers.map((a, i) => {
    const base = [0, 0, 0]; base[i % 3] = 1;
    return [a.id, unit(base.map((x, d) => x + ((i * 7 + d * 3) % 5) * 0.02))];
  }));
  const clusters = clustersOf(answers, (id) => vectors.get(id));
  assert.equal(clusters.length, 2 <= clusters.length && clusters.length <= 8 ? clusters.length : -1);
  for (const c of clusters) {
    const kinds = new Set(c.indexes.map((i) => i % 3));
    assert.equal(kinds.size, 1, 'each cluster holds one direction');
  }
  assert.equal(clusters.reduce((s, c) => s + c.indexes.length, 0), 45);
  assert.equal(clustersOf(answers.slice(0, MIN_CLUSTERED - 1), (id) => vectors.get(id)), null, 'too few answers stay a list');
  assert.equal(clustersOf(answers, () => null), null, 'nothing before the similar answers are ready');
  // The default order follows the method's computer help; a choice wins.
  const fam = new Familiarisation();
  assert.equal(fam.orderIn('while'), ORDERS.SIMILAR);
  assert.equal(fam.orderIn('after'), ORDERS.RANDOM);
  fam.order = ORDERS.LENGTH;
  assert.equal(fam.orderIn('while'), ORDERS.LENGTH);
});

test('someone who began in file order before random order was the default goes on in it', () => {
  const before = { seen: ['a1'], groupsRead: { 'file\u0000q1': [0] } };
  assert.equal(Familiarisation.fromJSON(before).order, ORDERS.FILE);
  assert.ok(Familiarisation.fromJSON(before).seen.has('a1'));
  assert.equal(Familiarisation.fromJSON({ groupsRead: { 'similar\u0000q1': [0] } }).order, null);
  assert.equal(Familiarisation.fromJSON({ read: ['s1'], groupsRead: {} }).order, ORDERS.FILE, 'or read one student at a time');
  assert.equal(Familiarisation.fromJSON(new Familiarisation({ read: ['s1'] }).toJSON()).order, null, 'not in a project begun since');
  assert.equal(Familiarisation.fromJSON({ ...before, order: ORDERS.LENGTH }).order, ORDERS.LENGTH);
});

test('random order is that of the blind student numbers', () => {
  const some = [{ id: 'a', number: 3 }, { id: 'b', number: 1 }, { id: 'c', number: 2 }];
  assert.deepEqual(orderAnswers(some, ORDERS.RANDOM).map((x) => x.id), ['b', 'c', 'a']);
  const numbers = { s1: 5, s2: 1, s3: 4, s4: 2, s5: 3 };
  assert.deepEqual(orderInterviews(interviewsOf(answers), ORDERS.RANDOM, (id) => numbers[id]).map((x) => x.personId), ['s2', 's4', 's5', 's3', 's1']);
});

test('reading goes on in the open group, then in those after it, then in those before', () => {
  const groups = [{ ids: ['a', 'b'] }, { ids: ['c', 'd'] }, { ids: ['e'] }];
  assert.deepEqual(nextToRead(groups, new Set(['c']), 1), { group: 1, id: 'd' });
  assert.deepEqual(nextToRead(groups, new Set(['c', 'd']), 1), { group: 2, id: 'e' });
  assert.deepEqual(nextToRead(groups, new Set(['a', 'c', 'd', 'e']), 1), { group: 0, id: 'b' });
  assert.equal(nextToRead(groups, new Set(['a', 'b', 'c', 'd', 'e']), 1), null);
});

test('design round 24: answers without clusters come in runs of 20', () => {
  assert.deepEqual(runsOf(45).map((r) => r.indexes.length), [20, 20, 5]);
  assert.equal(runsOf(45)[2].indexes[0], 40);
  assert.deepEqual(runsOf(0), []);
});
