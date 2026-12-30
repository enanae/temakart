// What a person does about a category that is not saturated yet (plan 10,
// session 3B, 30 Dec 2026). Every answer of a file can have been read while a
// category still lacks something. Theoretical sampling then has three ways to
// go on (Charmaz 2014, ch. 8): the material already there is gone through once
// more with the question, new participants are asked it, or the category is
// written up with its limits stated. Which one is the person's choice, and what
// was chosen belongs in the report. project.notSaturated keeps, per category:
//   { at, memo }       the memo that says what is still missing
//   searched           when the answers were last searched for it, also before a memo
//   added: [answer]    the answers that got one of its codes from that search
//   interviews, limitation: the person's own words
// Pure functions: no answer text is kept here.

export const MOVES = Object.freeze({ INTERVIEWS: 'interviews', LIMITATION: 'limitation' });
export const MOVE_NAMES = Object.freeze({ [MOVES.INTERVIEWS]: 'To ask in new interviews', [MOVES.LIMITATION]: 'Limitation' });

// The answers added from a search that still have a code of the category.
function addedTo(project, category, ids = []) {
  const codes = project.categories.allCodes(category);
  return ids.filter((id) => codes.some((code) => project.codes.hasCode(id, code)));
}

// What was decided for one category, or null where it is not judged lacking.
export function lackOf(project, category) {
  const kept = project.notSaturated[category.id];
  if (!kept?.memo) return null;
  return {
    category, at: kept.at, missing: project.missingIn(category), searched: kept.searched ?? null, added: addedTo(project, category, kept.added),
    [MOVES.INTERVIEWS]: kept[MOVES.INTERVIEWS] ?? '', [MOVES.LIMITATION]: kept[MOVES.LIMITATION] ?? '',
  };
}

// Every category judged not saturated yet, in the order categories stand in.
export const lacksOf = (project) => project.categories.ordered().map((category) => lackOf(project, category)).filter(Boolean);
