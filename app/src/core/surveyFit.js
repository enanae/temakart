// Design round 59 (8 Dec 2026, short Norwegian survey answers). Twelve
// method experts agreed that each kind should say once what it can claim
// on short answers to fixed questions, at method choice and in the methods
// draft, instead of a warning on every screen. The data shape is measured
// when the file is checked (dataShape.js). Expert reports:
// design-sketches/short-survey-answers/experts/.

import { groupWords } from './methodWords.js';

// Short answers to two or more fixed questions: an open-ended survey.
export const SURVEY_MEDIAN_WORDS = 60;
export const isShortSurvey = (shape) => Boolean(shape && shape.questions?.length >= 2 && shape.medianWords > 0 && shape.medianWords <= SURVEY_MEDIAN_WORDS);

// What each kind can claim on such data, completing "On short answers to
// fixed questions, …".
const CLAIMS = {
  'ta/reflexive': 'themes are developed across all the questions, and offer breadth of shared meaning rather than depth from single answers (Braun et al. 2021)',
  'ta/codebook': 'the template describes the range of views across the questions rather than depth in any one account',
  'ta/reliability': 'each theme is coded present or absent in each answer, and agreement is checked on a sample spread over the questions',
  'gt/constructivist': 'the result is categories built with grounded theory procedures, not a full grounded theory, since fixed questions allow no theoretical sampling of new data',
  'gt/straussian': 'the result is categories built with grounded theory procedures, not a full grounded theory; relations are examined in answers coded with both categories',
  'gt/classic': 'the result is a core category with the categories related to it, not a full grounded theory, since the fixed questions frame the data in advance',
  'gt/tjora': 'code groups and concepts are built across the questions, and the codes stay close to what was written',
  'gt/computational': 'patterns are recurring kinds of answers within a question, checked on answers from the same file rather than on new data',
  'qca/eloKyngas': 'counts are out of the students with an answer opened for coding',
  'qca/graneheim': 'categories stay mostly manifest, and themes, where used, link the categories through their latent meaning (Graneheim and Lundman 2004)',
  'qca/malterud': 'each condensate retells many short meaning units rather than long accounts',
  'qca/mayringInductive': 'what becomes a category is decided by the selection criterion and the level of abstraction, and counts are out of the students with an answer opened for coding',
  'phen/marton': 'the categories describe ways of describing the phenomenon in writing, and an answer too short to judge can stay unplaced',
  'phen/akerlind': 'an account is a student’s answers to the questions about the same phenomenon, and the categories describe ways of describing it in writing',
  'dca/hsiehShannon': 'the whole answer was the unit of coding',
  'dca/mayringDeductive': 'a frequent category is not for that reason an important one',
  'quant/krippendorff': 'each answer is coded on the variables that apply to its question, and counts are of answers, each per cent with the number it is out of',
  'quant/emergent': 'the codebook is drafted question by question, and counts are of answers, each per cent with the number it is out of',
  'sum/hsiehShannon': 'a count is of the students who use a term, and not using a word does not show that a student lacks the idea',
  'hyb/fereday': 'I summarised the answers to each question and looked for themes across the questions; the questions framed the codes from theory',
  'fw/gale': 'the analysis is descriptive and comparative: each student is a row, and interpretation reads across a student’s answers',
  'abd/timmermans': 'the result is a candidate explanation from this material, not a new theory',
};

export function surveyClaim(method) {
  return method ? CLAIMS[`${method.id}/${method.kind}`] ?? null : null;
}

// The claim as the methods section states it. What the kind says about the
// questions is there replaced by what was done (28 Dec 2026: "developed
// across all the questions" stood over themes that each drew on one).
export function draftClaim(project) {
  const claim = surveyClaim(project.method);
  return claim?.replace('themes are developed across all the questions, and offer', 'themes offer') ?? null;
}

export function acrossQuestionsSentence(project) {
  const { top } = project.categories;
  if (!buildsAcrossQuestions(project.method) || !project.questionOfAnswer) return '';
  const drawn = top.map((theme) => questionsOf(project, theme, project.questionOfAnswer).size).filter(Boolean);
  if (!drawn.length) return '';
  const several = drawn.filter((n) => n > 1).length;
  const { one, many } = groupWords(project.method);
  if (drawn.length === 1) return `The one ${one} draws on answers to ${several ? 'more than one question' : 'one question'}.`;
  return `${several === drawn.length ? `All ${drawn.length}` : `${several} of the ${drawn.length}`} ${many} ${several === 1 ? 'draws' : 'draw'} on answers to more than one question.`;
}

export const KINDS_WITH_CLAIMS = Object.keys(CLAIMS);

// Kinds whose themes or categories are built across all the questions
// (reflexive and codebook TA, Tjora, Fereday, framework): reading one
// question is a way through the data, not where a theme is made.
const ACROSS_QUESTIONS = new Set(['ta/reflexive', 'ta/codebook', 'gt/tjora', 'hyb/fereday', 'fw/gale']);
export const buildsAcrossQuestions = (method) => Boolean(method && ACROSS_QUESTIONS.has(`${method.id}/${method.kind}`));

// The questions a theme or category draws on: the questions of the
// answers that carry its codes. The question is a dimension, not a filter.
export function questionsOf(project, category, questionOf) {
  const ids = project.categories.allCodes(category).flatMap((code) => project.codes.answersWith(code));
  return new Set(ids.map(questionOf).filter((q) => q !== undefined && q !== null && q !== ''));
}

// "all 6 questions", or "2 of 6 questions: Q1, Q3"; empty with one question.
export function questionsLine(used, all, short = String) {
  if (all.length < 2 || !used.size) return '';
  if (all.every((q) => used.has(q))) return `all ${all.length} questions`;
  return `${used.size} of ${all.length} questions: ${all.filter((q) => used.has(q)).map(short).join(', ')}`;
}
