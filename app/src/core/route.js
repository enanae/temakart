// Epic H4: the route. The method's steps, in their own order and names,
// replace the tabs. Each step opens one tool; this file says where each
// built tool lives. Today two screens hold the tools: "coding" (read and
// code, codebook, categories, negative cases, compare groups) and "reading"
// (paragraphs with similar ones beside, grow a theme, outliers). The route
// moves between them, so the person sees one row of steps.
import { inMethodWords } from './methodWords.js';
import { presetFor, TOOLS, TOOL_STATE, LOOP, METHODS, startsFromCodebook } from './methods.js';
import { HELP } from './project.js';
import { sampleEndOf } from './firstSample.js';
import { whyAdded } from './stepOrigin.js';
import { whyOptional } from './stepNeed.js';

export const SCREENS = Object.freeze({ CODING: 'coding', READING: 'reading' });

// tool id -> where its step opens: { screen, tab, view } for a tab on one
// screen, { page } for a page either screen can show. A tool that is not
// here is not built, so its step opens a short "comes in a later update"
// page.
const HOMES = {
  deidentify: { page: 'deidentify' },
  preconceptions: { page: 'preconceptions' },
  // Whole interviews before coding, one memo each (round 1 design).
  familiarisation: { screen: SCREENS.CODING, tab: 'familiarise' },
  report: { page: 'report' }, // epic D0
  // Design round 53: Malterud's condensation is written on the report page,
  // which shows only the condensates on this step.
  condensation: { page: 'report', view: 'condense' },
  // Its own page since round 5 (S3a): it opened the panel over the step before.
  memos: { page: 'memos' },
  readCode: { screen: SCREENS.CODING, tab: 'code' },
  codeCards: { screen: SCREENS.CODING, tab: 'codebook' },
  // Round 1 design: Charmaz's focused coding, not a codebook (snag R1).
  focusedCoding: { screen: SCREENS.CODING, tab: 'focused' },
  categories: { screen: SCREENS.CODING, tab: 'categories', view: 'board' },
  // The categories map, where the pairs are written (it opened the board
  // until round 4, snag R1).
  separates: { screen: SCREENS.CODING, tab: 'categories', view: 'map' },
  outcomeSpace: { screen: SCREENS.CODING, tab: 'categories', view: 'map' },
  // Names and definitions, one category under the other (round 5, S2).
  defineCategories: { screen: SCREENS.CODING, tab: 'categories', view: 'define' },
  negativeCases: { screen: SCREENS.CODING, tab: 'challenge' },
  compare: { screen: SCREENS.CODING, tab: 'compare' },
  newCodesCurve: { screen: SCREENS.CODING, tab: 'saturation' },
  intercoder: { screen: SCREENS.CODING, tab: 'coders' }, // epic F
  // Plan 8: explanations of the surprises, and the answers for and against.
  explanations: { screen: SCREENS.CODING, tab: 'explanations' },
  // Plan 7: the same test on the final coding, with its own record.
  finalReliability: { screen: SCREENS.CODING, tab: 'finalTest' },
  // Design round 53: quantitative content analysis, before coding all answers.
  hypotheses: { screen: SCREENS.CODING, tab: 'hypotheses' },
  frameworkMatrix: { screen: SCREENS.CODING, tab: 'matrix', view: 'chart' }, // epic D0
  // Design round 54: Gale's Interpreting, the whole matrix to read across.
  interpretMatrix: { screen: SCREENS.CODING, tab: 'matrix', view: 'whole' },
  // Theoretical or axial coding: compare two, relate, sort memos (round 4).
  relate: { screen: SCREENS.CODING, tab: 'relate' },
  // Gale's stage 3 and King's preliminary coding: open coding of a few
  // interviews on the coding screen, before the framework or template.
  preliminaryCoding: { screen: SCREENS.CODING, tab: 'code' },
  // Braun and Clarke's phase 4 (round 5, A).
  reviewThemes: { screen: SCREENS.CODING, tab: 'review' },
  // Glaser's selective coding: code for the core category (round 5, A2).
  selectiveCoding: { screen: SCREENS.CODING, tab: 'selective' },
  // Directed content analysis: what the codebook could not code.
  noCodeFits: { screen: SCREENS.CODING, tab: 'nocode' },
  // Epic C5: the corpus tools open as steps only where the method names
  // them (within: never a step of their own). Groups stay hidden on the
  // Words step; keywords need them, so they open in Compare groups.
  wordCounts: { screen: SCREENS.CODING, tab: 'words', view: 'counts', within: 'Compare groups' },
  concordance: { screen: SCREENS.CODING, tab: 'words', view: 'search', within: 'the bar over a selected word' },
  // Design round 6 (S1): the search terms' concordance with a code for each
  // use. The step keeps its place in the route (it was Read and code), so
  // saved work needs no move.
  codeUses: { screen: SCREENS.CODING, tab: 'words', view: 'uses' },
  keywords: { screen: SCREENS.CODING, tab: 'compare', view: 'words', within: 'Compare groups' },
  // A List or Map switch inside the reading steps, never a step (epic G2).
  wholeMap: { within: 'reading steps' },
  machineCoding: { within: 'Code all answers' }, // design round 55: a view beside the answers left
  // One model for themes (6 Dec 2026): Theme suggestions are the answers
  // close to a code's answers but not coded with it, yes or no, on the
  // coding screen (the same list negative case analysis uses). Outliers and
  // similar answers are on the coding screen too, so no method route opens
  // the reading screen any more.
  growTheme: { screen: SCREENS.CODING, tab: 'challenge' },
  outliers: { screen: SCREENS.CODING, tab: 'outliers' },
  // Design round 15: clustering and topic models, as a step.
  patterns: { screen: SCREENS.CODING, tab: 'patterns' },
  // Similar answers beside the answer being coded (grounded theory names
  // this Constant comparison).
  similar: { screen: SCREENS.CODING, tab: 'code' },
  // Only in the route of a project from before methods.
  readParagraphs: { screen: SCREENS.READING, tab: 'read' },
};

