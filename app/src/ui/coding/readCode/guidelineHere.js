// Mayring's deductive analysis: a category is given only when its definition
// and coding rule allow it, and the coding guideline is completed while
// coding. A typical passage is added as the anchor example, and an unclear
// one is decided with a coding rule for this and later cases (Mayring 2014,
// steps D4.1 and D4.2). So the category field shows what decides each
// category, and its small card, beside the answer, takes the rest. The whole
// entry stays in the Coding guideline step.
import { $, esc } from '../../dom.js';
import { quoteText } from '../../../core/quotes.js';

const EXAMPLE_SHOWN = 80; // characters of the anchor example: enough to know it again

const completesWhileCoding = ({ method }) => method?.id === 'dca' && method.kind === 'mayringDeductive';

// Whether the small card holds the coding rule. It then takes the width of
// the coding column and leaves the search for close answers to the codebook
// entry, so that the card and the answer fit in the window together.
export const holdsRule = ({ project }) => completesWhileCoding(project);

// The definition and the rule of a category in one line, for the list under
// the category field.
export function whatDecides(ws, code) {
  if (!completesWhileCoding(ws.project)) return '';
  const { definition, rule } = ws.project.codeCards.of(code);
  return [definition || 'No definition yet', rule && `Coding rule: ${rule}`].filter(Boolean).join(' · ');
}

function fieldHtml(id, name, value, placeholder) {
  return `<label class="cardField"><span>${name}</span>
      <textarea class="field" id="${id}" data-focus="${id}" rows="2" placeholder="${placeholder}">${esc(value)}</textarea></label>`;
}

// A missing definition is written here. A written one is read here and
// changed in the coding guideline, where its earlier versions are.
export function definitionHtml(ws, code) {
  if (!completesWhileCoding(ws.project) || ws.project.codeCards.of(code).definition) return '';
  return fieldHtml('definitionHere', 'Definition', '', ws.project.words('What does this code mean? When does an answer get it?'));
}

function exampleWords(ws, id) {
  const answer = ws.answer(ws.indexById.get(id));
  const words = quoteText(ws.project.deid, { answerId: id, from: 0, to: answer.text.length, personId: answer.personId }, answer.text);
  return words.length > EXAMPLE_SHOWN ? `${words.slice(0, EXAMPLE_SHOWN).trimEnd()}…` : words;
}

function exampleNow(ws, example, here) {
  if (here) return 'This answer is the anchor example';
  if (!ws.indexById.has(example)) return 'No anchor example yet';
  return `Anchor example: <q>${esc(exampleWords(ws, example))}</q>`;
}

export function guidelineHereHtml(ws, code, answerId) {
  if (!completesWhileCoding(ws.project)) return '';
  const { example, rule } = ws.project.codeCards.of(code);
  const here = example === answerId;
  return `${fieldHtml('ruleHere', 'Coding rule', rule, 'If this answer was unclear: when does it count, and when not?')}
    <div class="exampleHere"><span class="small">${exampleNow(ws, example, here)}</span>${here ? '' : '<button class="btn small make" id="exampleHere" data-focus="exampleHere">Use as anchor example</button>'}</div>`;
}

function wireField(body, ws, id, field) {
  const area = $(id, body);
  if (!area) return;
  const code = ws.peekCode;
  area.oninput = () => ws.draftCard(code, field, area.value);
  area.onchange = () => ws.noteCard(code, field);
}

export function wireGuidelineHere(body, ws) {
  if (!$('#ruleHere', body)) return;
  // The page moves once, by the least that shows the whole card.
  requestAnimationFrame(() => $('#peekCard', body)?.scrollIntoView({ block: 'nearest' }));
  wireField(body, ws, '#definitionHere', 'definition');
  wireField(body, ws, '#ruleHere', 'rule');
  const code = ws.peekCode;
  $('#exampleHere', body)?.addEventListener('click', () => ws.chooseExample(code, ws.answer(ws.current).id, 'ruleHere'));
}
