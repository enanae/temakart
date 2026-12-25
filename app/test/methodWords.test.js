// Plan 6, week 5: every method's screens say its own nouns. Mayring (2014)
// forms categories and groups them into main categories; he has no codes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { codeNoun, codebookName, exampleName, groupWords, inMethodWords, levelName, wordsFor } from '../src/core/methodWords.js';
import { Project } from '../src/core/project.js';
import { lastSession } from '../src/core/overview.js';

const MAYRING = { id: 'qca', kind: 'mayringInductive', called: 'main categories' };
const REFLEXIVE = { id: 'ta', kind: 'reflexive', called: 'themes' };

test('Mayring: a code is a category, and a category a main category', () => {
  assert.equal(inMethodWords('Codes in no category yet', MAYRING), 'Categories in no main category yet');
  assert.equal(inMethodWords('Merge with another code', MAYRING), 'Merge with another category');
  assert.equal(inMethodWords('Main categories', MAYRING), 'Main categories');
  assert.deepEqual(codeNoun(MAYRING), ['category', 'categories']);
  assert.equal(groupWords(MAYRING).One, 'Main category');
  assert.equal(levelName(MAYRING, 2, 0), 'main category');
});

test('coding as a verb and course codes keep their word', () => {
  for (const text of ['A second coder codes the same answers', 'Code the sample again', 'lists of course codes', 'Codebook', 'I coded 12 answers']) assert.equal(inMethodWords(text, MAYRING), text);
});

test('other methods keep codes, and say their own word for a group', () => {
  assert.equal(inMethodWords('Codes in no category yet', REFLEXIVE), 'Codes in no theme yet');
  assert.equal(wordsFor(null)`${3} codes in a category`, '3 codes in a category');
});

test('names the person wrote, and attributes nobody reads, are never changed', () => {
  const name = 'codes in a category';
  assert.equal(wordsFor(MAYRING)`<b class="codes" data-code="a code" aria-label="Codes in ${name}">Every code: ${name}</b>`,
    `<b class="codes" data-code="a code" aria-label="Categories in ${name}">Every category: ${name}</b>`);
});

test('a project saved before the change takes Mayring’s words, and coming back still counts what was made', () => {
  const project = new Project({ method: { id: 'qca', kind: 'mayringInductive', called: 'categories' } });
  assert.equal(project.method.called, 'main categories');
  project.history.add('Made the code “old name”');
  project.history.add(project.words`Made the code “${'new name'}”`);
  assert.equal(project.history.entries[1].text, 'Made the category “new name”');
  assert.deepEqual(lastSession(project.history.entries, {}, { noun: project.codeNoun[0] }).codesMade, ['old name', 'new name']);
});

test('a step renamed in one method keeps its mark there, and its old name elsewhere', () => {
  const saved = { visitedSteps: ['Familiarisation'], workedSteps: ['Familiarisation'] };
  const of = (id, kind) => [...new Project({ ...saved, method: { id, kind, called: 'categories' } }).workedSteps];
  assert.deepEqual(of('qca', 'eloKyngas'), ['Making sense of the data']);
  assert.deepEqual(of('qca', 'graneheim'), ['Reading for a sense of the whole']);
  assert.deepEqual(of('ta', 'reflexive'), ['Familiarisation']);
});

// Phrasing check, 25 Dec: his step is called Coding guideline, but the card
// on the coding screen, the audit trail and the methods section said codebook.
test('Mayring’s deductive analysis says coding guideline and anchor example, other methods codebook and example', () => {
  const mayring = { id: 'dca', kind: 'mayringDeductive' };
  const directed = { id: 'dca', kind: 'hsiehShannon' };
  assert.deepEqual([codebookName(mayring), exampleName(mayring)], ['coding guideline', 'anchor example']);
  assert.deepEqual([codebookName(directed), exampleName(directed)], ['codebook', 'example']);
  const project = new Project();
  project.chooseMethod({ ...mayring, called: 'main categories', help: 'after', label: 'Mayring' });
  project.defineCode('time');
  assert.equal(project.history.entries.at(-1).text, 'Made the category “time” in the coding guideline');
});
