// Design round 33 (round 12 walk, 7 Dec 2026): the list of steps says only
// what was done. A step's mark fills with the step's own measure; a step
// with no count shows that work was done there; a visit alone shows
// nothing. All three fresh-eyes reviewers read the old "been here" tick as
// "done", which made a methods draft and a list of ticks claim work no one
// had done.
import { writesDefinitions, definitionOf } from '../core/themeTexts.js';
import { condensable } from '../core/categoryHolds.js';
import { UNCODED } from '../core/uncoded.js';
import { readAgainSoFar, readingAgainNow } from '../core/readAgain.js';
import { CHANGED_TODAY } from '../core/changedToday.js';
import { FINAL_TEST } from '../core/finalTest.js';
import { goingThroughAgain, guidelineRevisionDue } from '../core/revision.js';
import { codebookCounts, medianInterviewWords } from '../core/overview.js';
import { readingProgress } from '../core/familiarisation.js';
import { shownGroups } from '../core/groupRuns.js';
import { wordRows } from './shownText.js';
import { columnsLeft, columnsOf } from './besideAnswers.js';
import { hasAnalysis } from '../core/analysis.js';
import { keepsImportedApart, answersToRefine } from '../core/patterns.js';
import { sampleRuleOf } from '../core/firstSample.js';
import { enoughRule } from '../core/enough.js';
import { triedOn } from '../core/explanations.js';
import { groupWords } from '../core/methodWords.js';
import { matrixSheetsOf, chartedIn } from '../core/frameworkMatrix.js';
import { codingProgress, codesEveryAnswer } from '../core/readForCoding.js';
import { codingStepProgress, isLaterCoding, laterCodingRule, PART } from '../core/codingPasses.js';
import { definesEachCode } from '../core/kindRules.js';
import { plural } from './plural.js';
import { residueItems } from './coding/residue.js';
import { unmetOnStep, needsCriterion } from '../core/methodChecks.js';

// { share } for a step that has a count (0 to 1), or { worked } for one
// that has none; open is true while something the method asks for on the step
// is missing, so the step is not finished though its count is. worked is true once work was saved on that step (or, for
// projects saved before 7 Dec, once the project holds that step's work).
export function stepProgress(ws, step) {
  const progress = measured(ws, step);
  return isDecided(ws.project, step) && !isFull(progress) ? { ...progress, enough: true } : progress;
}

// The person has decided that the step is enough (ui/enoughForYou.js).
const isDecided = ({ enoughSteps }, { label }) => Boolean(enoughSteps?.[label]);

function measured(ws, step) {
  const share = shareOf(ws, step);
  const open = Boolean(unmetOnStep(ws.project, step.tool)) || guidelineToRevise(ws, step);
  if (share !== null) return { share, ...(open && { open }), ...(countsSample(ws, step) && { sample: true }), ...(share > 0 && othersComeLater(ws, step) && { part: true }), ...((againOn(ws, step) || hasUndefinedCodes(ws, step)) && { worked: true }) };
  return { ...(open && { open }), worked: !nothingGrouped(ws.project, step.tool) && (ws.project.workedSteps.has(step.label) || heldWork(ws.project, step.tool)) };
}

// Merging two codes on the grouping step groups none: Next was filled before
// there was any theme (blind walk, 28 Dec 2026).
const nothingGrouped = (project, tool) => tool === 'categories' && !project.categories.categories.length;

// Design round of 27 Dec 2026: 62 of 62 answers of a first sample coded says
// nothing about the codes, and its green tick was read as approval of them by
// 8 of 8 simulated users. The sample's ring closes, without the tick.
const SAMPLED = new Set(['familiarisation', 'readCode', 'preliminaryCoding']);
const countsSample = (ws, step) => SAMPLED.has(step.tool) && sampleOf(ws) !== null;

// So does a first coding whose method codes the other answers in a later step:
// "896 of 896" with a green tick, while 299 answers were never opened, read as
// all done (whole-app walk, 29 Dec 2026).
const othersComeLater = (ws, step) => CODING.has(step.tool) && codingStepCount(ws, step).part === PART.FIRST && Boolean(laterStep(ws)?.left);

