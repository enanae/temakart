// Design round 55 (8 Dec 2026): machine-assisted coding in quantitative
// content analysis (Nelson and colleagues 2021; semi-automatic coding of
// open answers, Schonlau and Couper 2016). The computer learns, per
// variable, from the answers the person coded: multinomial logistic
// regression on the answers' embeddings. It is checked the way a second
// coder is: Krippendorff's alpha between the person and the computer on
// answers it did not learn from (5-fold cross-validation), overall and per
// group, since errors that differ by group bias a comparison between groups
// (TeBlunthuis, Hase and Chan 2024). It codes an answer only when it is at
// least as sure as the chosen threshold, and only with a value it had
// enough examples of; everything else stays with the person. The model is
// kept in memory only, never saved or exported. Pure functions, no text.
import { krippendorffAlpha, variableAgreement } from './agreement.js';
import { defaultSampleSize, reliabilitySample } from './coders.js';

export const MIN_EXAMPLES = 20; // answers coded with a value before the computer may use it
export const MIN_GROUP = 10; // held-out answers in a group before its alpha is judged
export const GOOD = 0.8; // Krippendorff (2019): alpha of at least 0.800
export const FOLDS = 5;
export const THRESHOLDS = Object.freeze(Array.from({ length: 50 }, (_, k) => Math.round((0.5 + k * 0.01) * 100) / 100));

// ---- the classifier ----

// Multinomial logistic regression by gradient descent, with a small L2
// penalty. X: rows of numbers (unit-length embeddings); y: class index per
// row; classes: how many. Returns { W, b }. Deterministic: starts at zero.
export function trainSoftmax(X, y, classes, { iterations = 80, rate = 4, momentum = 0.9, l2 = 1e-3 } = {}) {
  const n = X.length;
  const d = n ? X[0].length : 0;
  const W = Array.from({ length: classes }, () => new Float64Array(d));
  const b = new Float64Array(classes);
  if (!n) return { W, b };
  // Gradient descent with momentum (Polyak 1964), so few passes suffice.
  const vW = Array.from({ length: classes }, () => new Float64Array(d));
  const vb = new Float64Array(classes);
  const gW = Array.from({ length: classes }, () => new Float64Array(d));
  const gb = new Float64Array(classes);
  const p = new Float64Array(classes);
  for (let it = 0; it < iterations; it += 1) {
    for (let c = 0; c < classes; c += 1) { gW[c].fill(0); gb[c] = 0; }
    for (let i = 0; i < n; i += 1) {
      const x = X[i];
      probsInto(W, b, x, p);
      for (let c = 0; c < classes; c += 1) {
        const err = p[c] - (y[i] === c ? 1 : 0);
        gb[c] += err;
        const row = gW[c];
        for (let j = 0; j < d; j += 1) row[j] += err * x[j];
      }
    }
    for (let c = 0; c < classes; c += 1) {
      const row = W[c]; const g = gW[c]; const v = vW[c];
      for (let j = 0; j < d; j += 1) { v[j] = momentum * v[j] - rate * (g[j] / n + l2 * row[j]); row[j] += v[j]; }
      vb[c] = momentum * vb[c] - rate * (gb[c] / n);
      b[c] += vb[c];
    }
  }
  return { W, b };
}

function probsInto(W, b, x, out) {
  let max = -Infinity;
  for (let c = 0; c < W.length; c += 1) {
    let s = b[c]; const row = W[c];
    for (let j = 0; j < x.length; j += 1) s += row[j] * x[j];
    out[c] = s;
    if (s > max) max = s;
  }
  let sum = 0;
  for (let c = 0; c < W.length; c += 1) { out[c] = Math.exp(out[c] - max); sum += out[c]; }
  for (let c = 0; c < W.length; c += 1) out[c] /= sum;
  return out;
}

export const probabilities = (model, x) => Array.from(probsInto(model.W, model.b, x, new Float64Array(model.W.length)));

// The best class and how sure: { at, sure }.
export function bestOf(probs) {
  let at = 0;
  for (let c = 1; c < probs.length; c += 1) if (probs[c] > probs[at]) at = c;
  return { at, sure: probs[at] };
}

