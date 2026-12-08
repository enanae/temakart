// In vivo coding: the selected words become the code's name.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inVivoName, LONGEST_NAME } from '../src/core/inVivo.js';

test('the name is the selected words on one line', () => {
  assert.equal(inVivoName('  we were\n  thrown together '), 'we were thrown together');
});

test('quotation marks and punctuation at the edges go', () => {
  assert.equal(inVivoName('“thrown in at the deep end,”'), 'thrown in at the deep end');
  assert.equal(inVivoName('(a whole new language).'), 'a whole new language');
});

test('punctuation inside the words stays', () => {
  assert.equal(inVivoName('ups and downs, mostly ups'), 'ups and downs, mostly ups');
});

test('a long selection is cut at a word and marked', () => {
  const name = inVivoName('word '.repeat(30));
  assert.ok(name.length <= LONGEST_NAME + 1);
  assert.match(name, /word…$/);
});

test('nothing but punctuation gives no name', () => {
  assert.equal(inVivoName(' ... '), '');
});
