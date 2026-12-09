// Unusual answers: the ones whose closest answer from another person is
// still far away. They are easy to miss when you follow similar answers.
// An answer that repeats a whole sentence someone else said is not
// unusual, even when the rest of it pulls its meaning elsewhere.
import { wordCount } from './units.js';
import { saysEnough } from './wordCounts.js';

const SHARE = 0.05;
const MIN_WORDS = 8; // very short answers are lonely only because they say little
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
    .filter(({ i }) => wordCount(units[i].text) >= MIN_WORDS && saysEnough(units[i].text) && !repeating.has(i))
    .sort((a, b) => a.best - b.best);
  return candidates.slice(0, Math.ceil(units.length * SHARE));
}
