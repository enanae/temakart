// Design round 44, option A: a grounded theory category has a definition
// and properties, each with its dimension as a range; the saturation table
// says when a category last gained a property.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CategoryBook } from '../src/core/categories.js';
import { propertiesLabel } from '../src/core/methods.js';
import { Project } from '../src/core/project.js';
import { categoryRows, CHANGE } from '../src/core/saturation.js';
import { codebookSheets } from '../src/core/reportTables.js';
import { projectTexts } from '../src/core/deidentify.js';

test('only interpretive grounded theory has properties, in each kind’s words', () => {
  assert.equal(propertiesLabel({ id: 'gt', kind: 'straussian' }), 'Properties and dimensions');
  assert.equal(propertiesLabel({ id: 'gt', kind: 'constructivist' }), 'Properties');
  assert.equal(propertiesLabel({ id: 'gt', kind: 'classic' }), 'Properties');
  assert.equal(propertiesLabel({ id: 'gt', kind: 'computational' }), null);
  assert.equal(propertiesLabel({ id: 'qca', kind: 'eloKyngas' }), null);
  assert.equal(propertiesLabel(null), null);
});

test('properties are named once per category, keep their range, and survive saving', () => {
  const book = new CategoryBook();
  const growth = book.create('Growing as a person');
  const pace = book.addProperty(growth, ' Pace ', 5000);
  assert.deepEqual([pace.name, pace.from, pace.to, pace.at], ['Pace', '', '', 5000]);
  assert.throws(() => book.addProperty(growth, 'pace', 6000), /already has a property called/);
  assert.throws(() => book.addProperty(growth, '  ', 6000), /Type a name/);
  book.setProperty(growth, pace, 'from', 'sudden');
  book.setProperty(growth, pace, 'to', 'gradual');
  assert.throws(() => book.setProperty(growth, pace, 'name', ''), /needs a name/);
  book.addProperty(growth, 'Who notices', 7000);
  assert.equal(book.propertiesLine(growth), 'Pace: from sudden to gradual; Who notices');
  const again = CategoryBook.fromJSON(JSON.parse(JSON.stringify(book)));
  assert.equal(again.propertiesLine(again.byId(growth.id)), 'Pace: from sudden to gradual; Who notices');
  again.removeProperty(again.byId(growth.id), again.propertiesOf(again.byId(growth.id))[0]);
  assert.equal(again.propertiesLine(again.byId(growth.id)), 'Who notices');
  assert.equal(book.propertiesOf(growth).length, 2, 'the copy is its own');
  assert.deepEqual(book.propertiesOf(book.create('Empty')), []);
});

test('the saturation row places each new property on the curve axis', () => {
  const project = new Project();
  for (let i = 0; i < 20; i++) project.codeAnswer(`a${i}`, `c${i % 2}`, 1000 + i * 60000);
  const cat = project.categories.create('Growing as a person');
  project.categories.move('c0', cat.id);
  project.categories.addProperty(cat, 'Pace', 1000 + 12 * 60000 + 1); // just after answer 13
  const [row] = categoryRows(project).rows;
  assert.equal(row.properties, 1);
  assert.deepEqual([row.lastProperty.property, row.lastProperty.place], ['Pace', 13]);
  assert.ok(row.changes.some((c) => c.kind === CHANGE.PROPERTY));
});

test('exports and the de-identification check read the properties', () => {
  const project = new Project();
  project.codeAnswer('a1', 'own growth', 1000);
  const cat = project.categories.create('Growing as a person');
  project.categories.move('own growth', cat.id);
  project.categories.setDifference(cat, 'Change in who they are');
  const p = project.categories.addProperty(cat, 'Who notices', 2000);
  project.categories.setProperty(cat, p, 'from', 'only Kari');
  const { sheets } = codebookSheets(project, { answersById: new Map(), shownAnswer: () => '' });
  const sheet = sheets.find((s) => s.name === 'Categories');
  assert.deepEqual(sheet.rows[0], ['Category', 'Grouped under', 'Definition', 'Properties and dimensions', 'Codes']);
  assert.equal(sheet.rows[1][3], 'Who notices: from only Kari to …');
  const texts = projectTexts(project, []);
  assert.ok(texts.some((t) => t.text === 'only Kari' && t.where === 'range of a property'));
});

test('Mark saturated waits until the evidence could support it', async () => {
  const { notReadyToJudge, STEADY, EARLY } = await import('../src/core/saturation.js');
  const row = (place, properties = 1) => ({ properties, changes: [{ place }], lastNew: { place }, lastCard: null, lastProperty: null });
  assert.deepEqual(notReadyToJudge(row(124), 124), { why: 'changing', since: 0 });
  assert.deepEqual(notReadyToJudge(row(100), 100 + STEADY - 1), { why: 'changing', since: STEADY - 1 });
  assert.equal(notReadyToJudge(row(100), 100 + STEADY), null);
  assert.deepEqual(notReadyToJudge(row(10, 0), 200, { needsProperty: true }), { why: 'noProperty' });
  assert.equal(notReadyToJudge(row(10, 0), 200), null, 'no property needed outside grounded theory');
  assert.equal(notReadyToJudge({ properties: 1, changes: [] }, 200), null, 'no timed change: the person judges');
  // Backlog 6.3: 20 steady answers after only 24 coded is not enough read
  assert.deepEqual(notReadyToJudge(row(4), 24), { why: 'early', answers: 24 });
  assert.deepEqual(notReadyToJudge({ properties: 1, changes: [] }, EARLY - 1), { why: 'early', answers: EARLY - 1 });
  assert.equal(notReadyToJudge(row(EARLY - STEADY), EARLY), null);
});
