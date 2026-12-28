import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { productName, quotesByCategory, studentsIn, extrasOf, quoteCandidates } from '../src/core/report.js';
import { methodDraft, coreqCovered, draftText } from '../src/core/methodDraft.js';

function project() {
  const p = new Project();
  p.chooseMethod({ id: 'qca', kind: 'eloKyngas', called: 'categories', help: 'while', label: 'Qualitative content analysis' });
  p.codeAnswer('a1', 'samarbeid');
  p.codeAnswer('a2', 'nytte');
  p.codeAnswer('a3', 'samarbeid');
  const category = p.categories.create('Working together');
  category.codes.push('samarbeid');
  p.chooseQuote({ answerId: 'a1', personId: 's1', from: 0, to: 5 }, { who: 'x', words: 1 });
  p.chooseQuote({ answerId: 'a2', personId: 's2', from: 0, to: 5 }, { who: 'x', words: 1 });
  return p;
}

const facts = (over = {}) => ({ answers: 3, students: 2, modelId: 'paraphrase-multilingual-MiniLM-L12-v2', groupNames: ['Fakultet'], toolOn: (id) => ['groupsHidden', 'wordLenses'].includes(id), version: 'abc1234', ...over });

test('the product is named after the method, and quotes sit under the category of their answer', () => {
  const p = project();
  assert.equal(productName(p), 'Categories with quotes');
  const { groups, loose } = quotesByCategory(p);
  assert.deepEqual(groups[0].quotes.map((q) => q.answerId), ['a1']);
  assert.deepEqual(loose.map((q) => q.answerId), ['a2']);
  const personOf = { a1: 's1', a2: 's2', a3: 's1' };
  assert.equal(studentsIn(p, groups[0].category, (id) => personOf[id]), 1);
});

test('a project without a method ends in its groups of codes with quotes', () => {
  const p = new Project();
  assert.equal(productName(p), 'Themes with quotes');
  assert.deepEqual(extrasOf(p), []);
  const phen = new Project();
  phen.chooseMethod({ id: 'phen', kind: 'marton', called: 'categories of description', help: 'after', label: 'Phenomenography' });
  assert.match(productName(phen), /^Outcome space/);
  assert.deepEqual(extrasOf(phen), ['separates']);
});

test('the method choices draft says what was done, in plain sentences, and names the COREQ items', () => {
  const p = project();
  p.notePreconceptions('I expect cooperation to matter most.');
  const sentences = methodDraft(p, facts());
  const text = draftText(sentences);
  assert.match(text, /The analysis follows qualitative content analysis as described by Elo and Kyngäs \(2008\), an inductive approach\./);
  assert.ok(!/Open coding, creating categories, abstraction/.test(text), 'design round 33: no textbook steps the trail does not hold');
  assert.match(text, /3 free-text answers from 2 students/);
  assert.match(text, /embedding model paraphrase-multilingual-MiniLM-L12-v2/);
  assert.match(text, /fakultet was hidden while coding \(blind coding\)/);
  assert.match(text, /One coder did all the coding/);
  assert.match(text, /2 quotes were chosen/);
  assert.match(text, /version abc1234/);
  assert.ok(!text.includes('samarbeid') && !text.includes('cooperation'), 'no code names or own text');
  assert.deepEqual(coreqCovered(sentences).map((c) => c.n), [9, 10, 24, 25, 26, 27, 29]);
});

test('without the computer reading, the draft names no model', () => {
  const text = draftText(methodDraft(project(), facts({ modelId: null, groupNames: [] })));
  assert.ok(!/embedding model/.test(text));
  assert.ok(!/blind coding/.test(text));
});

test('the edited draft is kept with the project', () => {
  const p = project();
  p.report.draft = 'My own words.';
  assert.equal(new Project(JSON.parse(JSON.stringify(p.toJSON()))).report.draft, 'My own words.');
});

test('quotes to choose from in the report: coded answers and segments of the category, not yet quoted (design round 28)', () => {
  const p = project();
  const texts = { a1: 'Hello world', a2: 'Other text', a3: 'We worked well together' };
  p.codes.addToSegment('a2', 6, 10, 'samarbeid');
  const category = p.categories.ordered()[0];
  const { passages, more } = quoteCandidates(p, category, (id) => texts[id]);
  assert.deepEqual(passages, [
    { answerId: 'a1', from: 0, to: 11 },
    { answerId: 'a2', from: 6, to: 10 },
    { answerId: 'a3', from: 0, to: 23 },
  ]);
  assert.equal(more, 0);
  p.chooseQuote({ answerId: 'a3', personId: 's1', from: 0, to: 23 }, { who: 'x', words: 4 });
  assert.deepEqual(quoteCandidates(p, category, (id) => texts[id], { most: 1 }), { passages: [{ answerId: 'a1', from: 0, to: 11 }], more: 1 });
});

// Backlog 6.9: the reporting checklist sits in the draft itself: what only
// the researcher can say is asked for in [brackets], the missing COREQ
// items are named, and the brackets can be found one by one.
test('the draft asks in brackets for what only the researcher knows, and names the COREQ items still missing', async () => {
  const { checklistOf, placesToWrite } = await import('../src/core/methodDraft.js');
  const p = project();
  const sentences = methodDraft(p, facts());
  const text = draftText(sentences);
  assert.match(text, /\[Say who analysed the answers, their training and experience, and their relationship to the participants \(COREQ domain 1, research team and reflexivity\)\.\]/);
  assert.match(text, /\[Say whether participants were asked to comment on the transcripts or the findings, and why or why not \(COREQ items 23 and 28\)\.\]/);
  const list = checklistOf(p, sentences);
  assert.deepEqual(list.missing.map((c) => c.n).filter((n) => [1, 28].includes(n)), [1, 28]);
  const places = placesToWrite(text);
  assert.ok(places.length >= 2);
  assert.ok(places.every(({ from, to }) => text[from] === '[' && text[to - 1] === ']'));
  assert.deepEqual(placesToWrite('No brackets left.'), []);
});
