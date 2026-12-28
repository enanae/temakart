// How far each step is, from counts the project already keeps: the
// overview's route line and the side list of steps both show it (moved out
// of the overview, design round 27/29).
import { plural } from './plural.js';
import { codebookCounts } from '../core/overview.js';
import { groupWords } from '../core/methods.js';
import { definesEachCode } from '../core/kindRules.js';
import { readLine } from '../core/groupRuns.js';
import { patternsOfRun, keepsImportedApart } from '../core/patterns.js';
import { FINAL_TEST } from '../core/finalTest.js';
import { codesEveryAnswer } from '../core/readForCoding.js';
import { sampleOf, familiarisationProgress, readingVerb, codingStepCount, codingVerb, guidelineToRevise, TO_REVISE } from './stepProgress.js';

const share = (part, whole) => (whole ? Math.round((100 * part) / whole) : 0);
const num = (n) => n.toLocaleString('en-GB');

export const codedWords = (coded) => `${num(coded)} coded`;

// How far a step is, from counts the project already keeps; nothing for
// a step whose progress has no count.
export function stepStatus(ws, step, { underBracket = false } = {}) {
  if (step.tool === 'deidentify') return ws.wordsLeft ? `${plural(ws.wordsLeft, 'word')} to check` : 'all words found are checked';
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
    if (scope) {
      const read = scope.ids.filter((id) => ws.project.readAnswers.has(id)).length;
      if (scope.reliability) return `${num(read)} of ${num(scope.ids.length)} opened for coding in the ${ws.project.codingPattern === FINAL_TEST ? 'final test’s' : 'reliability'} sample`;
      if (scope.uncondensed) return `${plural(scope.ids.length, 'answer')} with meaning units not condensed`;
      if (scope.uncoded) return `${plural(scope.ids.length, 'answer')} opened without a code`;
      if (scope.sample) return `${num(read)} of ${num(scope.ids.length)} opened for coding in theoretical sampling for “${scope.sample.name}”`;
      return `${num(read)} opened for coding in ${scope.pattern ? `“${scope.pattern.name}”` : 'unnamed clusters'}`;
    }
  }
  if (['readCode', 'preliminaryCoding'].includes(step.tool)) {
    // Design round 17: no codebook box, so a route without a Codebook step
    // gives the number of codes here, also when it is 0, so the line
    // does not wrap and push the steps under it at the first code (stillness).
    const codes = ws.keepsCodebook() ? 0 : keepsImportedApart(ws.project.method) ? ws.project.ownCodeCount() : codebookCounts(ws.project).codes;
    const { done, coded, of, part, open, inPatterns } = codingStepCount(ws, step);
    const withCode = codesEveryAnswer(ws.project.method) ? '' : `, ${codedWords(coded)}`;
    const answers = open ? plural(done, 'answer') : `${num(done)} of ${num(of)} answers`;
    return `${answers} ${open ? '' : part ? 'on this step ' : inPatterns ? 'in the patterns ' : ''}${codingVerb(ws.project.method)}${sampleWords}${withCode}${ws.keepsCodebook() ? '' : `, ${plural(codes, ...ws.project.codeNoun)}`}`;
  }
  if (step.tool === 'hypotheses') {
    // Design round 53.
    const book = ws.project.hypotheses;
    return book.size ? plural(book.size, 'hypothesis', 'hypotheses') : book.describeOnly ? 'Describe only' : '';
  }
  if (step.tool === 'codeCards') {
    if (guidelineToRevise(ws, step)) return TO_REVISE;
    const c = codebookCounts(ws.project);
    return c.codes ? `${plural(c.codes, ...ws.project.codeNoun)}${definesEachCode(ws.project.method) ? `, ${num(c.toDefine)} without a definition` : ''}` : '';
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