// While the first sample is open, a second coding step has none of its own
// answers yet: the sample's count belongs to the first.
function waitsForSample(ws, step) {
  const steps = ws.routeNav?.steps ?? [];
  const at = steps.indexOf(step);
  return at >= 0 && isLaterCoding(steps, at) && sampleOf(ws) !== null && !ws.project.laterAnswers.size;
}

// The coding guideline is not finished while its revision is due, though every
// category has a definition.
export const TO_REVISE = 'To revise now';
export const guidelineToRevise = (ws, step) => step.tool === 'codeCards' && guidelineRevisionDue(ws.project, sampleOf(ws) ?? []);

// Answers looked at again after a change were worked on before: the step is
// begun, also with none of them done yet.
const againOn = (ws, step) => {
  if (!CODING.has(step.tool)) return null;
  const { project } = ws;
  return project.codingPattern === null ? goingThroughAgain(project) : ws.patternScope?.()?.change ?? null;
};
const CODING = new Set(['readCode', 'preliminaryCoding']);
// Whether the Read list keeps to a part (a pattern, a sample). The line under
// the title is about the whole step, so it waits meanwhile. The ring and what
// is left never follow the Read list: 20 of 20 answers of a sample are not the
// end of the step (plan 9, part 2).
export const readsPart = ({ codingPattern }) => codingPattern !== null && codingPattern !== FINAL_TEST;
// Answers chosen to be looked at again (a theoretical sample, a pattern, what a
// change reopened, those with codes changed today): the step's own count is not what the
// person is finishing, so the next answer is the move and not the next step.
// Answers read again at random are done when every place is filled.
export function readsToLookAgain(project) {
  const again = readingAgainNow(project);
  return again ? !readAgainSoFar(project, again).isFull : readsPart(project) && project.codingPattern !== UNCODED;
}
export const isCoding = (tool) => CODING.has(tool);

// A codebook with codes in it is begun, also before the first definition:
// "3 codes to define", not "Not started" (round 25).
const hasUndefinedCodes = (ws, step) => step.tool === 'codeCards' && codebookCounts(ws.project).codes > 0;

// Steps whose job is to look (a table, a chart, a list of words): Next
// is never held back on them, because reading them is the work.
const VIEWS = new Set(['compare', 'newCodesCurve', 'wordCounts', 'concordance', 'keywords', 'similar', 'outliers', 'wholeMap', 'auditTrail', 'groupsHidden']);
export const isView = (tool) => VIEWS.has(tool);

// Full ring: the step's own end is met.
export const isFull = (progress) => progress.share !== undefined && progress.share >= 1 && !progress.open;
// Started: any count above zero, or work saved on a step with no count.
export const isStarted = (progress) => (progress.share ?? 0) > 0 || Boolean(progress.worked);

function shareOf(ws, step) {
  const { project } = ws;
  const of = (part, whole) => (whole ? Math.min(1, part / whole) : null);
  switch (step.tool) {
    case 'deidentify': {
      const count = deidCount(ws);
      return count ? of(count.done, count.of) ?? 1 : null;
    }
    case 'familiarisation': {
      const p = familiarisationProgress(ws);
      return of(p.done, p.of);
    }
    case 'readCode':
    case 'preliminaryCoding': {
      if (waitsForSample(ws, step)) return null;
      const again = againOn(ws, step);
      if (again) return of(again.all - again.ids.length, again.all);
      const { decided, coded, of: answers, open: noTotal } = codingStepCount(ws, step);
      if (noTotal) return null;
      return of(coded ? decided : 0, answers); // opening answers alone does not start coding
    }
    case 'codeCards': {
      const c = codebookCounts(project);
      if (needsCriterion(project)) return c.codes ? 0 : null; // unmetOnStep says so; categories alone do not fill the ring (round 25)
      if (!definesEachCode(project.method)) return c.codes || project.selection.criterion.trim() ? 1 : null;
      return c.codes ? of(c.codes - c.undefinedCodes, c.codes) : null;
    }
    case 'categories': {
      const names = project.codesToGroup();
      if (!names.length || !project.categories.categories.length) return null;
      return of(names.length - project.categories.loose(names).length, names.length);
    }
    case 'patterns': {
      const run = project.computerTools.groups;
      return run ? of(run.read.length, shownGroups(run).length) : null;
    }
    default: {
      const count = countOfStep(ws, step);
      return count ? of(count.done, count.of) : null;
    }
  }
}

