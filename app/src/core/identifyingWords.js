// The words that can identify a student, and why: the lists of names, places
// and institutions, and the few rules beside them. Everything runs in the
// browser; the lists ship with the app. deidentify.js looks for them in texts,
// besideAnswers.js in the columns and the ids of the data file.
import { FIRST_NAME_LIST, SURNAME_LIST, PLACE_LIST } from './nameLists.js';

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
  surname: 'on the list of surnames',
  ending: 'ends as many surnames do',
  place: 'on the list of places',
  institution: 'on the list of universities and colleges',
  course: 'looks like a course code',
  only: 'can point to one person',
  capital: 'a capital letter in the middle of a sentence',
  own: 'added by you',
});

// The versions of the lists, for the audit trail (B4).
export const LIST_VERSION = '2026-12-29';

export const lower = (word) => word.toLowerCase(); // the same as in Norwegian, and much faster than asking for its locale at every word

// The key a word is decided by: the same word in any case is one word.
export const keyOf = (word) => lower(word.trim());

// A longer list from nameLists.js: names; names that are also ordinary words;
// and names with an s that are one ("dans", which is not Dan's).
const longList = (list) => {
  const [names, ordinary, notWithS] = list.split('|').map((part) => new Set(part.split(' ').filter(Boolean)));
  return { names, ordinary, notWithS };
};
const FIRST = longList(FIRST_NAME_LIST);
const SURNAME = longList(SURNAME_LIST);
const PLACE = longList(PLACE_LIST);

const NAME_SET = new Set(FIRST_NAMES.map(lower));
const PLACE_SET = new Set(PLACES.map(lower));
const INSTITUTION_SET = new Set(INSTITUTIONS.map(lower));
// Names, places and institutions that are also ordinary words, in Norwegian
// ("fra nord", "hans", "i helga"; backlog 14.1) or English ("even", "odd").
// These need a capital letter. Every other name is a name in small letters
// too: three of three test users took "kari" to be replaced with "Kari" (28 Dec
// 2026).
const ALSO_ORDINARY = new Set(`nord vid bi mf moss skien rena hamar førde molde asker viken innlandet
alf anna bjørn brage dag even gro hans helga helge inga jan jo kai lene liv mats mia odd per rune sander tone tor tore vilja åse`.split(/\s+/));

// "Karis" is Kari's name too: with a capital letter at the start of a
// sentence no other rule finds it.
const withoutS = (key) => (key.endsWith('s') ? key.slice(0, -1) : null);
const shortHas = (set, key) => set.has(key) || set.has(withoutS(key));
const longHas = (list, key) => list.names.has(key) || (list.names.has(withoutS(key)) && !list.notWithS.has(key));
export const isOrdinaryToo = (key) => ALSO_ORDINARY.has(key) || isOrdinaryInLists(key)
  || (!NAME_SET.has(key) && NAME_SET.has(withoutS(key)) && ALSO_ORDINARY.has(withoutS(key)));
const isPlain = (key) => shortHas(NAME_SET, key) || PLACE_SET.has(key) || [FIRST, SURNAME, PLACE].some((list) => longHas(list, key));
function isOrdinaryInLists(key) {
  return !isPlain(key) && [FIRST, SURNAME, PLACE].some((list) => shortHas(list.ordinary, key));
}

// "Anne-Lise": every part is a name.
const isDoubleName = (key) => key.includes('-') && key.split('-').every((part) => part.length > 1 && !ALSO_ORDINARY.has(part) && (NAME_SET.has(part) || FIRST.names.has(part)));

// Jensen, Isaksson, Jónsdóttir. "Klassen" and "Interessen" end so too, so this
// asks for a capital letter in the middle of a sentence.
const SURNAME_ENDING = /^\p{Lu}\p{L}{2,}(?:sen|son|datter|dottir|dóttir)s?$/u;

// Why one word was found, or [] when nothing points to it. atStart: the
// word starts a sentence, where a capital letter says nothing. A name of the
// longer lists that is also an ordinary word ("Glad", "Dal") needs a capital
// letter that the sentence does not explain.
export function reasonsFor(word, atStart) {
  const key = lower(word);
  const capital = /^\p{Lu}/u.test(word);
  const named = capital && !atStart;
  const ordinary = !capital && isOrdinaryToo(key);
  const listed = (list) => (longHas(list, key) && !ordinary) || (named && shortHas(list.ordinary, key));
  const reasons = [];
  if ((shortHas(NAME_SET, key) && !ordinary) || (listed(FIRST) && !PLACE_SET.has(key)) || isDoubleName(key)) reasons.push('name');
  if ((PLACE_SET.has(key) && !ordinary) || listed(PLACE)) reasons.push('place');
  if (INSTITUTION_SET.has(key) && !ordinary) reasons.push('institution');
  if (!reasons.length && listed(SURNAME)) reasons.push('surname');
  if (!reasons.length && named && SURNAME_ENDING.test(word)) reasons.push('ending');
  if (COURSE_CODE.test(word)) reasons.push('course');
  if (named && !reasons.length && word.length > 1) reasons.push('capital');
  return reasons;
}

export const isName = (reasons) => ['name', 'surname', 'ending'].some((reason) => reasons.includes(reason));

export function kindFor(reasons) {
  if (isName(reasons)) return KINDS.PERSON;
  if (reasons.includes('place') || reasons.includes('institution')) return KINDS.PLACE;
  if (reasons.includes('course')) return KINDS.COURSE;
  return KINDS.DETAIL;
}
