// Each kind of method as a short rule set over the one model (design round
// 57): what a judgement is about, how labels hang together, and what a
// judgement may carry. Screens, counts, exports and the methods draft read
// these rules instead of asking which method is open. Taken from the twelve
// method experts' reports (design-sketches/what-is-judged/experts/).
//   judges    'part' (part of an answer or the whole answer), 'answer',
//             'student' (a whole student's answers), 'use' (one use of a
//             search term)
//   parents   'one' or 'many': how many places one label may sit
//   levels    the deepest tree the kind builds
//   exclusive true when only one label under a parent may go on one unit
//   ordered   true when the labels under a parent are in an order
//   roles     what a judgement may say beyond "under this label"
//   goingBack design round 58: 'required' when the method requires going
//             back over earlier work after a change (counted, and the
//             methods draft says how far it went), 'offered' when how far
//             to go back is the analyst's judgement (a reading list, no
//             count)
//   recodeTrial true when the answers of the first sample are coded again
//             with the revised categories before the rest (Mayring 2014;
//             emergent coding, Neuendorf 2017)
//   groupsIn  the screens (workspace tabs) where the students' groups show
//             beside the answers before Compare groups: abductive analysis
//             reads variation and context while casing (Timmermans and
//             Tavory 2012); the framework method charts with the case's
//             attributes in view (Gale et al. 2013). Elsewhere the
//             groups stay hidden until Compare groups (blind coding).
//   newCodes  true when a code made after answers were read reopens
//             those answers (kinds that code against a codebook: the
//             new code was not there when they were read)
//   condense  design round 64: 'on' when each meaning unit gets a condensed
//             meaning unit field before its code (Graneheim and Lundman
//             2004), 'off' when the field is offered as a change in the
//             Method panel (Elo and Kyngäs 2008 and Mayring abstract
//             without it; Assarroudi et al. 2018 condense in
//             directed analysis), null when the kind has no such field
//   unitFirst plan 6, week 4: true when a longer answer opens on “Part of
//             the answer”: the meaning unit is chosen before it is
//             condensed and coded (Graneheim and Lundman 2004)
//   defined   plan 6, week 5: 'each' when every code needs a definition;
//             'optional' where the method sees none as necessary: Mayring
//             (2019, FQS 20(3), Art. 16, para. 19) keeps definitions, anchor
//             examples and coding rules for deductive category application
//   strategy  design round 64: Hsieh and Shannon's (2005) two strategies
//             for directed analysis, 'code at once' or 'mark first'
//             (mark relevant text, then code); null when not offered

export const JUDGES = Object.freeze({ PART: 'part', ANSWER: 'answer', STUDENT: 'student', USE: 'use' });

const DEFAULT = Object.freeze({ judges: JUDGES.PART, parents: 'one', levels: 3, exclusive: false, ordered: false, roles: Object.freeze([]), goingBack: 'required', newCodes: false, recodeTrial: false, groupsIn: Object.freeze([]), condense: null, unitFirst: false, strategy: null, relevance: null, defined: 'each' });

const rule = (r) => Object.freeze({ ...DEFAULT, ...r, roles: Object.freeze([...(r.roles ?? [])]), groupsIn: Object.freeze([...(r.groupsIn ?? [])]) });

export const KIND_RULES = Object.freeze({
  'qca/eloKyngas': rule({ goingBack: 'offered', condense: 'off' }),
  // Week 6 (method teachers): "no data should fall between two categories
  // or fit into more than one category" (Graneheim and Lundman 2004,
  // p. 107); a theme still threads through categories as the level above.
  'qca/graneheim': rule({ goingBack: 'offered', condense: 'on', unitFirst: true }),
  'qca/malterud': rule({ levels: 2 }),
  'qca/mayringInductive': rule({ levels: 2, recodeTrial: true, condense: 'off', relevance: 'selection criterion', defined: 'optional' }),
  'ta/reflexive': rule({ parents: 'many', roles: ['fits'], goingBack: 'offered' }),
  'ta/codebook': rule({ parents: 'many', levels: 5, newCodes: true }), // King and Brooks: as many levels as the data need
  'ta/reliability': rule({ levels: 2, newCodes: true }),
  'gt/constructivist': rule({ parents: 'many', goingBack: 'offered' }),
  'gt/straussian': rule({}),
  'gt/classic': rule({}),
  'gt/computational': rule({ judges: JUDGES.ANSWER, parents: 'many' }),
  'gt/tjora': rule({ levels: 2 }),
  'phen/marton': rule({ judges: JUDGES.PART, levels: 1, ordered: true, roles: ['fits', 'borderline'] }),
  'phen/akerlind': rule({ judges: JUDGES.STUDENT, levels: 1, exclusive: true, ordered: true, roles: ['fits', 'primary', 'secondary', 'borderline'] }),
  'dca/hsiehShannon': rule({ levels: 2, roles: ['supports', 'contradicts'], goingBack: 'offered', newCodes: true, condense: 'off', strategy: 'code at once' }),
  'dca/mayringDeductive': rule({ levels: 2, exclusive: true, ordered: true, newCodes: true, recodeTrial: true }),
  'quant/krippendorff': rule({ judges: JUDGES.ANSWER, levels: 2, exclusive: true, newCodes: true }),
  'quant/emergent': rule({ judges: JUDGES.ANSWER, levels: 2, exclusive: true, newCodes: true, recodeTrial: true }),
  'sum/hsiehShannon': rule({ judges: JUDGES.USE, levels: 2, roles: ['left out', 'fits', 'does not fit'] }),
  'hyb/fereday': rule({ levels: 3, roles: ['fits'], newCodes: true }),
  'fw/gale': rule({ newCodes: true, groupsIn: ['matrix'] }),
  'abd/timmermans': rule({ groupsIn: ['code', 'matrix'], parents: 'many', roles: ['surprises', 'supports', 'contradicts'] }),
});

