// Epic B: de-identification. Finds words in the answers, and in the
// person's own text, that may identify a student, and says why each was
// found. Everything runs here, on the person's computer; the word lists
// ship with the app and nothing is sent anywhere.
//
// The result is pseudonymised, never anonymised: the original file and the
// browser's copy keep the real words. The rules can miss things, such as
// "my mother is the mayor of the town", which is why the person can add
// their own words.
import { analysisTexts } from './analysis.js';

// Common Norwegian first names (Statistics Norway's most used names, plus
// some older ones). Those that are also ordinary words ("per", "rune") are
// only matched with a capital letter (ALSO_ORDINARY).
const FIRST_NAMES = `Aleksander Alexander Alf Alfred Ali Amalie Amanda Andrea Andreas Anders Anette Anita Anja Ann Anna Anne Arne Asbjørn Astrid Atle Audun
Bente Berit Birgit Bjørn Bodil Brage Camilla Caroline Cecilie Christian Daniel Dag David Ebba Edvard Eilif Einar Eirik Elias Elin Elisabeth Ella Ellen Emil Emilie Emma Erik Erling Espen Eva Even
Filip Frida Fredrik Geir Gro Gunnar Gunn Guro Halvard Hanna Hanne Hans Harald Hedda Heidi Helene Helga Helge Henrik Hilde Hogne Ida Inga Inger Ingrid Ingvild Isak Ivar
Jakob Jan Jens Jo Johannes Johanne John Jon Jonas Jonas Jørgen Julie Kai Kari Karin Karl Karoline Kasper Katrine Kirsti Kjell Knut Kristian Kristin Kristine
Lars Leah Leif Lene Linn Linnea Liv Lotte Lucas Lukas Magne Magnus Maja Marit Markus Martin Martine Mathias Mats Mia Mohammed Mona Morten Nils Nina Nora Odd Oda Olav Ole Oliver Oskar
Pål Per Petter Ragnhild Randi Rune Sander Sara Sarah Selma Sigrid Silje Simen Sindre Siri Sofie Solveig Stian Stine Svein Synne Sølvi Tarjei Terje Thea Theo Thomas Tiril Tobias Tone Tor Tore Torunn Trine Trond Tuva
Ulrik Vegard Vilde Vilja William Øystein Åse Åsmund`.split(/\s+/);

// Places, universities and colleges a student could be traced through.
const PLACES = `Oslo Bergen Trondheim Stavanger Tromsø Kristiansand Drammen Bodø Ålesund Lillehammer Hamar Gjøvik Molde Kongsberg Halden Volda Harstad Narvik Alta
Kautokeino Karasjok Levanger Steinkjer Fredrikstad Sarpsborg Tønsberg Sandefjord Larvik Porsgrunn Skien Arendal Grimstad Haugesund Førde Sogndal Elverum Rena
Bærum Asker Sandnes Moss Horten Hønefoss Kongsvinger Hammerfest Vadsø Kirkenes Svalbard Longyearbyen Finnmark Nordland Troms Vestland Rogaland Agder Innlandet Viken Trøndelag`.split(/\s+/);

const INSTITUTIONS = `UiO UiB UiT UiS UiA NTNU NMBU OsloMet USN HVL HiØ HiMolde HINN NHH BI MF VID NIH NMH AHO KHiO Nord`.split(/\s+/);

// A course code: letters then three or four digits, such as EXPHIL1000 or
// SOS1001.
const COURSE_CODE = /^[A-ZÆØÅ]{2,8}-?\d{3,4}[A-Z]?$/;

export const KINDS = Object.freeze({ PERSON: 'person', PLACE: 'place', COURSE: 'course', DETAIL: 'detail' });

export const REASONS = Object.freeze({
  name: 'on the list of first names',
  place: 'on the list of places',
  institution: 'on the list of universities and colleges',
  course: 'looks like a course code',
  only: 'can point to one person',
  capital: 'a capital letter in the middle of a sentence',
  own: 'added by you',
});

// What a saved file says about its placeholders, and what no rule looks
// for (plan 5, week 6: the wording must not promise more than is checked).
export const NOT_LOOKED_FOR = 'details that together point to one student, or dialect';
// Where a quote is chosen (plan 6, week 1; University of Oslo on
// transcribing: dialect may identify). The app never says it found any.
export const QUOTE_REMINDER = 'Dialect and unusual details can show who said this.';
export const PLACEHOLDER_NOTE = `Words replaced in De-identify, and words found there but not checked yet, are shown as placeholders such as [person 1]. temakart can miss a name, and it does not look for ${NOT_LOOKED_FOR}.`;

