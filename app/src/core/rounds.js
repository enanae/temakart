// Epic H12: rounds of a method's loop. Starting the next round saves the
// codebook and categories as they stand, a version the person can compare
// with later rounds. The app shows evidence for the stopping rule (what
// changed since the last round, how much of the file has codes) but never
// decides that the loop is done. Codes are kept by answer id and name, so
// a saved round holds no interview text.
import { sameName } from './names.js';

// What one round keeps: codes per answer, categories with their codes, and
// the code cards' definitions and rules.
export function snapshotOf(project) {
  return {
    codes: project.codes.perAnswer(), // whole answers and parts together
    // Design round 58: a version also keeps what each category says (its
    // description), the order of the outcome space and the placements
    // (phenomenography, reviewing), which is what changes in some methods.
    categories: project.categories.categories.map(({ id, name, codes, parent, difference, structural, definition }) => ({ id, name, codes: [...codes], parent: parent ?? null, difference: difference ?? '', structural: structural ?? '', definition: definition ?? '' })),
    order: [...(project.categories.order ?? [])],
    placements: (project.judgements?.list ?? []).filter((j) => j.role !== 'summary').map((j) => `${JSON.stringify(j.unit)}|${j.label}|${j.role}`),
    cards: Object.fromEntries(project.codes.names().map((code) => {
      const card = project.codeCards.of(code);
      return [code, { definition: card.definition, rule: card.rule }];
    })),
  };
}

const has = (list, name) => list.some((n) => sameName(n, name));
const sameSet = (a, b) => a.length === b.length && a.every((x) => has(b, x));

// What changed from a saved round to now, in counts: categories added and
// removed, codes moved to another category, codes added and removed,
// answers coded differently, and code cards whose definition or rule
// changed.
export function changesSince(saved, project) {
  const now = snapshotOf(project);
  const ids = (cats) => cats.map((c) => c.id);
  const categoryOf = (cats, code) => cats.find((c) => has(c.codes, code))?.id ?? null;
  const allCodes = (byAnswer) => [...new Set(Object.values(byAnswer).flat().map((c) => c.toLocaleLowerCase('nb')))];
  const before = allCodes(saved.codes);
  const after = allCodes(now.codes);
  const answers = new Set([...Object.keys(saved.codes), ...Object.keys(now.codes)]);
  return {
    categoriesAdded: ids(now.categories).filter((id) => !ids(saved.categories).includes(id)).length,
    categoriesRemoved: ids(saved.categories).filter((id) => !ids(now.categories).includes(id)).length,
    codesMoved: before.filter((code) => has(after, code) && categoryOf(saved.categories, code) !== categoryOf(now.categories, code)).length,
    codesAdded: after.filter((code) => !has(before, code)).length,
    codesRemoved: before.filter((code) => !has(after, code)).length,
    answersRecoded: [...answers].filter((id) => !sameSet(saved.codes[id] ?? [], now.codes[id] ?? [])).length,
    descriptionsChanged: now.categories.filter((c) => {
      const old = saved.categories.find((o) => o.id === c.id);
      return old && old.difference !== undefined && ((old.difference ?? '') !== c.difference || (old.structural ?? '') !== c.structural || (old.definition ?? '') !== c.definition);
    }).length,
    orderChanged: Boolean(saved.order) && saved.order.filter((id) => now.order.includes(id)).join() !== now.order.filter((id) => saved.order.includes(id)).join(),
    placementsChanged: saved.placements ? [...now.placements.filter((p) => !saved.placements.includes(p)), ...saved.placements.filter((p) => !now.placements.includes(p))].length : 0,
    cardsChanged: Object.entries(now.cards).filter(([code, card]) => {
      const old = Object.entries(saved.cards).find(([c]) => sameName(c, code))?.[1];
      return old && (old.definition !== card.definition || old.rule !== card.rule);
    }).length,
  };
}

// How much of the file has at least one code: { coded, of }.
export function coverageOf(project, answerIds) {
  return { coded: answerIds.filter((id) => project.codes.codesOf(id).length).length, of: answerIds.length };
}