// Design round 60 (working with others, 12 method experts): a second coder
// is offered in every kind; whether the two codings are scored is the
// kind's rule. 'on': agreement scores are shown (the method reports them);
// 'offered': one press away, with what the source does instead where it says;
// 'off': never shown, with the method's reason.
export const AGREEMENT = Object.freeze({ ON: 'on', OFFERED: 'offered', OFF: 'off' });
const AGREEMENT_OF = {
  'ta/reliability': [AGREEMENT.ON],
  'quant/krippendorff': [AGREEMENT.ON],
  'quant/emergent': [AGREEMENT.ON],
  'qca/mayringInductive': [AGREEMENT.ON],
  'dca/mayringDeductive': [AGREEMENT.ON],
  'hyb/fereday': [AGREEMENT.OFFERED, 'Fereday and Muir-Cochrane (2006) compared two codings without a score; the scores are temakart’s addition.'],
  'ta/reflexive': [AGREEMENT.OFF, 'Braun and Clarke (2021): agreement scores do not fit reflexive work. A second person’s reading is for discussion, to question and deepen the themes.'],
  'ta/codebook': [AGREEMENT.OFF, 'Brooks et al. (2015) agree on the template by discussing the coding in the team, and name no agreement score.'],
  'gt/constructivist': [AGREEMENT.OFF, 'Charmaz (2014): codes are interpretations. A second reader challenges them in discussion; an agreement score would claim what the method does not.'],
  'gt/classic': [AGREEMENT.OFF, 'Glaser (1978): others respond to the emerging theory; its quality is fit, workability and relevance, not agreement between coders.'],
  'phen/marton': [AGREEMENT.OFF, 'Sandberg (1997): agreement between judges does not show that categories are valid. A second reader checks that the categories communicate, and each difference is discussed.'],
  'phen/akerlind': [AGREEMENT.OFF, 'Sandberg (1997): agreement between judges does not show that categories are valid. A second reader checks that the categories communicate, and each difference is discussed.'],
  'abd/timmermans': [AGREEMENT.OFF, 'Timmermans and Tavory (2022): other researchers challenge an explanation by offering another, not by a score.'],
};
export function agreementRule(method) {
  const [use, why = ''] = (method && AGREEMENT_OF[`${method.id}/${method.kind}`]) ?? [AGREEMENT.OFFERED];
  return { use, why };
}

export function rulesOf(method) {
  if (!method) return DEFAULT;
  return KIND_RULES[`${method.id}/${method.kind}`] ?? DEFAULT;
}

// Whether a code without a definition is work left to do.
export const definesEachCode = (method) => rulesOf(method).defined === 'each';

// Two rules an experienced researcher may change in the Method panel
// (design round 57, D): whether a code may sit in more than one place, and
// a deeper tree. Each change is in the audit trail and the methods draft.
// Design round 64 adds two more where the kind has them: whether meaning
// units are condensed, and which of Hsieh and Shannon's strategies is
// followed.
export const CHANGEABLE = Object.freeze({ parents: ['one', 'many'], levels: [2, 3, 5], condense: ['on', 'off'], strategy: ['code at once', 'mark first'] });

// Design round 62: a kind whose codes are values of mutually exclusive
// variables or categories (one value per answer) never lets a code sit in
// two places: the choice is not offered, and an old change is ignored.
export const parentsFixed = (rules) => Boolean(rules.exclusive) && rules.judges !== JUDGES.STUDENT;
// A kind without a tree (phenomenography's categories of description) has
// no depth to choose.
export const levelsFixed = (rules) => rules.levels < 2;

export function changesOf(changes = {}) {
  const out = {};
  for (const [name, values] of Object.entries(CHANGEABLE)) if (values.includes(changes?.[name])) out[name] = changes[name];
  return out;
}

// The kind's rules with the researcher's changes.
export function rulesFor(project) {
  const own = rulesOf(project?.method);
  const changes = changesOf(project?.ruleChanges);
  if (parentsFixed(own)) delete changes.parents;
  if (levelsFixed(own)) delete changes.levels;
  if (own.condense == null) delete changes.condense;
  if (own.strategy == null) delete changes.strategy;
  return { ...own, ...changes };
}
