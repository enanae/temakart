// The shape of the data, before a method is chosen (shape check, 6 Dec
// 2026): how many answers and students, how long the answers are, how many
// are a few words or a list. Counts only, never the answers' text, so it is
// safe to show before de-identification.
import { wordCount } from './overview.js';

// Length bands in words: [label, lowest, highest].
export const BANDS = Object.freeze([
  ['1 to 4 words', 1, 4],
  ['5 to 9', 5, 9],
  ['10 to 19', 10, 19],
  ['20 to 39', 20, 39],
  ['40 or more', 40, Infinity],
]);
export const SHORT_WORDS = 4;

const median = (numbers) => {
  const sorted = [...numbers].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
};

// A list: two or more lines that start with a dash, a bullet or a number.
export function isList(text) {
  return (String(text).match(/^\s*(?:[-–•*]|\d+[.)])\s+\S/gm) ?? []).length >= 2;
}

function shapeOf(answers) {
  const words = answers.map((a) => wordCount(a.text));
  return {
    answers: answers.length,
    medianWords: median(words),
    short: words.filter((w) => w > 0 && w <= SHORT_WORDS).length,
    lists: answers.filter((a) => isList(a.text)).length,
    bands: BANDS.map(([, low, high]) => words.filter((w) => w >= low && w <= high).length),
  };
}

// answers: [{ personId, question, text }].
export function dataShape(answers) {
  const questions = [...new Set(answers.map((a) => a.question))];
  return {
    ...shapeOf(answers),
    students: new Set(answers.map((a) => a.personId)).size,
    questions: questions.map((question) => ({ question, ...shapeOf(answers.filter((a) => a.question === question)) })),
  };
}
