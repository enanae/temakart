// Design round 41 (round 14, 8 Dec 2026): a memo on the whole project can
// say where to start next time; Continue follows it until real work is done.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';

const project = () => new Project();

test('a memo on the project with a next step makes a plan, and says so in the audit trail', () => {
  const p = project();
  p.writeMemo({ kind: 'project', ref: null }, 'Next: merge the small codes.', 'the project', [], { next: 'Grouping and abstraction' });
  assert.equal(p.plan.label, 'Grouping and abstraction');
  assert.match(p.history.entries.at(-1).text, /planned next: Grouping and abstraction/);
});

test('a memo on a code never makes a plan', () => {
  const p = project();
  p.writeMemo({ kind: 'code', ref: 'time pressure' }, 'Mostly about exams.', 'the code', [], { next: 'Codebook' });
  assert.equal(p.plan, null);
});

test('the save that made the plan keeps it; the next real work ends it', () => {
  const p = project();
  p.writeMemo({ kind: 'project', ref: null }, 'Stop here.', 'the project', [], { next: 'Codebook' });
  p.noteWork(); // the memo's own save
  assert.equal(p.plan.label, 'Codebook');
  p.noteWork(); // coding next session
  assert.equal(p.plan, null);
});

test('a plan is kept with the project, without the save flag', () => {
  const p = project();
  p.writeMemo({ kind: 'project', ref: null }, 'Stop here.', 'the project', [], { next: 'Codebook' });
  const again = new Project(JSON.parse(JSON.stringify(p.toJSON())));
  assert.deepEqual(Object.keys(again.plan), ['label', 'at']);
  again.noteWork();
  assert.equal(again.plan, null, 'after a reload the first real work ends the plan');
});