// A project from before methods keeps the tabs it had.
const READING_TOOLS = ['readCode', 'readParagraphs', 'similar'];

// Always step 1, as the report is always the last (epic B4).
const FIRST = ['De-identify', 'deidentify'];

const LEGACY = {
  [HELP.WHILE]: [FIRST, ['Read', 'readParagraphs'], ['Theme suggestions', 'growTheme'], ['Outliers', 'outliers']],
  [HELP.AFTER]: [FIRST, ['Read and code', 'readCode'], ['Codebook', 'codeCards'], ['Group codes into categories', 'categories'], ['Negative cases', 'negativeCases'], ['Compare groups', 'compare']],
};

export const HOME_TOOLS = Object.keys(HOMES);
export const homeOf = (tool) => HOMES[tool] ?? null;

// The kind's steps, then the steps of each method added in the Method
// panel (epic H5) whose tools are not in the route yet, all before the
// last step (the report). Names follow the first method.
// A step added from another method says the first method's word for a
// group of codes: "Defining and naming themes" in a categories project
// reads "Defining and naming categories".
const ONE = { themes: 'theme', categories: 'category', 'categories of description': 'category of description', 'code groups': 'code group', codes: 'code' };
function inOwnWords(label, from, to) {
  if (!from || !to || from === to) return label;
  const swap = (text, a, b) => text.replace(new RegExp(`(?<!main )\\b${a}\\b`, 'gi'), (m) => (m[0] === m[0].toUpperCase() ? b[0].toUpperCase() + b.slice(1) : b));
  return swap(swap(label, from, to), ONE[from] ?? from, ONE[to] ?? to);
}

// A step of the kind's own loop (epic H12) carries true as a third item.
// before11: the kind's steps as they were before routes version 11.
// before16: the kind's steps before routes version 16 (method review).
function joinedSteps(method, before11 = false, before14 = false, before16 = false) {
  const preset = presetFor(method.id, method.kind);
  const { loop } = preset;
  const own = before11 ? preset.stepsBefore11 : before14 ? preset.stepsBefore14 : before16 ? preset.stepsBefore16 : preset.steps;
  const steps = own.map(([label, tool], i) => [label, tool, loop.type === LOOP.DEFINED && i >= loop.from && i <= loop.to]);
  const named = new Set(steps.map(([, tool]) => tool));
  const added = [];
  for (const [id, kind] of method.added ?? []) {
    const other = presetFor(id, kind);
    for (const [label, tool] of other.steps.slice(0, -1)) {
      if (named.has(tool)) continue;
      named.add(tool);
      added.push([inOwnWords(label, other.called, method.called), tool]);
    }
  }
  return [...steps.slice(0, -1), ...added, ...steps.slice(-1)];
}

