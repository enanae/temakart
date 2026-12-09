// Backlog 2.4 (design round "A second test for a pattern", 9 Dec 2026):
// Nelson's (2020) third step tests a refined pattern by computer, for
// example with a classifier trained on hand-coded answers. Carlsen and
// Ralund (2022) put the person's coding first and let the machine extend
// it. Here the computer learns the pattern from the person's own coding
// (the codes the person says stand for the pattern, and the blind check's
// decisions)
// and is checked the way a second coder is: Krippendorff's alpha on the
// answers it did not learn from (machineCoding.js, 5 folds). On the
// made-up interviews, 20 to 160 coded answers gave alpha 0.3 to 0.77, so
// the result must be able to say "the computer cannot reproduce it", and
// then no count of the pattern in unread answers is given.
// Pure functions over answer indexes and vectors; no text.
import { machineCheck, MIN_EXAMPLES, GOOD } from './machineCoding.js';
import { randomPick } from './groupRuns.js';

export { MIN_EXAMPLES, GOOD };

// answers: [{ id, question }]; codesOf(id): the answer's codes; patternCodes:
// the codes the person said stand for the pattern (any case); read(i): read in coding;
// checked: the blind check's { answerId: fits }; skip: indexes left out
// (non-answers). Returns { yes, no, left } as indexes, to the pattern's
// questions only.
export function patternLabels({ answers, codesOf, patternCodes, read, checked = {}, skip = new Set(), questions }) {
  const names = new Set(patternCodes.map((c) => c.toLocaleLowerCase()));
  const yes = []; const no = []; const left = [];
  answers.forEach((a, i) => {
    if (skip.has(i) || !questions.has(a.question)) return;
    const coded = codesOf(a.id).some((c) => names.has(c.toLocaleLowerCase()));
    const blind = checked[a.id];
    if (coded || blind === true) yes.push(i);
    else if (read(i) || blind === false) no.push(i);
    else left.push(i);
  });
  return { yes, no, left };
}

// The codes on the pattern's answers, most used first: [{ code, n }]. The
// person picks from these the codes that stand for the pattern (design
// round 56 keeps codes out of a category named after the pattern, so the
// link from a pattern to its codes is the person's choice).
export function codesInPattern(answerIds, codesOf) {
  const counts = new Map();
  for (const id of answerIds) for (const code of codesOf(id)) counts.set(code, (counts.get(code) ?? 0) + 1);
  return [...counts].map(([code, n]) => ({ code, n })).sort((a, b) => b.n - a.n || a.code.localeCompare(b.code));
}

export const enoughToTest = ({ yes, no }) => yes.length >= MIN_EXAMPLES && no.length >= MIN_EXAMPLES;

// vectors: one per answer. seed: the project's seed, so a rerun of the
// test deals the same folds. Returns { alpha, n, pass, inPattern, left }:
// alpha between the person and the computer on held-out answers (null with
// too few), and, only when it passes, how many unread answers it would
// put in the pattern.
export function patternTest(labels, vectors, seed) {
  const order = randomPick([...labels.yes, ...labels.no], [], labels.yes.length + labels.no.length, seed);
  const yes = new Set(labels.yes);
  const labelled = order.map((i) => ({ x: vectors[i], label: yes.has(i) ? 0 : 1, group: null }));
  const check = machineCheck({ labelled, left: labels.left.map((i) => vectors[i]), classes: ['in the pattern', 'not'], codable: [true, true] });
  const point = check.curve[0]; // threshold 0.5: with two classes every answer is decided
  const pass = point.alpha !== null && point.alpha >= GOOD;
  return {
    alpha: point.alpha,
    n: point.n,
    pass,
    inPattern: pass ? check.left.filter((a) => a.at === 0).length : null,
    left: labels.left.length,
  };
}
