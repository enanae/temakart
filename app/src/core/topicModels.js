// Epic H9: word-based topic models, for comparing with the embedding model.
// They need no embedding model: they count words. All are seeded, and each
// runs its stability check by default (once more with the next seed).
//
//   LDA     latent Dirichlet allocation (Blei, Ng and Jordan 2003), by
//           collapsed Gibbs sampling (Griffiths and Steyvers 2004)
//   NMF     non-negative matrix factorisation of the TF-IDF table (Lee and
//           Seung 1999), multiplicative updates, seeded start
//   GSDMM   the Gibbs sampling Dirichlet multinomial mixture for short
//           texts (Yin and Wang 2014): one topic per text, and it finds the
//           number of topics itself, up to a maximum
//
// Each text gets its main topic (or none, when no topic holds at least
// MAIN_SHARE of it), so topics can be counted, compared with the adjusted
// Rand index and turned into a code like clusters.
import { wordsOf } from './keyness.js';
import { seeded } from './wholeLayout.js';
import { adjustedRand, bestMatches, groupsOf, MOSTLY_SAME } from './clustering.js';

export const TOPIC_METHODS = Object.freeze({ LDA: 'lda', NMF: 'nmf', GSDMM: 'gsdmm' });
export const TOPIC_WORDS = 8;
const MIN_DOCS = 3; // a word must be in at least 3 texts to count
const MAX_SHARE = 0.5; // and in at most half of them
const MAIN_SHARE = 0.4;

// texts: [string]. Returns { docs: [[word index]], vocabulary: [word] }.
export function bagOfWords(texts, stopWords = new Set(), head = null) {
  const tokenised = texts.map((t) => wordsOf(t, head, stopWords).filter((w) => w.length > 1 && !stopWords.has(w)));
  const docFreq = new Map();
  for (const words of tokenised) for (const w of new Set(words)) docFreq.set(w, (docFreq.get(w) ?? 0) + 1);
  const vocabulary = [...docFreq].filter(([, f]) => f >= MIN_DOCS && f <= MAX_SHARE * texts.length).map(([w]) => w).sort();
  const index = new Map(vocabulary.map((w, i) => [w, i]));
  return { docs: tokenised.map((words) => words.filter((w) => index.has(w)).map((w) => index.get(w))), vocabulary };
}

const topWords = (weights, vocabulary) => [...weights.keys()].sort((a, b) => weights[b] - weights[a]).slice(0, TOPIC_WORDS).filter((v) => weights[v] > 0).map((v) => vocabulary[v]);

function draw(weights, random) {
  let total = 0;
  for (const w of weights) total += w;
  let pick = random() * total;
  for (let k = 0; k < weights.length; k++) { pick -= weights[k]; if (pick <= 0) return k; }
  return weights.length - 1;
}

export function lda({ docs, vocabulary }, { k, seed, iterations = 300, alpha = 0.1, beta = 0.01 }) {
  const random = seeded(seed);
  const V = vocabulary.length;
  const docTopic = docs.map(() => new Float64Array(k));
  const topicWord = Array.from({ length: k }, () => new Float64Array(V));
  const topicTotal = new Float64Array(k);
  const z = docs.map((words, d) => words.map((w) => {
    const t = Math.floor(random() * k);
    docTopic[d][t]++; topicWord[t][w]++; topicTotal[t]++;
    return t;
  }));
  const p = new Float64Array(k);
  for (let it = 0; it < iterations; it++) {
    docs.forEach((words, d) => words.forEach((w, i) => {
      const old = z[d][i];
      docTopic[d][old]--; topicWord[old][w]--; topicTotal[old]--;
      for (let t = 0; t < k; t++) p[t] = (docTopic[d][t] + alpha) * ((topicWord[t][w] + beta) / (topicTotal[t] + V * beta));
      const t = draw(p, random);
      z[d][i] = t;
      docTopic[d][t]++; topicWord[t][w]++; topicTotal[t]++;
    }));
  }
  const main = docTopic.map((counts, d) => mainOf(counts, docs[d].length));
  return { main, words: topicWord.map((row) => topWords(row, vocabulary)) };
}

function mainOf(shares, total) {
  if (!total) return -1;
  let best = 0;
  for (let t = 1; t < shares.length; t++) if (shares[t] > shares[best]) best = t;
  return shares[best] / total >= MAIN_SHARE ? best : -1;
}

