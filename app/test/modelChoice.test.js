import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { MODELS, chooseModel, forgetModelChoice, modelFor } from '../src/embed/modelChoice.js';
import { hasCoresToSpare } from '../src/embed/threads.js';
import { isNorwegian } from '../src/core/norwegian.js';

const NORWEGIAN = ['Det var fint å jobbe med noen fra andre fag.', 'Eg lærte mykje av å høyre på dei andre.'];
const ENGLISH = ['It was good to work with people from other fields.'];
const MULTILINGUAL = MODELS.find((m) => m.id === 'full').modelId;
const idFor = (texts, options = {}) => modelFor(texts, { memory: 8, isFast: true, ...options }).id;

afterEach(forgetModelChoice);

test('short Norwegian answers are read with the Norwegian model', () => {
  assert.equal(idFor(NORWEGIAN), 'nb');
  assert.equal(idFor(NORWEGIAN, { memory: null }), 'nb', 'a browser that does not say its memory');
});

test('the full model reads everything else', () => {
  assert.equal(idFor(ENGLISH), 'full', 'another language');
  assert.equal(idFor(NORWEGIAN, { memory: 4 }), 'full', 'too little memory');
  assert.equal(idFor(NORWEGIAN, { isFast: false }), 'full', 'a weak laptop');
  assert.equal(idFor(Array(2000).fill(NORWEGIAN).flat()), 'full', 'a long file would take minutes more');
});

test('a project keeps the model it was read with, and the choice of the person comes first', () => {
  assert.equal(idFor(NORWEGIAN, { readWith: MULTILINGUAL }), 'full');
  assert.equal(idFor(NORWEGIAN, { readWith: 'a model no longer offered' }), 'nb');
  chooseModel('latin');
  assert.equal(idFor(NORWEGIAN, { readWith: MULTILINGUAL }), 'latin');
});

test('Norwegian is told from its neighbours by small words', () => {
  assert.ok(isNorwegian(NORWEGIAN));
  assert.ok(!isNorwegian(['Det var godt at arbejde sammen med nogen fra andre fag, og jeg lærte meget af det.']), 'Danish');
  assert.ok(!isNorwegian(['Det var bra att arbeta med någon från andra ämnen och jag lärde mig mycket.']), 'Swedish');
  assert.ok(!isNorwegian(ENGLISH));
  assert.ok(!isNorwegian([]));
});

test('a weak laptop has no cores to spare', () => {
  const computer = (hardwareConcurrency, crossOriginIsolated = true) => ({ crossOriginIsolated, navigator: { hardwareConcurrency } });
  assert.ok(hasCoresToSpare(computer(8)));
  assert.ok(!hasCoresToSpare(computer(4)));
  assert.ok(!hasCoresToSpare(computer(8, false)), 'the model gets one core on a page that is not isolated');
});
