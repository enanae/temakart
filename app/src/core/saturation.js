// Epic E1: the new-codes curve, evidence for a code saturation argument
// (Hennink, Kaiser and Marconi 2017). Answers are counted in the order they
// were first coded, and a code counts as new at the answer where it was
// used first. Built from the codes and the times they were given (epic
// A2), so it needs no model and holds no interview text. It shows
// evidence; it never says that anything is saturated.
export const STEP_SIZES = Object.freeze([10, 20, 50]);
export const DEFAULT_STEP = 20;

// Every code given to an answer, with its time: [{ answerId, code, at }].
// Codes given before times were kept have no time and are left out.
function timedCodes({ codes, codingTimes }) {
  const timed = [];
  let untimed = 0;
  for (const [answerId, names] of codes.byAnswer) {
    for (const code of names) {
      const at = codingTimes.at(answerId, code);
      if (at === null) untimed++;
      else timed.push({ answerId, code, at });
    }
  }
  return { timed, untimed };
}

// The answers in the order they were first coded: [answerId].
function codingOrder(timed) {
  const first = new Map();
  for (const { answerId, at } of timed) first.set(answerId, Math.min(at, first.get(answerId) ?? Infinity));
  return [...first].sort((a, b) => a[1] - b[1] || (a[0] < b[0] ? -1 : 1)).map(([id]) => id);
}

// The answer that brought each code: Map code (lower case) -> { code, answerId }.
function bringers(timed) {
  const found = new Map();
  for (const item of timed) {
    const key = item.code.toLocaleLowerCase();
    const known = found.get(key);
    if (!known || item.at < known.at) found.set(key, item);
  }
  return found;
}

// project: anything with codes (CodeBook) and codingTimes (CodingTimes).
// Returns { answers, untimed, step, steps: [{ n, from, to, codes, brought }] }:
// answers, how many coded answers are counted; untimed, codes without a
// time (left out); each step covers answers from..to (counted from 1) and
// lists the codes new in it and, per answer, which codes it brought
// (brought: [{ answerId, codes }]), for E2.
export function newCodesCurve(project, step = DEFAULT_STEP) {
  if (!Number.isInteger(step) || step < 1) throw new Error('The step size must be a whole number above 0.');
  const { timed, untimed } = timedCodes(project);
  const order = codingOrder(timed);
  const place = new Map(order.map((id, i) => [id, i]));
  const steps = [];
  for (let from = 0; from < order.length; from += step) {
    steps.push({ n: steps.length + 1, from: from + 1, to: Math.min(from + step, order.length), codes: [], brought: [] });
  }
  for (const { code, answerId } of bringers(timed).values()) {
    const target = steps[Math.floor(place.get(answerId) / step)];
    target.codes.push(code);
    const entry = target.brought.find((b) => b.answerId === answerId);
    if (entry) entry.codes.push(code); else target.brought.push({ answerId, codes: [code] });
  }
  for (const s of steps) {
    s.codes.sort((a, b) => a.localeCompare(b, 'nb', { numeric: true }));
    s.brought.sort((a, b) => place.get(a.answerId) - place.get(b.answerId));
  }
  return { answers: order.length, untimed, step, steps, order };
}

// How many codes were new in the last n answers coded: { answers, codes }.
// A window, not the last step of the curve, so a short last step does not
// look like a fall.
export function newInLast(project, n = DEFAULT_STEP) {
  const { timed } = timedCodes(project);
  const order = codingOrder(timed);
  const last = new Set(order.slice(-n));
  const codes = [...bringers(timed).values()].filter((b) => last.has(b.answerId)).length;
  return { answers: last.size, codes };
}