// The coding step's own count, everywhere it is said (core/readForCoding.js).
// While there is a first sample, its answers; in Pattern refinement, the
// answers in the patterns. Codes that came with the file
// count only where the method does not keep them apart.
export function codingCount(ws) {
  const { project } = ws;
  return codingProgress(project, sampleOf(ws) ?? answersToRefine(project, ws.answers ?? []), ownCodes(project));
}

const ownCodes = (project) => (keepsImportedApart(project.method) ? (id) => project.ownCodesOf(id).length > 0 : undefined);

// The same for one coding step: a method that codes twice (framework: Coding,
// then Indexing) counts each step's own answers (core/codingPasses.js). open:
// the step has no total yet. inPatterns: the total is the patterns' answers.
export function codingStepCount(ws, step) {
  if (sampleOf(ws)) return { ...codingCount(ws), part: null };
  const all = ws.answers ?? [];
  const asked = answersToRefine(ws.project, all);
  return { ...codingStepProgress(ws.project, asked, ws.routeNav?.steps ?? [], step, ownCodes(ws.project)), inPatterns: asked !== all };
}

// "opened for coding", or "coded" where every answer gets a code. "Read" is
// what Familiarisation does (plan 6, week 3): temakart knows that an answer
// was opened while coding, not that it was read.
export const codingVerb = (method) => (codesEveryAnswer(method) ? 'coded' : 'opened for coding');

// Plan 4, week 2: steps whose source names a point of "enough" but that
// had no count (core/enough.js). Each gives { done, of, unit, verb } in
// the unit the source counts in, or null while there is nothing to count.
const groupsOf = (project) => project.categories.categories;
const groupUnits = (method) => { const g = groupWords(method); return { unit: g.one, units: g.many }; };
const SOURCE_COUNTS = {
  focusedCoding: (ws) => {
    const { project } = ws;
    const all = (ws.answers ?? []).map((a) => a.id);
    const codesOf = (id) => project.codes.codesOf(id);
    if (!all.some((id) => codesOf(id).length)) return null;
    // The answers the step goes through: every one without a focused code.
    const left = project.focused.chosen.length ? project.focused.remaining(all, codesOf).length : all.length;
    return { done: all.length - left, of: all.length, unit: 'answer', verb: project.focused.noneFits.size ? 'with a focused code or marked “None fits”' : 'with a focused code' };
  },
  // Glaser and Holton (2004): the answers after the core category are coded only
  // for it. Strauss and Corbin's selective coding integrates the categories, and
  // has no answers of its own to go through.
  selectiveCoding: ({ project, answers = [] }) => {
    if (project.method?.kind !== 'classic' || !project.codesForCore().length) return null;
    return { done: answers.length - project.remainingForCore(answers.map((a) => a.id)).length, of: answers.length, unit: 'answer', verb: 'coded for the core' };
  },
  newCodesCurve: (ws) => {
    const groups = groupsOf(ws.project);
    if (!groups.length) return null;
    return { done: groups.filter((c) => ws.project.saturated[c.id]).length, of: groups.length, ...groupUnits(ws.project.method), verb: 'saturated' };
  },
  // Tjora tests each group before the concepts are made of them. Other methods
  // show on the board itself which codes are left.
  categories: ({ project }) => {
    const codes = project.codeNames();
    if (project.method?.kind !== 'tjora' || !codes.length) return null;
    return { done: codes.filter((code) => project.categories.categoryOf(code)).length, of: codes.length, unit: 'code', verb: 'in a code group' };
  },
  defineCategories: (ws) => {
    const groups = groupsOf(ws.project);
    if (writesDefinitions(ws.project.method)) return groups.length ? { done: groups.filter((c) => definitionOf(c)).length, of: groups.length, ...groupUnits(ws.project.method), verb: 'defined' } : null;
    // What a theme is about is written here, as its definition (plan 10: ten
    // definitions written still counted as none); an analysis counts as well.
    const written = groups.filter((c) => c.difference?.trim() || hasAnalysis(c)).length;
    // Tjora: one or more concepts, not one for every code group.
    if (ws.project.method?.kind === 'tjora') return groups.length ? { done: written, of: Math.max(1, written), unit: 'concept', verb: 'written' } : null;
    return groups.length ? { done: written, of: groups.length, ...groupUnits(ws.project.method), verb: 'written about' } : null;
  },
  // Nothing waits there: every answer opened has a code or is marked not
  // relevant. The step stood as not started beside "0 items to look at".
  noCodeFits: (ws) => {
    const { decided, of } = codingCount(ws);
    return of && decided >= of && !residueItems(ws).length ? { done: 1, of: 1, unit: 'item', verb: 'looked at' } : null;
  },
  // An explanation nobody has tested is a guess still (Timmermans and Tavory 2012).
  explanations: ({ project }) => {
    const all = project.explanations.explanations;
    const tested = all.filter((e) => { const t = triedOn(project, e); return t.supports.length + t.contradicts.length > 0 || e.outcome; });
    return all.length ? { done: tested.length, of: all.length, unit: 'explanation', verb: 'tested' } : null;
  },
  condensation: (ws) => {
    const groups = condensable(ws.project);
    const units = ws.project.categories.top.length < ws.project.categories.categories.length ? { unit: 'subgroup', units: 'subgroups' } : groupUnits(ws.project.method);
    return groups.length ? { done: groups.filter((c) => Boolean(c.condensate?.trim())).length, of: groups.length, ...units, verb: 'condensed' } : null;
  },
  frameworkMatrix: (ws) => {
    // Week 3: the one count the charting step and the Report use (a cell
    // is charted with a summary in the researcher's own words).
    const sheets = matrixSheetsOf(ws.project);
    const { charted, of } = chartedIn(ws.project, ws.answers ?? [], sheets.flatMap((s) => s.codes));
    return of ? { done: charted, of, unit: 'coded cell', units: 'coded cells', verb: 'charted' } : null;
  },
};

