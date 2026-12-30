// How far each step is, from counts the project already keeps: the
// overview's route line and the side list of steps both show it (moved out
// of the overview, design round 27/29).
import { plural } from './plural.js';
import { leftToCheck } from './shownText.js';
import { codebookCounts } from '../core/overview.js';
import { groupWords } from '../core/methods.js';
import { definesEachCode } from '../core/kindRules.js';
import { readLine } from '../core/groupRuns.js';
import { patternsOfRun, keepsImportedApart } from '../core/patterns.js';
import { PART } from '../core/codingPasses.js';
import { FINAL_TEST } from '../core/finalTest.js';
import { codesEveryAnswer } from '../core/readForCoding.js';
import { sampleOf, familiarisationProgress, readingVerb, codingStepCount, stepCount, codingVerb, guidelineToRevise, TO_REVISE } from './stepProgress.js';

const share = (part, whole) => (whole ? Math.round((100 * part) / whole) : 0);
const num = (n) => n.toLocaleString('en-GB');

const NOT_OPENED = 'not opened yet';
const NOT_RELEVANT = 'not relevant';
// What became of the answers that have no code. The narrow list of steps leaves
// these out: they came with the first code and pushed the steps under them down.
export const isAboutUncoded = (fact) => [NOT_OPENED, NOT_RELEVANT].some((words) => fact.endsWith(words));

// What became of the answers opened. How many have no code is not said: "594
// without a code" read as work left, and an answer may get none (backlog 37.1).
// The bar shows that part, and the Read list opens these answers.
export const codedWords = ({ coded = 0, notRelevant = 0 }) => [`${num(coded)} coded`, notRelevant && `${num(notRelevant)} ${NOT_RELEVANT}`].filter(Boolean).join(', ');

// How far a step is, from counts the project already keeps; nothing for
// a step whose progress has no count.
// newToday: codes made today by going back to coded answers are named beside
// the number of codes, "12 codes · 2 new".
export function stepStatus(ws, step, { underBracket = false, newToday = false } = {}) {
  const made = newToday ? ws.changedToday?.()?.newCodes.length : 0;
  const codesWords = (n) => `${plural(n, ...ws.project.codeNoun)}${made ? ` · ${num(made)} new` : ''}`;
  if (step.tool === 'deidentify') return leftToCheck(ws) || 'all words found are checked';
  const inSample = sampleOf(ws);
  const sampleWords = inSample && !underBracket ? ' in the first sample' : '';
  if (step.tool === 'familiarisation') {
    // Round 16 cause A: the reader's own count, in the unit it reads in.
    const p = familiarisationProgress(ws);
    return `${num(p.done)} of ${plural(p.of, p.unit)} ${readingVerb(p.unit)}${sampleWords}`;
  }
  if (step.tool === 'readCode' && ws.project.codingPattern !== null) {
    // Design round 31: guided reading of one pattern stops when new answers
    // stop changing it, so the pattern's own line has no total.
    const scope = ws.patternScope?.();
    if (scope && !scope.changed && !scope.again) {
      const read = scope.ids.filter((id) => ws.project.readAnswers.has(id)).length;
      if (scope.reliability) return `${num(read)} of ${num(scope.ids.length)} opened for coding in the ${ws.project.codingPattern === FINAL_TEST ? 'final test’s' : 'reliability'} sample`;
      if (scope.uncondensed) return `${plural(scope.ids.length, 'answer')} with meaning units not condensed`;
      if (scope.uncoded) return `${plural(scope.ids.length, 'answer')} opened without a code`;
      if (scope.sample?.again) return `${num(scope.sample.reopened.length)} of ${num(scope.ids.length)} opened again in theoretical sampling for “${scope.sample.name}”`;
      if (scope.sample) return `${num(read)} of ${num(scope.ids.length)} opened for coding in theoretical sampling for “${scope.sample.name}”`;
      return `${num(read)} opened for coding in ${scope.pattern ? `“${scope.pattern.name}”` : 'unnamed clusters'}`;
    }
  }
  if (['readCode', 'preliminaryCoding'].includes(step.tool)) {
    // Design round 17: no codebook box, so a route without a Codebook step
    // gives the number of codes here, also when it is 0, so the line
    // does not wrap and push the steps under it at the first code (stillness).
    const codes = ws.keepsCodebook() ? 0 : keepsImportedApart(ws.project.method) ? ws.project.ownCodeCount() : codebookCounts(ws.project).codes;
    const count = codingStepCount(ws, step);
    const { done, of, part, open, inPatterns } = count;
    const inLaterStep = part === PART.FIRST ? stepCount(ws, step)?.later : null;
    const later = inLaterStep?.enough ? 0 : inLaterStep?.left; // said on that step, with the person's decision
    const withCode = codesEveryAnswer(ws.project.method) ? '' : `, ${codedWords(count)}`;
    const answers = open || later ? plural(done, 'answer') : `${num(done)} of ${num(of)} answers`;
    return `${answers} ${open ? '' : part ? 'on this step ' : inPatterns ? 'in the patterns ' : ''}${codingVerb(ws.project.method)}${sampleWords}${withCode}${ws.keepsCodebook() ? '' : `, ${codesWords(codes)}`}${later ? `, ${num(later)} ${NOT_OPENED}` : ''}`;
  }
  if (step.tool === 'hypotheses') {
    // Design round 53.
    const book = ws.project.hypotheses;
    return book.size ? plural(book.size, 'hypothesis', 'hypotheses') : book.describeOnly ? 'Describe only' : '';
  }
  if (step.tool === 'codeCards') {
    if (guidelineToRevise(ws, step)) return TO_REVISE;
    const c = codebookCounts(ws.project);
    return c.codes ? `${codesWords(c.codes)}${definesEachCode(ws.project.method) ? `, ${num(c.toDefine)} without a definition` : ''}` : '';
  }
  if (step.tool === 'patterns') {
    const run = ws.project.computerTools.groups;
    const named = patternsOfRun(ws.project.computerTools.patterns, run).length;
    return run ? `${readLine(run)}${named ? `, ${num(named)} named` : ''}` : '';
  }
  if (step.tool === 'categories') {
    const n = ws.project.categories.categories.length;
    const g = groupWords(ws.project.method);
    const themes = ws.project.method?.kind === 'graneheim' ? `, ${plural(ws.project.findings.themes.length, 'theme')}` : '';
    return n ? `${plural(n, g.one, g.many)}${themes}` : '';
  }
  return '';
}
