// Design round 30 (7 Dec 2026), part 1: clusters and topics as groups of
// answers to read. The computer finds the groups; the person reads them.
// Each group is shown with its most typical answers and two picked at
// random, so the typical ones are not the only evidence (Nelson 2020;
// Baumer et al. 2017), and with whether it stayed the same on a rerun.
//
// The run shown is kept with the project (settings, one group number per
// item, the stability check and which groups were read), so the step looks
// the same after a reload and the step list can count what was read.
import { groupsOf, MOSTLY_SAME } from './clustering.js';

export const GROUP_KINDS = Object.freeze({ CLUSTER: 'cluster', TOPIC: 'topic' });
export const TYPICAL = 3;
export const RANDOM = 2;
// GSDMM is built for short texts (Yin and Wang 2014); LDA for longer ones.
export const SHORT_MEDIAN_WORDS = 30;

export function defaultSettings(kind, medianWords) {
  if (kind === GROUP_KINDS.TOPIC) return { method: medianWords <= SHORT_MEDIAN_WORDS ? 'gsdmm' : 'lda', k: 8 };
  return { method: 'kmeans', k: 8 };
}

// A run as kept in the project, or null when the JSON is not one.
export function keptRunOf(json) {
  if (!json || !Array.isArray(json.labels) || !json.check || !Object.values(GROUP_KINDS).includes(json.kind)) return null;
  const read = Array.isArray(json.read) ? json.read.filter(Number.isInteger) : [];
  // Design round 31: when it was made (patterns name it) and the question
  // it kept to (null for all; runs before round 31 had all).
  return { ...json, read, at: json.at ?? null, question: json.question ?? null, questionLabel: json.questionLabel ?? null };
}

// What is kept of a finished run: no texts, only numbers and settings.
export function runToKeep(kind, run, at = Date.now()) {
  const { settings, unit, model = null, labels, check, words = null, vocabulary = null, question = null, questionLabel = null } = run;
  return { kind, settings, unit, model, labels, check, words, vocabulary, read: [], at, question, questionLabel };
}

export const isStable = (run, k) => run.check.matches[k] >= MOSTLY_SAME;

// The groups of a run in the order they are shown: stable ones first,
// then the rest, each part largest first. [{ k, indexes, stable }].
export function shownGroups(run) {
  const { groups } = groupsOf(run.labels);
  return groups
    .map((g, k) => ({ k, indexes: g.indexes, stable: isStable(run, k) }))
    .sort((a, b) => Number(b.stable) - Number(a.stable) || b.indexes.length - a.indexes.length || a.k - b.k);
}

// "3 of 8 clusters read": the progress of a kept run, for the step and the side list.
export function readLine(run) {
  const noun = run.kind === GROUP_KINDS.TOPIC ? 'topic' : 'cluster';
  const count = shownGroups(run).length;
  return `${run.read.length} of ${count} ${count === 1 ? noun : `${noun}s`} read`;
}

const dot = (x, y) => { let sum = 0; for (let d = 0; d < x.length; d++) sum += x[d] * y[d]; return sum; };

// Indexes ordered most typical first. For clusters: closest to the
// group's mean embedding. For topics: most of the topic's top words.
export function typicalOrder(indexes, { vectors = null, texts = null, words = [] } = {}) {
  let score;
  if (vectors) {
    const mean = new Float32Array(vectors[indexes[0]].length);
    for (const i of indexes) vectors[i].forEach((x, d) => { mean[d] += x; });
    score = (i) => dot(vectors[i], mean);
  } else {
    const top = new Set(words.map((w) => w.toLocaleLowerCase('nb')));
    score = (i) => (texts[i].toLocaleLowerCase('nb').match(/[\p{L}\p{N}]+/gu) ?? []).filter((w) => top.has(w)).length;
  }
  const s = new Map(indexes.map((i) => [i, score(i)]));
  return [...indexes].sort((a, b) => s.get(b) - s.get(a) || a - b);
}

// A small seeded random number source, the same on every computer.
function seeded(seed) {
  let x = (seed % 2147483647) || 1;
  return () => { x = (x * 16807) % 2147483647; return (x - 1) / 2147483646; };
}

// `count` indexes picked at random from those not in `typical`, the same
// every time for the same seed and group.
export function randomPick(ordered, typical, count, seed) {
  const pool = ordered.filter((i) => !typical.includes(i));
  const random = seeded(seed + 1);
  for (let n = pool.length - 1; n > 0; n--) {
    const j = Math.floor(random() * (n + 1));
    [pool[n], pool[j]] = [pool[j], pool[n]];
  }
  return pool.slice(0, count);
}

// "6 of 9 clusters stable on a rerun (adjusted Rand index 0.53)."
export function stableLine(run, noun) {
  const n = run.check.matches.length;
  const how = run.check.by === 'resample' ? 'on a rerun without a random tenth of the answers' : 'on a rerun';
  return `${run.check.same} of ${n} ${n === 1 ? noun : `${noun}s`} stable ${how} (adjusted Rand index ${run.check.ari.toFixed(2)}).`;
}