// Whether a tool is switched on: as the person set it in the Method panel,
// else as the method starts it (on, or named in a step). Similar answers
// while reading go with how the computer helps.
export function toolOn(project, tool, steps = joinedSteps(project.method)) {
  if (tool === 'similar') return project.help === HELP.WHILE;
  const set = project.method.tools?.[tool];
  if (set !== undefined) return set;
  // Shape check (6 Dec 2026): where similar answers are shown, the map of
  // all answers is there too, so "close by in space" is one switch away
  // in every method that lets the computer help while reading.
  if (tool === 'wholeMap' && project.help === HELP.WHILE) return true;
  const preset = presetFor(project.method.id, project.method.kind);
  return preset.tools[tool].state === TOOL_STATE.ON || steps.some(([, t]) => t === tool);
}

// A corpus tool in a project from before methods is on, as it was.
// Design round 23: the concordance is always there, and word frequencies
// and keywords come with Compare groups (or with a step of their own).
export function corpusToolOn(project, tool) {
  if (!project.method || tool === 'concordance') return true;
  return toolOn(project, tool) || ((tool === 'wordCounts' || tool === 'keywords') && toolOn(project, 'compare'));
}

// Switched-off tools leave the route; a tool switched on but named in no
// step gets a step of its own, after the first reading step.
// Design round 54 (directed D3): Hsieh and Shannon code what fits no code
// right after coding with the codebook, before grouping or testing.
const FIRST_PASS = ['focusedCoding', 'noCodeFits'];
const BEFORE_READING = ['familiarisation'];
// Design round 14: comparing groups needs the categories or themes, so a
// Compare groups step the method does not place goes right before the
// report. compareEarly: the route as it was before (routes version 10).
const AT_THE_END = ['compare'];

// Shape check (6 Dec 2026): similar answers are on the coding screen, so
// "Similar answers while reading" is no longer a step of its own, unless a
// method names it (grounded theory's Constant comparison).
// withSimilarStep: the route as it was before (routes version 7; version 9
// for thematic analysis with Theme suggestions).


function methodSteps(project, { withSimilarStep = false, compareEarly = false, before11 = false, before14 = false, before16 = false } = {}) {
  const joined = joinedSteps(project.method, before11, before14, before16);
  const { labels } = presetFor(project.method.id, project.method.kind);
  const on = (tool) => tool === 'report' || toolOn(project, tool, joined);
  const named = new Set(joined.map(([, tool]) => tool));
  const ownStep = (id) => id !== 'similar' || withSimilarStep;
  const extra = TOOLS.filter(({ id }) => !named.has(id) && homeOf(id)?.screen && !homeOf(id).within && ownStep(id) && on(id)).map(({ id, name }) => [labels[id] ?? name, id]);
  const kept = joined.filter(([, tool]) => on(tool));
  const first = on(FIRST[1]) ? [FIRST] : [];
  const extras = extra.filter(([, id]) => id !== FIRST[1]);
  // Extra tools go right after the first step that reads or codes the
  // answers, where they are used; else before the report.
  // A step that continues the first pass (Charmaz's focused coding) stays
  // right after it: focused codes come before categories are made.
  const reading = kept.findIndex(([, tool]) => READING_TOOLS.includes(tool));
  let at = reading >= 0 ? reading + 1 : kept.length - 1;
  while (reading >= 0 && FIRST_PASS.includes(kept[at]?.[1])) at += 1;
  // Familiarisation switched on comes before the reading, as its name says.
  const atEnd = (id) => !compareEarly && AT_THE_END.includes(id);
  const before = extras.filter(([, id]) => BEFORE_READING.includes(id));
  // Routes version 16 (directed D3): what fits no code is coded right
  // after the coding, before the extra steps that test it.
  const afterAll = extras.filter(([, id]) => !BEFORE_READING.includes(id) && !atEnd(id));
  const firstPass = (old) => (old ? [] : afterAll.filter(([, id]) => FIRST_PASS.includes(id)));
  const after = [...firstPass(before11 || before14 || before16), ...afterAll.filter((step) => !firstPass(before11 || before14 || before16).includes(step))];
  const end = extras.filter(([, id]) => atEnd(id));
  const start = reading >= 0 ? reading : at;
  const steps = [...first, ...kept.slice(0, start), ...before, ...kept.slice(start, at), ...after, ...kept.slice(at)];
  const report = steps.map(([, tool]) => tool).lastIndexOf('report');
  const endAt = report >= 0 ? report : steps.length;
  return joinLoop([...steps.slice(0, endAt), ...end, ...steps.slice(endAt)]);
}

