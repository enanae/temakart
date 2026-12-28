// Plan 6, week 4 (teacher of Graneheim and Lundman; option A of the walk):
// where the meaning unit is chosen first, an answer of three sentences or
// more waits for a part, so no code lands on the whole answer unasked. A
// shorter answer often is one meaning unit, so it opens whole. Either choice
// holds for the answer it was made on. The fields take what is typed before
// that (28 Dec 2026: it was lost), and ask which part it is for.
import { rulesFor } from '../../../core/kindRules.js';
import { sentencesOf } from '../parts.js';

// Said on a button that waits.
export const FIRST_CHOOSE = 'First choose a part of the answer';
const LONG_ANSWER = 3; // sentences

// Whether the open answer waits for a part to be chosen before it is coded.
export function waitsForPart(ws) {
  if (ws.chosen || !rulesFor(ws.project).unitFirst) return false;
  const answer = ws.answer(ws.current);
  if (ws.unitChoice?.answerId === answer.id) return ws.unitChoice.part;
  return sentencesOf(answer).length >= LONG_ANSWER;
}
