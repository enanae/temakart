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

// Agreement between two coders, code by code and overall. mine, theirs:
// { answerId: [code, ...] } for the answers each coder looked at. Only
// answers both looked at count. Each code is a yes or no for each answer;
// overall counts every answer and code pair as one unit.
// Returns { answers, codes: [{ code, alpha, both, onlyMine, onlyTheirs }], overall }.
export function codeAgreement(mine, theirs, codes) {
  const answers = Object.keys(mine).filter((id) => id in theirs);
  const all = [];
  const perCode = codes.map((code) => {
    const units = answers.map((id) => [has(mine, id, code), has(theirs, id, code)]);
    all.push(...units);
    const count = (a, b) => units.filter(([x, y]) => x === a && y === b).length;
    return { code, alpha: krippendorffAlpha(units).alpha, both: count(true, true), onlyMine: count(true, false), onlyTheirs: count(false, true) };
  });
  return { answers: answers.length, codes: perCode, overall: krippendorffAlpha(all).alpha };
}

// The codes either coder used, in the first spelling met, mine first.
export function codesOfBoth(mine, theirs) {
  const names = [];
  for (const coding of [mine, theirs]) {
    for (const codes of Object.values(coding)) for (const code of codes) if (!names.some((n) => sameName(n, code))) names.push(code);
  }
  return names;
}
