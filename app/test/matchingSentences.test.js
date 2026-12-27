// Design round of 27 Dec 2026, "Help people judge similar answers": the
// similar answers stand under the sentence of the open answer they match,
// and every screen says in the same words which answers are included.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bySentence, matchingSentences, mostMatch } from '../src/core/matchingSentences.js';
import { includedWords } from '../src/core/included.js';
import { listedSimilar } from '../src/ui/coding/readCode/similar.js';
import { codingScreen } from './lib/screen.js';

const cut = (text, { start, end }) => text.slice(start, end);
const everyWord = () => 1;

test('the two sentences that share the most unusual words are found in both answers', () => {
  const here = 'Vi hadde møter på Teams. Fagene har ulike tradisjoner for rapporter.';
  const there = 'Det gikk fint. Rapporten ble et lappeteppe. Fagene har så ulike tradisjoner.';
  const match = matchingSentences(here, there, everyWord);
  assert.equal(cut(here, match.here), 'Fagene har ulike tradisjoner for rapporter.');
  assert.equal(cut(there, match.there), 'Fagene har så ulike tradisjoner.');
});

test('one shared word is not a match, and neither are words that nearly every answer has', () => {
  assert.equal(matchingSentences('Alfa beta.', 'Alfa gamma.', everyWord), null);
  const common = new Set(['alfa', 'beta']);
  assert.equal(matchingSentences('Alfa beta fjellet over byen.', 'Mange hus, alfa og en rosa beta.', (word) => (common.has(word) ? 0 : 1)), null);
});

test('the same sentence in Bokmål and Nynorsk matches though its unusual words are spelled differently', () => {
  const here = 'Prosjektet varte lenge. Nokon ville ha A, andre ville berre bestå.';
  const there = 'Det gikk fint. Noen ville ha A, andre ville bare bestå.';
  const match = matchingSentences(here, there, () => 0);
  assert.equal(cut(there, match.there), 'Noen ville ha A, andre ville bare bestå.');
  assert.equal(cut(here, match.here), 'Nokon ville ha A, andre ville berre bestå.');
});

test('rarer words decide between two sentences', () => {
  const weigh = (word) => (['lappeteppe', 'tradisjoner'].includes(word) ? 5 : 1);
  const there = 'Møter samarbeid gruppen. Lappeteppe tradisjoner.';
  const match = matchingSentences('Møter samarbeid gruppen lappeteppe tradisjoner.', there, weigh);
  assert.equal(cut(there, match.there), 'Lappeteppe tradisjoner.');
});

test('answers with the same sentence stand together, the ones without a match last', () => {
  const entry = (j, start) => ({ j, match: start === null ? null : { here: { start } } });
  const order = bySentence([entry(1, 40), entry(2, null), entry(3, 0), entry(4, 40)]).map(({ j }) => j);
  assert.deepEqual(order, [1, 4, 3, 2]);
});

test('which answers are included is said in one way', () => {
  assert.equal(includedWords({ count: 1195, of: 1195 }), 'all 1,195 answers');
  assert.equal(includedWords({ count: 1190, of: 1195 }), '1,190 of 1,195 answers');
  assert.equal(includedWords({ count: 1108, of: 1195, nonAnswers: 87 }), 'all 1,195 answers except 87 non-answers');
  assert.equal(includedWords({ count: 120, of: 1195, which: 'the first sample' }), 'the first sample (120 of 1,195 answers)');
});

const FILLER = ['epler', 'biler', 'fjell', 'sanger', 'hager', 'klokker', 'broer', 'skyer'];

// Answer 0 says two things; answer 1 matches its second, 2 its first and
// 3 neither.
async function similarScreen(open, method = { id: 'dca', kind: 'hsiehShannon' }) {
  const answers = [open, 'Det regner. Gruppene mangler felles språk.', 'Det regner. Oppgaven var tydelig beskrevet.', 'Det regner. Katten sover.', ...FILLER.map((w) => `Bare ${w}. Slutt ${w}.`)].map((text) => ({ text }));
  const screen = await codingScreen({ method, answers, step: 'readCode' });
  const { ws } = screen;
  const degrees = answers.map((_, i) => i * 5 * Math.PI / 180);
  ws.vectors = degrees.map((a) => Float32Array.of(Math.cos(a), Math.sin(a)));
  ws.variety = { likeSeen: () => 0, markRead() {} };
  ws.project.help = 'while';
  ws.sideView = 'similar';
  ws.current = 0;
  ws.similarTo = () => [[1, 0.9], [2, 0.8], [3, 0.7]];
  ws.render();
  return screen;
}

test('each similar answer stands under the sentence it matches, and nothing is marked in the open answer', async () => {
  const { ws, screen, $, $$ } = await similarScreen('Oppgaven var tydelig beskrevet. Gruppene mangler felles språk.');
  assert.deepEqual(listedSimilar(ws).entries.map(({ j }) => j), [1, 2, 3]);
  assert.deepEqual($$('.nearSentence').map((p) => p.textContent.trim()), ['Gruppene mangler felles språk.', 'Oppgaven var tydelig beskrevet.', 'No clear match between two sentences']);
  assert.deepEqual($$('.nearCard .near').map((u) => u.textContent.trim()), ['Gruppene mangler felles språk.', 'Oppgaven var tydelig beskrevet.']);
  assert.equal($$('.nearCard .card')[1].getAttribute('aria-describedby'), 'nearSentence-1');
  assert.equal(screen.querySelectorAll('.near').length, 4, 'only in the list');
  assert.match($('.nearNote').textContent, /Among the first sample \(\d+ of 12 answers\)\./);
});

test('where few similar answers match a sentence, they keep to the order of similarity', async () => {
  const { ws, $$ } = await similarScreen('Oppgaven var kort. Gruppene mangler felles språk.');
  assert.deepEqual(listedSimilar(ws).entries.map(({ j }) => j), [1, 2, 3]);
  assert.equal($$('.nearSentence').length, 0);
  assert.deepEqual($$('.nearCard .near').map((u) => u.textContent.trim()), ['Gruppene mangler felles språk.'], 'the sentence that matches is still underlined');
  assert.ok(mostMatch([{ match: {} }, { match: {} }, { match: null }]));
  assert.ok(!mostMatch([{ match: {} }, { match: null }]));
});

test('an answer of one sentence gets no sentence over its similar answers', async () => {
  const { $$ } = await similarScreen('Gruppene mangler felles språk');
  assert.equal($$('.nearSentence').length, 0);
  assert.equal($$('.nearCard').length, 3);
});

test('a replaced name shows as its placeholder in the sentence over the list too', async () => {
  const { ws, $ } = await similarScreen('Oppgaven var tydelig. Gruppene mangler felles språk med Kari.');
  const { text, personId } = ws.answers[0];
  const kari = { key: 'kari', word: 'Kari', reasons: ['name'], kind: 'person', places: [{ i: 0, start: text.indexOf('Kari'), length: 4 }] };
  ws.project.deid.replace(kari, [{ text, personId }]);
  ws.render();
  assert.match($('.nearSentence').textContent, /felles språk med .*\[person 1\]/);
  assert.doesNotMatch($('.nearSentence').textContent, /Kari/);
});