// The loop is one unbroken arc: a step that lands between two steps of the
// loop (an extra tool placed after the first reading step) repeats with
// them, so the route never reads "steps 3, 5 and 6 repeat".
function joinLoop(steps) {
  const inLoop = steps.map(([, , loop]) => Boolean(loop));
  const from = inLoop.indexOf(true);
  const to = inLoop.lastIndexOf(true);
  return steps.map(([label, tool, loop], i) => [label, tool, loop || (from >= 0 && i > from && i < to)]);
}

// The steps for a project: [{ label, tool, home, number, sameAs }]. home
// is null for a step whose tool is not built yet.
// inLoop: the step repeats in the method's loop (epic H12).
// number: the step's number as the person sees it. Steps not built yet
// keep their place in the method's order, so saved projects still find
// their step, but get no number and are skipped by Next (round 4, R17).
// sameAs: the earlier step that opens the same screen, if any (R1).
// added: why temakart adds the step, or null for the method's own.
// optional: what the method's source says where it lets the step be left out.
export function routeOf(project, options = {}) {
  const steps = project.method ? methodSteps(project, options) : LEGACY[project.help];
  let shown = 0;
  const seen = new Map();
  // Journey walk (8 Dec, cause 1): where the method has its own step for
  // the remaining answers (framework Indexing, "Code all answers"),
  // opening it ends the first sample; there is no second door to it.
  const sampleEnd = sampleEndOf(steps.map(([, tool, inLoop = false]) => ({ tool, inLoop })));
  return steps.map(([label, tool, inLoop = false], i) => {
    const home = homeOf(tool);
    const number = home ? ++shown : null;
    const where = home && JSON.stringify([home.screen, home.tab, home.view, home.page]);
    const sameAs = where ? seen.get(where) ?? null : null;
    if (where && !sameAs) seen.set(where, { number, label });
    return { label, tool, home, inLoop, number, sameAs, allAnswers: i === sampleEnd, added: whyAdded(project.method, tool), optional: whyOptional(project.method, tool), purpose: variantPurpose(project.method, label) ?? STEP_PURPOSES[label] ?? purposeOf(tool, project.method) };
  });
}

// How many steps the person can open: the ones with a number.
export const builtCount = (steps) => steps.filter((s) => s.home).length;

// The next step after `current` that can be opened, or -1.
export function nextBuilt(steps, current) {
  return steps.findIndex((s, i) => i > current && s.home);
}

// What writing down preconceptions is for, in the method's own terms
// (round 1 design): bracketing belongs to phenomenography; abduction
// brings theories on purpose; elsewhere it is a reflexive note.
const PRECONCEPTIONS = {
  phen: 'Write what you expect before reading, so you can bracket it: set it aside while you read.',
  abd: 'Name the theories you bring and what each predicts, so you can notice what none of them explains.',
  other: 'Write what you expect before reading, as a reflexive note.',
};

// The help under the preconceptions note, by method.
export function preconceptionsHelp(methodId) {
  return methodId === 'phen'
    ? 'Bracketing: what do you expect to find? Writing it down helps you set it aside while you read.'
    : 'A reflexive note: what do you expect to find?';
}

// Theoretical coding (Glaser, Charmaz), axial coding (Strauss and Corbin),
// connecting codes (hybrid).
const RELATE_PURPOSE = {
  straussian: 'Relate subcategories to each category with the paradigm model (conditions, actions and interactions, consequences; Corbin and Strauss 2015), and sort your memos.',
  classic: 'Relate the categories to the core category with the coding families, such as the six Cs, and sort your memos.',
  constructivist: 'Compare two categories and say how they relate, in your own words or with theoretical codes if they fit, and sort your memos.',
  other: 'Compare two codes or themes and write how they relate.',
};