// The count a step's source counts in, or null for a step without one.
export const countOfStep = (ws, step) => SOURCE_COUNTS[step.tool]?.(ws) ?? null;

// Backlog 1.8 (design round "Done enough to move on", 9 Dec): the step's
// own count in numbers, for the ruler beside Next, and where the method
// puts "enough": { done, of, unit, end } or null for steps without one.
// end names what a full ruler means, in the method's terms.
export function stepCount(ws, step) {
  const { project } = ws;
  if (step.tool === 'familiarisation') {
    const p = familiarisationProgress(ws);
    return p.of ? { done: p.done, of: p.of, unit: p.unit, verb: readingVerb(p.unit), end: sampleOf(ws) ? 'sample read' : 'all read once' } : null;
  }
  if (SOURCE_COUNTS[step.tool]) {
    const rule = enoughRule(step.tool, project.method);
    const count = rule ? SOURCE_COUNTS[step.tool](ws) : null;
    return count ? { ...count, end: 'source', rule } : null;
  }
  if (step.tool !== 'readCode' && step.tool !== 'preliminaryCoding') return null;
  // Reading answers again leaves the step's count as it is.
  if ((readsPart(project) && project.codingPattern !== CHANGED_TODAY && !readingAgainNow(project)) || waitsForSample(ws, step)) return null;
  const inSample = sampleOf(ws);
  const { done, coded, notRelevant, uncoded, decided, of, part, open, inPatterns } = codingStepCount(ws, step);
  if (!of || open) return null;
  // Mayring 2014: categories and criterion are revised after part of the
  // material; here the first sample is that part (A5, decide-now).
  const revise = inSample && project.method?.kind === 'mayringInductive';
  return { done, coded, notRelevant, uncoded, decided, of, ...(part === PART.FIRST && { later: laterStep(ws) }), ...unitWords(part, inPatterns), verb: codingVerb(project.method), end: revise ? 'then revise' : inSample ? 'sample coded' : part ? `${part} coded` : inPatterns ? 'patterns coded' : 'all coded' };
}

// Where the answers after the first coding are, and how many of them wait.
function laterStep(ws) {
  const steps = ws.routeNav?.steps ?? [];
  const step = steps.find((_, i) => isLaterCoding(steps, i));
  if (!step?.number) return null;
  const { done, of } = codingStepCount(ws, step);
  return { number: step.number, left: of - done, enough: isDecided(ws.project, step) };
}

function unitWords(part, inPatterns) {
  if (part) return { unit: 'answer on this step', units: 'answers on this step' };
  return inPatterns ? { unit: 'answer in the patterns', units: 'answers in the patterns' } : { unit: 'answer' };
}

