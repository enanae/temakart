// Epic F4: Krippendorff's alpha, for reporting intercoder reliability. Off
// by default in the app; reflexive approaches do not use it. Pure
// functions, no interview text.
//
// Alpha = 1 - observed disagreement / disagreement expected by chance,
// computed from the coincidence matrix (Krippendorff 2011, "Computing
// Krippendorff's alpha-reliability"). 1 is perfect agreement, 0 is what
// chance alone would produce. Krippendorff (2019) suggests relying on alpha of at
// least 0.800, and 0.667 for tentative conclusions.
import { sameName } from './names.js';

// units: one array per unit (here, per answer) of the values the coders
// gave, null or undefined where a coder gave none. Nominal values.
// Returns { alpha, units, values }: alpha is null when no unit was coded by
// two coders, or when every value is the same, so chance and observed
// agreement cannot be told apart (Krippendorff calls alpha undefined then).
export function krippendorffAlpha(units) {
  const counts = new Map(); // n_c: how often each value was paired
  let disagreeing = 0; // the off-diagonal sum of the coincidence matrix
  let paired = 0;
  let values = 0;
  for (const unit of units) {
    const given = unit.filter((v) => v !== null && v !== undefined).map(String);
    const m = given.length;
    if (m < 2) continue;
    paired++;
    values += m;
    for (const v of given) counts.set(v, (counts.get(v) ?? 0) + 1);
    for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) if (i !== j && given[i] !== given[j]) disagreeing += 1 / (m - 1);
  }
  if (values < 2) return { alpha: null, units: paired, values };
  let sumSquares = 0;
  for (const n of counts.values()) sumSquares += n * n;
  const expected = values * values - sumSquares; // the sum of n_c * n_k over c ≠ k
  if (expected === 0) return { alpha: null, units: paired, values };
  return { alpha: 1 - ((values - 1) * disagreeing) / expected, units: paired, values };
}

const has = (coding, id, code) => (coding[id] ?? []).some((c) => sameName(c, code));

// Design round 43: Cohen's kappa for two coders and one yes-or-no code
// (Cohen 1960): (observed - expected agreement) / (1 - expected), with
// each coder's own share of yes for the expected. pairs: [[a, b]] of
// booleans. Returns { kappa, observed, expected }; kappa is null when
// expected agreement is 1 (both coders said the same thing every time).
export function cohenKappa(pairs) {
  const n = pairs.length;
  if (!n) return { kappa: null, observed: null, expected: null };
  const observed = pairs.filter(([a, b]) => a === b).length / n;
  const yesA = pairs.filter(([a]) => a).length / n;
  const yesB = pairs.filter(([, b]) => b).length / n;
  const expected = yesA * yesB + (1 - yesA) * (1 - yesB);
  return { kappa: expected === 1 ? null : (observed - expected) / (1 - expected), observed, expected };
}

// Kappa over several codes at once: the mean observed and the mean
// expected agreement of the codes, then the kappa formula (pooled kappa,
// De Vries et al. 2008). It weighs each code the same, unlike a mean of
// the codes' kappas, and exists when one code's kappa does not.
export function pooledKappa(perCode) {
  const usable = perCode.filter((k) => k.observed !== null);
  if (!usable.length) return null;
  const mean = (key) => usable.reduce((sum, k) => sum + k[key], 0) / usable.length;
  const observed = mean('observed');
  const expected = mean('expected');
  return expected === 1 ? null : (observed - expected) / (1 - expected);
}

