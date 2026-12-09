// Design round 63 (9 Dec 2026, story B6): count all forms of a word
// together (lemmatisation). The lexicon is Norsk ordbank bokmål (Språkbanken,
// CC-BY 4.0), shipped with the app as public/lexicon/nb-forms.txt.gz, so no
// word leaves the browser. Only the words of the project are kept from it.
//
// The rules, from the round's linguist, corpus linguist and method experts:
// a form the lexicon knows with one lemma is counted under that lemma; a
// form with two readings (bruker: bruke or bruker) stays as written unless
// the word before settles it or the person picks a reading; closed-class
// words, unknown words, names and English stay as written; a compound the
// lexicon does not know counts under its own lemma (gruppearbeidet under
// gruppearbeid), found from its last part, never under that part.
import { NEVER_JOIN, FIXED, DROPPED, BEFORE_VERB, BEFORE_INFINITIVE, BEFORE_PARTICIPLE, BEFORE_NOUN, BEFORE_PREPOSITION } from './lexiconFixes.js';

export const LEXICON_NAME = 'Norsk ordbank bokmål 2005, updated 2018 (Språkbanken, CC-BY 4.0)';
export const LEXICON_FILE = 'lexicon/nb-forms.txt.gz';

// How a word was counted: under its lemma, as written because it has two
// readings, as a compound, or as written because the lexicon has no lemma
// for it (or it is never joined).
export const JOIN = Object.freeze({ LEMMA: 'lemma', TWO_READINGS: 'two readings', COMPOUND: 'compound', AS_WRITTEN: 'as written', PICKED: 'picked', CONTEXT: 'word before' });

const MIN_HEAD = 4;
const MIN_PART = 3;

// The words a lexicon lookup needs for these words: each word, and for a
// compound the parts it may be made of.
export function wanted(words) {
  const set = new Set();
  for (const w of words) {
    set.add(w);
    set.add(w.slice(0, -1)); // a genitive -s
    for (let i = MIN_PART; i <= w.length - MIN_HEAD; i += 1) {
      set.add(w.slice(i));
      set.add(w.slice(0, i));
      if (/[se]$/.test(w.slice(0, i))) set.add(w.slice(0, i - 1));
    }
  }
  return set;
}

const decode = (lemma, code) => {
  if (code === '=') return lemma;
  const [, drop, add] = code.match(/^(\d*)(.*)$/u);
  return lemma.slice(0, lemma.length - Number(drop || 0)) + add;
};

// text: the lexicon file's text. need: the Set of words to keep. Returns
// { forms: Map(form -> [lemmas]), lemmas: Set of lemmas among need,
// classes: Map(lemma -> word classes, "n" noun, "v" verb, "a" adjective,
// "r" adverb) for every lemma kept }.
export function parseLexicon(text, need) {
  const forms = new Map();
  const lemmas = new Set();
  const classes = new Map();
  let at = 0;
  while (at < text.length) {
    let end = text.indexOf('\n', at);
    if (end < 0) end = text.length;
    const tab = text.indexOf('\t', at);
    const tab2 = text.indexOf('\t', tab + 1);
    const stop = tab2 > 0 && tab2 < end ? tab2 : end;
    const lemma = text.slice(at, tab);
    let kept = need.has(lemma);
    if (kept) lemmas.add(lemma);
    for (const code of text.slice(tab + 1, stop).split(',')) {
      const form = decode(lemma, code);
      if (!need.has(form)) continue;
      if (!forms.has(form)) forms.set(form, []);
      forms.get(form).push(lemma);
      kept = true;
    }
    if (kept) classes.set(lemma, stop < end ? text.slice(stop + 1, end) : '');
    at = end + 1;
  }
  return { forms, lemmas, classes };
}

// The lexicon's entry for a form, with the corrections applied: [] when it
// has none.
function candidates(lexicon, word) {
  if (NEVER_JOIN.has(word) || word.endsWith('ende')) return []; // present participles (krevende) are mostly adjectives: as written
  if (FIXED[word]) return [FIXED[word]];
  return (lexicon.forms.get(word) ?? []).filter((l) => !DROPPED.has(l));
}

const known = (lexicon, word) => lexicon.lemmas.has(word) || lexicon.forms.has(word);

