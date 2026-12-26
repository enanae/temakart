// Design round 53 (8 Dec 2026): the analysis of each theme or category,
// written in the report step with quotes placed in it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { analysisOf, hasAnalysis, setText, placeQuote, unplaceQuote, addParagraph, placedQuotes, wordCount } from '../src/core/analysis.js';
import { quoteRows, findingsBlocks, findingsText, findingsFileTexts, LACKS } from '../src/core/reportFiles.js';
import { analysisCount } from '../src/core/report.js';
import { projectTexts } from '../src/core/deidentify.js';
import { writingWords } from '../src/core/methods.js';
import { buildParagraphUnits } from '../src/core/units.js';
import { answersFromUnits, blindNumbers } from '../src/core/answers.js';
import { Project } from '../src/core/project.js';
import { CategoryBook } from '../src/core/categories.js';

const raw = [
  { answerId: 'a1', personId: 's1', question: 'q', background: { Fakultet: 'HF' }, text: 'Vi manglet et felles vokabular.' },
  { answerId: 'a2', personId: 's2', question: 'q', background: { Fakultet: 'MN' }, text: 'Kari forklarte begrepene hver gang.' },
];
const units = buildParagraphUnits(raw);
const answers = answersFromUnits(units);
const context = { answersById: new Map(answers.map((a) => [a.id, a])), numbers: blindNumbers(answers.map((a) => a.personId)), groupNames: ['Fakultet'] };

function project() {
  const p = new Project();
  p.chooseMethod({ id: 'ta', kind: 'reflexive', called: 'themes', help: 'after', label: 'Thematic analysis' });
  p.codeAnswer('a1', 'shared words');
  p.codeAnswer('a2', 'shared words');
  const theme = p.categories.create('Shared words take time');
  theme.codes.push('shared words');
  return { p, theme };
}

test('an analysis always has a place to write: text, quote, text', () => {
  const c = { analysis: [] };
  assert.deepEqual(analysisOf(c), [{ text: '' }]);
  assert.equal(hasAnalysis(c), false);
  setText(c, 0, 'Students describe the first weeks. They agreed on words.');
  const after = placeQuote(c, 'q1', 0, 'Students describe the first weeks.'.length);
  assert.equal(after, 2);
  assert.deepEqual(analysisOf(c), [{ text: 'Students describe the first weeks.' }, { quote: 'q1' }, { text: 'They agreed on words.' }]);
  placeQuote(c, 'q2');
  assert.deepEqual(placedQuotes(c), ['q1', 'q2']);
  assert.equal(analysisOf(c).at(-1).text, '', 'a quote at the end is followed by an empty paragraph');
  assert.equal(placeQuote(c, 'q1', 0, 0), 2, 'a quote already in the text stays where it is');
  assert.ok(unplaceQuote(c, 'q1'));
  assert.deepEqual(analysisOf(c)[0], { text: 'Students describe the first weeks.\n\nThey agreed on words.' }, 'the paragraphs on each side join');
  assert.equal(wordCount(c), 9);
});

test('a memo used in the text becomes a paragraph; the memo is not changed', () => {
  const { p, theme } = project();
  const memo = p.memos.add({ kind: 'category', ref: theme.id }, 'Misunderstandings were about terms.');
  addParagraph(theme, memo.text);
  assert.equal(analysisOf(theme)[0].text, 'Misunderstandings were about terms.');
  addParagraph(theme, 'Second thought.');
  assert.equal(analysisOf(theme)[0].text, 'Misunderstandings were about terms.\n\nSecond thought.');
  assert.equal(p.memos.memos[0].text, 'Misunderstandings were about terms.');
});

test('a quote taken out of the report leaves every analysis; the trail says how long, never the words', () => {
  const { p, theme } = project();
  const q = p.chooseQuote({ answerId: 'a1', personId: 's1', from: 0, to: raw[0].text.length }, { who: 'student 1', words: 5 });
  setText(theme, 0, 'They needed words.');
  p.placeQuoteIn(theme, q.id, 'student 1', 0, null);
  p.noteAnalysis(theme);
  assert.match(p.history.entries.at(-1).text, /Wrote the analysis of “Shared words take time” \(3 words\)/);
  assert.ok(!p.history.entries.some((e) => e.text.includes('They needed')));
  p.removeQuote(q.id, 'student 1');
  assert.deepEqual(placedQuotes(theme), []);
});

test('the analysis is saved with the categories and read back', () => {
  const { p, theme } = project();
  setText(theme, 0, 'Saved text.');
  placeQuote(theme, 'q9');
  theme.condensate = 'We lacked words.';
  const back = CategoryBook.fromJSON(JSON.parse(JSON.stringify(p.categories.toJSON())));
  assert.deepEqual(analysisOf(back.byId(theme.id)), analysisOf(theme));
  assert.equal(back.byId(theme.id).condensate, 'We lacked words.');
  back.byId(theme.id).analysis[0].text = 'changed';
  assert.equal(analysisOf(theme)[0].text, 'Saved text.', 'a copy, not the same array');
});