// The versions of the lists, for the audit trail (B4).
export const LIST_VERSION = '2026-12-28';

const lower = (word) => word.toLowerCase(); // the same as in Norwegian, and much faster than asking for its locale at every word
const NAME_SET = new Set(FIRST_NAMES.map(lower));
const PLACE_SET = new Set(PLACES.map(lower));
const INSTITUTION_SET = new Set(INSTITUTIONS.map(lower));
// "Karis" is Kari's name too: with a capital letter at the start of a
// sentence no other rule finds it.
const nameIn = (key) => NAME_SET.has(key) || (key.endsWith('s') && NAME_SET.has(key.slice(0, -1)));
// Names, places and institutions that are also ordinary words, in Norwegian
// ("fra nord", "hans", "i helga"; backlog 14.1) or English ("even", "odd").
// These need a capital letter. Every other name is a name in small letters
// too: three of three test users took "kari" to be replaced with "Kari" (28 Dec
// 2026).
const ALSO_ORDINARY = new Set(`nord vid bi mf moss skien rena hamar førde molde asker viken innlandet
alf bjørn brage dag even gro hans helga helge inga jan jo kai lene liv mats mia odd per rune sander tone tor tore vilja åse`.split(/\s+/));
const isOrdinaryToo = (key) => ALSO_ORDINARY.has(key) || (!NAME_SET.has(key) && nameIn(key) && ALSO_ORDINARY.has(key.slice(0, -1)));

// Words that say someone was the only one ("den eneste fra mitt studium"):
// with a study programme or a background beside it, one person is left
// (Saunders, Kitzinger and Kitzinger 2015, jigsaw identification; plan 5,
// week 6). "Det eneste" is about a thing and is not looked for,
// and in the person's own words it names a code, not a person. The word
// that says which one goes with it ("den eneste samiske"), or that detail
// would stay readable beside the placeholder. A name keeps its own row.
const FEW_WORDS = 'fra|frå|som|i|på|med|av|til|og|eller|er|var|from|in|who|that|with|of|to|and|or|is|was';
const ONLY_ONE = [
  new RegExp(`(?<!\\p{L})[Dd]en (?:eneste|einaste)(?: (?!(?:${FEW_WORDS})(?!\\p{L}))\\p{Ll}[\\p{L}-]*)?(?!\\p{L})`, 'gu'),
  /(?<!\p{L})[Tt]he only (?:[\p{L}-]+ )?(?:one|student|person|woman|man|girl|boy)(?!\p{L})/gu,
];
const onlyOneIn = (text) => ONLY_ONE.flatMap((pattern) => [...text.matchAll(pattern)].map((m) => ({ word: m[0], start: m.index })));

