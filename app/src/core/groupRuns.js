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

// Design round 32 (7 Dec 2026, focus group): nobody could say how many
// clusters to ask for, and on the test file the old default of 8 was one of
// the least stable numbers (3 of 8; 7 gave 6 of 7). The app runs every
// number from 3 to 12, each with its rerun check, and shows how many
// groups came back the same for each. Stable means found again, not true.
export const SWEEP_KS = Object.freeze([3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
// Methods that find the number themselves have nothing to compare.
export const hasNumber = (method) => method !== 'hdbscan';

// One row per number: { k, same, n, ari }, from the finished runs.
export const sweepRow = (k, result) => ({ k, same: result.check.same, n: result.check.matches.length, ari: result.check.ari });

// The number with the largest share of groups stable on a rerun; a tie
// goes to the higher adjusted Rand index, then to fewer groups.
export function mostStable(sweep) {
  let best = null;
  for (const row of sweep) {
    if (!row.n) continue;
    const share = row.same / row.n;
    const bestShare = best ? best.same / best.n : -1;
    if (share > bestShare + 1e-9 || (Math.abs(share - bestShare) < 1e-9 && (row.ari > best.ari + 1e-9 || (Math.abs(row.ari - best.ari) < 1e-9 && row.k < best.k)))) best = row;
  }
  return best?.k ?? null;
}

// The audit-trail line for a comparison of numbers.
export function sweepTrailLine(sweep, kept, noun, picked) {
  const rows = sweep.map((r) => `${r.k}: ${r.same} of ${r.n}`).join(', ');
  const why = picked ? ' (the most stable)' : ' (chosen)';
  return `Numbers of ${noun}s ${sweep[0].k} to ${sweep.at(-1).k} compared, ${noun}s stable on a rerun: ${rows}. ${kept} kept${why}.`;
}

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
  const sweep = Array.isArray(json.sweep) ? json.sweep.filter((r) => Number.isInteger(r?.k) && Number.isInteger(r.same) && Number.isInteger(r.n)) : null;
  return { ...json, read, at: json.at ?? null, question: json.question ?? null, questionLabel: json.questionLabel ?? null, sweep: sweep?.length ? sweep : null, picked: Boolean(json.picked) };
}

// What is kept of a finished run: no texts, only numbers and settings.
export function runToKeep(kind, run, at = Date.now()) {
  const { settings, unit, model = null, labels, check, words = null, vocabulary = null, question = null, questionLabel = null, sweep = null, picked = false, left = [] } = run;
  return { kind, settings, unit, model, labels, check, words, vocabulary, read: [], at, question, questionLabel, sweep, picked, left };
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

// Design round 42 (round 14 cause 6): stability said in answers. For each
// group, the group on the rerun that shares most of it (Jaccard, as
// bestMatches) and the answers that landed there; the rest moved. On a
// resample, answers left out of the rerun are not counted. null for runs
// kept before the rerun's labels were kept.
// { byK: [{ stayed, total, moved: [indexes] }], stayed, total }
export function stayedOf(run) {
  const again = run.check?.again;
  if (!Array.isArray(again) || again.length !== run.labels.length) return null;
  const sizes = new Map();
  for (const x of again) if (x >= 0) sizes.set(x, (sizes.get(x) ?? 0) + 1);
  const byK = groupsOf(run.labels).groups.map(({ indexes }) => {
    const present = indexes.filter((i) => again[i] >= 0 || run.check.by !== 'resample');
    const overlap = new Map();
    for (const i of present) if (again[i] >= 0) overlap.set(again[i], (overlap.get(again[i]) ?? 0) + 1);
    let best = null;
    let bestShare = -1;
    for (const [c, n] of overlap) {
      const share = n / (present.length + sizes.get(c) - n);
      if (share > bestShare) { best = c; bestShare = share; }
    }
    const moved = present.filter((i) => again[i] !== best);
    return { stayed: present.length - moved.length, total: present.length, moved };
  });
  return { byK, stayed: byK.reduce((s, g) => s + g.stayed, 0), total: byK.reduce((s, g) => s + g.total, 0) };
}

// "On a rerun with the next random seed, 126 of 200 answers stayed in the
// same cluster." Runs kept before round 42: "6 of 9 clusters stable on a
// rerun (adjusted Rand index 0.53)."
export function stableLine(run, noun, unit = 'answer') {
  const how = run.check.by === 'resample' ? 'on a rerun without a random tenth of the answers' : 'on a rerun with the next random seed';
  const s = stayedOf(run);
  if (s) {
    const inGroups = run.labels.some((x) => x < 0) ? ` in ${noun}s` : '';
    return `${how.charAt(0).toUpperCase()}${how.slice(1)}, ${s.stayed.toLocaleString('en-GB')} of ${s.total.toLocaleString('en-GB')} ${s.total === 1 ? unit : `${unit}s`}${inGroups} stayed in the same ${noun}.`;
  }
  const n = run.check.matches.length;
  return `${run.check.same} of ${n} ${n === 1 ? noun : `${noun}s`} stable ${how} (adjusted Rand index ${run.check.ari.toFixed(2)}).`;
}