// Design round "Show when a step is done enough" (14 Dec 2026; round 20
// fresh eyes, trust 3, 2, 3: "is moving on now allowed, or a mistake?").
// What the method expects before the next step, said once, in its source's
// words where the source says it, else in plain words with no name put to
// them. method: { id, kind }; count: stepCount's answer.
const READ_ALL = {
  'ta/reflexive': 'Braun and Clarke 2021', 'qca/eloKyngas': 'Elo and Kyngäs 2008', 'qca/graneheim': 'Graneheim and Lundman 2004',
  'qca/malterud': 'Malterud 2012', fw: 'Gale et al. 2013',
};
// "3 of 8 categories": the count's unit, in the plural where it needs one.
export const unitOf = (count) => (count.of === 1 ? count.unit : count.units ?? `${count.unit}s`);

// A first coding with no total says how far it goes instead of a count (plan
// 9 part 2, blind check: without it people coded on; the words are the step's
// own note in core/methods.js).
export const openCodingRule = (ws, step) => (isCoding(step.tool) && codingStepCount(ws, step).open ? 'Code the first few students’ answers, then go on to the codebook' : '');

// Once the sample is coded, its rule says only what comes now: "King 2012:
// code the first sample, then make the first template" -> "King 2012: now make
// the first template".
export const ruleAfterSample = (rule) => rule.replace(/^([^:]+: )?.*, then /, (_, source = '') => `${source}now `);

const remainingIn = (later) => (!later ? 'the remaining answers are coded in a later step' : later.enough ? `${plural(later.left, 'answer')} left unopened in step ${later.number}, by your decision` : later.left ? `the ${plural(later.left, 'answer')} not opened yet ${later.left === 1 ? 'is' : 'are'} coded in step ${later.number}` : `the other answers were opened in step ${later.number}`);

// The rule of a method whose source gives no other.
export const EVERY_ANSWER = 'go through every answer';

export function stepRule(method, count) {
  if (!count) return '';
  if (count.rule) return count.rule;
  if (count.end === 'sample read') return 'read the first sample before coding it';
  if (count.end === 'all read once') {
    const who = method && (READ_ALL[`${method.id}/${method.kind}`] ?? READ_ALL[method.id]);
    // Week 6 (method teachers): the sources ask for repeated reading
    // (immersion), so "once" misstated them.
    if (method?.kind === 'malterud') return `${who}: read all the answers for an overall impression before you code`;
    return who ? `${who}: read all the answers, more than once if you can, before you code` : 'read every answer before you code';
  }
  if (count.end === `${PART.REMAINING} coded`) return laterCodingRule(method);
  if (count.end === `${PART.FIRST} coded`) return remainingIn(count.later);
  if (count.end === 'then revise' || count.end === 'sample coded') return sampleRuleOf(method) ?? 'code the first sample, then the remaining answers';
  if (count.end === 'patterns coded') return 'read each pattern, most typical answers first';
  if (method?.kind === 'tjora') return 'test each code: could you have made it before reading?';
  if (method?.kind === 'classic') return 'Glaser and Holton 2004: code openly until you see a core category';
  if (method?.kind === 'mayringInductive') return 'Mayring 2014: code each passage that meets your selection criterion';
  if (codesEveryAnswer(method)) return 'code every answer, each as a whole';
  // That an answer may get no code is said until the first code, and again once
  // every answer is opened: beside a tick, "code the whole dataset" read as an
  // order to code the rest (two of three simulated readers, 30 Dec 2026).
  const [rule, mayBeEmpty] = method?.id === 'ta' && method.kind === 'reflexive'
    ? ['Braun and Clarke 2021: code the whole dataset', '; an answer may get no code'] : [EVERY_ANSWER, '; some may get no code'];
  if (!count.coded) return rule + mayBeEmpty;
  return count.decided >= count.of ? 'an answer may get no code' : rule;
}

// The first sample's answers while there is one, else null.
// Round 16 cause A (one count, one place): how far Familiarisation is,
// from its own record, in the unit of the reading mode in use; the
// reader shows the same number. Design round 42: while there is a first
// sample, its answers.
export function familiarisationProgress(ws) {
  const fam = ws.project.familiarisation;
  const answers = sampleOf(ws) ?? ws.answers ?? [];
  return readingProgress(fam, answers, fam.modeFor(medianInterviewWords(ws.answers ?? [])), ws.project.readIds?.() ?? fam.seen);
}

