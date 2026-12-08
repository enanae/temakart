// Design round 55, "Each method ends in its own result" (method review,
// 8 Dec 2026, causes 3 and 9), part 1. Nine of twelve method reviewers
// found their method ending in categories with student counts, and six
// found counts leading where the method warns against reading frequency
// as importance. These pin: counts follow the kind (one switch, logged),
// and the report opens on the kind's own result.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { countsByDefault } from '../src/core/methods.js';
import { leadOf, productName } from '../src/core/report.js';

const method = (id, kind) => ({ id, kind, called: 'categories', tools: {}, added: [] });
const projectWith = (id, kind) => {
  const p = new Project();
  p.method = method(id, kind);
  return p;
};

test('counts follow the kind: off where the method warns, on where it counts', () => {
  for (const [id, kind] of [['ta', 'reflexive'], ['gt', 'constructivist'], ['phen', 'marton'], ['fw', 'gale'], ['abd', 'timmermans'], ['qca', 'graneheim']]) {
    assert.equal(countsByDefault(method(id, kind)), false, `${id}/${kind}`);
  }
  for (const [id, kind] of [['quant', 'krippendorff'], ['sum', 'hsiehShannon'], ['ta', 'reliability'], ['dca', 'hsiehShannon'], ['qca', 'mayringInductive'], ['gt', 'computational']]) {
    assert.equal(countsByDefault(method(id, kind)), true, `${id}/${kind}`);
  }
  assert.equal(countsByDefault(null), true, 'a project from before methods counts as before');
});

test('one switch shows the counts again, is kept with the project and written in the audit trail', () => {
  const p = projectWith('ta', 'reflexive');
  assert.equal(p.countsShown(), false);
  assert.ok(p.setShowCounts(true));
  assert.ok(!p.setShowCounts(true), 'no change, no entry');
  assert.equal(Project.fromJSON(JSON.parse(JSON.stringify(p))).countsShown(), true);
  assert.ok(p.history.entries.some((e) => e.text === 'Showed student counts on the board and in the report'));
  assert.equal(Project.fromJSON({}).showCounts, null, 'old projects keep the kind’s default');
});

test('the report opens on the kind’s own result', () => {
  const gt = projectWith('gt', 'constructivist');
  assert.deepEqual(leadOf(gt), ['relations']);
  assert.match(productName(gt), /^Theory: the core category/);
  const abd = projectWith('abd', 'timmermans');
  assert.deepEqual(leadOf(abd), ['surprises']);
  assert.match(productName(abd), /^Surprises for each theory/);
  assert.deepEqual(leadOf(projectWith('ta', 'reflexive')), []);
});
