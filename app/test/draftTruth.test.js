// Method review (8 Dec 2026): the methods section draft says only what the
// project's own records show, per kind. Seven of twelve method reviewers
// found sentences that state what a method assumes instead: a directed
// analysis whose theory codes were typed into the codebook was described
// as "derived from the data while reading" (directed D1, hybrid H1/H3,
// reflexive RTA-03, abductive A1/A8, QCA Q9, phenomenography P11,
// summative S2).
import test from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { methodDraft } from '../src/core/methodDraft.js';

const facts = { answers: 100, students: 20, groupNames: [], toolOn: () => false, version: 'test' };
const draft = (p) => methodDraft(p, facts).map((s) => s.text).join(' ');
const project = (id, kind, called = 'categories') => {
  const p = new Project();
  p.chooseMethod({ id, kind, called, help: 'after', label: id });
  return p;
};

test('codes written in the codebook are never called derived from the data', () => {
  const p = project('dca', 'hsiehShannon');
  p.defineCode('Peer learning');
  p.defineCode('Time pressure');
  p.codes.add('a1', 'Peer learning');
  p.codes.add('a2', 'Workload');
  const text = draft(p);
  assert.doesNotMatch(text, /derived from the data while reading/);
  assert.match(text, /2 codes were written in the codebook before they were applied; 1 code was added from the data while coding/);
});

test('codes made while reading are still said to come from the data', () => {
  const p = project('qca', 'eloKyngas');
  p.codes.add('a1', 'Peer learning');
  assert.match(draft(p), /derived from the data while reading/);
});

test('the approach term is the kind’s own, and absent where the sources leave it open', () => {
  assert.match(draft(project('ta', 'reliability', 'themes')), /a deductive approach/);
  assert.match(draft(project('ta', 'codebook', 'themes')), /a combined approach/);
  assert.doesNotMatch(draft(project('ta', 'reflexive', 'themes')), /inductive approach/);
  assert.doesNotMatch(draft(project('abd', 'timmermans')), /combined approach/);
});

test('categories are said to have descriptions only when they do', () => {
  const p = project('qca', 'eloKyngas');
  p.codes.add('a1', 'Peer learning');
  const c = p.categories.create('Learning together');
  assert.doesNotMatch(draft(p), /written description/);
  p.categories.setDifference(c, 'Learning that happens between students.');
  assert.match(draft(p), /each with a written description/);
});

test('grounded theory on a fixed file says what theoretical sampling could be', () => {
  assert.match(draft(project('gt', 'constructivist')), /fixed set of answers, so theoretical sampling meant choosing which answers to read next/);
  assert.doesNotMatch(draft(project('gt', 'computational')), /theoretical sampling meant/);
});

test('summative analysis names its search terms in the draft, with a place to justify them', () => {
  const p = project('sum', 'hsiehShannon', 'codes');
  p.studiedWords = ['samarbeid', 'fag'];
  assert.match(draft(p), /I followed 2 search terms; .*\[List the search terms, where each came from/);
});
