// Design round 57: where a kind judges whole students (its rule set says
// judges: 'student', as in Åkerlind 2005), a student's account, all their
// answers read together, is placed in one category of description: the
// most inclusive level it reaches. The placement is a judgement in the one
// store: unit { student }, label the category id, role 'primary'. Codes stay
// as working notes.
import { rulesOf, JUDGES } from './kindRules.js';

export const PRIMARY = 'primary';

export const placesAccounts = (method) => rulesOf(method).judges === JUDGES.STUDENT;

// The category a student's own codes point to: the most inclusive (highest
// in the outcome space) top-level category that holds a code on any of the
// student's answers, or null. A suggestion from the person's own coding,
// shown as such, never placed without a press.
export function fromCodes(project, answerIds) {
  const book = project.categories;
  const codes = answerIds.flatMap((id) => project.codes.codesOf(id));
  let best = null;
  for (const category of book.outcomeOrder()) {
    const all = book.allCodes(category);
    if (codes.some((code) => all.some((c) => c.toLowerCase() === code.toLowerCase()))) best = category;
  }
  return best;
}
