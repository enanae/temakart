// Round 16 cause A (one count, one place): Familiarisation keeps one record
// of the answers it has shown, and the reader, the list of steps and its
// ring all count from it, in the unit of the reading mode in use. Before,
// the list of steps counted answers opened on the coding step, so it said
// "800 of 1,195 answers read" beside the reader's "1 read".
import test from 'node:test';
import assert from 'node:assert/strict';
import { Familiarisation, MODES, readingProgress } from '../src/core/familiarisation.js';
import { Project } from '../src/core/project.js';
import { stepStatus } from '../src/ui/stepStatus.js';
import { stepProgress } from '../src/ui/stepProgress.js';

const long = 'ord '.repeat(80);
const answers = [
  { id: 'a1', personId: 'p1', question: 'q1', text: long },
  { id: 'a2', personId: 'p1', question: 'q2', text: long },
  { id: 'b1', personId: 'p2', question: 'q1', text: long },
  { id: 'b2', personId: 'p2', question: 'q2', text: long },
];
const STEP = { tool: 'familiarisation', label: 'Familiarisation' };
const workspace = (project) => ({ project, answers, wordsLeft: 0 });

test('reading one student at a time counts whole students', () => {
  const fam = new Familiarisation();
  fam.open('p1', ['a1', 'a2']);
  assert.deepEqual(readingProgress(fam, answers, MODES.INTERVIEW), { done: 1, of: 2, unit: 'student' });
});

test('switching to reading by question keeps what was read, counted in answers', () => {
  const fam = new Familiarisation();
  fam.open('p1', ['a1', 'a2']);
  fam.finishGroup('q1', 'file', 0, ['b1']);
  assert.deepEqual(readingProgress(fam, answers, MODES.QUESTION), { done: 3, of: 4, unit: 'answer' });
  assert.equal(readingProgress(fam, answers, MODES.INTERVIEW).done, 1, 'p2 is not read whole yet');
});

// Round 18 walk cause 3 (Lane B): the overview said "You have read 800" and
// the step list "0 of 200 students read". Every count of what was read now
// uses one set (Project.readIds): answers read in Familiarisation and
// answers opened while coding, so the reader, the step list and the overview agree.
test('the list of steps counts what was read anywhere, in the reader\'s unit', () => {
  const project = new Project({ readAnswers: ['b1', 'b2'] }); // p2 opened while coding
  project.familiarisation.open('p1', ['a1', 'a2']);
  const ws = workspace(project);
  assert.equal(stepStatus(ws, STEP), '2 of 2 students read');
  assert.equal(stepProgress(ws, STEP).share, 1);
  assert.deepEqual([...project.readIds()].sort(), ['a1', 'a2', 'b1', 'b2']);
  const half = new Project({ readAnswers: ['b1'] });
  assert.equal(stepStatus(workspace(half), STEP), '0 of 2 students read', 'a student counts once all their answers are read');
});

test('projects saved before keep the students they opened', () => {
  const fam = Familiarisation.fromJSON({ read: ['p2'], current: 'p2' });
  fam.carryOver(answers);
  assert.equal(readingProgress(fam, answers, MODES.INTERVIEW).done, 1);
  assert.deepEqual(Familiarisation.fromJSON(fam.toJSON()).seen, fam.seen, 'the record is saved');
});

test('a hypothesis is "after coding began" once an answer outside the first sample has a code', async () => {
  const { codingAllBegun } = await import('../src/core/hypotheses.js');
  const project = new Project({ firstSample: { students: ['p1'], seed: 1, of: 2, done: false } });
  project.codes.add('a1', 'Tid');
  assert.equal(codingAllBegun(project, answers), false, 'codes on the first sample are codebook work');
  project.codes.add('b1', 'Tid');
  assert.equal(codingAllBegun(project, answers), true);
  assert.equal(codingAllBegun(new Project(), answers), false);
});
