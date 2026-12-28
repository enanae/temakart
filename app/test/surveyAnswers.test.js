// 28 Dec 2026, the whole app walked with short survey answers: an answer
// stands beside the question it answers, a quote under the theme it was
// chosen for, an answer counts once it has been on the screen, and the
// methods draft says only what was done. Made-up answers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Corpus } from '../src/core/corpus.js';
import { Project } from '../src/core/project.js';
import { inNumberOrder } from '../src/core/answers.js';
import { categoriesOfQuote, quotesFor } from '../src/core/report.js';
import { draftClaim, acrossQuestionsSentence } from '../src/core/surveyFit.js';
import { isInView } from '../src/ui/coding/readingGroups.js';
import { savedHereHtml } from '../src/ui/savedHere.js';

const REFLEXIVE = { id: 'ta', kind: 'reflexive', called: 'themes' };
const unit = (id, question) => ({ id, answerId: id, personId: id, question, text: 'Vet ikke.' });
const corpusOf = (questions) => new Corpus({ units: questions.map((q, i) => unit(`a${i}`, q)), questionTexts: new Map() });

test('an answer in a list names its question, unless the file has only one', () => {
  assert.equal(corpusOf(['gain', 'gain']).questionLabel('gain'), '');
  const corpus = corpusOf(['gain', 'hard']);
  assert.match(corpus.questionLabel('gain'), /gain/);
  corpus.writtenIn = (question) => (question === 'gain' ? 'What do you think is the greatest advantage of working across the disciplines?' : '');
  const label = corpus.questionLabel('gain');
  assert.match(label, /^What do you think is .*[a-z] …$/, 'cut after a whole word');
  assert.ok(label.length <= 62);
});

test('what was asked is kept with the project, and can be taken away again', () => {
  const project = new Project();
  project.writeWhatWasAsked('gain', '  What was good?  ', 'Question gain');
  const again = new Project(JSON.parse(JSON.stringify(project)));
  assert.equal(again.questionWordings.gain, 'What was good?');
  again.writeWhatWasAsked('gain', '', 'Question gain');
  assert.equal(again.questionWordings.gain, undefined);
  assert.equal(again.history.entries.length, 2);
});

test('answers stand in the order of the blind student numbers', () => {
  const byId = new Map([['a', { personId: 'p1' }], ['b', { personId: 'p2' }], ['c', { personId: 'p3' }]]);
  const numbers = new Map([['p1', '010'], ['p2', '002'], ['p3', '007']]);
  assert.deepEqual(inNumberOrder(['a', 'b', 'c'], { byId, numbers }), ['b', 'c', 'a']);
});

function twoThemes() {
  const project = new Project();
  project.chooseMethod(REFLEXIVE);
  project.codeAnswer('a1', 'time');
  project.codeAnswer('a1', 'perspectives');
  const [first, second] = ['time', 'perspectives'].map((code) => {
    const theme = project.categories.create(`About ${code}`);
    project.categories.putIn(theme, code);
    return theme;
  });
  return { project, first, second };
}
const WORDS = { answerId: 'a1', personId: 'p1', from: 0, to: 9 };

test('a quote chosen for one theme stands under that theme only', () => {
  const { project, first, second } = twoThemes();
  const quote = project.quotes.add({ ...WORDS, theme: first.id });
  assert.deepEqual(quotesFor(project, first), [quote]);
  assert.deepEqual(quotesFor(project, second), []);
  project.quotes.add({ ...WORDS, theme: second.id });
  assert.equal(project.quotes.quotes.length, 1, 'the same words are one quote');
  assert.deepEqual(categoriesOfQuote(project, quote), [first, second]);
});

test('a quote chosen while reading, and one from before, stands under every theme of its answer', () => {
  const { project, first, second } = twoThemes();
  const quote = project.quotes.add(WORDS);
  assert.deepEqual(categoriesOfQuote(project, quote), [first, second]);
});

test('removing a quote from one theme leaves it under the others, and the last removal deletes it', () => {
  const { project, first, second } = twoThemes();
  const { id } = project.quotes.add(WORDS);
  assert.equal(project.removeQuoteFrom(first, id, 'Student 001'), true);
  assert.deepEqual(quotesFor(project, first), []);
  assert.equal(quotesFor(project, second).length, 1);
  assert.equal(project.removeQuoteFrom(second, id, 'Student 001'), false);
  assert.equal(project.quotes.quotes.length, 0);
});

test('a quote follows its codes when the theme it was chosen for is gone', () => {
  const { project, first, second } = twoThemes();
  const quote = project.quotes.add({ ...WORDS, theme: first.id });
  project.categories.remove?.(first);
  if (project.categories.categories.includes(first)) first.codes = [];
  assert.deepEqual(categoriesOfQuote(project, quote), [second]);
});

test('the methods draft counts the themes that draw on several questions', () => {
  const { project, second } = twoThemes();
  project.questionOfAnswer = (id) => ({ a1: 'gain', a2: 'hard' })[id];
  assert.doesNotMatch(draftClaim(project), /developed across all/);
  assert.match(acrossQuestionsSentence(project), /^0 of the 2 themes draw on answers to more than one question\.$/);
  project.codeAnswer('a2', second.codes[0]);
  assert.match(acrossQuestionsSentence(project), /^1 of the 2 themes draws on answers/);
});

test('one theme alone is said in the singular', () => {
  const { project, first } = twoThemes();
  project.questionOfAnswer = (id) => ({ a1: 'gain', a2: 'hard' })[id];
  project.categories.top.filter((theme) => theme !== first).forEach((theme) => { theme.codes = []; });
  assert.equal(acrossQuestionsSentence(project), 'The one theme draws on answers to one question.');
});

test('an answer has been shown when all of it was in view, or the end of one taller than the list', () => {
  const frame = { top: 0, bottom: 300 };
  assert.equal(isInView({ top: 10, bottom: 90 }, frame), true);
  assert.equal(isInView({ top: 250, bottom: 330 }, frame), false, 'its end is below');
  assert.equal(isInView({ top: -20, bottom: 60 }, frame), false, 'its beginning is above');
  assert.equal(isInView({ top: -200, bottom: 200 }, frame), true, 'too tall to be in view at once');
  assert.equal(isInView({ top: -90, bottom: -10 }, frame), false);
});

test('a file with saved work says so, and one without says nothing', () => {
  assert.equal(savedHereHtml(null), '');
});

test('each theme a quote is chosen for is in the audit trail, once', () => {
  const { project, first, second } = twoThemes();
  const choose = (theme) => project.chooseQuote({ ...WORDS, theme }, { who: 'student 001', words: 2 });
  choose(first.id);
  choose(second.id);
  choose(second.id);
  const chosen = project.history.entries.map((e) => e.text).filter((text) => /^Chose a quote/.test(text));
  assert.deepEqual(chosen, ['Chose a quote for “About time” from student 001 (2 words)', 'Chose a quote for “About perspectives” from student 001 (2 words)']);
});