const WORD = /[\p{L}\p{N}][\p{L}\p{N}-]*/gu;
const SENTENCE_END = /[.!?:;\n«"“(]\s*$/;

// The key a word is decided by: the same word in any case is one word.
export const keyOf = (word) => lower(word.trim());

// Why one word was found, or [] when nothing points to it. atStart: the
// word starts a sentence, where a capital letter says nothing.
export function reasonsFor(word, atStart) {
  const key = lower(word);
  const capital = /^\p{Lu}/u.test(word);
  const reasons = [];
  const ordinary = !capital && isOrdinaryToo(key);
  if (nameIn(key) && !ordinary) reasons.push('name');
  if (PLACE_SET.has(key) && !ordinary) reasons.push('place');
  if (INSTITUTION_SET.has(key) && !ordinary) reasons.push('institution');
  if (COURSE_CODE.test(word)) reasons.push('course');
  if (capital && !atStart && !reasons.length && word.length > 1) reasons.push('capital');
  return reasons;
}

export function kindFor(reasons) {
  if (reasons.includes('name')) return KINDS.PERSON;
  if (reasons.includes('place') || reasons.includes('institution')) return KINDS.PLACE;
  if (reasons.includes('course')) return KINDS.COURSE;
  return KINDS.DETAIL;
}

// Every word in one text that a rule finds: [{ word, start, reasons }].
export function wordsIn(text) {
  return everyWordIn(text).filter((w) => w.reasons.length);
}

// Looking through a whole file takes 0.2 s on a slow laptop, and it came on
// top of drawing the first step (version 1.3). So the answers can be looked
// through a few at a time before that, while the method is being chosen;
// findWords then finds them done. Only the open file's answers are kept.
const lookedThrough = new Map(); // text -> its words
const AT_A_TIME = 40;
let filesLookedAt = 0;

export async function lookThroughAhead(texts, pause) {
  lookedThrough.clear();
  const mine = ++filesLookedAt;
  for (let i = 0; i < texts.length; i += AT_A_TIME) {
    await pause();
    if (mine !== filesLookedAt) return; // another file was opened
    for (const text of texts.slice(i, i + AT_A_TIME)) lookedThrough.set(text, readWords(text));
  }
}

const everyWordIn = (text) => lookedThrough.get(text) ?? readWords(text);

// Every word in one text with the reasons a rule finds, [] for most.
function readWords(text) {
  // Only what stands between two words can end a sentence, so only that is
  // looked at (plan 5, week 6: reading everything before each word again
  // took a third of the wait when a method opens on a slow laptop).
  let lastEnd = 0;
  return [...text.matchAll(WORD)].map((match) => {
    const atStart = match.index === 0 || SENTENCE_END.test(text.slice(lastEnd, match.index));
    lastEnd = match.index + match[0].length;
    return { word: match[0], start: match.index, reasons: reasonsFor(match[0], atStart) };
  });
}

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Where a word or phrase the person added appears in one text.
export function phraseIn(text, phrase) {
  const pattern = new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(phrase.trim())}(?![\\p{L}\\p{N}])`, 'giu');
  return [...text.matchAll(pattern)].map((m) => ({ word: m[0], start: m.index }));
}

// Every use of a word or phrase in the texts: [{ i, word, start, length }].
// Most texts do not hold it, so they are passed over before the slow search.
function placesOf(texts, phrase) {
  const key = keyOf(phrase);
  return texts.flatMap(({ text }, i) => (lower(text).includes(key) ? phraseIn(text, phrase).map(({ word, start }) => ({ i, word, start, length: word.length })) : []));
}

// The words that begin with what was typed and go on: "Tøyenbadet" for
// "Tøyen". They are other words, so replacing leaves them as they are.
const SHORTEST = 3;
function longerWords(texts, phrase, shown) {
  const key = keyOf(phrase);
  if (key.length < SHORTEST) return [];
  const longer = new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(key)}[\\p{L}\\p{N}]+`, 'giu');
  return [...new Set(texts.flatMap(({ text }, i) => (lower(text).includes(key) ? [...shown(text, i).matchAll(longer)].map((m) => m[0]) : [])))];
}

// texts: [{ text, personId (null for the person's own text), where }].
// own: words and phrases the person added. Returns one row per word, most
// used first: { key, word, reasons, kind, uses, students, places: [{ i,
// start, length }] }, where i indexes texts.
const MOSTLY = 5;