// A step that opens a screen an earlier step opened, for another job,
// says what this step does there (design round 5: Graneheim and Lundman's
// themes are a level above their categories, on the same board).
const STEP_PURPOSES = {
  // Design round 6: the parts these steps code, in the method's words.
  'Meaning units and coding': 'Mark the meaning units of each answer: click a sentence or select words. Condense each one, then code it (Graneheim and Lundman 2004).',
  // Design round 17: constant comparison runs through the coding (Charmaz
  // 2014), so it is said here instead of being a step of its own.
  'Initial coding': 'Code close to the data, line by line in long answers and incident by incident in short ones. Compare each answer with the similar answers beside it and with what you coded before (constant comparison; Glaser and Strauss 1967; Charmaz 2014).',
  'Focused coding': 'Choose the most significant or frequent initial codes as focused codes, group others under them, then code the remaining answers, starting from those, still comparing answer with answer and answer with code (constant comparison).',
  'Categories (manifest) and themes (latent)': 'Sort your codes into categories, the manifest content; then name themes, the latent meaning that runs through the categories, with “Group under” (Graneheim and Lundman 2004).',
  'Category definition and level of abstraction': 'Write what counts as a category and how abstract the categories should be. After 10 to 50 % of the answers, come back here and revise it (Mayring 2014).',
  'Summarising the data': 'Read the answers one student or one question at a time, and write a short summary of each in your own words, before you apply the codes. Note possible themes too (Fereday and Muir-Cochrane 2006).',
};