// Each row's probabilities from a model that did not learn from it: the
// rows are dealt into `folds` folds in the order given (pass them in a
// fixed random order), each fold predicted by a model trained on the rest.
export function outOfFold(X, y, classes, folds = FOLDS, options = {}) {
  const out = new Array(X.length);
  for (let f = 0; f < folds; f += 1) {
    const train = []; const test = [];
    for (let i = 0; i < X.length; i += 1) (i % folds === f ? test : train).push(i);
    if (!test.length) continue;
    const model = trainSoftmax(train.map((i) => X[i]), train.map((i) => y[i]), classes, options);
    for (const i of test) out[i] = probabilities(model, X[i]);
  }
  return out;
}

// ---- the check ----

// labelled: [{ x, label (class index), group (name or null) }] in a fixed
// random order; left: [x] for the answers not coded yet; classes: the
// class names (values, then NO_VALUE last); codable: per class, whether
// the computer may apply it (a value with enough examples, never "no
// value"). Returns { curve, best, model, left } where curve has, per
// threshold, { t, alpha, n, groups: [{ group, n, alpha }], coded } (coded:
// answers left the computer would code) and best is the lowest threshold
// where alpha and every judged group reach GOOD, or null.
// Round 16 (deferred item): the check is judged per group and per
// question, since a variable can be coded well on one question and badly
// on another, and one pooled alpha would hide it. A labelled row names its
// strata: strata: ['Group 2', 'Q1'], or the older group: 'Group 2'. Every
// stratum is one more row of dots, and the best setting must reach GOOD in
// each that can be judged.
export const strataOf = (r) => (r.strata ?? [r.group]).filter((g) => g !== null && g !== undefined);

export function machineCheck({ labelled, left, classes, codable, options = {} }) {
  const X = labelled.map((r) => r.x);
  const y = labelled.map((r) => r.label);
  const held = outOfFold(X, y, classes.length, FOLDS, options).map((p) => (p ? bestOf(p) : null));
  const model = trainSoftmax(X, y, classes.length, options);
  const ahead = left.map((x) => bestOf(probabilities(model, x)));
  const groups = [...new Set(labelled.flatMap(strataOf))];
  const curve = THRESHOLDS.map((t) => {
    const sure = labelled.map((r, i) => ({ r, h: held[i] })).filter(({ h }) => h && h.sure >= t && codable[h.at]);
    const pairs = (list) => list.map(({ r, h }) => [classes[r.label], classes[h.at]]);
    const byGroup = groups.map((group) => {
      const list = sure.filter(({ r }) => strataOf(r).includes(group));
      return { group, n: list.length, alpha: list.length >= MIN_GROUP ? krippendorffAlpha(pairs(list)).alpha : null };
    });
    return { t, alpha: sure.length >= MIN_GROUP ? krippendorffAlpha(pairs(sure)).alpha : null, n: sure.length, groups: byGroup, coded: ahead.filter((a) => a.sure >= t && codable[a.at]).length };
  });
  const passes = (point) => point.alpha !== null && point.alpha >= GOOD && point.groups.every((g) => g.alpha === null || g.alpha >= GOOD);
  const best = curve.find((point) => passes(point) && point.coded > 0)?.t ?? null;
  return { curve, best, model, left: ahead };
}

// The point of the curve for a threshold.
export const pointAt = (check, t) => check.curve.reduce((near, p) => (Math.abs(p.t - t) < Math.abs(near.t - t) ? p : near), check.curve[0]);

// Groups judged and under GOOD at a point, by name.
export const weakGroups = (point) => point.groups.filter((g) => g.alpha !== null && g.alpha < GOOD).map((g) => g.group);
// Groups with too few sure held-out answers to judge.
export const unjudged = (point) => point.groups.filter((g) => g.alpha === null).map((g) => g.group);

// ---- what it would save ----