export function nmf({ docs, vocabulary }, { k, seed, iterations = 200 }) {
  const random = seeded(seed);
  const V = vocabulary.length;
  const n = docs.length;
  const docFreq = new Float64Array(V);
  for (const words of docs) for (const w of new Set(words)) docFreq[w]++;
  // Rows of the TF-IDF table, sparse: [[word, weight]], each row unit length.
  const rows = docs.map((words) => {
    const counts = new Map();
    for (const w of words) counts.set(w, (counts.get(w) ?? 0) + 1);
    const row = [...counts].map(([w, c]) => [w, c * Math.log(n / docFreq[w])]);
    const length = Math.hypot(...row.map(([, x]) => x)) || 1;
    return row.map(([w, x]) => [w, x / length]);
  });
  const W = Array.from({ length: n }, () => Float64Array.from({ length: k }, () => random() + 0.01));
  const H = Array.from({ length: k }, () => Float64Array.from({ length: V }, () => random() + 0.01));
  const tiny = 1e-9;
  for (let it = 0; it < iterations; it++) {
    // H <- H * (W'X) / (W'W H)
    const WtX = Array.from({ length: k }, () => new Float64Array(V));
    rows.forEach((row, d) => { for (const [w, x] of row) for (let t = 0; t < k; t++) WtX[t][w] += W[d][t] * x; });
    const WtW = Array.from({ length: k }, (_, a) => Float64Array.from({ length: k }, (__, b) => W.reduce((s, r) => s + r[a] * r[b], 0)));
    for (let t = 0; t < k; t++) for (let v = 0; v < V; v++) {
      let below = 0;
      for (let u = 0; u < k; u++) below += WtW[t][u] * H[u][v];
      H[t][v] *= WtX[t][v] / (below + tiny);
    }
    // W <- W * (X H') / (W H H')
    const HHt = Array.from({ length: k }, (_, a) => Float64Array.from({ length: k }, (__, b) => { let s = 0; for (let v = 0; v < V; v++) s += H[a][v] * H[b][v]; return s; }));
    rows.forEach((row, d) => {
      const XHt = new Float64Array(k);
      for (const [w, x] of row) for (let t = 0; t < k; t++) XHt[t] += x * H[t][w];
      for (let t = 0; t < k; t++) {
        let below = 0;
        for (let u = 0; u < k; u++) below += W[d][u] * HHt[u][t];
        W[d][t] *= XHt[t] / (below + tiny);
      }
    });
  }
  const main = W.map((weights, d) => (rows[d].length ? mainOf(weights, weights.reduce((s, x) => s + x, 0)) : -1));
  return { main, words: H.map((row) => topWords(row, vocabulary)) };
}

export function gsdmm({ docs, vocabulary }, { k, seed, iterations = 30, alpha = 0.1, beta = 0.1 }) {
  const random = seeded(seed);
  const V = vocabulary.length;
  const n = docs.length;
  const clusterDocs = new Float64Array(k);
  const clusterWords = new Float64Array(k);
  const wordCount = Array.from({ length: k }, () => new Float64Array(V));
  const counts = docs.map((words) => { const c = new Map(); for (const w of words) c.set(w, (c.get(w) ?? 0) + 1); return c; });
  const move = (d, z, sign) => {
    clusterDocs[z] += sign;
    clusterWords[z] += sign * docs[d].length;
    for (const [w, c] of counts[d]) wordCount[z][w] += sign * c;
  };
  const z = docs.map((_, d) => { const t = Math.floor(random() * k); move(d, t, 1); return t; });
  const logP = new Float64Array(k);
  const p = new Float64Array(k);
  for (let it = 0; it < iterations; it++) {
    for (let d = 0; d < n; d++) {
      move(d, z[d], -1);
      for (let t = 0; t < k; t++) {
        let s = Math.log(clusterDocs[t] + alpha);
        for (const [w, c] of counts[d]) for (let j = 0; j < c; j++) s += Math.log(wordCount[t][w] + beta + j);
        for (let i = 0; i < docs[d].length; i++) s -= Math.log(clusterWords[t] + V * beta + i);
        logP[t] = s;
      }
      const top = Math.max(...logP);
      for (let t = 0; t < k; t++) p[t] = Math.exp(logP[t] - top);
      z[d] = draw(p, random);
      move(d, z[d], 1);
    }
  }
  return { main: z.map((t, d) => (docs[d].length ? t : -1)), words: wordCount.map((row) => topWords(row, vocabulary)) };
}

const RUN = { lda, nmf, gsdmm };

// texts: [string] as they show. settings: { method, k, seed }. Returns
// { groups (largest first), labels, words (per group), vocabulary size,
// check: { by: 'seed', ari, matches, same, again (the rerun's labels) } }.
export function topicsWithCheck(texts, settings, stopWords = new Set(), head = null) {
  const bag = bagOfWords(texts, stopWords, head);
  if (bag.vocabulary.length < settings.k) throw new Error(`Only ${bag.vocabulary.length} words are used in ${MIN_DOCS} texts or more, too few for ${settings.k} topics.`);
  const first = RUN[settings.method](bag, settings);
  const { groups, labels } = groupsOf(first.main);
  // groupsOf orders by size; carry each topic's words along.
  const words = groups.map((g) => first.words[first.main[g.indexes[0]]]);
  const again = RUN[settings.method](bag, { ...settings, seed: settings.seed + 1 }).main;
  const matches = bestMatches(groups, again);
  return {
    groups,
    labels,
    words,
    vocabulary: bag.vocabulary.length,
    check: { by: 'seed', ari: adjustedRand(labels, again), matches, same: matches.filter((m) => m >= MOSTLY_SAME).length, again: [...again] },
  };
}
