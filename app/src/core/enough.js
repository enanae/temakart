// Plan 4, week 2 (15 Dec 2026): "enough" from each method's own source.
// Novices cannot yet judge from inside whether a step is done enough
// (Koriat 1997); experts judge against the criterion their method names.
// This table puts that criterion in the world (Zhang and Norman 1994) for
// the steps that had no count of their own: what counts as enough before
// the next step, in the source's words, and the unit it is counted in.
// Steps with a count since design round 14 Dec (reading, coding, first
// sample) keep their rules in ui/stepProgress.js and core/firstSample.js.
//
// Keys are 'method/kind', then 'method', then 'any'. A step whose source
// names no point of "enough" has no entry, and shows no rule (never a
// rule we made up).

const RULES = {
  // Charmaz 2014, ch. 6: focused codes are the earlier codes that make the
  // most analytic sense; they are then used to code the rest of the data.
  focusedCoding: {
    'gt/constructivist': 'Charmaz 2014: code the remaining answers, starting from your focused codes',
  },
  // Theoretical saturation: Charmaz 2014, ch. 8 ("fresh data no longer
  // sparks new theoretical insights, nor reveals new properties");
  // Strauss and Corbin 1998, ch. 10; Glaser and Strauss 1967, ch. 3.
  newCodesCurve: {
    'gt/constructivist': 'Charmaz 2014: go on until new answers add no new properties to your categories',
    'gt/straussian': 'Strauss and Corbin 1998: go on until no new properties emerge for each category',
    'gt/classic': 'Glaser and Strauss 1967: go on until no additional data add to a category’s properties',
  },
  // Relating categories (thematic map, theoretical and axial coding) has
  // no countable end in its sources: no rule here (teachers' re-read,
  // 15 Dec: "every category related" is a target the methods do not set).
  // Every group in the analysis named and written about: Braun and Clarke
  // 2006, phase 5 (define each theme in a couple of sentences); Tjora 2021
  // (one or more concepts developed from the code groups).
  defineCategories: {
    'ta/reflexive': 'Braun and Clarke 2006: say in a few sentences what each theme is about',
    'gt/tjora': 'develop at least one concept, and test it against the codes below it',
  },
  explanations: {
    'abd/timmermans': 'test each explanation on other answers',
  },
  // Malterud 2012, step 3: a condensate for each code subgroup.
  condensation: {
    'qca/malterud': 'Malterud 2012: write a condensate for each subgroup',
  },
  // Gale et al. 2013, stage 6: data are summarised for every
  // participant in each category of the framework.
  frameworkMatrix: {
    fw: 'Gale et al. 2013: chart a summary for each student in each code',
  },
  // Grouping codes into categories: every code is placed (Elo and Kyngäs
  // 2008, grouping; Braun and Clarke 2006, phase 3: all codes sorted into
  // themes, a "miscellaneous" theme allowed).
  categories: {
    'qca/eloKyngas': 'Elo and Kyngäs 2008: group the codes into categories',
    'ta/reflexive': 'Braun and Clarke 2006: sort every code into a theme, or into a miscellaneous theme',
    'gt/tjora': 'test each group: are its codes about the same thing (Tjora 2021)? The rest can stay outside',
  },
  // A codebook entry for every code: Mayring 2014 (coding guideline),
  // Hsieh and Shannon 2005 (operational definitions), Neuendorf 2017.
  codeCards: {
    'qca/mayringInductive': 'Mayring 2014: write the selection criterion and the level of abstraction first',
    'dca/mayringDeductive': 'Mayring 2014: a definition, an anchor example and a coding rule for each category',
    dca: 'Hsieh and Shannon 2005: an operational definition for each code',
    quant: 'Neuendorf 2017: a definition for each code before anyone codes',
    'ta/reliability': 'Boyatzis 1998: a definition for each code before their reliability is tested',
    hyb: 'Fereday and Muir-Cochrane 2006: a definition for each code before you test it',
  },
};

// What finishes a step that nobody can count (backlog 29.1): what the source
// says about its end, or, with no name put to it, what temakart waits for.
const ENDS = {
  // Mayring 2014, p. 83 (I7) for inductive categories: code again, compare, and
  // decide which coding is adequate; p. 113 for every kind: compare.
  intercoder: {
    'qca/mayringInductive': 'Mayring 2014: code part of the answers again, compare, and settle the differences',
    'dca/mayringDeductive': 'Mayring 2014: code part of the answers again, and compare the two codings',
    any: 'done when two codings are compared',
  },
  finalReliability: { any: 'done when two codings are compared' },
  // Braun and Clarke 2006, figures 2 to 4: an initial, a developed and a final map.
  relate: { 'ta/reflexive': 'Braun and Clarke 2006: a first map, which changes as you review the themes' },
  reviewThemes: { 'ta/reflexive': 'Braun and Clarke 2006: stop when refining the themes adds nothing substantial' },
  compare: { any: 'a table to read' },
};

export const endRule = (tool, method) => ruleIn(ENDS, tool, method);

// The source's rule for a step, or '' when its source names no point of
// "enough". method: { id, kind }.
export function enoughRule(tool, method) {
  return ruleIn(RULES, tool, method);
}

function ruleIn(rules, tool, method) {
  const table = rules[tool];
  if (!table || !method) return '';
  return table[`${method.id}/${method.kind}`] ?? table[method.id] ?? table.any ?? '';
}

// Steps "left behind" (plan 4, week 2; 11 of 19 users: a skipped step
// showed only as a missing tick): the steps before the open one (current)
// or the last one that holds work, whichever is further on, whose own
// measure has not reached its end. steps: the route's steps; state(i):
// { met, started } for step i, or null for a step that is only looked at.
// Returns the indexes, in order.
export function leftBehind(steps, state, current = -1) {
  let last = current;
  steps.forEach((step, i) => { if (state(i)?.started) last = Math.max(last, i); });
  const left = [];
  for (let i = 0; i < last; i += 1) {
    const s = state(i);
    if (s && !s.met) left.push(i);
  }
  return left;
}

// The steps a person decided are enough, in one line: "Coding, 299 answers
// left (the last ones said nothing new); Reviewing themes".
export const enoughInWords = (steps, shown = (text) => text) => steps
  .map(({ label, left, reason }) => `${label}${left ? `, ${left}` : ''}${reason ? ` (${shown(reason)})` : ''}`).join('; ');
