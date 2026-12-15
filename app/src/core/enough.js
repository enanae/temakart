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
    'gt/constructivist': 'Charmaz 2014: code the remaining answers with the codes that make most analytic sense',
  },
  // Theoretical saturation: Charmaz 2014, ch. 8 ("fresh data no longer
  // sparks new theoretical insights, nor reveals new properties");
  // Strauss and Corbin 1998, ch. 10; Glaser and Strauss 1967, ch. 3.
  newCodesCurve: {
    'gt/constructivist': 'Charmaz 2014: go on until new answers add no new properties to your categories',
    'gt/straussian': 'Strauss and Corbin 1998: go on until no new properties emerge for each category',
    'gt/classic': 'Glaser and Strauss 1967: go on until no additional data add to a category’s properties',
  },
  // Relating the groups: Braun and Clarke 2006, phase 3 (a thematic map);
  // Charmaz 2014, ch. 7 (theoretical codes specify relations between
  // categories); Strauss and Corbin 1998, ch. 9 (axial coding relates
  // categories to their subcategories); Glaser 1978 (theoretical codes
  // relate substantive codes).
  relate: {
    'ta/reflexive': 'Braun and Clarke 2006: map how your themes relate to each other',
    'gt/constructivist': 'Charmaz 2014: relate your categories to each other',
    'gt/straussian': 'Strauss and Corbin 1998: relate each category to the others',
    'gt/classic': 'Glaser 1978: relate your categories to each other',
    abd: 'Timmermans and Tavory 2012: relate your categories to the theories you bring',
  },
  // Every group in the analysis named and written about: Braun and Clarke
  // 2006, phase 5 (define each theme in a couple of sentences); Tjora 2021
  // (each code group developed into a concept).
  defineCategories: {
    'ta/reflexive': 'Braun and Clarke 2006: say in a few sentences what each theme is about',
    'gt/tjora': 'Tjora 2021: develop each code group into a concept',
  },
  // Malterud 2012, step 3: a condensate for each code subgroup.
  condensation: {
    'qca/malterud': 'Malterud 2012: write a condensate for each subgroup',
  },
  // Gale and colleagues 2013, stage 6: data are summarised for every
  // participant in each category of the framework.
  frameworkMatrix: {
    fw: 'Gale and colleagues 2013: chart a summary for each student in each code',
  },
  // Grouping codes into categories: every code is placed (Elo and Kyngäs
  // 2008, grouping; Braun and Clarke 2006, phase 3: all codes sorted into
  // themes, a "miscellaneous" theme allowed).
  categories: {
    'qca/eloKyngas': 'Elo and Kyngäs 2008: group every code under a category',
    'ta/reflexive': 'Braun and Clarke 2006: sort every code into a theme, or a theme of its own',
  },
  // A codebook entry for every code: Mayring 2014 (coding agenda),
  // Hsieh and Shannon 2005 (operational definitions), Neuendorf 2017.
  codeCards: {
    'qca/mayringInductive': 'Mayring 2014: write the selection criterion and the level of abstraction first',
    'dca/mayringDeductive': 'Mayring 2014: a definition, an anchor example and a coding rule for each code',
    dca: 'Hsieh and Shannon 2005: an operational definition for each code',
    quant: 'Neuendorf 2017: a definition for each code before anyone codes',
    'ta/reliability': 'Boyatzis 1998: a definition for each code before the second coder',
    hyb: 'Fereday and Muir-Cochrane 2006: a definition for each code before you test it',
  },
};

// The source's rule for a step, or '' when its source names no point of
// "enough". method: { id, kind }.
export function enoughRule(tool, method) {
  const table = RULES[tool];
  if (!table || !method) return '';
  return table[`${method.id}/${method.kind}`] ?? table[method.id] ?? table.any ?? '';
}

// Steps "left behind" (plan 4, week 2; 11 of 19 users: a skipped step
// showed only as a missing tick): the steps before the last one that holds
// work, whose own measure has not reached its end. steps: the route's
// steps; state(i): { counted, met, started } for step i, or null for a
// step that is only looked at. Returns the indexes, in order.
export function leftBehind(steps, state) {
  let last = -1;
  steps.forEach((step, i) => { if (state(i)?.started) last = i; });
  const left = [];
  for (let i = 0; i < last; i += 1) {
    const s = state(i);
    if (s && !s.met) left.push(i);
  }
  return left;
}
