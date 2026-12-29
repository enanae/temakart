import { notRelevantAnswers } from './meaningUnits.js';

// Plan 5, week 1 (one number for one thing): what a count of students is
// "out of". Reading in Familiarisation says nothing about whether a code is
// missing from an answer, so every count of students with a code, category
// or theme is out of the students with an answer opened FOR CODING, and every screen, table
// and export asks here.

// An answer opened while coding, or given a code (codes brought in from the
// file count too). Where every answer gets a code, one without is not done
// yet, so it is in no count (plan 5, week 5: the steps said 546 answers
// left while the tables counted 896 of 1,195).
export function isReadForCoding(project, answerId) {
  if (project.codes.codesOf(answerId).length > 0) return true;
  return !codesEveryAnswer(project.method) && Boolean(project.readAnswers?.has(answerId));
}

// Plan 5, week 2 (19 simulated users and three method experts): how far
// coding is. An answer that no code fits is a finding, not work left over,
// so an answer counts once it is opened for coding. In quantitative content
// analysis every unit gets a value of the codebook (Krippendorff 2018;
// Neuendorf 2017), so there an answer counts once it has a code.
export const codesEveryAnswer = (method) => method?.id === 'quant';

// { done, coded, notRelevant, uncoded, decided, of } for these answers. coded,
// notRelevant and uncoded (opened, without either) add up to done:
// "626 of 626 opened" beside "134 coded" was read as 492 answers done wrong
// or lost, since no screen said where they were (whole-app walk, 29 Dec 2026). isCoded: whether an answer
// has a code that counts here. decided leaves out an answer that is open and
// has no code yet, so the step is not finished before its last answer is.
export function codingProgress(project, answers, isCoded = (id) => project.codes.codesOf(id).length > 0) {
  const coded = answers.filter(({ id }) => isCoded(id)).length;
  const of = answers.length;
  if (codesEveryAnswer(project.method)) return { done: coded, coded, notRelevant: 0, uncoded: 0, decided: coded, of };
  const codedOr = (ids) => answers.filter(({ id }) => isCoded(id) || ids?.has(id)).length;
  const decided = codedOr(project.judgedAnswers);
  const outside = notRelevantAnswers(project.judgements);
  const done = codedOr(project.readAnswers);
  const notRelevant = answers.filter(({ id }) => !isCoded(id) && project.readAnswers?.has(id) && outside.has(String(id))).length;
  return { done, coded, notRelevant, uncoded: done - coded - notRelevant, decided, of };
}

// The students with an answer opened for coding. A student whose summary is
// charted (framework by question), or whose whole account is placed in a
// category (phenomenography), was read for that too.
export function studentsReadForCoding(project, answers) {
  const judgedWhole = new Set([
    ...(project.matrix?.all() ?? []).map((cell) => String(cell.personId)),
    ...(project.placedStudents?.() ?? []),
  ]);
  const read = new Set();
  for (const { id, personId } of answers) {
    if (judgedWhole.has(String(personId)) || isReadForCoding(project, id)) read.add(personId);
  }
  return read;
}

// The answers with a decision about what is left without a code: those the
// person opened and then left.
export const answersLeftBehind = (project) => project.judgedAnswers ?? project.readAnswers ?? new Set();
