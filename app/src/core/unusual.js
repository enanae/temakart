// Unusual answers: the ones whose closest answer from another person is
// still far away. They are easy to miss when you follow similar answers.
// An answer that repeats a whole sentence someone else said is not
// unusual, even when the rest of it pulls its meaning elsewhere.
// Short answers count like any other (design round "Short answers and
// non-answers", 9 Dec): on the made-up survey and interviews no non-answer
// came out as an outlier, and short real ones did ("Det har gjort meg litt
// mer kynisk, ærlig talt"). Answers the person set aside as non-answers are
// left out where the list is shown.
import { wordCount } from './units.js';

const SHARE = 0.05;
const MIN_SENTENCE_WORDS = 5; // shorter sentences ("Ja, det stemmer.") are shared by chance

function sentencesOf(text) {
  return text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.toLocaleLowerCase().replace(/[^\p{L}\p{N}\s]/gu, '').replace(/\s+/g, ' ').trim())
    .filter((s) => wordCount(s) >= MIN_SENTENCE_WORDS);
}

// Indexes of units that share a sentence with a unit from another person.
function repeatingUnits(units) {
  const peopleBySentence = new Map();
  units.forEach((unit) => {
    for (const sentence of sentencesOf(unit.text)) {
      if (!peopleBySentence.has(sentence)) peopleBySentence.set(sentence, new Set());
      peopleBySentence.get(sentence).add(unit.personId);
    }
  });
  return new Set(units
    .map((unit, i) => (sentencesOf(unit.text).some((s) => peopleBySentence.get(s).size > 1) ? i : -1))
    .filter((i) => i >= 0));
}

export function unusualUnits(units, neighbours) {
  const repeating = repeatingUnits(units);
  const candidates = units
    .map((unit, i) => ({ i, best: neighbours[i][0]?.[1] ?? 0 }))
    .filter(({ i }) => !repeating.has(i))
    .sort((a, b) => a.best - b.best);
  return candidates.slice(0, Math.ceil(units.length * SHARE));
}
