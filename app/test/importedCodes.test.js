// 9 Dec 2026 (Ane): in Nelson's computational route, codes imported from the
// data file were listed in Pattern confirmation beside the patterns, and
// counted as Pattern refinement work. Imported codes are earlier coding:
// the route keeps them apart, and the methods draft says where they came from.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { methodDraft } from '../src/core/methodDraft.js';
import { keepsImportedApart } from '../src/core/patterns.js';

const facts = { answers: 100, students: 20, groupNames: [], toolOn: () => false, version: 'test' };
const draft = (p) => methodDraft(p, facts).map((s) => s.text).join(' ');

function withImported(id, kind) {
  const p = new Project();
  p.chooseMethod({ id, kind, called: 'categories', help: 'after', label: id });
  // A codes column codes the whole student: both answers.
  for (const answerId of ['a1', 'a2']) p.codes.add(answerId, 'teamwork');
  p.noteBroughtIn(['a1', 'a2'], ['teamwork']);
  return p;
}

test('only Nelson’s route keeps imported codes apart', () => {
  assert.equal(keepsImportedApart({ id: 'gt', kind: 'computational' }), true);
  assert.equal(keepsImportedApart({ id: 'gt', kind: 'constructivist' }), false);
  assert.equal(keepsImportedApart({ id: 'qca', kind: 'eloKyngas' }), false);
  assert.equal(keepsImportedApart(null), false);
});

test('codes applied in the app are told apart from imported ones', () => {
  const p = withImported('gt', 'computational');
  assert.deepEqual(p.ownCodesOf('a1'), []);
  assert.equal(p.ownCodedCount(), 0);
  assert.equal(p.ownCodeCount(), 0);
  p.codeAnswer('a1', 'shared goal');
  p.codeAnswer('a3', 'Teamwork');
  assert.deepEqual(p.ownCodesOf('a1'), ['shared goal']);
  // The same code applied in the app on another answer is the person's own
  // (it keeps the project's spelling).
  assert.deepEqual(p.ownCodesOf('a3'), ['teamwork']);
  assert.equal(p.ownCodedCount(), 2);
  assert.equal(p.ownCodeCount(), 2);
});

test('without imported codes every coded answer counts', () => {
  const p = new Project();
  p.codeAnswer('a1', 'trust');
  assert.equal(p.ownCodedCount(), 1);
});

test('the methods draft says imported codes came from the data file, and in Nelson’s route that they confirmed nothing', () => {
  const nelson = withImported('gt', 'computational');
  nelson.codeAnswer('a3', 'shared goal');
  const text = draft(nelson);
  assert.match(text, /1 code was imported from the data file, from earlier coding\. They were not used to refine or confirm the patterns\./);
  assert.match(text, /The other codes were derived from the data while reading/);
  const qca = withImported('qca', 'eloKyngas');
  const plain = draft(qca);
  assert.match(plain, /1 code was imported from the data file, from earlier coding\./);
  assert.doesNotMatch(plain, /refine or confirm/);
  // Only imported codes: never "derived from the data while reading".
  assert.doesNotMatch(plain, /derived from the data while reading/);
});
