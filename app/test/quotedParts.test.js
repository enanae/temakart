// A quote can be part of an answer, with what is left out marked (29 Dec 2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { placeOf, sentencesIn, stretchesOf, wholeWords, withSentence, withoutSentence } from '../src/core/quotedParts.js';
import { QuoteBook, quoteText, quotedWords, quotePieces, piecesOfAnswer } from '../src/core/quotes.js';
import { analysisOf, placeQuote, setText, unplaceQuote } from '../src/core/analysis.js';
import { quoteRows, findingsBlocks, findingsText } from '../src/core/reportFiles.js';
import { buildParagraphUnits } from '../src/core/units.js';
import { answersFromUnits, blindNumbers } from '../src/core/answers.js';
import { Project } from '../src/core/project.js';

const TEXT = 'We argued a lot. Kari did the rest. It just became like that.';
const [first, second, third] = sentencesIn(TEXT);
const quoteOf = (place) => ({ answerId: 'a1', personId: 's1', ...place });

test('sentences pressed one after the other join; a gap in the middle is left out', () => {
  assert.deepEqual(withSentence(TEXT, { ...first }, second), { from: 0, to: second.to, leftOut: [] });
  const apart = withSentence(TEXT, { ...third }, first);
  assert.deepEqual(apart, { from: 0, to: TEXT.length, leftOut: [{ from: first.to, to: third.from }] }, 'in the order of the answer');
  assert.deepEqual(stretchesOf(apart), [first, third]);
  assert.deepEqual(withSentence(TEXT, apart, second), { from: 0, to: TEXT.length, leftOut: [] });
});

test('a sentence left out of a quote, and the last one', () => {
  assert.deepEqual(withoutSentence(TEXT, { from: 0, to: TEXT.length }, second).leftOut, [{ from: first.to, to: third.from }]);
  assert.deepEqual(withoutSentence(TEXT, { from: 0, to: second.to }, first), { ...second, leftOut: [] });
  assert.equal(withoutSentence(TEXT, first, first), null);
});

test('selected words are quoted whole', () => {
  assert.deepEqual(wholeWords(TEXT, { from: 4, to: 14 }), { from: 3, to: 15 });
  assert.equal(wholeWords(TEXT, { from: 2, to: 3 }), null);
  assert.deepEqual(placeOf(TEXT, [{ from: 3, to: 9 }]), { from: 3, to: 9, leftOut: [] });
});

test('only words left out in the middle are marked, and placeholders stay', () => {
  const { deid } = new Project();
  const shown = (place) => quoteText(deid, quoteOf(place), TEXT);
  assert.equal(shown(second), 'Kari did the rest.');
  assert.equal(shown(withSentence(TEXT, first, third)), 'We argued a lot. […] It just became like that.');
  assert.equal(quotedWords(quotePieces(piecesOfAnswer(deid, 'a1', 's1', TEXT), withSentence(TEXT, first, third))), 9);
});

test('two quotes of one answer with different words left out are two quotes', () => {
  const book = new QuoteBook();
  const whole = book.add(quoteOf({ from: 0, to: TEXT.length }));
  const part = book.add(quoteOf(withSentence(TEXT, first, third)));
  assert.notEqual(whole.id, part.id);
  const back = QuoteBook.fromJSON(JSON.parse(JSON.stringify(book)));
  assert.deepEqual(back.byId(part.id).leftOut, part.leftOut);
});

test('a quote never cuts a sentence in two, and the paragraph is whole again without it', () => {
  const theme = {};
  setText(theme, 0, 'It comes little by little. They notice it late.');
  placeQuote(theme, 'q1', 0, 5);
  assert.deepEqual(analysisOf(theme).map((b) => b.text ?? b.quote), ['It comes little by little.', 'q1', 'They notice it late.']);
  unplaceQuote(theme, 'q1');
  assert.deepEqual(analysisOf(theme), [{ text: 'It comes little by little. They notice it late.' }]);
  setText(theme, 0, 'As one says: and so on.');
  placeQuote(theme, 'q1', 0, 'As one says:'.length);
  assert.equal(analysisOf(theme)[0].text, 'As one says:');
});

function written() {
  const units = buildParagraphUnits([{ answerId: 'a1', personId: 's1', question: 'q', background: {}, text: TEXT }]);
  const answers = answersFromUnits(units);
  const p = new Project();
  p.chooseMethod({ id: 'ta', kind: 'reflexive', called: 'themes', help: 'after', label: 'Thematic analysis' });
  p.codes.addToSegment('a1', first.from, first.to, 'arguing');
  const theme = p.categories.create('Sharing');
  theme.codes.push('arguing');
  const file = () => findingsText(findingsBlocks(p, quoteRows(p, { answersById: new Map(answers.map((a) => [a.id, a])), numbers: blindNumbers(['s1']), groupNames: [] }), { title: 'T', groupNames: [] }));
  return { p, theme, file };
}

test('a quote in a theme’s text is in the file, also when its words have no code of the theme', () => {
  const { p, theme, file } = written();
  p.codes.addToSegment('a1', third.from, third.to, 'drifting');
  const q = p.chooseQuote({ ...quoteOf(third), theme: theme.id, chosenInText: true }, { who: 'x', words: 5 });
  p.placeQuoteIn(theme, q.id, 'x');
  assert.match(file(), /SHARING[\s\S]*“It just became like that\.”/);
});

test('removed from the text, a quote chosen there leaves the report; one chosen earlier does not', () => {
  const { p, theme } = written();
  const inText = p.chooseQuote({ ...quoteOf(first), theme: theme.id, chosenInText: true }, { who: 'x', words: 4 });
  const earlier = p.chooseQuote({ ...quoteOf(second), theme: theme.id }, { who: 'x', words: 4 });
  for (const q of [inText, earlier]) p.placeQuoteIn(theme, q.id, 'x');
  for (const q of [inText, earlier]) p.removeQuoteFromText(theme, q.id, 'x');
  assert.deepEqual(p.quotes.quotes.map((q) => q.id), [earlier.id]);
});
