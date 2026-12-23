// Plan 5, week 1: the same count shows the same number on every screen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { PRIMARY } from '../src/core/accounts.js';
import { studentsReadForCoding, isReadForCoding, answersLeftBehind } from '../src/core/readForCoding.js';
import { readBaseWords, studentsOutOf } from '../src/ui/readBase.js';
import { passedSteps, passedWithNothingDone } from '../src/ui/passedSteps.js';

const answers = ['p1', 'p2', 'p3', 'p4'].map((personId, k) => ({ id: `a${k + 1}`, personId, text: 'We worked together.' }));

test('students are in the base when an answer was opened while coding or has a code', () => {
  const project = new Project({ readAnswers: ['a1'] });
  project.codes.add('a2', 'working together');
  assert.deepEqual([...studentsReadForCoding(project, answers)], ['p1', 'p2']);
  assert.equal(isReadForCoding(project, 'a3'), false);
});

test('reading in Familiarisation is not reading for coding', () => {
  const project = new Project();
  project.familiarisation.open('p3', ['a3']);
  assert.equal(studentsReadForCoding(project, answers).size, 0);
});

test('a student whose whole account is placed was read for it', () => {
  const project = new Project({ method: { id: 'phen', kind: 'akerlind', called: 'categories of description', tools: {}, added: [] } });
  const category = project.categories.create('As a mixture');
  project.judgements.add({ unit: { student: 'p4' }, label: category.id, role: PRIMARY });
  assert.deepEqual([...studentsReadForCoding(project, answers)], ['p4']);
});

test('the base is said while it is not the whole file, and never as "of 0"', () => {
  assert.equal(readBaseWords(new Project({ readAnswers: ['a1', 'a2'] }), answers), '2 of 4 students with at least one answer opened for coding');
  assert.equal(readBaseWords(new Project({ readAnswers: ['a1', 'a2', 'a3', 'a4'] }), answers), '');
  assert.equal(studentsOutOf(1, 4), '1 of 4 students');
  assert.equal(studentsOutOf(0, 0), '0 students');
});

test('answers left behind are the ones opened, for projects saved before they were kept apart', () => {
  assert.deepEqual([...answersLeftBehind(new Project({ readAnswers: ['a1'] }))], ['a1']);
});

const step = (tool) => ({ tool, label: tool, home: true, number: 1 });
const walking = (project, current) => ({ project, answers, routeNav: { steps: [step('preconceptions'), step('readCode'), step('memos'), step('report')], current } });

test('a step passed with nothing done is marked on arrival at the next one', () => {
  assert.deepEqual(passedWithNothingDone(walking(new Project(), 0)), []);
  assert.deepEqual(passedWithNothingDone(walking(new Project(), 1)), [0]);
});

test('a step with some work is passed but not "not started"', () => {
  const project = new Project();
  project.codes.add('a1', 'working together');
  assert.deepEqual(passedSteps(walking(project, 3)), [0, 1, 2]);
  assert.deepEqual(passedWithNothingDone(walking(project, 3)), [0, 2]);
});
