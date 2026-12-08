// Abductive analysis: mark an answer surprising for a theory you bring
// (round 1 design, option A). One press-in-place toggle per theory, on the
// answer itself, on both the reading and the coding screen.
import { $$, esc } from './dom.js';

export function surpriseHtml(project, answerId) {
  const book = project?.theories;
  if (!book?.size) return '';
  const buttons = book.theories.map((theory) => {
    const on = book.isSurprising(answerId, theory.id);
    return `<button class="btn small${on ? ' decide' : ''}" data-surprise="${theory.id}" data-focus="surprise-${theory.id}" aria-pressed="${on}">${esc(theory.name)}</button>`;
  }).join('');
  // Expert review A7: each mark takes a line on why the answer does not fit.
  const whys = book.surprisedBy(answerId).map((theory) => `<label class="whyNote surpriseWhy"><span class="small">Why it does not fit “${esc(theory.name)}” (optional)</span>
      <input class="field" data-surprise-why="${theory.id}" data-focus="surpriseWhy-${theory.id}" value="${esc(book.whyOf(answerId, theory.id))}" autocomplete="off"></label>`).join('');
  return `<div class="surprise" role="group" aria-labelledby="surpriseLabel"><span class="small" id="surpriseLabel"><b>Surprising for:</b></span>${buttons}</div>${whys}`;
}

// current(): { answerId, label } of the answer on screen; label names its
// student for the audit trail.
export function wireSurprise(body, ws, current) {
  for (const button of $$('[data-surprise]', body)) button.onclick = () => {
    const { answerId, label } = current();
    const id = button.dataset.surprise;
    const on = ws.project.toggleSurprise(answerId, id, label);
    const { name } = ws.project.theories.byId(id);
    ws.focusNext(on ? `surpriseWhy-${id}` : `surprise-${id}`);
    ws.changed();
    ws.say(on ? `Marked surprising for ${name}.` : `No longer marked surprising for ${name}.`);
  };
  for (const field of $$('[data-surprise-why]', body)) field.onchange = () => {
    const { answerId, label } = current();
    ws.project.setSurpriseWhy(answerId, field.dataset.surpriseWhy, field.value, label);
    ws.save?.();
  };
}