// Design round 36 (round 12, cause 5): where one variant's step does
// something its own sources describe differently from the tool's general
// sentence, the step says it in that variant's terms. Checked against the
// sources by a methods reviewer (7 Dec); words fit interviews and short
// survey answers alike.
const VARIANT_PURPOSES = {
  'gt/classic|Open coding': 'Code incident by incident, and ask of each: what is the main concern here, what category does this incident point to, and what is happening? Go on until you see a core category (Glaser and Holton 2004).',
  'ta/codebook|Integrative themes and links': 'Compare two codes or themes and write how they relate. A theme that runs through several clusters is an integrative theme (King 2012). Add it at the top level of the template.',
  'abd/timmermans|Report': 'The surprises, the explanations you kept or dropped and the answers behind them, with your categories and quotes.',
  'phen/akerlind|Each student’s answers whole': 'Read each student’s answers together, as one account, more than once, and note first ideas about ways of seeing (Åkerlind 2005).',
  'qca/eloKyngas|Grouping and abstraction': 'Put codes that share a meaning together in a subcategory, then group subcategories under generic and main categories with “Group under”, as far as is reasonable (Elo and Kyngäs 2008); two levels can be enough.',
  'qca/eloKyngas|Making sense of the data': 'Read the material through several times, to make sense of the data and the whole. Decide on your unit of analysis, and whether you look at the manifest content only or the latent content too (Elo and Kyngäs 2008).',
  'qca/graneheim|Reading for a sense of the whole': 'Read all the answers through several times, one student or one question at a time, for a sense of the whole (Graneheim and Lundman 2004).',
  'qca/mayringInductive|Inductive category formation': 'Read the answers; for each passage that fits your definition, make a new category or subsume it under one you have, at the level of abstraction you set (Mayring 2014).',
  'qca/mayringInductive|Main categories': 'Optional: if you have many categories, group them under main categories (Mayring 2014).',
  'hyb/fereday|Test the codebook, then code': 'Apply the codebook to a few answers first and change the codes that did not fit (Fereday and Muir-Cochrane 2006). Then code all answers with it, adding data-driven codes where it falls short.',
  // Design round 60 (H2): stage 2, testing the codes, with a second coder.
  'hyb/fereday|Test the reliability of the codes': 'A second coder, or you after a few days, applies the codebook to a few answers; compare the two codings and change the codes that were applied differently (Fereday and Muir-Cochrane 2006, stage 2).',
  'hyb/fereday|Code with the codebook': 'Code all answers with the tested codebook, adding data-driven codes where it falls short (Fereday and Muir-Cochrane 2006).',
  'ta/codebook|Coding and revising the template': 'Read whole answers and code them, or parts of them, with your template, revising it where it falls short (King 2012).',
  'ta/reliability|Themes': 'Say which codes belong to which theme before the test, so that agreement can also be shown per theme.',
  'ta/reliability|Code all answers': 'Code the remaining answers with the tested codebook.',
  'gt/computational|Pattern refinement': 'Read the answers of each pattern closely, most typical first, and code them in your own words (Nelson 2020).',
  'phen/marton|Categories of description': 'Sort codes, and with them their answers, into categories of description: one for each way of seeing. Leave out a code that names only a topic (Marton and Booth 1997).',
  'phen/akerlind|Categories of description': 'Read each student’s answers together, as one account (Åkerlind 2005), and place it where it fits best. Revise the categories where accounts fit none. When the categories are ordered, look again: does another category fit the account better?',
  'phen/akerlind|Draft categories': 'Sort answers that show the same way of seeing into a draft category of description, and name each one.',
  'phen/marton|Test categories against the answers': 'Go back to the answers: does each one sit in the category you put it in, and does each category show a way of seeing that differs from the others? Move answers and revise the categories until they are stable (Marton 1986).',
  'phen/akerlind|Test categories against the answers': 'Read each student’s answers together (Åkerlind 2005) and place the account in the draft category it fits best. Revise the categories where accounts fit none.',
  'dca/hsiehShannon|Group codes into categories': 'Put new codes under the categories from theory, or make new categories for what the theory does not cover (Hsieh and Shannon 2005).',
  'dca/mayringDeductive|Trial coding, then final coding': 'Code 10 to 50 % of the answers, adding anchor examples and coding rules as you go, then revise the coding guideline. Then code the remaining answers. If your changes make earlier codings wrong, code all the answers again from the beginning (Mayring 2014).',
  'dca/mayringDeductive|Coding guideline': 'A definition, an anchor example and a coding rule for each category. Decide before you code whether a category goes on a whole answer or on a part of one (the coding unit; Mayring 2019).',
  'dca/mayringDeductive|Main categories': 'If possible, group the categories of the coding guideline under main categories, before you code: the category system comes from theory (Mayring 2014).',
  'quant/emergent|Preliminary coding': 'Code the first sample openly, in your own words, until new codes stop coming. These codes become your codebook in the next step (Neuendorf 2017, emergent coding).',
  // Expert review Q11: the unit of analysis is fixed in advance (Neuendorf 2017, ch. 4).
  'quant/emergent|Codebook with definitions': 'Turn your codes into a codebook: merge and rename them, write a definition for each, and group values under variables. Then the codebook is fixed. The unit of analysis is one answer: each answer gets one value of each variable (Neuendorf 2017).',
  'quant/krippendorff|Codebook with definitions': 'Write the codebook from theory: variables with values that exclude each other, each with a definition. The unit of analysis is one answer: each answer gets one value of each variable (Neuendorf 2017).',
  'quant/emergent|Code all answers': 'Code all answers with the codebook as it stood when agreement was tested; a changed codebook needs a new agreement test (Krippendorff 2019).',
  'quant/krippendorff|Code all answers': 'Code all answers with the codebook as it stood when agreement was tested; a changed codebook needs a new agreement test (Krippendorff 2019).',
  // Plan 7: Lombard, Snyder-Duch and Bracken 2002.
  'quant/emergent|Reliability after coding (final)': 'Test agreement again, on a random sample of the answers coded in the main coding: was the codebook still applied alike? These are the levels to report (Lombard, Snyder-Duch and Bracken 2002).',
  'quant/krippendorff|Reliability after coding (final)': 'Test agreement again, on a random sample of the answers coded in the main coding: was the codebook still applied alike? These are the levels to report (Lombard, Snyder-Duch and Bracken 2002).',
  'fw/gale|Indexing': 'Apply the working framework to all the answers. The first students’ answers are indexed already; opening this step goes on with the rest (Gale et al. 2013).',
  'fw/gale|Interpreting': 'Read across the matrix: compare students and groups, map connections, and write your interpretation (Gale et al. 2013).',
  // Design round 52: Malterud (2012), systematic text condensation.
  'qca/malterud|Total impression': 'Read all the answers for an overall impression, and note a handful of preliminary themes for the whole material in a memo: from chaos to themes (Malterud 2012).',
  'qca/malterud|Meaning units and code groups': 'Mark the meaning units that speak to your preliminary themes: click a sentence or select words, and code each one. Start with a few codes made from those themes, and adjust them as you go (Malterud 2012).',
  'qca/malterud|Code groups and subgroups': 'Put codes that belong together in a code group, then sort each code group into subgroups with “Group under” (Malterud 2012).',
  'qca/malterud|Synthesising': 'For each code group, write an analytic text from its condensates, with a quote that shows it, and check it against the whole data (Malterud 2012).',
  // Design round 52: Tjora (2021), stepwise-deductive induction.
  'gt/tjora|Empirical close coding': 'Code close to the words in the answers, not in the words of your questions or theory (Tjora 2021). Codes are often in the students’ own words (in vivo codes). Test each code: could you have made it before you read the answers? Then it says what the answer is about, not what the student says.',
  'gt/tjora|Code grouping': 'Put codes that belong together in a code group and name it. Test each group: are its codes about the same thing (Tjora 2021), and does it matter for your question? Codes that do not can stay outside the groups.',
  'gt/tjora|Concept development': 'Develop one or more concepts from your code groups, and test each one against the codes below it (Tjora 2021). Does it say more than the name of the group? A concept may cover several groups, and not every group needs one.',
  'gt/straussian|Selective coding': 'Choose the core category, relate the other categories to it, and write the storyline that integrates them, in the report. Ask what changes over time, and under which conditions, and fill in the categories that need further development (Strauss and Corbin 1990).',
  'abd/timmermans|Read and code': 'Read whole answers and code them, or parts of them, in your own words, noting where the theories you bring do not explain them (Timmermans and Tavory 2012).',
  // Design round 54 (method review, 8 Dec 2026): each step says the job
  // its own kind gives it.
  'fw/gale|Working analytical framework': 'Group the codes from the first students’ answers into categories; this is the framework you will index the rest with, and you may still change it. Add an “Other” code to each category, so answers that do not fit are not lost (Gale et al. 2013).',
  'ta/codebook|First template of codes': 'Group the codes from preliminary coding into a first template: themes, with codes under them. You may also start with a few themes set in advance; treat them as tentative (King 2012).',
  'hyb/fereday|Connect codes and identify themes': 'Put codes that belong together, from the codebook and from the answers, under a theme and name it (Fereday and Muir-Cochrane 2006).',
  'hyb/fereday|Check against the data': 'Go back to the answers, theme by theme: does each coded answer fit its theme? Move or remove the ones that do not (Fereday and Muir-Cochrane 2006).',
  'gt/computational|Pattern confirmation': 'Test each pattern on all the answers with a further computational technique (Nelson 2020), and say whether it is confirmed. First, read a sample blind to check that its name fits; that part is temakart’s own.',
  'abd/timmermans|Outliers': 'Read the answers least like the others. An unusual answer is not yet a surprise: which ones do the theories you bring not explain?',
  // Method review A10: in abductive analysis negative cases test the new
  // explanation, not a code (Timmermans and Tavory 2012).
  'abd/timmermans|Possible explanations': 'Write what would explain the surprising answers, more than one explanation of the same surprise if you can (Timmermans and Tavory 2012). Then look among other answers for ones that contradict it. Go back to the coding, or on to the categories, as often as you need.',
  'abd/timmermans|Negative cases': 'Look for answers that would contradict your new explanation.',
  'sum/hsiehShannon|Choose search terms': 'Choose the search terms: words or phrases from your question or from the literature (Hsieh and Shannon 2005). The word frequencies show which words the answers use. Look for other words for the same thing too, such as euphemisms.',
};
const variantPurpose = (method, label) => (method ? VARIANT_PURPOSES[`${method.id}/${method.kind}|${label}`] ?? null : null);

