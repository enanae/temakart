// Plan 6, week 4 (teacher of Graneheim and Lundman; option A of the walk):
// where the meaning unit is chosen first, an answer of three sentences or
// more opens on "Part of the answer" with nothing chosen, and goes back
// there after each part is coded, so no code lands on the whole answer
// unasked. A shorter answer often is one meaning unit, so it opens whole.
// Either choice holds for the answer it was made on.
import { rulesFor } from '../../../core/kindRules.js';
import { sentencesOf } from '../parts.js';

// Said in the first field that waits.
export const FIRST_CHOOSE = 'First choose a part of the answer';
const LONG_ANSWER = 3; // sentences

// Whether the open answer waits for a part to be chosen before it is coded.
export function waitsForPart(ws) {
  if (ws.chosen || !rulesFor(ws.project).unitFirst) return false;
  const answer = ws.answer(ws.current);
  if (ws.unitChoice?.answerId === answer.id) return ws.unitChoice.part;
  return sentencesOf(answer).length >= LONG_ANSWER;
}