// A compound the lexicon does not know: the longest last part (4 letters
// or more) it knows with one lemma, after a first part (3 letters or
// more) it knows, with -s- or -e- allowed between them. Returns
// { first, head, lemma } or null.
export function compoundOf(lexicon, word) {
  if (word.includes('-') || word.endsWith('ende')) return null; // participles (grunnleggende) are their own words
  for (let i = MIN_PART; i <= word.length - MIN_HEAD; i += 1) {
    const head = word.slice(i);
    const lemmas = candidates(lexicon, head);
    const lemma = lemmas.length === 1 ? lemmas[0] : (lexicon.lemmas.has(head) && !lemmas.length ? head : null);
    if (!lemma) continue;
    const first = word.slice(0, i);
    const bare = /[se]$/.test(first) ? first.slice(0, -1) : null;
    if (known(lexicon, first) || (bare && bare.length >= MIN_PART && known(lexicon, bare))) return { first, head, lemma: first + lemma };
  }
  return null;
}

// Settles a form with two readings by the word before it, or returns null:
// a verb after an infinitive marker, a modal, a subject pronoun or a
// perfect auxiliary (å bruke, vi samarbeidet, har jobbet); a noun after an
// article, a possessive or a quantifier (en bruker, flere vinkler).
function byWordBefore(lexicon, word, lemmas, before) {
  const classOf = (l) => lexicon.classes.get(l) ?? '';
  const of = (cls) => lemmas.filter((l) => classOf(l).includes(cls));
  const one = (list) => (list.length === 1 ? list[0] : null);
  const finite = /(r|te|de|et)$/.test(word);
  if (before && (BEFORE_INFINITIVE.has(before) || BEFORE_PARTICIPLE.has(before) || (BEFORE_VERB.has(before) && finite))) return one(of('v'));
  // An article may come before an adjective too (en liten del), so a
  // form that may be an adjective (and not a participle) is left alone.
  if (before && (BEFORE_NOUN.has(before) || (BEFORE_PREPOSITION.has(before) && before !== 'til'))) {
    if (lemmas.some((l) => classOf(l).includes('a') && !classOf(l).includes('v'))) return null;
    return of('n').includes(word) ? word : one(of('n'));
  }
  // A present-tense verb that is also an agent noun (velger, bruker,
  // skraper): the verb, unless an article, possessive, quantifier or
  // preposition comes before it.
  if (word.endsWith('er') && lemmas.includes(word) && !(before && BEFORE_PREPOSITION.has(before))) {
    const verb = one(of('v').filter((l) => word === `${l}r`));
    if (verb) return verb;
  }
  return null;
}

// The rule for one project. lexicon: from parseLexicon (or null while it
// loads). separated: forms the
// person counts as written. picked: { form: lemma } readings the person
// chose. Returns { head(word, before), why(word, before) }.
export function lemmaRule(lexicon, { separated = new Set(), picked = {} } = {}) {
  const cache = new Map();
  const decide = (word, before) => {
    if (!lexicon || separated.has(word)) return { lemma: word, why: JOIN.AS_WRITTEN };
    if (picked[word]) return { lemma: picked[word], why: JOIN.PICKED };
    const lemmas = candidates(lexicon, word);
    if (!lemmas.length) {
      // A genitive the lexicon does not list (fagets, studentenes): the
      // lemma of the word without its -s.
      const bare = word.length > 3 && word.endsWith('s') && !NEVER_JOIN.has(word) && !lexicon.lemmas.has(word) ? candidates(lexicon, word.slice(0, -1)) : [];
      if (bare.length === 1) return { lemma: bare[0], why: JOIN.LEMMA };
      if (!bare.length && word.length > 3 && word.endsWith('s') && lexicon.lemmas.has(word.slice(0, -1))) return { lemma: word.slice(0, -1), why: JOIN.LEMMA };
      if (NEVER_JOIN.has(word) || lexicon.forms.has(word) || lexicon.lemmas.has(word)) return { lemma: word, why: JOIN.AS_WRITTEN };
      const compound = compoundOf(lexicon, word);
      return compound ? { lemma: compound.lemma, why: JOIN.COMPOUND, head: compound.head } : { lemma: word, why: JOIN.AS_WRITTEN };
    }
    if (lemmas.length === 1) return { lemma: lemmas[0], why: lemmas[0] === word ? JOIN.AS_WRITTEN : JOIN.LEMMA };
    const settled = byWordBefore(lexicon, word, lemmas, before);
    if (settled) return { lemma: settled, why: JOIN.CONTEXT };
    return { lemma: word, why: JOIN.TWO_READINGS, readings: lemmas };
  };
  const key = (word, before) => `${before ?? ''} ${word}`;
  const get = (word, before) => {
    const k = key(word, before);
    if (!cache.has(k)) cache.set(k, decide(word, before));
    return cache.get(k);
  };
  return {
    head: (word, before) => get(word, before).lemma,
    why: (word, before) => get(word, before),
  };
}