// Agreement between two coders, code by code and overall. mine, theirs:
// { answerId: [code, ...] } for the answers each coder looked at. Only
// answers both looked at count, and only those in `within` (a Set of
// answer ids, the reliability sample) when given. Each code is a yes or no
// for each answer; overall alpha counts every answer and code pair as one
// unit, overall kappa is pooled (design round 43).
// Returns { answers, codes: [{ code, alpha, kappa, agreement, both, onlyMine, onlyTheirs }], overall, kappa, agreement }.
export function codeAgreement(mine, theirs, codes, within = null) {
  const answers = Object.keys(mine).filter((id) => id in theirs && (!within || within.has(id)));
  const all = [];
  const kappas = [];
  const perCode = codes.map((code) => {
    const units = answers.map((id) => [has(mine, id, code), has(theirs, id, code)]);
    all.push(...units);
    const count = (a, b) => units.filter(([x, y]) => x === a && y === b).length;
    const k = cohenKappa(units);
    kappas.push(k);
    return { code, alpha: krippendorffAlpha(units).alpha, kappa: k.kappa, agreement: k.observed, both: count(true, true), onlyMine: count(true, false), onlyTheirs: count(false, true) };
  });
  const same = all.filter(([a, b]) => a === b).length;
  return { answers: answers.length, codes: perCode, overall: krippendorffAlpha(all).alpha, kappa: pooledKappa(kappas), agreement: all.length ? same / all.length : null };
}

// The codes either coder used, in the first spelling met, mine first.
export function codesOfBoth(mine, theirs) {
  const names = [];
  for (const coding of [mine, theirs]) {
    for (const codes of Object.values(coding)) for (const code of codes) if (!names.some((n) => sameName(n, code))) names.push(code);
  }
  return names;
}

// Design round 48: Cohen's kappa for two coders and one nominal variable
// with several values (Cohen 1960). pairs: [[a, b]] of values, both given.
export function nominalKappa(pairs) {
  const n = pairs.length;
  if (!n) return { kappa: null, observed: null };
  const observed = pairs.filter(([a, b]) => a === b).length / n;
  const values = new Set(pairs.flat());
  let expected = 0;
  for (const v of values) expected += (pairs.filter(([a]) => a === v).length / n) * (pairs.filter(([, b]) => b === v).length / n);
  return { kappa: expected === 1 ? null : (observed - expected) / (1 - expected), observed };
}

// Design round 51: Krippendorff's alpha with the ordinal metric, for a
// variable whose values are in order (Krippendorff 2019, ch. 12): a
// disagreement weighs more the more values lie between the two given,
// δ²(c, k) = (n_c + … + n_k − (n_c + n_k) / 2)², with n_g how often value
// g was paired. units: as krippendorffAlpha; order: the values, lowest
// first. Returns { alpha, units, values } as krippendorffAlpha does.
export function krippendorffAlphaOrdinal(units, order) {
  const at = new Map(order.map((v, k) => [String(v), k]));
  const size = order.length;
  const o = Array.from({ length: size }, () => new Array(size).fill(0));
  let paired = 0;
  for (const unit of units) {
    const given = unit.filter((v) => v !== null && v !== undefined && at.has(String(v))).map((v) => at.get(String(v)));
    const m = given.length;
    if (m < 2) continue;
    paired++;
    for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) if (i !== j) o[given[i]][given[j]] += 1 / (m - 1);
  }
  const nc = o.map((row) => row.reduce((a, b) => a + b, 0));
  const n = nc.reduce((a, b) => a + b, 0);
  if (n < 2) return { alpha: null, units: paired, values: n };
  const delta = (c, k) => {
    const [lo, hi] = c < k ? [c, k] : [k, c];
    let sum = 0;
    for (let g = lo; g <= hi; g++) sum += nc[g];
    return (sum - (nc[lo] + nc[hi]) / 2) ** 2;
  };
  let observed = 0; let expected = 0;
  for (let c = 0; c < size; c++) {
    for (let k = 0; k < size; k++) {
      if (c === k) continue;
      const d = delta(c, k);
      observed += o[c][k] * d;
      expected += nc[c] * nc[k] * d;
    }
  }
  if (expected === 0) return { alpha: null, units: paired, values: n };
  return { alpha: 1 - ((n - 1) * observed) / expected, units: paired, values: n };
}

