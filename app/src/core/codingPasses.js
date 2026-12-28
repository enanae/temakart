// Plan 6, week 3: methods that code twice. The first coding step is open
// coding, a framework, template or codebook is then made from it, and a later
// step codes the remaining answers with that. Both steps showed the whole
// file's count, so Indexing looked three quarters done before it was begun.
// Gale et al. (2013, stage 5): the working framework "is then applied by
// indexing subsequent transcripts", so the later step counts the answers that
// the first one left, and the first one ends where the framework begins.
//
// Plan 9, part 2: a step counts the answers it asks the person to read. The
// same holds in grounded theory, where initial coding ends at the focused
// codes (Charmaz 2014) and open coding at the core category (Glaser and Holton
// 2004): the answers after that belong to the later step.
import { codingProgress, isReadForCoding } from './readForCoding.js';
import { restCodingAt, sampleSourceOf } from './firstSample.js';

const FIRST = 'preliminaryCoding';
const CODING = 'readCode';

// { first, later }: the places of the two coding steps in the route, or null
// for a method that codes once.
function codingPassesOf(steps) {
  const at = (tool, after = -1) => steps.findIndex((step, i) => i > after && step.tool === tool);
  const preliminary = at(FIRST);
  const [first, later] = preliminary >= 0 ? [preliminary, at(CODING, preliminary)] : [at(CODING), restCodingAt(steps)];
  return first < 0 || later < first ? null : { first, later };
}

export const isLaterCoding = (steps, at) => codingPassesOf(steps)?.later === at;

// The first coding is over once the framework, template or codebook made from
// it holds work, or an answer is coded on the later step. In grounded theory
// it is over once there are focused codes, or codes for the core category.
const CODES_FOR_THE_REST = {
  focusedCoding: (project) => project.focused.chosen.length > 0,
  selectiveCoding: (project) => project.codesForCore().length > 0,
};
function firstCodingEnded(project, steps, { first, later }) {
  if (project.laterAnswers.size) return true;
  const chosen = CODES_FOR_THE_REST[steps[later].tool];
  if (chosen) return chosen(project);
  if (project.firstSample?.done) return true; // the remaining answers are the later step's (27 Dec 2026)
  return steps.slice(first + 1, later).some(({ label, tool }) => project.workedSteps.has(label) || (tool === 'categories' && project.categories.categories.length > 0));
}

// Which answers a coding step goes through.
export const PART = Object.freeze({ FIRST: 'first', REMAINING: 'remaining' });

// { answers, part, open } for a coding step, or null where it has the whole
// file. An answer opened before the project kept laterAnswers counts as the
// first coding's, which claims nothing for the later step. open: the first
// coding is not over and no source says how many answers it takes (coding
// reliability: "the first few"), so its count has no total yet.
export function answersOfCodingStep(project, answers, steps, step) {
  const passes = codingPassesOf(steps);
  if (!passes) return null;
  const ended = firstCodingEnded(project, steps, passes);
  if (!ended && sampleSourceOf(project.method)) return null;
  const inFirst = ({ id }) => isReadForCoding(project, id) && !project.laterAnswers.has(id);
  if (steps[passes.first] === step) {
    const own = answers.filter(inFirst);
    const wholeFile = ended && own.length === answers.length;
    return wholeFile ? null : { answers: own, part: PART.FIRST, open: !ended };
  }
  if (steps[passes.later] === step) return { answers: answers.filter((answer) => !inFirst(answer)), part: PART.REMAINING, open: false };
  return null;
}

// codingProgress for one coding step, with its part (or null) and whether it
// is open.
export function codingStepProgress(project, answers, steps, step, isCoded) {
  const own = answersOfCodingStep(project, answers, steps, step);
  return { ...codingProgress(project, own?.answers ?? answers, isCoded), part: own?.part ?? null, open: Boolean(own?.open) };
}

// What the method expects of the later step, for the line under its title.
const LATER_RULES = {
  fw: 'Gale et al. 2013: apply the working framework to the answers that follow',
  'ta/codebook': 'King 2012: apply the template to the remaining answers, and revise it as you go',
};
export const laterCodingRule = (method) => LATER_RULES[`${method?.id}/${method?.kind}`] ?? LATER_RULES[method?.id]
  ?? 'code the remaining answers, and the first ones again if the codebook changed';