// Answers listed by question are counted when they have been on the screen,
// and the screen says so; a student opened whole is one read.
export const readingVerb = (unit) => (unit === 'answer' ? 'shown' : 'read');

export function sampleOf(ws) {
  return ws.project.activeSample && ws.sampleAnswers ? ws.sampleAnswers() : null;
}

// De-identify's found words and columns: how many are checked, of how many, and
// how many of each are left.
export function deidCount(ws) {
  const rows = safeRows(ws)?.filter((r) => r.uses); // a word that is nowhere needs no decision
  if (!rows) return null;
  const words = rows.filter((r) => !ws.project.deid.isChecked(r.key)).length;
  const columns = columnsLeft(ws).length;
  const of = rows.length + columnsOf(ws).length;
  return { done: of - words - columns, of, words, columns };
}

// "18 found words not checked yet, and 2 columns".
export function notCheckedYet({ words, columns }) {
  if (!words) return `${plural(columns, 'column')} not checked yet`;
  return `${plural(words, 'found word')} not checked yet${columns ? `, and ${plural(columns, 'column')}` : ''}`;
}

function safeRows(ws) {
  try { return ws.answers ? wordRows(ws) : null; } catch { return null; }
}

// Work a project already holds for a step with no count, so projects saved
// before workedSteps was kept show their work too.
function heldWork(project, tool) {
  switch (tool) {
    case 'preconceptions': return Boolean(project.expectation?.text) || (project.theories?.size ?? 0) > 0;
    case 'explanations': return project.explanations.size > 0;
    case 'preliminaryCoding': return project.codes.byAnswer.size > 0;
    case 'focusedCoding': return (project.focused?.chosen.length ?? 0) > 0;
    case 'relate':
    case 'selectiveCoding': return (project.relations?.relations.length ?? 0) > 0 || Boolean(project.relations?.core);
    case 'report': return (project.quotes?.size ?? 0) > 0 || project.categories.categories.some(hasAnalysis);
    case 'hypotheses': return Boolean(project.hypotheses?.decided); // design round 53
    case 'memos': return project.memos.memos.length > 0;
    case 'condensation': return project.categories.categories.some((c) => Boolean(c.condensate?.trim()));
    case 'interpretMatrix': return hasAnalysis(project.findings?.byId('interpretation') ?? {});
    default: return false;
  }
}

// The mark around a step's number: an arc that fills with the share, a
// full green ring with a tick when the step's end is met, a dot in the
// ring for work on a step with no count, a plain grey ring otherwise.
// Any started share draws at least a visible arc (fresh-eyes check:
// a 3% arc was missed).
export function ringSvg(progress, number) {
  const r = 10;
  const c = 2 * Math.PI * r;
  const label = progress.enough ? '<path class="ownTick" d="M7.5 12.5l3 3 6-6" />' : `<text x="12" y="16" text-anchor="middle">${number}</text>`;
  if (isFull(progress) && !progress.sample && !progress.part) return `<svg class="ring full" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" /><path d="M7.5 12.5l3 3 6-6" /></svg>`;
  const base = `<circle class="track" cx="12" cy="12" r="${r}" />`;
  if (progress.share > 0) {
    const most = progress.open ? 0.9 : 1; // something is missing: the arc never closes
    const shown = Math.min(most, Math.max(0.08, progress.share)) * c;
    return `<svg class="ring part" viewBox="0 0 24 24" aria-hidden="true">${base}<circle class="arc" cx="12" cy="12" r="${r}" stroke-dasharray="${shown.toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 12 12)" />${label}</svg>`;
  }
  return `<svg class="ring${progress.worked ? ' worked' : ''}" viewBox="0 0 24 24" aria-hidden="true">${base}${label}</svg>`;
}

// What a screen reader hears after the step's name.
export function progressWords(progress) {
  if (isFull(progress) && progress.part) return 'first answers coded';
  if (isFull(progress)) return progress.sample ? 'first sample gone through' : 'finished';
  if (progress.enough) return 'enough, your decision';
  if (progress.open && progress.share >= 1) return 'partly done';
  if (progress.share > 0) return `${Math.round(progress.share * 100)}% done`;
  if (progress.worked) return 'started';
  return 'not started';
}
