// Design round 77 (backlog 6.1): a grounded theory property tied to the
// answers that show it, placed along its range, in the one judgement store.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { PLACES, placeAnswer, placementsOf, placeOf, endsOf, dropPlacements, categoryAnswers, placementCounts, hasRange } from '../src/core/propertyAnswers.js';
import { methodDraft } from '../src/core/methodDraft.js';

function straussian() {
  const project = new Project({ method: { id: 'gt', kind: 'straussian' } });
  project.codeAnswer('a1', 'Borrowing words');
  project.codeAnswer('a2', 'Shared method');
  project.codeAnswer('a3', 'Something else');
  const category = project.categories.create('Working across fields');
  project.categories.move('Borrowing words', category.id);
  project.categories.move('Shared method', category.id);
  const property = project.categories.addProperty(category, 'How far it goes', 1);
  return { project, category, property };
}

test('the category’s answers are those with a code in it', () => {
  const { project, category } = straussian();
  assert.deepEqual(categoryAnswers(project.codes, project.categories, category, ['a1', 'a2', 'a3']), ['a1', 'a2']);
});

test('answers are placed along the range, moved, and taken off', () => {
  const { project, category, property } = straussian();
  property.from = 'borrowing words';
  property.to = 'a shared method';
  assert.ok(hasRange(property));
  const j = project.judgements;
  assert.equal(placeAnswer(j, category, property, 'a2', PLACES.TO), true);
  assert.equal(placeAnswer(j, category, property, 'a1', PLACES.FROM), true);
  assert.deepEqual(placementsOf(j, category, property), [{ answer: 'a1', place: 'from' }, { answer: 'a2', place: 'to' }]);
  assert.deepEqual(endsOf(j, category, property), { from: 'a1', to: 'a2' });
  assert.equal(placeAnswer(j, category, property, 'a1', PLACES.BETWEEN), true);
  assert.equal(placeOf(j, category, property, 'a1').place, 'between');
  assert.equal(placeAnswer(j, category, property, 'a1', undefined), true);
  assert.equal(placeOf(j, category, property, 'a1'), null);
  assert.equal(j.where({ label: `property:${category.id}:${property.id}` }).length, 1, 'one judgement per answer');
});

test('with no range, an answer shows the property without a position', () => {
  const { project, category, property } = straussian();
  placeAnswer(project.judgements, category, property, 'a1', null);
  assert.deepEqual(placementsOf(project.judgements, category, property), [{ answer: 'a1', place: null }]);
});

test('a removed property takes its placements with it; the draft counts placements; they survive a save', async () => {
  const { project, category, property } = straussian();
  property.from = 'a'; property.to = 'b';
  placeAnswer(project.judgements, category, property, 'a1', PLACES.FROM);
  placeAnswer(project.judgements, category, property, 'a2', PLACES.TO);
  assert.deepEqual(placementCounts(project.judgements, project.categories), { properties: 1, answers: 2 });
  const draft = methodDraft(project, { answers: 3, students: 3, groupNames: [], toolOn: () => false, version: 'test' }).map((s) => s.text).join(' ');
  assert.match(draft, /located 2 answers that show it along its range/);
  const back = Project.fromJSON(JSON.parse(JSON.stringify(project)));
  const cat = back.categories.byId(category.id);
  assert.equal(placementsOf(back.judgements, cat, back.categories.property(cat, property.id)).length, 2);
  assert.equal(dropPlacements(project.judgements, category, property), 2);
});