test('the name check reads the analysis and the condensate, and placeholders show in them', () => {
  const { p, theme } = project();
  setText(theme, 0, 'As Kari put it, words mattered.');
  theme.condensate = 'Kari explained.';
  const wheres = projectTexts(p, units).filter((t) => t.personId === null).map((t) => t.where);
  assert.ok(wheres.includes('analysis of a category'));
  assert.ok(wheres.includes('condensate of a category'));
});

test('findings as text: the analysis with quotes in place, cited; quotes not placed come after', () => {
  const { p, theme } = project();
  const q1 = p.chooseQuote({ answerId: 'a1', personId: 's1', from: 0, to: raw[0].text.length }, { who: 'x', words: 5 });
  p.chooseQuote({ answerId: 'a2', personId: 's2', from: 0, to: raw[1].text.length }, { who: 'x', words: 5 });
  setText(theme, 0, 'Students describe the first weeks as spent agreeing on words.');
  placeQuote(theme, q1.id);
  setText(theme, 2, 'This held across faculties.');
  const rows = quoteRows(p, context);
  const text = findingsText(findingsBlocks(p, rows, { title: 'Themes with quotes', groupNames: ['Fakultet'] }));
  assert.match(text, /SHARED WORDS TAKE TIME\r\nCodes: shared words\r\n\r\nStudents describe the first weeks as spent agreeing on words\.\r\n\r\n“Vi manglet et felles vokabular\.” \(Student \d+, s1, Fakultet: HF\)\r\n\r\nThis held across faculties\.\r\n\r\nQuotes not in the analysis text:\r\n\r\n“Kari forklarte/);
  assert.ok(findingsFileTexts(p, rows).some((t) => t.where === 'analysis of a category'));
});

test('a theme with an analysis and no quotes is still in the findings', () => {
  const { p, theme } = project();
  setText(theme, 0, 'Only words of my own.');
  const text = findingsText(findingsBlocks(p, quoteRows(p, context), { title: 'Themes', groupNames: [] }));
  assert.match(text, /SHARED WORDS TAKE TIME[\s\S]*Only words of my own\./);
});

test('what a theme has not got yet is noted for the person, and never in the file', () => {
  const { p, theme } = project();
  const blocks = findingsBlocks(p, quoteRows(p, context), { title: 'Themes', groupNames: [] });
  const [note] = blocks.filter((b) => b.kind === LACKS);
  assert.equal(note.categoryId, theme.id);
  assert.ok(note.parts.includes('analysis text') && note.parts.includes('quote'));
  assert.doesNotMatch(findingsText(blocks), /undefined|analysis text/);
});

test('the check before saving also reads what is written about a theme without quotes', () => {
  const { p, theme } = project();
  theme.difference = 'What the group agreed on.';
  const texts = findingsFileTexts(p, quoteRows(p, context)).map((t) => t.text);
  for (const text of [theme.name, theme.difference, ...theme.codes]) assert.ok(texts.includes(text), text);
});

test('the report counts the themes that have analysis text', () => {
  const { p, theme } = project();
  const before = analysisCount(p);
  assert.equal(before.done, 0);
  setText(theme, 0, 'Something.');
  assert.deepEqual(analysisCount(p), { done: 1, of: before.of });
});

test('methods that write an analysis per theme, and Malterud\'s condensate where a kind asks for it', () => {
  assert.deepEqual(writingWords({ id: 'ta', kind: 'reflexive' }), { analysis: 'Analysis', condensate: null });
  assert.equal(writingWords({ id: 'quant', kind: 'krippendorff' }), null);
  assert.equal(writingWords({ id: 'sum' }), null);
  assert.equal(writingWords(null), null);
});

test('the report step writes in place of the list of quotes; Choose quotes moved into the side panel', () => {
  const src = readFileSync(new URL('../src/ui/reportWriting.js', import.meta.url), 'utf8');
  assert.match(src, /data-use-quote/);
  assert.match(src, /data-use-memo/);
  const step = readFileSync(new URL('../src/ui/reportStep.js', import.meta.url), 'utf8');
  assert.match(step, /writes \? writingHtml/, 'methods that write show the analysis, not the old list');
});

test('Malterud\'s condensation opens the report page on its own view, not as the same screen under another name', async () => {
  const { homeOf } = await import('../src/core/route.js');
  assert.deepEqual(homeOf('condensation'), { page: 'report', view: 'condense' });
  assert.notDeepEqual(homeOf('condensation'), homeOf('report'));
});

test('the condensation step without code groups draws its empty shape and offers the grouping step; no Draft and exports there', () => {
  const step = readFileSync(new URL('../src/ui/reportStep.js', import.meta.url), 'utf8');
  assert.match(step, /condensing\(ws\) && !writesHere\(ws\) \? condenseEmptyHtml\(ws\)/);
  assert.doesNotMatch(step, /id="reportTable"/, 'plan 5, week 5: the analysis table has one way in, Draft and exports');
});
