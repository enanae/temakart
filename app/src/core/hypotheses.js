// Design round 53 (8 Dec 2026): hypotheses, or describe only, in
// quantitative content analysis. Riffe, Lacy, Watson and Fico (2019, ch. 3)
// and Neuendorf (2017, ch. 4) write the hypotheses before the main coding,
// and test those; a test chosen after looking at the tables is exploratory
// (Tukey 1977). In emergent coding the Hypotheses step comes just before
// "Code all answers", once the variables exist; in a priori coding it comes
// first, and a hypothesis can name a variable the codebook will define
// (Neuendorf 2017, flowchart steps 1 to 4; round 20 cause 3). Each hypothesis names one comparison the tables can show: a
// variable or yes-or-no code, by a group column or by another code, in one
// question or all. With no hypotheses the study describes: shares with
// 95 % intervals, and a test only when asked for, labelled exploratory.

const ALL = 'all';

// The comparison a table shows, as one string: what is counted, what it is
// counted by, and in which question.
export function comparisonKey({ measure, by = null, against = null, question = null }) {
  const columns = against ? `code:${against}` : `by:${(by ?? []).join('+')}`;
  return `${measure}|${columns}|${question === null || question === undefined ? ALL : String(question)}`;
}

export class HypothesisBook {
  // hypotheses: [{ id, number, measure, measureName, by, against,
  // againstName, question, questionName, expect, at, afterCoding }].
  // describeOnly: the time the person said there will be no tests, or null.
  // exploratory: [{ key, at }] tests run on a table no hypothesis named.
  constructor({ hypotheses = [], describeOnly = null, exploratory = [], next = 1 } = {}) {
    this.hypotheses = hypotheses.map((h) => ({ ...h, by: h.by ? [...h.by] : null }));
    this.describeOnly = describeOnly;
    this.exploratory = exploratory.map((e) => ({ ...e }));
    this.next = next;
  }

  static fromJSON(json) { return new HypothesisBook(json ?? {}); }

  toJSON() {
    return { hypotheses: this.hypotheses.map((h) => ({ ...h })), describeOnly: this.describeOnly, exploratory: this.exploratory.map((e) => ({ ...e })), next: this.next };
  }

  get size() { return this.hypotheses.length; }

  // Whether the step has an answer: hypotheses written, or describe only.
  get decided() { return this.size > 0 || this.describeOnly !== null; }

  byId(id) { return this.hypotheses.find((h) => h.id === id) ?? null; }

  // The hypothesis that names this comparison, or null.
  planned(comparison) {
    const key = comparisonKey(comparison);
    return this.hypotheses.find((h) => comparisonKey(h) === key) ?? null;
  }

  isExploratory(comparison) {
    const key = comparisonKey(comparison);
    return this.exploratory.some((e) => e.key === key);
  }

  // fields: { measure, measureName, by, against, againstName, question,
  // questionName, expect }; afterCoding: whether coding all answers has
  // begun, which the hypothesis then says.
  add(fields, { afterCoding = false, at = Date.now() } = {}) {
    if (!fields.measure) throw new Error('Choose what is counted first.');
    if (!fields.against && !(fields.by ?? []).length) throw new Error('Choose a group column or a code to compare by.');
    if (fields.against && fields.against === fields.measure) throw new Error('Choose another code to compare by.');
    if (this.planned(fields)) throw new Error('You already have this hypothesis.');
    // Numbers are never reused, so H2 in the audit trail is always one
    // hypothesis, even after H1 is removed.
    const number = this.next++;
    const hypothesis = {
      id: `h${number}`, number, measure: fields.measure, measureName: fields.measureName ?? '', by: fields.against ? null : [...fields.by],
      against: fields.against ?? null, againstName: fields.againstName ?? '', question: fields.question ?? null, questionName: fields.questionName ?? '',
      expect: (fields.expect ?? '').trim(), at, afterCoding: Boolean(afterCoding),
    };
    this.hypotheses.push(hypothesis);
    this.describeOnly = null;
    return hypothesis;
  }

  remove(id) {
    const hypothesis = this.byId(id);
    if (!hypothesis) return null;
    this.hypotheses = this.hypotheses.filter((h) => h.id !== id);
    return hypothesis;
  }

  // Returns whether describe only is now on. On only with no hypotheses.
  setDescribeOnly(on, at = Date.now()) {
    if (on && this.size) throw new Error('Remove the hypotheses first, or keep them and test them.');
    this.describeOnly = on ? at : null;
    return on;
  }

  // Marks a table's test as exploratory; returns false if it already was.
  addExploratory(comparison, at = Date.now()) {
    if (this.isExploratory(comparison)) return false;
    this.exploratory.push({ key: comparisonKey(comparison), at });
    return true;
  }
}

// A hypothesis in words: “Usefulness” differs by Fakultet in Question 2.
export function hypothesisText(h) {
  const by = h.against ? `“${h.againstName}”` : (h.by ?? []).join(' and ');
  return `“${h.measureName}” differs by ${by}${h.question !== null && h.question !== undefined ? ` in ${h.questionName || h.question}` : ''}`;
}

// Holm (1979): p-values adjusted for a family of tests, in the order given.
// The smallest is multiplied by m, the next by m - 1, and so on, never
// falling below the one before, never above 1.
export function holm(ps) {
  const order = ps.map((p, i) => [p, i]).sort((a, b) => a[0] - b[0]);
  const adjusted = new Array(ps.length);
  let running = 0;
  order.forEach(([p, i], rank) => {
    running = Math.max(running, Math.min(1, (ps.length - rank) * p));
    adjusted[i] = running;
  });
  return adjusted;
}

// Wilson's (1927) score interval for k of n, 95 %: [low, high] as shares,
// or null for n = 0. It stays inside 0 to 1, unlike the normal one.
export function wilson(k, n, z = 1.959964) {
  if (!n) return null;
  const p = k / n;
  const z2 = z * z;
  const centre = (p + z2 / (2 * n)) / (1 + z2 / n);
  const half = (z * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / (1 + z2 / n);
  return [Math.max(0, centre - half), Math.min(1, centre + half)];
}

// Lacy and Riffe (1996): the reliability sample that gives 95 % confidence
// (one-tailed) that agreement in all N units is at least `minimum`, when
// the coders are expected to agree on `expected` of them. Returns whole
// units, never more than N.
export function reliabilitySampleSize(N, { expected = 0.9, minimum = 0.85 } = {}) {
  if (!(N > 1)) return 0;
  const se = (expected - minimum) / 1.645;
  const pq = expected * (1 - expected);
  const n = ((N - 1) * se * se + pq * N) / ((N - 1) * se * se + pq);
  return Math.min(N, Math.ceil(n));
}

// Round 16 cause A, problem 3: whether coding all answers has begun is read
// from the codes themselves, not from a mark on a step: an answer outside
// the first sample has a code (any answer, with no first sample).
export function codingAllBegun(project, answers) {
  const sample = project.firstSample;
  const inSample = sample ? new Set(sample.students) : null;
  return answers.some((a) => (!inSample || !inSample.has(a.personId)) && project.codes.codesOf(a.id).length > 0);
}
