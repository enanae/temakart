// What the codebook could not code (Hsieh and Shannon 2005), in reading order:
// the queue of the step "Answers no code fits", and whether it is empty.
import { answersLeftBehind } from '../../core/readForCoding.js';
import { rulesFor } from '../../core/kindRules.js';
import { residueOf, STRATEGY } from '../../core/meaningUnits.js';

export const strategyOf = (project) => rulesFor(project).strategy ?? STRATEGY.AT_ONCE;

export function residueItems(ws) {
  const answers = ws.order.map((i) => ws.answers[i]).map((a) => ({ id: String(a.id), text: a.text }));
  return residueOf({ answers, codes: ws.project.codes, judgements: ws.project.judgements, judged: answersLeftBehind(ws.project), strategy: strategyOf(ws.project) });
}
