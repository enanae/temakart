// Plan 4, week 4: the line under the report's heading says what the results
// rest on, so a skipped step is not forgotten there.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { routeOf } from '../src/core/route.js';
import { reportFacts, reportStateHtml } from '../src/ui/reportState.js';

function reporting(id, kind) {
  const project = new Project();
  project.method = { id, kind, called: 'categories', tools: {}, added: [] };
  return { project, answers: [{ id: 'a1', personId: 'p1', text: 'We worked together.' }], routeNav: { steps: routeOf(project) }, studentOf: () => 'p1' };
}

test('the report says nothing about its state before the first code', () => {
  assert.equal(reportStateHtml(reporting('gt', 'constructivist')), '');
});

test('steps with no work are named, or counted when there are many', () => {
  const ws = reporting('gt', 'constructivist');
  ws.project.codes.add('a1', 'working together');
  assert.match(reportFacts(ws).at(-1), /^not started: /);
  assert.match(reportStateHtml(ws), /class="small reportState"/);
});

test('Mayring’s inductive kind says when no selection criterion is written', () => {
  const ws = reporting('qca', 'mayringInductive');
  assert.ok(reportFacts(ws).includes('no selection criterion written'));
  ws.project.selection = { criterion: 'Statements about working across subjects', level: '' };
  assert.ok(!reportFacts(ws).includes('no selection criterion written'));
});

test('answers not read and codes with no definition are counted', () => {
  const ws = reporting('quant', 'krippendorff');
  ws.project.codes.add('a1', 'working together');
  assert.ok(reportFacts(ws).includes('1 of 1 code without a definition'));
  // Mayring (2019): inductive categories need no definition each.
  const inductive = reporting('qca', 'mayringInductive');
  inductive.project.codes.add('a1', 'working together');
  assert.ok(!reportFacts(inductive).some((fact) => /without a definition/.test(fact)));
  const reading = reporting('ta', 'reflexive');
  reading.answers.push({ id: 'a2', personId: 'p2', text: 'I read alone.' });
  reading.project.familiarisation.seen.add('a1');
  assert.ok(reportFacts(reading).some((fact) => /^1 of 2 (answers shown|students read)$/.test(fact)), reportFacts(reading).join(' | '));
});
