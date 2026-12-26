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

test('reflexive analysis: the draft says themes are defined only when their definitions are written', () => {
  const p = project('ta', 'reflexive', 'themes');
  const theme = p.categories.create('Language');
  p.categories.setDifference(theme, 'No shared words');
  assert.doesNotMatch(draft(p), /written/, 'a central idea is not a definition');
  p.categories.setDefinition(theme, 'About terms and jargon.');
  assert.match(draft(p), /each with a written definition/);
});

test('hybrid analysis: what the person wrote is called a central idea', () => {
  const p = project('hyb', undefined, 'themes');
  p.categories.setDifference(p.categories.create('Language'), 'No shared words');
  assert.match(draft(p), /each with a written central idea/);
});

test('grounded theory on a fixed file says what theoretical sampling could be', () => {
  assert.match(draft(project('gt', 'constructivist')), /fixed set of answers, so theoretical sampling meant choosing which answers to read next/);
  assert.doesNotMatch(draft(project('gt', 'computational')), /theoretical sampling meant/);
});

test('summative analysis names its search terms in the draft, with a place to justify them', () => {
  const p = project('sum', 'hsiehShannon', 'codes');
  p.studiedWords = ['samarbeid', 'fag'];
  assert.match(draft(p), /I followed 2 search terms; they each counted every form of its word, as Norsk ordbank lists them \(lemmatisation\)\. .*\[Say where each search term came from\.\]/);
  // Design round 63: the forms added and the forms kept apart, as done.
  p.addWordForm('samarbeid', 'samarbeide');
  p.separateForm('fagene', 'fag');
  assert.match(draft(p), /\(lemmatisation\); I added 1 word or form of my own, and counted 1 form on its own that the dictionary joins\./);
  p.setCountWordsAs('forms');
  assert.match(draft(p), /they each counted its word as written; I added/);
});

test('quantitative content analysis: the draft says what was planned and what was not (quant Q3, Q4)', () => {
  const p = project('quant', 'krippendorff');
  p.addHypothesis({ measure: 'Usefulness', measureName: 'Usefulness', by: ['Faculty'] });
  p.addHypothesis({ measure: 'Workload', measureName: 'Workload', by: ['Faculty'] }, { afterCoding: true });
  p.testExploratory({ measure: 'Time', by: ['Faculty'] }, '“Time” differs by Faculty');
  const text = draft(p);
  assert.match(text, /I wrote 2 hypotheses, each tested once \(planned tests; p-values Holm-adjusted for the 2 planned tests, Holm 1979\); H2 was written after coding all answers had begun: H1, “Usefulness” differs by Faculty; H2, “Workload” differs by Faculty\./);
  assert.match(text, /1 further test was exploratory/);
  const only = project('quant', 'krippendorff');
  only.setDescribeOnly(true);
  assert.match(draft(only), /I chose to describe the counts only \(.+\), with no hypotheses and no planned tests\./);
  assert.doesNotMatch(draft(project('quant', 'krippendorff')), /hypothes|describe the counts only/);
});

test('week 5: the draft says what was not done, in brackets, instead of implying it', () => {
  const q = project('quant', 'krippendorff', 'codes');
  q.codes.add('a1', 'Teamwork');
  assert.match(draft(q), /One coder did all the coding\. \[No intercoder reliability test was run/);
  q.history.add('Added “Workload” to the codebook while coding all answers, after the reliability test');
  assert.match(draft(q), /1 code was added to the codebook while coding all answers, after the pilot test/);
  q.finalCoders.tested = { at: Date.now() + 1, book: {} };
  assert.doesNotMatch(draft(q), /was added to the codebook/, 'the final test covered it');
  const m = project('qca', 'mayringInductive');
  m.codes.add('a1', 'Teamwork');
  assert.match(draft(m), /\[No selection criterion was written before forming categories/);
  m.selection = { criterion: 'experiences of working across fields', abstraction: '' };
  assert.doesNotMatch(draft(m), /No selection criterion was written/);
});

test('codes drafted from the data are not called a deductive approach', () => {
  const text = draft(project('quant', 'emergent'));
  assert.match(text, /with emergent coding/);
  assert.doesNotMatch(text, /deductive approach/);
  const p = project('quant', 'krippendorff');
  assert.match(draft(p), /deductive approach/);
  p.codes.add('a1', 'Peer learning');
  assert.doesNotMatch(draft(p), /deductive approach/, 'made while reading, though the method starts from a codebook');
});
