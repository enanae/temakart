// Design round 62 (round 16 cause 5): a method's rules are choices between
// pictures with the method's own choice marked, a choice the method rules
// out is not offered, and machine-assisted coding is found where coding
// all answers happens.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { rulesFor } from '../src/core/kindRules.js';
import { methodPanelHtml } from '../src/ui/methodPanel.js';

const make = (id, kind) => {
  const project = new Project();
  project.chooseMethod({ id, kind, called: 'categories', help: 'after', label: id });
  return project;
};

test('quantitative: a code never sits in two variables, and an old change is ignored', () => {
  const project = make('quant', 'krippendorff');
  assert.equal(project.setRule('parents', 'many'), false);
  project.ruleChanges = { parents: 'many' };
  assert.equal(rulesFor(project).parents, 'one');
  const html = methodPanelHtml(project, false);
  assert.doesNotMatch(html, /data-rule="parents"/);
  assert.match(html, /In one variable: one value per answer \([^)]*Krippendorff 2019/);
});

test('reflexive TA: the choice is offered, the method’s own choice tagged', () => {
  const project = make('ta', 'reflexive');
  const html = methodPanelHtml(project, false);
  assert.match(html, /data-rule="parents" data-value="many"[^>]*><svg[^]*?In several \w+<\/span><span class="ownTag" title="Recommended by Braun and Clarke[^"]*">recommended/);
  assert.equal(project.setRule('parents', 'one'), true);
  assert.match(methodPanelHtml(project, false), /You changed this from your method’s choice/);
});

test('depth: the method’s own depth is always a choice, and going back to it removes the change', () => {
  const project = make('quant', 'krippendorff');
  const html = methodPanelHtml(project, false);
  assert.match(html, /data-rule="levels" data-value="2"[^>]*>[^]*?2 levels<\/span><span class="ownTag"/);
  assert.equal(project.setRule('levels', 5), true);
  assert.equal(rulesFor(project).levels, 5);
  assert.equal(project.setRule('levels', 2), true);
  assert.deepEqual(project.ruleChanges, {});
});

test('phenomenography (no tree): no depth to choose', () => {
  const html = methodPanelHtml(make('phen', 'marton'), false);
  assert.doesNotMatch(html, /data-rule="levels"/);
});

test('first sample is a choice between all answers and a first sample', () => {
  const html = methodPanelHtml(make('qca', 'eloKyngas'), false);
  assert.match(html, /data-rule="sample" data-value="all"/);
  assert.match(html, /data-rule="sample" data-value="first"/);
});

// Round 16 (deferred item): summative search terms travel in the codebook
// and coding files, and a second coder's app takes them in.
import { codebookFileSheets, readSearchTerms } from '../src/core/codebookFile.js';
import { codingFileSheets } from '../src/core/coders.js';

test('search terms go out in the codebook and coding files, and come back in', () => {
  const project = make('sum', 'hsiehShannon');
  project.studyWord('samarbeid');
  project.studyWord('team');
  project.nameTerm('team', 'Cooperation');
  project.nameTerm('samarbeid', 'Cooperation');
  const book = codebookFileSheets(project, { fingerprint: 'f', answers: [] });
  const sheet = book.find((s) => s.name === 'Search terms');
  assert.deepEqual(sheet.rows, [['Search term', 'Word', 'Form of'], ['Cooperation', 'samarbeid', ''], ['Cooperation', 'team', '']]);
  const coding = codingFileSheets(project, { fingerprints: { byAnswer: {}, file: 'f' } });
  assert.ok(coding.some((s) => s.name === 'Search terms'));
  // As read back from a file: rows keyed by column names.
  const read = readSearchTerms([{ name: 'Search terms', columns: ['Search term', 'Word', 'Form of'], rows: sheet.rows.slice(1).map(([t, w, f]) => ({ 'Search term': t, Word: w, 'Form of': f })) }]);
  const partner = make('sum', 'hsiehShannon');
  assert.equal(partner.bringInSearchTerms(read, 'book.xlsx'), 2);
  assert.deepEqual(partner.studiedWords, ['samarbeid', 'team']);
  assert.equal(partner.termName('team'), 'Cooperation');
  assert.equal(partner.bringInSearchTerms(read, 'book.xlsx'), 0);
});

// Backlog 6.7: the words added to a term travel with it, so the file is a
// term list (dictionary file) to reuse with the next cohort.
test('a search term’s added words go out on rows of their own and come back as its words', () => {
  const project = make('sum', 'hsiehShannon');
  project.studyWord('samarbeid');
  project.addWordForm('samarbeid', 'samarbeidet');
  project.addWordForm('samarbeid', 'team');
  project.nameTerm('samarbeid', 'Cooperation');
  const sheet = codebookFileSheets(project, { fingerprint: 'f', answers: [] }).find((s) => s.name === 'Search terms');
  assert.deepEqual(sheet.rows.slice(1), [['Cooperation', 'samarbeid', ''], ['Cooperation', 'samarbeidet', 'samarbeid'], ['Cooperation', 'team', 'samarbeid']]);
  const cols = sheet.rows[0];
  const read = readSearchTerms([{ name: 'Search terms', columns: cols, rows: sheet.rows.slice(1).map((r) => Object.fromEntries(cols.map((c, i) => [c, r[i]]))) }]);
  const next = make('sum', 'hsiehShannon');
  assert.equal(next.bringInSearchTerms(read, 'terms.xlsx'), 3);
  assert.deepEqual(next.studiedWords, ['samarbeid']);
  assert.deepEqual(next.formsOf('samarbeid'), ['samarbeidet', 'team']);
  assert.equal(next.termName('samarbeid'), 'Cooperation');
  assert.equal(next.bringInSearchTerms(read, 'terms.xlsx'), 0);
  // A sheet made by hand, without Form of: each word is a search word.
  const byHand = readSearchTerms([{ name: 'Search terms', columns: ['Search term', 'Word'], rows: [{ 'Search term': 'Jargon', Word: 'fagspråk' }, { 'Search term': 'Jargon', Word: 'sjargong' }] }]);
  const other = make('sum', 'hsiehShannon');
  assert.equal(other.bringInSearchTerms(byHand, 'mine.xlsx'), 2);
  assert.deepEqual(other.studiedWords, ['fagspråk', 'sjargong']);
});

test('a term list of one sheet with a Word column, such as a .csv made by hand, is read', () => {
  const read = readSearchTerms([{ name: 'Sheet1', columns: ['Search term', 'Word'], rows: [{ 'Search term': 'Jargon', Word: 'fagspråk' }] }]);
  assert.deepEqual(read, [{ term: 'Jargon', word: 'fagspråk', formOf: '' }]);
  assert.deepEqual(readSearchTerms([{ name: 'Codebook', columns: ['Code', 'Definition'], rows: [{ Code: 'x', Definition: 'y' }] }]), []);
});