export function findWords(texts, own = []) {
  const rows = new Map();
  const note = (key, word, reasons, i, start) => {
    let row = rows.get(key);
    if (!row) {
      row = { key, word, reasons: [], uses: 0, people: new Set(), places: [] };
      rows.set(key, row);
    }
    for (const reason of reasons) if (!row.reasons.includes(reason)) row.reasons.push(reason);
    row.uses += 1;
    if (/^\p{Lu}/u.test(word) && /^\p{Ll}/u.test(row.word)) row.word = word; // "Kari" names the row, also where "kari" came first
    if (texts[i].personId !== null) row.people.add(texts[i].personId);
    row.places.push({ i, start, length: word.length });
  };
  // A word that also appears in small letters is an ordinary word at the
  // start of a sentence ("Men", "Jeg"), so a capital letter alone says
  // nothing about it.
  const ordinary = new Set();
  // A word found by its capital letter in the middle of a sentence is
  // also used at the start of one; those uses count too, since they show
  // the same word.
  const atSentenceStart = [];
  texts.forEach(({ text }, i) => {
    for (const { word, start, reasons } of everyWordIn(text)) {
      if (/^\p{Ll}/u.test(word)) ordinary.add(word);
      if (reasons.length) note(keyOf(word), word, reasons, i, start);
      else if (/^\p{Lu}/u.test(word)) atSentenceStart.push({ key: keyOf(word), word, i, start });
    }
    // A phrase the person added over the same words is the one to decide on.
    const added = own.flatMap((phrase) => phraseIn(text, phrase).map(({ word, start }) => ({ from: start, to: start + word.length })));
    const covered = (from, length) => added.some((a) => from < a.to && from + length > a.from);
    if (texts[i].personId !== null) for (const { word, start } of onlyOneIn(text)) if (!covered(start, word.length)) note(keyOf(word), word, ['only'], i, start);
    for (const phrase of own) for (const { word, start } of phraseIn(text, phrase)) note(keyOf(phrase), phrase.trim(), ['own'], i, start);
  });
  const inSentence = new Map([...rows].map(([key, row]) => [key, row.uses]));
  for (const { key, word, i, start } of atSentenceStart) if (rows.has(key)) note(key, word, [], i, start);
  // A word nearly always at the start of a sentence ("Ja", 382 times at the
  // start and 3 in the middle) is an ordinary word, like "Men".
  const mostlyAtStart = (key, row) => row.uses - inSentence.get(key) > MOSTLY * inSentence.get(key);
  for (const [key, row] of rows) {
    row.reasons = row.reasons.filter((r) => r !== 'capital' || !(ordinary.has(key) || mostlyAtStart(key, row)));
    if (!row.reasons.length) rows.delete(key);
    else row.places.sort((a, b) => a.i - b.i || a.start - b.start);
  }
  for (const phrase of own) {
    const key = keyOf(phrase);
    if (!rows.has(key)) rows.set(key, { key, word: phrase.trim(), reasons: ['own'], uses: 0, people: new Set(), places: [] });
  }
  return [...rows.values()]
    .map(({ people, ...row }) => ({ ...row, kind: kindFor(row.reasons), students: people.size }))
    .sort((a, b) => b.uses - a.uses || a.key.localeCompare(b.key, 'nb'));
}

// Whether only the uses of a found word with a capital letter are that word:
// "Per" but not "per", and a word with nothing but its capital to go by.
export const capitalOnly = (row) => /^\p{Lu}/u.test(row.word) && !row.reasons.includes('own')
  && (isOrdinaryToo(row.key) || row.reasons.every((reason) => reason === 'capital'));

// The words still to check in one text, for the marks while reading:
// pieces { text, check }. keys: the keys not yet decided, a Set, or a Map
// whose value says that only uses with a capital letter count ("Per" is a
// name, "per" is not).
export function wordsToCheckIn(text, keys) {
  const counts = (word) => keys.has(keyOf(word)) && !(keys instanceof Map && keys.get(keyOf(word)) && !/^\p{Lu}/u.test(word));
  const found = everyWordIn(text).filter(({ word }) => counts(word)).map(({ word, start }) => ({ start, end: start + word.length }));
  for (const key of keys.keys()) if (/\s/u.test(key)) for (const { word, start } of phraseIn(text, key)) found.push({ start, end: start + word.length });
  found.sort((a, b) => a.start - b.start || b.end - a.end);
  const pieces = [];
  let at = 0;
  for (const { start, end } of found) {
    if (start < at) continue;
    if (start > at) pieces.push({ text: text.slice(at, start), check: false });
    pieces.push({ text: text.slice(start, end), check: true });
    at = end;
  }
  if (at < text.length) pieces.push({ text: text.slice(at), check: false });
  return pieces;
}

