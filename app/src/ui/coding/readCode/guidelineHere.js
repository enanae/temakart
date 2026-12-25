// Mayring's deductive analysis completes the coding guideline while coding:
// a typical passage is added as the anchor example, and an unclear one is
// decided with a coding rule for this and later cases (Mayring 2014, steps
// D4.1 and D4.2). So both are at hand on the category's small card, beside
// the answer; the whole entry stays in the Coding guideline step.
import { $, esc } from '../../dom.js';

const completesWhileCoding = ({ method }) => method?.id === 'dca' && method.kind === 'mayringDeductive';

function exampleNow(ws, example, here) {
  if (here) return 'This answer is the anchor example';
  const index = ws.indexById.get(example);
  return index === undefined ? 'No anchor example yet' : `Anchor example: ${ws.studentName(index)}`;
}

// The class that gives the card the width of the coding column, so all of it
// fits under the answer.
export const cardClass = ({ project }) => (completesWhileCoding(project) ? 'peek withRule' : 'peek');

export function guidelineHereHtml(ws, code, answerId) {
  if (!completesWhileCoding(ws.project)) return '';
  const { example, rule } = ws.project.codeCards.of(code);
  const here = example === answerId;
  return `<label class="cardField"><span>Coding rule</span>
      <textarea class="field" id="ruleHere" data-focus="ruleHere" rows="2" placeholder="If this answer was unclear: when does it count, and when not?">${esc(rule)}</textarea></label>
    <div class="nav exampleHere"><span class="small">${esc(exampleNow(ws, example, here))}</span>${here ? '' : '<button class="btn small make" id="exampleHere" data-focus="exampleHere">Use as anchor example</button>'}</div>`;
}

export function wireGuidelineHere(body, ws) {
  const code = ws.peekCode;
  const rule = $('#ruleHere', body);
  if (!rule) return;
  // The page moves once, by the least that shows the whole card.
  requestAnimationFrame(() => $('#peekCard', body)?.scrollIntoView({ block: 'nearest' }));
  rule.oninput = () => ws.draftCard(code, 'rule', rule.value);
  rule.onchange = () => ws.noteCard(code, 'rule');
  $('#exampleHere', body)?.addEventListener('click', () => ws.chooseExample(code, ws.answer(ws.current).id, 'ruleHere'));
}
