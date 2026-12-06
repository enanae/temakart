// Design round 7 (6 December 2026, option B): agreement between two coders
// on coded segments, beside agreement by whole answer. Pure functions, no
// interview text: a coding here is { answerId: { whole: [code], parts:
// [{ from, to, code }] } }, positions in the answer's text.
//
// Two measures, as the field uses them:
// - Matching segments (MAXQDA's segment level): two segments with the same
//   code match when the text they share is at least a set share of the
//   text from the outer edge of one to the outer edge of the other. MAXQDA's
//   default is 90%. Agreement is matched pairs out of all segments, a
//   matched pair counting once.
// - Krippendorff's alpha on the text (unitized alpha; ATLAS.ti's alpha
//   binary): for each code, every character of the answers both coders
//   looked at is coded or not coded by each coder. Text both left alone
//   counts as agreement, and a segment 80% the same counts as 80% agreement.
// A code on the whole answer counts as a segment over the whole answer.
import { sameName } from './names.js';
import { krippendorffAlpha } from './agreement.js';

export const OVERLAPS = Object.freeze([0.9, 0.75, 0.5]);
export const DEFAULT_OVERLAP = 0.9;

// The text from..to that two segments share, as a share of the text from
// the start of the first to the end of the last.
export function overlapShare(a, b) {
  const shared = Math.min(a.to, b.to) - Math.max(a.from, b.from);
  if (shared <= 0) return 0;
  return shared / (Math.max(a.to, b.to) - Math.min(a.from, b.from));
}

// One coder's segments in an answer, whole-answer codes as 0..length.
export function segmentsIn(coding, id, length) {
  const entry = coding[id];
  if (!entry) return [];
  return [...entry.whole.map((code) => ({ from: 0, to: length, code })), ...entry.parts.map((p) => ({ ...p }))];
}

// Pairs the two coders' segments of one code in one answer, best overlap
// first, each segment at most once. Returns { pairs: [[mine, theirs, share]],
// onlyMine, onlyTheirs }.
export function matchSegments(mine, theirs, overlap = DEFAULT_OVERLAP) {
  const candidates = [];
  mine.forEach((a, i) => theirs.forEach((b, j) => {
    const share = overlapShare(a, b);
    if (share >= overlap - 1e-9) candidates.push({ i, j, share });
  }));
  candidates.sort((x, y) => y.share - x.share);
  const usedMine = new Set();
  const usedTheirs = new Set();
  const pairs = [];
  for (const { i, j, share } of candidates) {
    if (usedMine.has(i) || usedTheirs.has(j)) continue;
    usedMine.add(i);
    usedTheirs.add(j);
    pairs.push([mine[i], theirs[j], share]);
  }
  return { pairs, onlyMine: mine.filter((_, i) => !usedMine.has(i)), onlyTheirs: theirs.filter((_, j) => !usedTheirs.has(j)) };
}

const withCode = (segments, code) => segments.filter((s) => sameName(s.code, code));

// Whether either coder coded part of an answer (not only whole answers).
export const hasParts = (mine, theirs) => [mine, theirs].some((coding) => Object.values(coding).some((e) => e.parts.length));

// Agreement on coded segments, code by code and overall. lengthOf(id): the
// length of the answer's text, or undefined when the answer is not in the
// open file (it is then left out). Returns { answers, overlap, codes: [{
// code, matched, onlyMine, onlyTheirs, agreement, alpha }], overall: {
// matched, onlyMine, onlyTheirs, agreement, alpha } }.
export function segmentAgreement(mine, theirs, codes, lengthOf, overlap = DEFAULT_OVERLAP) {
  const answers = Object.keys(mine).filter((id) => id in theirs && lengthOf(id) > 0);
  const all = { matched: 0, onlyMine: 0, onlyTheirs: 0, tally: [0, 0, 0, 0] };
  const perCode = codes.map((code) => {
    const counts = { matched: 0, onlyMine: 0, onlyTheirs: 0 };
    const tally = [0, 0, 0, 0]; // characters: neither, only mine, only theirs, both
    for (const id of answers) {
      const length = lengthOf(id);
      const a = withCode(segmentsIn(mine, id, length), code);
      const b = withCode(segmentsIn(theirs, id, length), code);
      const m = matchSegments(a, b, overlap);
      counts.matched += m.pairs.length;
      counts.onlyMine += m.onlyMine.length;
      counts.onlyTheirs += m.onlyTheirs.length;
      addCharacters(tally, length, a, b);
    }
    for (const key of ['matched', 'onlyMine', 'onlyTheirs']) all[key] += counts[key];
    tally.forEach((n, k) => { all.tally[k] += n; });
    return { code, ...counts, agreement: share(counts), alpha: binaryAlpha(tally) };
  });
  const { tally, ...overall } = all;
  return { answers: answers.length, overlap, codes: perCode, overall: { ...overall, agreement: share(overall), alpha: binaryAlpha(tally) } };
}

const share = ({ matched, onlyMine, onlyTheirs }) => {
  const total = matched + onlyMine + onlyTheirs;
  return total ? matched / total : null;
};

// Counts the characters 0..length by who coded them: tally[0] neither,
// [1] only mine, [2] only theirs, [3] both.
function addCharacters(tally, length, mine, theirs) {
  const marks = new Uint8Array(length);
  for (const s of mine) for (let i = Math.max(0, s.from); i < Math.min(length, s.to); i++) marks[i] |= 1;
  for (const s of theirs) for (let i = Math.max(0, s.from); i < Math.min(length, s.to); i++) marks[i] |= 2;
  for (const m of marks) tally[m]++;
}

// Krippendorff's alpha for two coders and a yes or no per character, from
// the counts alone (the same sums as krippendorffAlpha, without a unit per
// character).
export function binaryAlpha([neither, onlyMine, onlyTheirs, both]) {
  const units = neither + onlyMine + onlyTheirs + both;
  if (!units) return null;
  const values = 2 * units;
  const yes = 2 * both + onlyMine + onlyTheirs;
  const no = values - yes;
  if (!yes || !no) return null;
  return 1 - ((values - 1) * (onlyMine + onlyTheirs)) / (yes * no);
}

// For tests: the same alpha from krippendorffAlpha, one unit per character.
export const alphaByCharacter = (tally) => krippendorffAlpha([
  ...Array(tally[0]).fill([false, false]), ...Array(tally[1]).fill([true, false]),
  ...Array(tally[2]).fill([false, true]), ...Array(tally[3]).fill([true, true]),
]).alpha;

// The codes of one answer whose segments do not match under the rule,
// though both coders gave the code: [code].
export function partsDiffer(mine, theirs, id, length, overlap = DEFAULT_OVERLAP) {
  const a = segmentsIn(mine, id, length);
  const b = segmentsIn(theirs, id, length);
  const codes = [];
  for (const s of a) {
    if (codes.some((c) => sameName(c, s.code)) || !b.some((t) => sameName(t.code, s.code))) continue;
    const m = matchSegments(withCode(a, s.code), withCode(b, s.code), overlap);
    if (m.onlyMine.length || m.onlyTheirs.length) codes.push(s.code);
  }
  return codes;
}
