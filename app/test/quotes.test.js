import { test } from 'node:test';
import assert from 'node:assert/strict';
import { QuoteBook, placeOfUnit, piecesOfAnswer, originalPlace, quotePieces, piecesText, quoteText, trimmedRange } from '../src/core/quotes.js';
import { findWords, Deidentification } from '../src/core/deidentify.js';
import { buildParagraphUnits } from '../src/core/units.js';
import { Project } from '../src/core/project.js';

const answers = [
  { answerId: 'a1', personId: 's1', question: 'q', background: {}, text: 'Jeg likte faget.\n\nKari hjalp meg mye i Bergen.' },
  { answerId: 'a2', personId: 's2', question: 'q', background: {}, text: 'Kort svar.' },
];
const units = buildParagraphUnits(answers);
const texts = units.map((u) => ({ text: u.text, personId: u.personId }));

test('a paragraph knows its answer and where it starts in it', () => {
  assert.deepEqual(placeOfUnit(units, 'a1-P2'), { answerId: 'a1', personId: 's1', text: answers[0].text, start: 18 });
  assert.equal(placeOfUnit(units, 'a1').start, 0); // the whole answer, on the coding screen
  assert.equal(placeOfUnit(units, 'a2').text, 'Kort svar.');
  assert.equal(placeOfUnit(units, 'nope'), null);
});

test('a quote keeps its place, and a word replaced later shows as its placeholder', () => {
  const deid = new Deidentification();
  const text = answers[0].text;
  const from = text.indexOf('Kari');
  const quote = { answerId: 'a1', personId: 's1', from, to: text.indexOf(' i Bergen') };
  assert.equal(quoteText(deid, quote, text), 'Kari hjalp meg mye');
  deid.replace(findWords(texts).find((r) => r.key === 'kari'), texts);
  assert.equal(quoteText(deid, quote, text), '[person 1] hjalp meg mye');
});

test('a place in the shown text maps back to the original, and a placeholder is never cut', () => {
  const deid = new Deidentification();
  deid.replace(findWords(texts).find((r) => r.key === 'kari'), texts);
  const text = answers[0].text;
  const pieces = piecesOfAnswer(deid, 'a1', 's1', text);
  const shown = piecesText(pieces);
  assert.equal(shown, 'Jeg likte faget.\n\n[person 1] hjalp meg mye i Bergen.');
  const at = shown.indexOf('hjalp');
  assert.equal(originalPlace(pieces, at), text.indexOf('hjalp'));
  const inLabel = shown.indexOf('person');
  assert.equal(originalPlace(pieces, inLabel), text.indexOf('Kari'));
  assert.equal(originalPlace(pieces, inLabel, true), text.indexOf('Kari') + 4);
  const partly = quotePieces(pieces, { from: text.indexOf('ari'), to: text.indexOf(' meg') });
  assert.equal(piecesText(partly), '[person 1] hjalp');
});

test('spaces around a selection are left out', () => {
  assert.deepEqual(trimmedRange('  ord her ', 0, 10), { from: 2, to: 9 });
});

test('the same stretch is kept once; notes and removal go in the audit trail without the words', () => {
  const project = new Project();
  const place = { answerId: 'a2', personId: 's2', from: 0, to: 4 };
  const quote = project.chooseQuote(place, { who: "student 2's answer", words: 1 });
  project.chooseQuote(place, { who: "student 2's answer", words: 1 });
  assert.equal(project.quotes.size, 1);
  project.noteQuote(quote.id, 'Shows a short answer', "student 2's answer");
  project.removeQuote(quote.id, "student 2's answer");
  const trail = project.history.about('quote');
  assert.deepEqual(trail.map((e) => e.text), [
    "Chose a quote for the report from student 2's answer (1 word)",
    "Wrote why the quote from student 2's answer was chosen",
    "Removed the quote from student 2's answer from the report",
  ]);
  assert.ok(!trail.some((e) => e.text.includes('Kort')));
  const again = new Project(JSON.parse(JSON.stringify(project.toJSON())));
  assert.equal(again.quotes.size, 0);
  assert.equal(again.quotes.next, 2);
});

test('a quote book survives saving', () => {
  const book = new QuoteBook();
  book.add({ answerId: 'a1', personId: 's1', from: 3, to: 9, note: ' why ' });
  const back = QuoteBook.fromJSON(JSON.parse(JSON.stringify(book.toJSON())));
  assert.equal(back.byId('q1').note, 'why');
  assert.throws(() => back.add({ answerId: 'a1', personId: 's1', from: 5, to: 5 }), /Select/);
});
