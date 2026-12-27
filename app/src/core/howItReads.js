// Design round 13 (direction 4 of the shape check): one honest account of
// how the computer reads the answers, in the project overview. This part
// holds what can be counted; ui/coding/howItReads.js draws it.
import { dot } from './neighbours.js';

// Sentence pairs run through the full model on 6 Dec 2026 (round 13) and the
// Norwegian model on 27 Dec 2026. Kept as measured; the light model scores
// them as the full one does.
const FULL_MODEL = 'paraphrase-multilingual-MiniLM-L12-v2';
const NORWEGIAN_MODEL = 'nb-sbert-v2-base';
const MISSES = [
  { a: 'Samarbeidet i gruppa fungerte veldig godt.', b: 'Samarbeidet i gruppa fungerte ikke i det hele tatt.', full: 0.25, norwegian: 0.16, works: true, what: 'Tells “not” apart: opposite opinions on the same topic land far apart.' },
  { a: 'Jeg likte å jobbe tverrfaglig.', b: 'Jeg hatet å jobbe tverrfaglig.', full: 0.41, norwegian: 0.22, works: true, what: 'Keeps liked and hated apart, less clearly.' },
  { a: 'Jeg likte å jobbe tverrfaglig.', b: 'Det var gøy å samarbeide med folk fra andre fag.', full: 0.69, norwegian: 0.62, works: true, what: 'Finds the same opinion in other words.' },
  { a: 'Vi lærte mye av hverandre.', b: 'Jeg fikk et nytt blikk på mitt eget fag.', full: 0.28, norwegian: 0.29, works: false, what: 'Misses two ways of saying what was learned that you might code together.' },
  { a: 'Det var kjempebra, NOT.', b: 'Det var kjempebra.', full: 0.68, norwegian: 0.89, works: false, what: 'Misses irony: scores both as praise.' },
  { a: 'Ja.', b: 'Nei.', full: 0.46, norwegian: 0.53, works: false, what: 'One-word answers: “yes” and “no” score as alike as “yes” and a real sentence.' },
  { a: 'Tid.', b: 'Det tok altfor mye tid å koordinere gruppa.', full: 0.25, norwegian: 0.20, works: false, what: 'Short answers rarely turn up among a long answer’s similar answers.' },
  { a: 'Veilederen var flink.', b: 'Kokken var flink.', full: 0.47, norwegian: 0.59, works: false, what: 'A shared sentence frame makes a supervisor and a cook half alike.' },
];

// The pairs as the project's model scores them: { modelId, pairs: [{ a, b,
// score, works, what }] }.
export function measuredPairs(modelId) {
  const isNorwegian = modelId === NORWEGIAN_MODEL;
  return {
    modelId: isNorwegian ? NORWEGIAN_MODEL : FULL_MODEL,
    pairs: MISSES.map(({ full, norwegian, ...pair }) => ({ ...pair, score: isNorwegian ? norwegian : full })),
  };
}

// Answers that are never among any other student's `shown` closest
// answers: a reader who only follows similar answers never meets them.
// vectors: one normalised vector per answer; people: the student of each.
export function neverSimilar(vectors, people, shown = 5) {
  const met = new Uint8Array(vectors.length);
  for (let i = 0; i < vectors.length; i++) {
    const best = [];
    for (let j = 0; j < vectors.length; j++) {
      if (people[j] === people[i]) continue;
      const s = dot(vectors[i], vectors[j]);
      if (best.length < shown || s > best[best.length - 1][1]) {
        best.push([j, s]);
        best.sort((x, y) => y[1] - x[1]);
        if (best.length > shown) best.pop();
      }
    }
    for (const [j] of best) met[j] = 1;
  }
  const ids = [];
  met.forEach((m, i) => { if (!m) ids.push(i); });
  return ids;
}
