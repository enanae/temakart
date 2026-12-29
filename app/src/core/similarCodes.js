// The codes in one row where similar ones stand beside each other (28 Dec
// 2026). In a list by size, two codes that say the same stood 56 rows apart
// at the median, so the second one had to be remembered. Every code gets
// neighbours this way and no pair is pointed out as the same: that is for
// the person to judge.
//
// Average-linkage clustering, read off as one row (seriation: Bertin's
// reorderable matrix; Eisen et al. 1998), each half turned so that the two
// codes that meet are the more similar ends.
import { dot } from './neighbours.js';

const length = (v) => Math.hypot(...v) || 1;
const unit = (v) => { const l = length(v); return Array.from(v, (x) => x / l); };

function mean(vectors) {
  const sum = new Array(vectors[0].length).fill(0);
  for (const v of vectors) for (let d = 0; d < sum.length; d += 1) sum[d] += v[d];
  return sum.map((x) => x / vectors.length);
}

// codes: [{ name, words, answers }], words the embedding of the code's name,
// answers the embeddings of the answers that have it. The name says what the
// person meant and the answers what they put there; together they found 20 of
// 22 made-up pairs side by side, the names alone 9 and the answers alone 14.
export function codeVectors(codes) {
  const all = codes.flatMap(({ answers }) => answers);
  const middle = all.length ? mean(all) : null; // what every answer shares tells no codes apart
  return codes.map(({ words, answers }) => ({
    words: unit(words),
    answers: answers.length ? unit(mean(answers).map((x, d) => x - middle[d])) : null,
  }));
}

const similarity = (a, b) => dot(a.words, b.words) + (a.answers && b.answers ? dot(a.answers, b.answers) : 0);

const reversed = (row) => [...row].reverse();
function joined(one, other, near) {
  const ways = [[one, other], [reversed(one), other], [one, reversed(other)], [reversed(one), reversed(other)]];
  const meet = ([a, b]) => near[a.at(-1)][b[0]];
  return ways.reduce((best, way) => (meet(way) > meet(best) ? way : best)).flat();
}

// The names of the codes, similar ones side by side.
export function bySimilarity(codes) {
  if (codes.length < 3) return codes.map(({ name }) => name);
  const vectors = codeVectors(codes);
  const near = vectors.map((a) => vectors.map((b) => similarity(a, b)));
  const rows = codes.map((_, i) => [i]);
  const between = near.map((line) => [...line]); // average similarity of two rows
  const open = new Set(rows.keys());
  const nearest = (i) => {
    let best = -1;
    for (const j of open) if (j !== i && (best < 0 || between[i][j] > between[i][best])) best = j;
    return best;
  };
  // Nearest-neighbour chain (Murtagh 1983): the same tree without looking
  // through every pair for each join.
  let chain = [];
  while (open.size > 1) {
    if (!chain.length) chain = [open.values().next().value];
    const i = chain.at(-1);
    const before = chain.at(-2);
    const found = nearest(i);
    const j = before !== undefined && between[i][before] >= between[i][found] ? before : found;
    if (j !== before) { chain.push(j); continue; }
    chain = chain.slice(0, -2);
    for (const k of open) {
      if (k === i || k === j) continue;
      between[i][k] = (between[i][k] * rows[i].length + between[j][k] * rows[j].length) / (rows[i].length + rows[j].length);
      between[k][i] = between[i][k];
    }
    rows[i] = joined(rows[i], rows[j], near);
    open.delete(j);
  }
  return rows[open.values().next().value].map((i) => codes[i].name);
}

// The codes most like what a person has typed for an answer (29 Dec 2026), so
// that a code they have already is seen before a second one is made for the
// same idea. Three likenesses are added: of the typed words to the code's name,
// of the typed words to the code's answers, and of this answer to them.
// Measured on 24 made-up pairs of names for one idea among 112 codes: the
// code was among the first three for 50 % by the names alone, 86 to 93 % so.
// codes: [{ name, words, answers }], answers without the one typed for.
export function codesLikeTyped(codes, { typed, answer = null }) {
  const all = codes.flatMap(({ answers }) => answers);
  const middle = all.length ? mean(all) : null;
  const apart = (v) => unit(Array.from(v, (x, d) => x - middle[d]));
  const words = unit(typed);
  const here = answer && middle ? apart(answer) : null;
  const likeness = ({ words: name, answers }) => {
    const byName = dot(words, unit(name));
    if (!answers.length) return byName;
    const typical = mean(answers);
    return byName + dot(words, unit(typical)) + (here ? dot(here, apart(typical)) : 0);
  };
  return codes.map((code) => [code.name, likeness(code)]).sort((a, b) => b[1] - a[1]).map(([name]) => name);
}
