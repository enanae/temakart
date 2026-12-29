// Plan 6, week 3: what a step still has left, in a few words with their unit
// ("299 answers left", "15 codes in no theme", "Not compared yet"). The list
// of steps, the Overview and the project card all ask here, so a step is
// never finished in one place and left in another (Nielsen's heuristic 1,
// visibility of system status). In the design walk a number without its unit
// was misread by 15 of 18 simulated users, so the unit always stands.
import { plural } from './plural.js';
import { leftToCheckShort } from './shownText.js';
import { analysisCount } from '../core/report.js';
import { unmetOnStep } from '../core/methodChecks.js';
import { codesEveryAnswer } from '../core/readForCoding.js';
import { codebookCounts } from '../core/overview.js';
import { goingThroughAgain } from '../core/revision.js';
import { groupWords } from '../core/methodWords.js';
import { stepProgress, isFull, codingStepCount, familiarisationProgress, guidelineToRevise, TO_REVISE, countOfStep, unitOf } from './stepProgress.js';
import { meaningUnitCounts } from './coding/meaningUnitsView.js';

const orNone = (n, words) => (n > 0 ? words(n) : '');

// Answers opened before a revision are coded again from the beginning; the
// ones never opened come on top of them, once these are done.
function codingLeft(ws, step) {
  const again = goingThroughAgain(ws.project);
  if (again) return `${plural(again.ids.length, 'answer')} to go through again`;
  const { done, of, open } = codingStepCount(ws, step); // the count the coding screen says, so the two agree (round 25)
  const answers = open ? '' : orNone(of - done, (n) => `${plural(n, 'answer')} ${codesEveryAnswer(ws.project.method) ? 'to code' : 'left'}`);
  const { units, condensed } = meaningUnitCounts(ws);
  return [answers, units && !condensed ? 'none condensed' : ''].filter(Boolean).join(', ');
}

// Grounded theory leaves codes out of its categories on purpose.
function groupingLeft(ws) {
  return ws.project.method?.id === 'gt' ? '' : codesInNoGroup(ws);
}

// While coding, the list of steps says it in grounded theory too: it is why
// the tick went when a code was made, and not a task.
export function codesInNoGroup(ws) {
  const { categories, loose } = codebookCounts(ws.project);
  if (!categories) return '';
  return orNone(loose, (n) => `${plural(n, ...ws.project.codeNoun)} in no ${groupWords(ws.project.method).one}`);
}

const LEFT = {
  deidentify: leftToCheckShort,
  familiarisation: (ws) => { const { done, of, unit } = familiarisationProgress(ws); return orNone(of - done, (n) => `${plural(n, unit)} to read`); },
  preliminaryCoding: codingLeft,
  readCode: codingLeft,
  codeCards: (ws, step) => (guidelineToRevise(ws, step) ? TO_REVISE : '') || orNone(codebookCounts(ws.project).toDefine, (n) => `${plural(n, ...ws.project.codeNoun)} to define`),
  categories: groupingLeft,
  report: reportLeft,
  // Charmaz sets no number of answers a focused code must reach, so this is
  // said as it is, not as something missing (grounded theory teacher).
  focusedCoding: (ws, step) => { const count = countOfStep(ws, step); return count ? orNone(count.of - count.done, (n) => `${plural(n, 'answer')} with no focused code`) : ''; },
  selectiveCoding: (ws, step) => { const count = countOfStep(ws, step); return count ? orNone(count.of - count.done, (n) => `${plural(n, 'answer')} not coded for the core`) : ''; },
};

// Said once the writing has begun: before that the report is simply ahead.
function reportLeft(ws) {
  const count = analysisCount(ws.project);
  const g = groupWords(ws.project.method);
  return count?.done ? orNone(count.of - count.done, (n) => `${plural(n, g.one, g.many)} without analysis text`) : '';
}

// A step counted by its source: "1,063 cells to chart".
const TO_DO = { newCodesCurve: 'not saturated', defineCategories: 'to write about', condensation: 'to condense', frameworkMatrix: 'to chart' };
function countLeft(ws, step) {
  const count = TO_DO[step.tool] && countOfStep(ws, step);
  const toDo = count?.verb === 'defined' ? 'to define' : TO_DO[step.tool];
  return count ? orNone(count.of - count.done, (n) => `${n.toLocaleString('en-GB')} ${unitOf({ ...count, of: n })} ${toDo}`) : '';
}

// '' when nothing is left, or when the step has no end to reach.
export function whatIsLeft(ws, step) {
  try {
    if (isFull(stepProgress(ws, step))) return '';
    return LEFT[step.tool]?.(ws, step) || unmetOnStep(ws.project, step.tool) || countLeft(ws, step);
  } catch { return ''; } // counts not ready yet
}
