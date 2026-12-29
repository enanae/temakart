// Plan 4, week 4 (teachers' re-read, 21 Dec 2026): four of six kinds lost a
// point on guards for one cause: "the step holds the information, but the
// report forgets it". One line under the report's heading says what the
// results rest on, in each step's own count (stepProgress.js), and which
// steps hold no work yet. Nothing is judged and nothing blocks.
import { esc } from './dom.js';
import { plural } from './plural.js';
import { leftToCheck } from './shownText.js';
import { codebookCounts } from '../core/overview.js';
import { stepCount, unitOf } from './stepProgress.js';
import { nothingDone, isLeftOut, reasonLeftOut } from './passedSteps.js';
import { stepsSwitchedOff } from '../core/stepNeed.js';
import { groupWords } from '../core/methods.js';
import { meaningUnitCounts } from './coding/meaningUnitsView.js';
import { definesCodes } from './coding/codeDefinitions.js';
import { stepsEnough } from './enoughForYou.js';
import { enoughInWords } from '../core/enough.js';
import { unmetInReport } from '../core/methodChecks.js';

const number = (n) => n.toLocaleString('en-GB');
const MOST_NAMED = 4; // more steps than this are counted, not named

const stepsBefore = (ws) => (ws.routeNav?.steps ?? []).filter((step) => step.home && step.number && step.tool !== 'report');

// The steps that hold no work, once the report is reached: the same steps
// the list of steps and the Overview mark (ui/passedSteps.js). Steps that
// only show something are left out (design round 33): looking at them
// leaves nothing to report.
export function stepsNotStarted(ws) {
  return stepsBefore(ws).filter((step) => nothingDone(ws, step)).map((step) => step.label);
}

// The steps the person left out, with their reason or none: on leaving the
// step, or by removing it in the Method panel.
export function stepsLeftOut(ws) {
  const chosen = stepsBefore(ws).filter((step) => isLeftOut(ws, step)).map((step) => ({ label: step.label, reason: reasonLeftOut(ws, step) }));
  return [...chosen, ...stepsSwitchedOff(ws.project).map((label) => ({ label, reason: '' }))];
}

// "Left out: Coding consistency (I work alone)."
export const leftOutWords = (steps, shown = (text) => text) => (steps.length ? `Left out: ${steps.map(({ label, reason }) => (reason ? `${label} (${shown(reason)})` : label)).join(', ')}` : '');

// The steps the person decided are enough: [{ label, at, left, reason }].
export const stepsJudgedEnough = (ws) => stepsEnough(ws).map(({ step, ...decision }) => ({ label: step.label, ...decision }));

// "2 of 10 categories saturated": the steps (at 0 they are "not started"), whose source names an end that
// is not reached yet. The report itself says how much is charted and coded.
const SAID_BY_THE_REPORT = new Set(['frameworkMatrix', 'readCode', 'preliminaryCoding']);
function openCounts(ws) {
  return stepsBefore(ws).filter((step) => !SAID_BY_THE_REPORT.has(step.tool)).map((step) => {
    try {
      const count = stepCount(ws, step);
      return count?.verb && !nothingDone(ws, step) && count.done < count.of ? `${number(count.done)} of ${number(count.of)} ${unitOf(count)} ${count.verb}` : '';
    } catch { return ''; }
  }).filter(Boolean);
}

// Where the method keeps a codebook, a code is applied by its definition.
function undefinedCount(ws) {
  if (!stepsBefore(ws).some((step) => step.tool === 'codeCards') && !definesCodes(ws)) return '';
  const { codes, toDefine } = codebookCounts(ws.project);
  return toDefine ? `${number(toDefine)} of ${plural(codes, ...ws.project.codeNoun)} without a definition` : '';
}

// Where codes are grouped, the ones left outside every group. Grounded
// theory leaves codes out on purpose, once the focused ones are chosen.
function ungroupedCount(ws) {
  const { method } = ws.project;
  if (method?.id === 'gt' || !stepsBefore(ws).some((step) => step.tool === 'categories')) return '';
  const { codes, categories, loose } = codebookCounts(ws.project);
  return categories && loose ? `${number(loose)} of ${plural(codes, ...ws.project.codeNoun)} in no ${groupWords(method).one}` : '';
}

function condensedCount(ws) {
  const { units, condensed } = meaningUnitCounts(ws);
  return units && condensed < units ? `${number(condensed)} of ${number(units)} meaning units condensed` : '';
}

function uncomparedCoding({ coders }) {
  return coders.recode && !coders.partner ? 'second coding not compared with the first yet' : '';
}

// The facts, in the order of the route; empty when every step is finished.
export function reportFacts(ws) {
  // De-identify says how many words are left, as the list of steps does.
  const toCheck = stepsBefore(ws).some((step) => step.tool === 'deidentify') ? leftToCheck(ws) : '';
  const idle = stepsNotStarted(ws).filter((label) => !toCheck || stepsBefore(ws).find((step) => step.label === label).tool !== 'deidentify');
  const named = idle.length > MOST_NAMED ? `not started: ${idle.length} of ${stepsBefore(ws).length} steps` : `not started: ${idle.join(', ')}`;
  return [toCheck, undefinedCount(ws), ungroupedCount(ws), condensedCount(ws), ...openCounts(ws), uncomparedCoding(ws.project), ...unmetInReport(ws.project, ws.answers), idle.length ? named : ''].filter(Boolean);
}

export function reportStateHtml(ws) {
  if (!ws.project.codes.byAnswer.size) return ''; // nothing to rest on yet
  const facts = reportFacts(ws);
  const said = facts.join(' · ');
  const leftOut = leftOutWords(stepsLeftOut(ws), (text) => ws.project.deid.shown(text, null));
  const enough = enoughInWords(stepsJudgedEnough(ws), (text) => ws.project.deid.shown(text, null));
  return [said && said[0].toUpperCase() + said.slice(1), leftOut, enough && `Enough, your decision: ${enough}`].filter(Boolean).map((line) => `<p class="small reportState">${esc(line)}</p>`).join('');
}
