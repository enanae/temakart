import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { TheoryBook } from '../src/core/theories.js';
import { purposeOf, preconceptionsHelp } from '../src/core/route.js';
import { extrasOf, productName } from '../src/core/report.js';
import { methodDraft } from '../src/core/methodDraft.js';

const facts = { answers: 3, students: 2, modelId: null, groupNames: [], toolOn: () => false, version: 'abc1234' };

function abductive() {
  const p = new Project();
  p.chooseMethod({ id: 'abd', kind: 'timmermans', called: 'categories', help: 'after', label: 'Abductive analysis' });
  return p;
}

test('a theory has a name and what it predicts; names are not repeated', () => {
  const book = new TheoryBook();
  const theory = book.add(' Communities of practice ', 'students learn a shared language by taking part');
  assert.equal(theory.name, 'Communities of practice');
  assert.throws(() => book.add('communities of practice'), /already have/);
  assert.throws(() => book.add('  '), /Name the theory/);
});

test('an answer can be surprising for several theories, and removing a theory takes its surprises', () => {
  const book = new TheoryBook();
  const a = book.add('Communities of practice');
  const b = book.add('Boundary objects');
  assert.equal(book.toggleSurprise('a1', a.id), true);
  book.toggleSurprise('a1', b.id);
  book.toggleSurprise('a2', b.id);
  assert.deepEqual(book.surprisedBy('a1').map((t) => t.name), ['Communities of practice', 'Boundary objects']);
  assert.deepEqual(book.surprisesFor(b.id), ['a1', 'a2']);
  assert.equal(book.toggleSurprise('a2', b.id), false);
  book.remove(a.id);
  assert.deepEqual(book.surprisedBy('a1').map((t) => t.name), ['Boundary objects']);
  assert.equal(book.surprisingAnswers, 1);
});

test('theories and surprises are kept with the project and written in the audit trail', () => {
  const p = abductive();
  const theory = p.addTheory('Boundary objects', 'groups work through shared things');
  p.toggleSurprise('a1', theory.id, 'Student 4');
  assert.equal(p.updateTheory(theory.id, { name: 'Boundary objects', predicts: 'groups work through shared things' }), null);
  p.updateTheory(theory.id, { name: 'Boundary objects (Star)', predicts: 'shared things, not shared words' });
  const again = Project.fromJSON(JSON.parse(JSON.stringify(p)));
  assert.equal(again.theories.byId(theory.id).name, 'Boundary objects (Star)');
  assert.ok(again.theories.isSurprising('a1', theory.id));
  const trail = again.history.entries.map((e) => e.text).join('\n');
  assert.match(trail, /Added a theory I bring: Boundary objects, which predicts/);
  assert.match(trail, /Marked an answer from Student 4 as surprising for Boundary objects/);
  assert.match(trail, /renamed “Boundary objects” to “Boundary objects \(Star\)”/);
});

test('a project from before theories opens with none', () => {
  const p = Project.fromJSON({ expectation: { text: 'x', at: 1 } });
  assert.equal(p.theories.size, 0);
});

test('preconceptions are bracketing only in phenomenography; abduction brings theories', () => {
  assert.match(purposeOf('preconceptions', { id: 'phen' }), /bracket/);
  assert.match(purposeOf('preconceptions', { id: 'abd' }), /theories you bring/);
  assert.match(purposeOf('preconceptions', { id: 'qca' }), /reflexive note/);
  assert.doesNotMatch(purposeOf('preconceptions', { id: 'qca' }), /bracket/i);
  assert.match(preconceptionsHelp('phen'), /Bracketing/);
  assert.doesNotMatch(preconceptionsHelp('gt'), /racketing/);
});

test('the abductive report lists surprises per theory, and the draft names the theories', () => {
  const p = abductive();
  assert.deepEqual(extrasOf(p), ['surprises', 'explanations', 'memos']);
  assert.match(productName(p), /^Surprises for each theory/); // design round 55: the result leads
  const theory = p.addTheory('Communities of practice', 'a shared language');
  p.toggleSurprise('a1', theory.id, 'Student 1');
  const text = methodDraft(p, facts).map((s) => s.text).join(' ');
  assert.match(text, /theories I brought .*Communities of practice\. I marked 1 answer as surprising/);
  assert.doesNotMatch(text, /starting point for new theorising/, "the draft never claims theorising it cannot see");
});

// Expert review A7: a surprise mark keeps a line on why the answer does
// not fit the theory; unmarking or removing the theory takes it away.
test('a surprise keeps why it does not fit, and loses it when unmarked', () => {
  const book = new TheoryBook();
  const t = book.add('Rational choice');
  book.toggleSurprise('a1', t.id);
  assert.equal(book.setWhy('a1', t.id, ' studies for joy, not pay '), true);
  assert.equal(book.whyOf('a1', t.id), 'studies for joy, not pay');
  assert.equal(TheoryBook.fromJSON(JSON.parse(JSON.stringify(book))).whyOf('a1', t.id), 'studies for joy, not pay');
  book.toggleSurprise('a1', t.id);
  assert.equal(book.whyOf('a1', t.id), '');
});
