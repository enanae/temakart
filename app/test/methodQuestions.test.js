import { test } from 'node:test';
import assert from 'node:assert/strict';
import { QUESTIONS, suggestMethod } from '../src/core/methodQuestions.js';
import { methodById, kindOf } from '../src/core/methods.js';

const every = (id) => QUESTIONS.find((q) => q.id === id).answers.map((a) => a.id);

test('every set of answers names a known method, a different close one, and a reason', () => {
  for (const source of every('source')) {
    for (const end of every('end')) {
      for (const help of every('help')) {
        const result = suggestMethod({ source, end, help });
        const method = methodById(result.method);
        assert.ok(method, `${source}/${end}/${help}`);
        assert.ok(methodById(result.close));
        assert.notEqual(result.close, result.method);
        if (result.kind) assert.equal(kindOf(method, result.kind).id, result.kind);
        assert.match(result.why, /is built for that\.$/);
      }
    }
  }
});

test('every answer carries the field’s term', () => {
  for (const q of QUESTIONS) for (const a of q.answers) assert.ok(a.term.trim(), a.id);
});

test('reading alone before the computer helps gives reflexive thematic analysis', () => {
  assert.deepEqual(
    { ...suggestMethod({ source: 'inductive', end: 'themes', help: 'after' }), why: undefined },
    { method: 'ta', kind: 'reflexive', help: 'after', why: undefined, close: 'qca' },
  );
  assert.equal(suggestMethod({ source: 'inductive', end: 'themes', help: 'while' }).kind, 'codebook');
});

test('starting from words and ending in counts gives summative content analysis', () => {
  assert.equal(suggestMethod({ source: 'deductive', end: 'counts', help: 'words' }).method, 'sum');
  assert.equal(suggestMethod({ source: 'deductive', end: 'counts', help: 'after' }).method, 'quant');
});

test('the reason reads as a sentence', () => {
  assert.equal(
    suggestMethod({ source: 'inductive', end: 'ways', help: 'after' }).why,
    'Your codes come from reading the answers, and you want to end with the different ways people see something: phenomenography is built for that.',
  );
});