// Design round 51: Cohen's weighted kappa with quadratic weights, for two
// coders and one variable in order (Cohen 1968; Fleiss and Cohen 1973).
// pairs: [[a, b]] of places in the order (0 lowest); size: the number of
// values. Returns { kappa, observed } (observed: share of exact matches).
export function weightedKappa(pairs, size) {
  const n = pairs.length;
  if (!n || size < 2) return { kappa: null, observed: n ? pairs.filter(([a, b]) => a === b).length / n : null };
  const w = (i, j) => ((i - j) ** 2) / ((size - 1) ** 2);
  const rowShare = new Array(size).fill(0); const colShare = new Array(size).fill(0);
  let observedW = 0;
  for (const [a, b] of pairs) { rowShare[a] += 1 / n; colShare[b] += 1 / n; observedW += w(a, b) / n; }
  let expectedW = 0;
  for (let i = 0; i < size; i++) for (let j = 0; j < size; j++) expectedW += w(i, j) * rowShare[i] * colShare[j];
  return { kappa: expectedW === 0 ? null : 1 - observedW / expectedW, observed: pairs.filter(([a, b]) => a === b).length / n };
}

// Agreement per variable (quantitative content analysis, design round 48):
// on each answer both coded, the value each coder gave the variable, or
// none. Design round 54 (expert review Q1): every variable is exhaustive,
// so "no value" on an answer both coders looked at is a value of its own
// (NO_VALUE) in alpha, kappa and agreement: one coding with a value and
// one without is a disagreement, the commonest one in coding open answers
// (does the variable apply at all?). Krippendorff (2019, ch. 12) counts a
// unit as missing only when a coder did not code it. Design round 51: a
// variable in order (ordinal: true, values lowest first) gets the ordinal
// alpha and quadratic-weighted kappa on the answers where both gave a
// value, since "no value" has no place in the order; oneEmpty counts the
// rest, shown beside them. Design round 54 (Q7): rarest is the value
// fewest answers in the sample have from either coder, { value, n }.
// variables: [{ name, values: [code], ordinal }].
// withValue: the answers with a value from either coder.
// Returns [{ name, answers, agreement, kappa, alpha, ordinal, oneEmpty, rarest, withValue }].
export const NO_VALUE = '\u0000no value';
export function variableAgreement(mine, theirs, variables, within = null) {
  const answers = Object.keys(mine).filter((id) => id in theirs && (!within || within.has(id)));
  const valueIn = (coding, id, values) => values.find((v) => has(coding, id, v)) ?? null;
  const low = (v) => (v === null ? null : v.toLocaleLowerCase());
  // Design round 59: applies(answerId) keeps a variable to the answers of
  // the questions it applies to.
  return variables.map(({ name, values, ordinal = false, applies = null }) => {
    const units = answers.filter((id) => !applies || applies(id)).map((id) => [low(valueIn(mine, id, values)), low(valueIn(theirs, id, values))]);
    const both = units.filter(([a, b]) => a !== null && b !== null);
    const oneEmpty = units.filter(([a, b]) => (a === null) !== (b === null)).length;
    const counted = values.map((v) => ({ value: v, n: units.filter(([a, b]) => a === low(v) || b === low(v)).length }));
    const rarest = counted.length ? counted.reduce((least, c) => (c.n < least.n ? c : least)) : null;
    const withValue = units.filter(([a, b]) => a !== null || b !== null).length;
    const extra = { oneEmpty, rarest, withValue };
    if (ordinal) {
      const order = values.map((v) => v.toLocaleLowerCase());
      const k = weightedKappa(both.map(([a, b]) => [order.indexOf(a), order.indexOf(b)]), order.length);
      return { name, answers: both.length, agreement: k.observed, kappa: k.kappa, alpha: krippendorffAlphaOrdinal(units, order).alpha, ordinal: true, ...extra };
    }
    const full = units.map(([a, b]) => [a ?? NO_VALUE, b ?? NO_VALUE]);
    const k = nominalKappa(full);
    return { name, answers: full.length, agreement: k.observed, kappa: k.kappa, alpha: krippendorffAlpha(full).alpha, ordinal: false, ...extra };
  });
}