// Epic K1: one sentence on what a step is for, in the method's own word
// for a group of codes ("Group codes into themes" in thematic analysis).
// Coding in a deductive or combined method starts from the codebook.
export function purposeOf(tool, method) {
  if (!homeOf(tool)) return 'This step comes in a later update.';
  if (tool === 'preconceptions') return PRECONCEPTIONS[method?.id] ?? PRECONCEPTIONS.other;
  // Constant comparison: data with data, and data with codes (round 1).
  if (tool === 'similar' && method?.id === 'gt') return 'Compare each answer with the most similar answers, or with the answers coded with one of your codes.';
  if (tool === 'newCodesCurve' && method?.id === 'gt') return 'Judge, category by category, whether new data still adds to it, and write why. For one that is not yet saturated, choose which answers to read next (theoretical sampling). The curve of new codes shows code saturation only.';
  if (tool === 'relate') return (method?.id === 'gt' ? RELATE_PURPOSE[method.kind] ?? RELATE_PURPOSE.constructivist : RELATE_PURPOSE.other);
  if (tool === 'readCode' && method && startsFromCodebook(method)) {
    return inMethodWords('Read whole answers and code them, or parts of them, with your codebook, adding codes where it falls short.', method);
  }
  const note = TOOLS.find(({ id }) => id === tool)?.note ?? '';
  const called = method?.called;
  return called === 'codes' ? note : inMethodWords(note, method);
}

