import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { interviewsOf, orderInterviews, ORDERS } from '../src/core/familiarisation.js';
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
