// Design round 63 (story B6): all forms of a word counted together, by one
// rule that every word tool reads. Guards the rule (lemmas.js), the
// shipped dictionary, and the setting kept with the project.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { parseLexicon, lemmaRule, wanted, compoundOf, JOIN } from '../src/core/lemmas.js';
import { wordRule, COUNT_AS } from '../src/core/wordList.js';
import { wordFrequencies } from '../src/core/wordCounts.js';
import { wordsOf } from '../src/core/keyness.js';
import { Project } from '../src/core/project.js';
import { joinedFormsOf, compoundsEndingIn } from '../src/core/termCheck.js';

const FILE = new URL('../public/lexicon/nb-forms.txt.gz', import.meta.url);
const text = zlib.gunzipSync(fs.readFileSync(FILE)).toString('utf8');
const WORDS = 'gruppa gruppene gruppe tok tatt ta bruker bruke samarbeidet samarbeid gruppearbeidet gruppearbeid mellom verdens fagets fag vi meg men var dager dag krevende liten vinkler arter tråkker klimakrisen'.split(' ');
const lexicon = parseLexicon(text, wanted(new Set(WORDS)));
const rule = lemmaRule(lexicon);

test('the shipped dictionary is small enough to fetch whole, and keeps only the project’s words', () => {
  assert.ok(fs.statSync(FILE).size < 800_000, 'under 0.8 MB compressed');
  assert.ok(lexicon.forms.size < 200, 'only the words asked for are kept');
});

test('inflections and strong verbs join their lemma', () => {
  assert.equal(rule.head('gruppa'), 'gruppe');
  assert.equal(rule.head('gruppene'), 'gruppe');
  assert.equal(rule.head('tok'), 'ta');
  assert.equal(rule.head('tatt'), 'ta');
  assert.equal(rule.head('dager'), 'dag', 'a rare lemma (dage) does not make it ambiguous');
});

test('a form with two readings stays as written unless the word before settles it', () => {
  assert.equal(rule.why('samarbeidet').why, JOIN.TWO_READINGS);
  assert.equal(rule.head('samarbeidet', 'vi'), 'samarbeide', 'after a subject pronoun: the verb');
  assert.equal(rule.head('bruker', 'en'), 'bruker', 'after an article: the noun');
  assert.equal(rule.head('bruker', 'og'), 'bruke', 'a present-tense verb that is also an agent noun: the verb');
  assert.equal(rule.head('bruker', 'i'), 'bruker', 'after a preposition: the noun');
  assert.equal(rule.head('liten', 'en'), 'liten', 'an adjective after an article stays');
  assert.equal(rule.head('arter', 'hvilke'), 'art');
});

test('closed-class words and participles stay as written; corrections apply', () => {
  for (const w of ['vi', 'meg', 'men', 'mellom']) assert.equal(rule.head(w), w);
  assert.equal(rule.head('verdens'), 'verden', 'a genitive, not verd + ens');
  assert.equal(rule.head('var'), 'være');
  assert.equal(rule.head('krevende'), 'krevende');
});

test('a compound counts under its own lemma, never under its last part, and false splits are avoided', () => {
  assert.equal(rule.head('gruppearbeidet'), 'gruppearbeid');
  assert.equal(rule.head('klimakrisen'), 'klimakrise');
  assert.equal(rule.why('klimakrisen').why, JOIN.COMPOUND, 'found from its last part, as the dictionary does not list it');
  assert.equal(compoundOf(lexicon, 'mellom'), null);
  assert.equal(rule.head('fagets'), 'fag', 'a genitive the dictionary does not list');
});

test('forms the person separated stay apart; a reading they picked wins', () => {
  const mine = lemmaRule(lexicon, { separated: new Set(['gruppa']), picked: { bruker: 'bruke' } });
  assert.equal(mine.head('gruppa'), 'gruppa');
  assert.equal(mine.head('gruppene'), 'gruppe');
  assert.equal(mine.head('bruker', 'en'), 'bruke');
});

test('one rule for every word tool: the person’s own forms first, stop words before joining, forms shown per row', () => {
  const p = new Project();
  assert.equal(p.countWordsAs, COUNT_AS.LEMMAS, 'a new project counts all forms together');
  p.addWordForm('samarbeid', 'team');
  const head = wordRule(p, lexicon);
  assert.equal(head('team'), 'samarbeid');
  assert.equal(head('gruppa'), 'gruppe');
  const texts = [{ text: 'Gruppa var bra. Gruppene tok tid, og vi tok pause.', personId: 's1' }, { text: 'En gruppe.', personId: 's2' }];
  const { words } = wordFrequencies(texts, { stopWords: new Set(['var', 'og', 'vi', 'en']), head });
  const gruppe = words.find((w) => w.word === 'gruppe');
  assert.deepEqual([gruppe.uses, gruppe.students], [3, 2]);
  assert.deepEqual(gruppe.forms, [{ form: 'gruppa', uses: 1 }, { form: 'gruppe', uses: 1 }, { form: 'gruppene', uses: 1 }]);
  assert.ok(!words.some((w) => w.word === 'være'), 'a stop word leaves before it is joined');
  assert.deepEqual(wordsOf('Gruppa tok', wordRule(p, lexicon, { asWritten: true })), ['gruppa', 'tok'], 'a look as written');
  p.setCountWordsAs(COUNT_AS.FORMS);
  assert.equal(wordRule(p, lexicon)('gruppa'), 'gruppa');
  assert.match(p.history.entries.at(-1).text, /as written/);
});

test('a project saved before the round keeps counting as written; the choices are saved', () => {
  assert.equal(Project.fromJSON({}).countWordsAs, COUNT_AS.FORMS);
  const p = new Project();
  p.separateForm('gruppa', 'gruppe', { named: true });
  p.pickReading('bruker', 'bruke', { named: true });
  const back = Project.fromJSON(JSON.parse(JSON.stringify(p.toJSON())));
  assert.equal(back.countWordsAs, COUNT_AS.LEMMAS);
  assert.deepEqual(back.separatedForms, ['gruppa']);
  assert.deepEqual(back.pickedReadings, { bruker: 'bruke' });
  back.joinFormAgain('gruppa', { named: true });
  assert.deepEqual(back.separatedForms, []);
  assert.match(back.history.entries.at(-1).text, /as the dictionary does/);
});

// Design round 63: a search term's forms, by where they came from, and
// compounds that end in its word offered (not counted).
test('a search term: forms the dictionary joined, apart from yours; compounds offered', () => {
  const head = (w) => ({ gruppa: 'gruppe', gruppene: 'gruppe', prosjektgruppa: 'prosjektgruppe' }[w] ?? w);
  const lines = ['gruppa', 'gruppa', 'gruppene', 'gruppe', 'team'].map((match) => ({ match }));
  const joined = joinedFormsOf(['gruppe', 'team'], lines, head);
  assert.deepEqual(joined.get('gruppe'), [{ form: 'gruppa', uses: 2 }, { form: 'gruppene', uses: 1 }]);
  assert.deepEqual(joined.get('team'), [], 'a word you added is yours, not the dictionary\'s');
  const texts = [{ text: 'Prosjektgruppa møttes. Gruppa også.' }, { text: 'prosjektgruppa igjen, og en grupperom' }];
  assert.deepEqual(compoundsEndingIn(['gruppe'], texts, head), [{ word: 'prosjektgruppe', uses: 2 }]);
  assert.deepEqual(compoundsEndingIn(['gruppe', 'prosjektgruppe'], texts, head), [], 'a compound already added is not offered again');
});
