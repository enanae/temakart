// Design round 13 (direction 4 of the shape check): one honest account of
// how the computer reads the answers, in the project overview. This part
// holds what can be counted; ui/coding/howItReads.js draws it.
import { dot } from './neighbours.js';

// Sentence pairs run through paraphrase-multilingual-MiniLM-L12-v2 on
// 6 Dec 2026 (round 13). Kept as measured; another model scores them
// differently, so the overview names the model they belong to.
export const MEASURED_WITH = 'paraphrase-multilingual-MiniLM-L12-v2';
export const MISSES = [
  { a: 'Samarbeidet i gruppa fungerte veldig godt.', b: 'Samarbeidet i gruppa fungerte ikke i det hele tatt.', score: 0.25, works: true, what: 'Tells “not” apart: opposite opinions on the same topic land far apart.' },
  { a: 'Jeg likte å jobbe tverrfaglig.', b: 'Jeg hatet å jobbe tverrfaglig.', score: 0.41, works: true, what: 'Keeps liked and hated apart, less clearly.' },
  { a: 'Jeg likte å jobbe tverrfaglig.', b: 'Det var gøy å samarbeide med folk fra andre fag.', score: 0.69, works: true, what: 'Finds the same opinion in other words, though only as “Loosely similar”.' },
  { a: 'Vi lærte mye av hverandre.', b: 'Jeg fikk et nytt blikk på mitt eget fag.', score: 0.28, works: false, what: 'Misses two ways of saying what was learned that you might code together.' },
  { a: 'Det var kjempebra, NOT.', b: 'Det var kjempebra.', score: 0.68, works: false, what: 'Misses irony: scores both as praise.' },
  { a: 'Ja.', b: 'Nei.', score: 0.46, works: false, what: 'One-word answers: “yes” and “no” score as alike as “yes” and a real sentence.' },
  { a: 'Tid.', b: 'Det tok altfor mye tid å koordinere gruppa.', score: 0.25, works: false, what: 'Short answers rarely turn up among a long answer’s similar answers.' },
  { a: 'Veilederen var flink.', b: 'Kokken var flink.', score: 0.47, works: false, what: 'A shared sentence frame makes a supervisor and a cook half alike.' },
];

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
