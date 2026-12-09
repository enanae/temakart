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

// The answers in the order they were first coded, with that time:
// [[answerId, at]].
function firstCoded(timed) {
  const first = new Map();
  for (const { answerId, at } of timed) first.set(answerId, Math.min(at, first.get(answerId) ?? Infinity));
  return [...first].sort((a, b) => a[1] - b[1] || (a[0] < b[0] ? -1 : 1));
}

const codingOrder = (timed) => firstCoded(timed).map(([id]) => id);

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

// Epic E3: a row per category, for an argument about theoretical
// saturation. A category changes when one of its codes is first used (it
// gains a code) or when a code card's definition or rule changes (epic
// A2). Each change is placed on the curve's axis: the number of answers
// first coded by then. Moves of codes between categories have no time; the
// loop's "changes since the last round" counts those.
// Returns { answers, rows: [{ id, name, colour, codes, properties, changes, lastNew, lastCard, lastProperty }] }:
// changes, oldest first: [{ kind: 'new' | 'card' | 'property', code?, property?, answerId?, at, place }];
// lastNew and lastCard: the last change of each kind, or null. A last row
// with id null holds the codes in no category, when there are any.
// Design round 44: in grounded theory a category also changes when it
// gains a property (kind 'property', with the property's name).
export const CHANGE = Object.freeze({ NEW: 'new', CARD: 'card', PROPERTY: 'property' });

export function categoryRows(project) {
  const { timed } = timedCodes(project);
  const firstTimes = firstCoded(timed).map(([, at]) => at);
  const placeAt = (at) => {
    let n = 0;
    while (n < firstTimes.length && firstTimes[n] <= at) n++;
    return n;
  };
  const brought = bringers(timed);
  const changesOf = (codes) => {
    const changes = [];
    for (const code of codes) {
      const b = brought.get(code.toLocaleLowerCase());
      if (b) changes.push({ kind: CHANGE.NEW, code: b.code, answerId: b.answerId, at: b.at, place: placeAt(b.at) });
      for (const v of project.codeCards.of(code).versions) changes.push({ kind: CHANGE.CARD, code, at: v.at, place: placeAt(v.at) });
    }
    return changes.sort((a, b) => a.at - b.at);
  };
  const row = (id, name, colour, codes, properties = []) => {
    const changes = [...changesOf(codes), ...properties.map((p) => ({ kind: CHANGE.PROPERTY, property: p.name, at: p.at, place: placeAt(p.at) }))].sort((a, b) => a.at - b.at);
    const last = (kind) => changes.filter((c) => c.kind === kind).at(-1) ?? null;
    return { id, name, colour, codes: codes.length, properties: properties.length, changes, lastNew: last(CHANGE.NEW), lastCard: last(CHANGE.CARD), lastProperty: last(CHANGE.PROPERTY) };
  };
  // A category with categories under it counts their codes too (round 5),
  // and their properties.
  const book = project.categories;
  const propertiesOf = (c) => [c, ...book.descendantsOf(c)].flatMap((k) => book.propertiesOf(k)).filter((p) => Number.isFinite(p.at));
  const rows = book.ordered().map((c) => row(c.id, c.name, c.colour, book.allCodes(c), propertiesOf(c)));
  // Backlog 6.4: in grounded theory, once focused codes are chosen, the
  // grouping screen lists only those (Charmaz 2014); the initial codes are
  // not waiting for a category, so they are not counted as left out here.
  const { focused } = project;
  const byFocus = project.method?.id === 'gt' && focused?.chosen.length;
  const names = project.codeNames().filter((code) => !byFocus || focused.isFocused(code));
  const loose = project.categories.loose(names);
  if (loose.length) rows.push(row(null, 'Not in a category', null, loose));
  return { answers: firstTimes.length, rows };
}

// Design round 44 follow-up (true status, round 12 cause 1): "Mark
// saturated" is offered only when the evidence could support it: at least
// STEADY answers coded since the category last changed (a new code, a
// codebook change or, in grounded theory, a new property), and, where
// categories have properties, at least one (Charmaz 2014: saturated when
// new data no longer brings out new properties). A row with no timed
// change cannot be measured, so the person judges it as before.
// Returns null when it can be judged, else { why: 'changing', since } or
// { why: 'noProperty' }.
//
// Backlog 6.3 (9 Dec): 20 steady answers could come at 2 % of a file, after
// 24 answers coded. Saturation needs an initial analysis sample before the
// stopping run is counted (Francis and colleagues 2010: an initial sample,
// then a run with nothing new), so too few answers coded in all is also
// evidence against judging now: { why: 'early', answers }. EARLY is two
// steps of the new-codes curve before the steady run, so the curve can
// show a flattening at all.
export const STEADY = DEFAULT_STEP;
export const EARLY = 3 * STEADY;
export function notReadyToJudge(row, answers, { needsProperty = false } = {}) {
  if (answers < EARLY) return { why: 'early', answers };
  if (needsProperty && !row.properties) return { why: 'noProperty' };
  if (!row.changes.length) return null;
  const last = Math.max(row.lastNew?.place ?? 0, row.lastCard?.place ?? 0, row.lastProperty?.place ?? 0);
  const since = answers - last;
  return since < STEADY ? { why: 'changing', since } : null;
}