// The texts to check in one project: every paragraph of the answers, and
// the person's own text that could go out with them (memos, code names,
// code card definitions and rules, category names, what makes a category
// different, what separates two categories, notes on quotes and the
// method choices draft as edited).
export function projectTexts(project, units) {
  const own = (text, where) => (text?.trim() ? [{ text, personId: null, where }] : []);
  return [
    ...units.map((u) => ({ text: u.text, personId: u.personId, where: 'answer', id: u.id })),
    ...project.memos.newestFirst().flatMap((m) => own(m.text, 'memo')),
    ...project.codes.names().flatMap((code) => {
      const card = project.codeCards.of(code);
      return [...own(code, 'code name'), ...own(card.definition, 'code definition'), ...own(card.rule, 'coding rule')];
    }),
    ...project.categories.categories.flatMap((c) => [...own(c.name, 'category name'), ...own(c.difference, 'what makes a category different'), ...own(c.definition, 'definition of a theme'),
      ...analysisTexts(c).flatMap((t) => own(t, 'analysis of a category')), ...own(c.condensate, 'condensate of a category'),
      ...project.categories.propertiesOf(c).flatMap((p) => [...own(p.name, 'property of a category'), ...own(p.from, 'range of a property'), ...own(p.to, 'range of a property')])]),
    ...Object.values(project.categories.pairs).flatMap((text) => own(text, 'what separates two categories')),
    ...(project.quotes?.quotes ?? []).flatMap((q) => own(q.note, 'note on a quote')),
    ...own(project.report?.draft, 'methods section draft'),
    ...(project.matrix?.all() ?? []).flatMap((cell) => own(cell.text, 'summary in the framework matrix')),
  ];
}

// What a placeholder is called for each kind of word: [person 1].
export const PLACEHOLDER_NAMES = Object.freeze({ [KINDS.PERSON]: 'person', [KINDS.PLACE]: 'place', [KINDS.COURSE]: 'course', [KINDS.DETAIL]: 'detail' });
// What a placeholder hides, for a screen reader: "hides a name".
export const HIDES = Object.freeze({ [KINDS.PERSON]: 'a name', [KINDS.PLACE]: 'a place or institution', [KINDS.COURSE]: 'a course code', [KINDS.DETAIL]: 'a detail' });

// The person's own text belongs to no student, so it numbers its
// placeholders on its own.
const OWN_TEXT = '';
const scopeOf = (personId) => personId ?? OWN_TEXT;

// The person's decisions, kept with the project. Words are kept by key so
// the decisions never need the answers' text; the audit trail never names
// the word, so it can be shared without the identifiers.
//
// replaced: { key: { kind, form, exactCase, numbers: { personId: n }, label,
// byUse } }. byUse is null when every use is replaced; when the person
// decides use by use it is { useId: 'replace' or 'keep' }, where a use is
// "paragraph id#n", the nth use of the word in that paragraph. Uses in the
// person's own text have no paragraph and are always replaced.
// A placeholder is numbered per kind within one student's answers, so the
// same word has the same label everywhere in that student's answers, and
// "[person 1]" in two students may hide two different people. label, when
// the person has rewritten it, is used for every student instead.
export class Deidentification {
  // notIdentifying: { key: true }; own: [word or phrase]. toCheck, the
  // words marked while reading (key: whether only its uses with a capital
  // letter count), is worked out by the workspace and never saved.
  constructor({ notIdentifying = {}, own = [], replaced = {} } = {}) {
    this.notIdentifying = { ...notIdentifying };
    this.toCheck = null;
    this.own = [...own];
    this.replaced = structuredClone(replaced);
  }

  static fromJSON(json) { return new Deidentification(json ?? {}); }

  isChecked(key) {
    const entry = this.replaced[key];
    return Boolean(this.notIdentifying[key] || (entry && (!entry.byUse || entry.allDecided)));
  }

  isReplaced(key) { return Boolean(this.replaced[key]); }

  // Replaces every use of the row's word. texts: as given to findWords,
  // so each use names its student. A word that is itself only with a
  // capital letter is replaced only there, so "Per" never takes "per".
  replace(row, texts) {
    const entry = { kind: row.kind, form: row.word, exactCase: capitalOnly(row), numbers: {}, label: null, byUse: null, allDecided: false };
    this.replaced = { ...this.replaced, [row.key]: entry };
    for (const { i } of row.places) this.#numberFor(row.key, texts[i].personId);
    return entry;
  }

  // Decide each use of the word in the answers on its own. Until a use is
  // decided it shows as written.
  // A word that is replaced already starts with every use replaced, so none
  // of them is readable again before the person has said so.
  replaceByUse(row, texts) {
    const covered = this.isReplaced(row.key);
    const entry = this.replace(row, texts);
    entry.byUse = covered ? Object.fromEntries(this.usesOf(row.key, texts).map(({ useId }) => [useId, 'replace'])) : {};
    entry.allDecided = covered;
    return entry;
  }

