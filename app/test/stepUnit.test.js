// Epic K: the step as the unit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { groupWords, codingWords } from '../src/core/methods.js';
import { purposeOf } from '../src/core/route.js';

test('a code from theory goes into the codebook before any answer has it', () => {
  const project = new Project();
  assert.equal(project.defineCode(' interdisciplinarity '), 'interdisciplinarity');
  assert.ok(project.findCode('Interdisciplinarity'));
  assert.throws(() => project.defineCode('INTERDISCIPLINARITY'), /already a code/);
  assert.throws(() => project.defineCode('  '), /Type a code/);
});

test('shared screens speak the method’s word for a group of codes', () => {
  assert.equal(groupWords({ called: 'themes' }).one, 'theme');
  assert.equal(groupWords({ called: 'categories of description' }).Many, 'Categories of description');
  assert.equal(groupWords({ called: 'codes' }).many, 'categories');
  assert.equal(purposeOf('categories', { id: 'ta', called: 'themes' }), 'Put codes that share a meaning together in a theme, and name each theme. Codes can move as your understanding changes.');
  // Round 6 (T3): no step's purpose only repeats its name.
  assert.notEqual(purposeOf('categories', { id: 'gt', called: 'categories' }).toLowerCase(), 'group codes into categories.');
});

test('deductive methods code with the codebook, not openly', () => {
  assert.match(codingWords({ id: 'dca' }).hint, /codebook/);
  assert.match(codingWords({ id: 'qca' }).hint, /own words/);
  assert.match(purposeOf('readCode', { id: 'dca', called: 'categories' }), /codebook/);
});