// The person's pace from their own coding times: the median time between
// one coded answer and the next, gaps over 10 minutes (breaks) left out.
// times: { answerId: { code: ms } }. Returns seconds per answer, or null
// with fewer than 20 gaps.
export function codingPace(times) {
  const first = Object.values(times ?? {}).map((codes) => Math.min(...Object.values(codes))).filter(Number.isFinite).sort((a, b) => a - b);
  const gaps = [];
  for (let i = 1; i < first.length; i += 1) {
    const gap = (first[i] - first[i - 1]) / 1000;
    if (gap > 0 && gap <= 600) gaps.push(gap);
  }
  if (gaps.length < 20) return null;
  gaps.sort((a, b) => a - b);
  const mid = Math.floor(gaps.length / 2);
  return gaps.length % 2 ? gaps[mid] : (gaps[mid - 1] + gaps[mid]) / 2;
}

// Minutes as "2 h 10 min" or "45 min".
export function duration(minutes) {
  const m = Math.max(0, Math.round(minutes));
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`;
}

// Below this many minutes saved, the view says the file is small enough to
// code by hand, before it offers anything (the panel's supervisor).
export const WORTH_MINUTES = 30;

// ---- the conditions, per variable ----

// tested: alpha of the variable in the agreement test, or null; changed:
// codebook changes since the test (bookChangesSinceTest(...).total), or
// null when there was no test; counts: [{ value, n }] answers coded with
// each value. Returns { ok, tested, fixed, values: [{ value, n, enough }] }.
export function conditionsOf({ tested, changed, counts }) {
  const values = counts.map(({ value, n }) => ({ value, n, enough: n >= MIN_EXAMPLES }));
  const fixed = changed === 0;
  const agreed = tested !== null && tested !== undefined && tested >= GOOD;
  return { ok: fixed && agreed && values.some((v) => v.enough), fixed, agreed, tested: tested ?? null, values };
}

// ---- the spot check (design round 55, part 7) ----
// The check above uses answers the person coded before the run. The spot
// check looks at the run's own output: a random sample of the answers the
// computer would code is held back, the person codes them without seeing
// the computer's codes (blind, so nothing anchors them), and alpha between
// the two is computed like intercoder reliability (Grimmer and Stewart
// 2013; Song and colleagues 2020).

// The reliability sample's rule (at least 50 or a tenth), but never more
// than half of what the computer coded, so a run still saves work.
export const spotSize = (coded) => Math.min(Math.ceil(coded / 2), defaultSampleSize(coded));

// The ids held back from a run: the first ones in the fixed random order.
export const spotSample = (ids) => reliabilitySample(ids, spotSize(ids.length));

// Alpha between the computer and the person on the sample, overall and per
// group. computer: { id: value }; person: { id: [codes] } for the sample
// answers the person looked at (an answer without a value of the variable
// counts as "no value"); groupOf: id -> group name or null.
// Returns { n, alpha, groups: [{ group, n, alpha }] }; alpha is null where
// fewer than MIN_GROUP answers.
export function spotCheck({ computer, person, values, ordinal = false, groupOf = () => null }) {
  const mine = Object.fromEntries(Object.entries(computer).filter(([id]) => id in person).map(([id, v]) => [id, [v]]));
  const variable = [{ name: 'spot', values, ordinal }];
  const alphaIn = (within) => {
    const ids = Object.keys(mine).filter((id) => !within || within.has(id));
    if (ids.length < MIN_GROUP) return { n: ids.length, alpha: null };
    return { n: ids.length, alpha: variableAgreement(mine, person, variable, within)[0].alpha };
  };
  // groupOf may name one group or a list of strata (group, question).
  const byGroup = new Map();
  for (const id of Object.keys(mine)) {
    const named = groupOf(id);
    for (const g of (Array.isArray(named) ? named : [named])) {
      if (g === null || g === undefined) continue;
      if (!byGroup.has(g)) byGroup.set(g, new Set());
      byGroup.get(g).add(id);
    }
  }
  const all = alphaIn(null);
  return { ...all, groups: [...byGroup.entries()].map(([group, ids]) => ({ group, ...alphaIn(ids) })) };
}