// The method's loop as the route shows it: { type, ...the kind's loop,
// steps: route step numbers (from 1) that repeat, round }. A defined loop
// whose steps are all switched off shows as none.
export function loopOf(project) {
  if (!project.method) return { type: LOOP.NONE };
  const { loop } = presetFor(project.method.id, project.method.kind);
  if (loop.type !== LOOP.DEFINED) return loop;
  const steps = routeOf(project).flatMap((s) => (s.inLoop && s.number ? [s.number] : []));
  if (!steps.length) return { type: LOOP.NONE };
  return { ...loop, steps, round: project.round, ended: project.loopEnded };
}

// The switches of the Method panel: every built tool that has a place in
// the app, with its note and, when the method leaves it out, the reason.
// Pages that are not a step in every method still have a place.
const ELSEWHERE = {
  preconceptions: () => 'On the method page',
};

// Design round 23 (who decides what, 6 Dec 2026): the method decides what
// it can. These tools are always there, so they get no switch: every route
// starts with De-identify and codes answers, Memos is in the Project menu,
// the concordance opens from any selected word, and word frequencies and
// keywords are views of Compare groups (one switch, one home).
export const NO_SWITCH = Object.freeze(['deidentify', 'readCode', 'memos', 'concordance', 'wordCounts', 'keywords', 'report', 'auditTrail', 'groupsHidden']);

// where: where a switched-on tool shows, so the panel never promises a
// step that is not there: "Step 3, Open coding", or "Inside Compare
// groups" for a tool that lives within another step.
export function toolSwitches(project) {
  const preset = presetFor(project.method.id, project.method.kind);
  const steps = routeOf(project);
  const whereOf = (id) => {
    const step = steps.find((s) => s.tool === id && s.number);
    if (step) return `Step ${step.number}, ${step.label}`;
    const within = homeOf(id)?.within;
    return within ? `Inside ${within}` : ELSEWHERE[id]?.(steps) ?? null;
  };
  // Right-sizing (6 Dec): the report is always the last step, so it is no
  // switch; a method's own phase tools and unused tools show only while on.
  const offered = ({ id, phase, unused }) => homeOf(id) && !NO_SWITCH.includes(id) && (!(phase || unused) || toolOn(project, id));
  return TOOLS.filter(offered).map(({ id, name, note }) => {
    const on = toolOn(project, id);
    return { id, name: project.method.called === 'codes' ? name : inMethodWords(name, project.method), note: purposeOf(id, project.method) || note, on, where: on ? whereOf(id) : null, reason: preset.tools[id].state === TOOL_STATE.OFF ? preset.tools[id].reason : null };
  });
}

// The step to show for a saved place: a step number within the route, or
// the first step that opens a screen (preconceptions were just written on
// the method screen, so the route starts with the reading).
export function startStep(steps, saved) {
  if (Number.isInteger(saved) && saved >= 0 && saved < steps.length) return saved;
  // A new project starts at De-identify, step 1 of every route (B4).
  if (steps[0]?.tool === 'deidentify') return 0;
  const first = steps.findIndex((s) => s.home?.screen);
  return first < 0 ? 0 : first;
}

// After a tab change inside a screen (such as "Go to Read and code"): the
// step that opens that tab, the current one if it does, or else the
// current one is kept.
// view: the view shown on that tab now. A view that is a step of its own
// (phenomenography's Outcome space is the categories tab's map) moves the
// step list to that step, so one screen has one name (backlog 7.9).
export function stepForTab(steps, current, screen, tab, view = null) {
  const opens = (s) => s.home?.page === tab || (s.home?.screen === screen && s.home.tab === tab);
  const ownView = view ? steps.findIndex((s) => opens(s) && s.home.view === view) : -1;
  if (ownView >= 0 && steps[current]?.home?.view !== view) return ownView;
  if (steps[current] && opens(steps[current])) return current;
  const found = steps.findIndex(opens);
  return found < 0 ? current : found;
}