  // Replaces a word also where it is written in small letters.
  replaceSmallLetters(key, texts) {
    this.replaced = { ...this.replaced, [key]: { ...this.replaced[key], exactCase: false } };
    texts.forEach(({ text, personId }) => { if (this.#matches(text, key).length) this.#numberFor(key, personId); });
  }

  // How each word stands in the texts as they show now, not what was decided
  // about it: { key: { readable, replaced, small } }. small: uses in small
  // letters that a replaced word leaves readable. (28 Dec 2026: a word that
  // was nowhere was listed as "1 replaced".)
  standing(rows, texts) {
    const seen = new Map();
    const placeholdersIn = (i) => {
      if (!seen.has(i)) seen.set(i, this.segments(texts[i].text, texts[i].personId, texts[i].id ?? null).filter((piece) => piece.label));
      return seen.get(i);
    };
    const covered = ({ i, start }) => placeholdersIn(i).some((piece) => piece.start <= start && start < piece.end);
    return Object.fromEntries(rows.map((row) => {
      const uses = [...row.places, ...this.#otherLetters(row, texts)];
      const replaced = uses.filter(covered).length;
      return [row.key, { replaced, readable: uses.length - replaced, small: this.#smallLetters(row.key, texts).filter((use) => !covered(use)).length }];
    }));
  }

  // Uses in small or capital letters that no rule finds ("exphil1000") but
  // that are replaced with the word.
  #otherLetters(row, texts) {
    const entry = this.replaced[row.key];
    if (!entry || entry.exactCase || /\s/u.test(row.key)) return [];
    const found = new Set(row.places.map(({ i, start }) => `${i}:${start}`));
    return placesOf(texts, entry.form).filter(({ i, start }) => !found.has(`${i}:${start}`));
  }

  #smallLetters(key, texts) {
    const entry = this.replaced[key];
    if (!entry?.exactCase || entry.byUse) return [];
    return placesOf(texts, entry.form).filter(({ word }) => !sameCapital(word, entry.form));
  }

  // What replacing a typed word or phrase would do: { readable, replaced:
  // its uses, each { i, start, length }; students; longer: words that begin
  // with it and would stay readable }.
  lookUp(phrase, texts) {
    const uses = placesOf(texts, phrase);
    const standing = uses.map((use) => ({ use, hidden: this.segments(texts[use.i].text, texts[use.i].personId, texts[use.i].id ?? null).some((piece) => piece.label && piece.start <= use.start && use.start < piece.end) }));
    const readable = standing.filter(({ hidden }) => !hidden).map(({ use }) => use);
    return {
      readable,
      replaced: uses.length - readable.length,
      students: new Set(readable.map(({ i }) => texts[i].personId).filter((id) => id !== null)).size,
      longer: longerWords(texts, phrase, (text, i) => this.shown(text, texts[i].personId, texts[i].id ?? null)),
    };
  }

  // Plan 5, week 3: a copy in which every word nobody has decided on shows
  // as a placeholder too, for text that leaves the analysis (the report and
  // saved files). rows: from findWords; texts: as given to findWords. The
  // project's own decisions are not touched.
  withUncheckedCovered(rows, texts) {
    const copy = new Deidentification(this.toJSON());
    for (const row of rows.filter((r) => !this.isChecked(r.key))) {
      if (!copy.isReplaced(row.key)) copy.replace(row, texts);
      copy.replaced[row.key].unchecked = true;
    }
    return copy;
  }

  // Whether one use of a replaced word shows as its placeholder. Decided
  // use by use, an undecided use is covered only in the copy above.
  #hides(entry, useId) {
    if (!entry.byUse || useId === null) return true;
    return entry.byUse[useId] === 'replace' || Boolean(entry.unchecked && !entry.byUse[useId]);
  }

  isByUse(key) { return Boolean(this.replaced[key]?.byUse); }

  decideUse(key, useId, choice, texts) {
    const entry = this.replaced[key];
    entry.byUse = { ...entry.byUse, [useId]: choice };
    entry.allDecided = this.usesOf(key, texts).every((use) => entry.byUse[use.useId]);
  }

  // Every use of a replaced word in the answers: { i, useId, start, length },
  // where i indexes texts. Found the same way the text is shown.
  usesOf(key, texts) {
    return texts.flatMap(({ text, id }, i) => (id === undefined ? [] : this.#matches(text, key).map((m) => ({ i, useId: `${id}#${m.n}`, start: m.start, length: m.end - m.start }))));
  }

  // Each use of one replaced word in a text, numbered from 1.
  #matches(text, key) {
    const entry = this.replaced[key];
    return phraseIn(text, entry.form)
      .filter(({ word }) => !entry.exactCase || sameCapital(word, entry.form))
      .map(({ word, start }, k) => ({ key, start, end: start + word.length, n: k + 1 }));
  }

  unreplace(key) {
    const { [key]: _gone, ...rest } = this.replaced;
    this.replaced = rest;
  }

  // A label of the person's own, such as "[a lecturer]". Throws for an
  // empty label or one that still holds the word it hides.
  relabel(key, text) {
    const clean = text.trim();
    if (!clean) throw new Error('Type a label first, or Undo to go back to the numbered one.');
    const entry = this.replaced[key];
    if (lower(clean).includes(key)) throw new Error('The label still holds the word it hides.');
    const label = /^\[.*\]$/u.test(clean) ? clean : `[${clean}]`;
    this.replaced = { ...this.replaced, [key]: { ...entry, label } };
    return label;
  }

  unlabel(key) {
    this.replaced = { ...this.replaced, [key]: { ...this.replaced[key], label: null } };
  }

  // The label a word shows in one student's answers.
  labelFor(key, personId) {
    const entry = this.replaced[key];
    return entry.label ?? `[${PLACEHOLDER_NAMES[entry.kind]} ${this.#numberFor(key, personId)}]`;
  }

  // The placeholder a word not yet replaced would show in one student's
  // answers, without replacing it (design round 42: Replace previews it).
  previewLabel(row, personId) {
    if (this.replaced[row.key]) return this.labelFor(row.key, personId);
    const scope = scopeOf(personId);
    const used = Object.values(this.replaced).filter((e) => e.kind === row.kind).map((e) => e.numbers[scope] ?? 0);
    return `[${PLACEHOLDER_NAMES[row.kind]} ${Math.max(0, ...used) + 1}]`;
  }

  // The labels a word shows, one per student, in number order.
  labelsOf(key) {
    const entry = this.replaced[key];
    if (entry.label) return [entry.label];
    return [...new Set(Object.values(entry.numbers))].sort((a, b) => a - b).map((n) => `[${PLACEHOLDER_NAMES[entry.kind]} ${n}]`);
  }

  // One text as it shows in the project: plain pieces { text } and
  // placeholders { label, kind, key, start, end }. The original text is never changed.
  // textId: the paragraph's id, or null for the person's own text.
  segments(text, personId, textId = null) {
    const found = [];
    const small = lower(text);
    for (const [key, entry] of Object.entries(this.replaced)) {
      if (!small.includes(key)) continue;
      for (const match of this.#matches(text, key)) {
        if (this.#hides(entry, textId === null ? null : `${textId}#${match.n}`)) found.push(match);
      }
    }
    found.sort((a, b) => a.start - b.start || b.end - a.end);
    const pieces = [];
    let at = 0;
    for (const { key, start, end } of found) {
      if (start < at) continue; // inside a longer phrase already replaced
      if (start > at) pieces.push({ text: text.slice(at, start) });
      pieces.push({ label: this.labelFor(key, personId), kind: this.replaced[key].kind, key, start, end, ...(this.replaced[key].unchecked ? { unchecked: true } : {}) });
      at = end;
    }
    if (at < text.length) pieces.push({ text: text.slice(at) });
    return pieces;
  }

  // The text with its placeholders, as plain text.
  shown(text, personId, textId = null) {
    return this.segments(text, personId, textId).map((p) => p.label ?? p.text).join('');
  }

  // The next free number for this kind in this student's answers, kept so
  // a label never changes once given.
  #numberFor(key, personId) {
    const entry = this.replaced[key];
    const scope = scopeOf(personId);
    if (entry.numbers[scope]) return entry.numbers[scope];
    const used = Object.values(this.replaced).filter((e) => e.kind === entry.kind).map((e) => e.numbers[scope] ?? 0);
    entry.numbers[scope] = Math.max(0, ...used) + 1;
    return entry.numbers[scope];
  }

  toJSON() { return { notIdentifying: this.notIdentifying, own: this.own, replaced: this.replaced }; }
}

// Whether a use has the capital letter the word was found by.
function sameCapital(word, form) {
  return /^\p{Lu}/u.test(word) === /^\p{Lu}/u.test(form);
}
