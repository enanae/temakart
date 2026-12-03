// Unusual answers: the ones whose closest answer from another person is
// still far away. They are easy to miss when you follow similar answers.
import { wordCount } from './units.js';

const SHARE = 0.05;
const MIN_WORDS = 8; // very short answers are lonely only because they say little

export function unusualUnits(units, neighbours) {
  const candidates = units
    .map((unit, i) => ({ i, best: neighbours[i][0]?.[1] ?? 0 }))
    .filter(({ i }) => wordCount(units[i].text) >= MIN_WORDS)
    .sort((a, b) => a.best - b.best);
  return candidates.slice(0, Math.ceil(units.length * SHARE));
}
