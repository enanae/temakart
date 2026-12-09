// Design round 77 (backlog 6.1, 9 Dec): a grounded theory property tied to
// the answers that show it. Strauss and Corbin (1990, 1998) dimensionalise
// a property by locating incidents along its range; Charmaz (2014, ch. 7)
// builds properties by comparing incidents. A placed answer is a judgement
// in the one store (design round 57):
//   unit   { answer }
//   label  'property:<category id>:<property id>'
//   role   'shows'
//   value  'from' | 'between' | 'to' along the range, or absent when the
//          property has no range yet (the answer shows it, no position)
// Pure functions over the judgement book and the project's books.

export const SHOWS = 'shows';
export const PLACES = Object.freeze({ FROM: 'from', BETWEEN: 'between', TO: 'to' });
const ORDER = [PLACES.FROM, PLACES.BETWEEN, PLACES.TO];

export const propertyLabel = (category, property) => `property:${category.id}:${property.id}`;
export const isPropertyLabel = (label) => String(label).startsWith('property:');

// Whether the property has a range to place answers along.
export const hasRange = (property) => Boolean(property.from?.trim() || property.to?.trim());

// The answers placed on a property: [{ answer, place }], place null when
// placed without a position. In range order (from, between, to), then as placed.
export function placementsOf(judgements, category, property) {
  const list = judgements.where({ label: propertyLabel(category, property), role: SHOWS })
    .filter((j) => j.unit.answer != null)
    .map((j) => ({ answer: j.unit.answer, place: ORDER.includes(j.value) ? j.value : null }));
  const rank = (p) => (p.place ? ORDER.indexOf(p.place) : ORDER.length);
  return list.map((p, i) => ({ ...p, i })).sort((a, b) => rank(a) - rank(b) || a.i - b.i).map(({ answer, place }) => ({ answer, place }));
}

export function placeOf(judgements, category, property, answerId) {
  const found = judgements.find({ answer: answerId }, propertyLabel(category, property), SHOWS);
  return found ? { place: ORDER.includes(found.value) ? found.value : null } : null;
}

// Places an answer on a property (place: a PLACES value, or null for "shows
// it" without a position), or takes it off (place: undefined). Returns
// true when anything changed.
export function placeAnswer(judgements, category, property, answerId, place, at = new Date().toISOString()) {
  const unit = { answer: answerId };
  const label = propertyLabel(category, property);
  const before = placeOf(judgements, category, property, answerId);
  if (place === undefined) return judgements.remove(unit, label, SHOWS);
  if (before && before.place === place) return false;
  judgements.remove(unit, label, SHOWS);
  judgements.add({ unit, label, role: SHOWS, ...(place ? { value: place } : {}), at });
  return true;
}

// A removed property takes its placements with it. Returns how many went.
export function dropPlacements(judgements, category, property) {
  const label = propertyLabel(category, property);
  const gone = judgements.where({ label, role: SHOWS });
  for (const j of gone) judgements.remove(j.unit, label, SHOWS);
  return gone.length;
}

// The answers a category's properties can be shown in: every answer with a
// code in the category or in a category under it, in file order.
export function categoryAnswers(codes, categories, category, answerIds) {
  const names = new Set(categories.allCodes(category).map((c) => c.toLocaleLowerCase()));
  return answerIds.filter((id) => codes.codesOf(id).some((c) => names.has(c.toLocaleLowerCase())));
}

// One answer at each end of the range, for the report: { from, to } answer
// ids, or null where no answer sits at that end.
export function endsOf(judgements, category, property) {
  const placed = placementsOf(judgements, category, property);
  return { from: placed.find((p) => p.place === PLACES.FROM)?.answer ?? null, to: placed.find((p) => p.place === PLACES.TO)?.answer ?? null };
}

// For the methods draft: how many properties have answers placed, and how many answers.
export function placementCounts(judgements, categories) {
  let properties = 0;
  const answers = new Set();
  for (const category of categories.categories) {
    for (const property of categories.propertiesOf(category)) {
      const placed = placementsOf(judgements, category, property);
      if (placed.length) properties += 1;
      for (const p of placed) answers.add(p.answer);
    }
  }
  return { properties, answers: answers.size };
}
