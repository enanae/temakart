// Abductive analysis: mark an answer surprising for a theory you bring
// (round 1 design, option A). Press-in-place toggles per theory, on the
// answer itself, on both the reading and the coding screen.
// Story B2 (two-week plan): an answer can also fit a theory, as evidence
// for it. Fits and Surprising sit together for each theory, as two halves
// of one segmented control, and exclude each other (Timmermans and Tavory
// 2012: observations are read against the theories brought, and the ones
// that do not fit are the surprises).
import { $, $$, esc } from './dom.js';
import { EVIDENCE, evidenceOf, theoryLabel } from '../core/evidence.js';
import { toolOn } from '../core/route.js';
import { partnerSurprises } from '../core/teamFile.js';

export function surpriseHtml(project, answerId) {
  const book = project?.theories;
  if (!book?.size) return '';
  const pairs = book.theories.map((theory) => {
    const surprising = book.isSurprising(answerId, theory.id);
    const fits = evidenceOf(project, theoryLabel(theory.id), answerId) === EVIDENCE.SUPPORTS;
    const half = (on, attr, text) => `<button class="btn small${on ? ' decide' : ''}" ${attr}="${theory.id}" data-focus="${attr.slice(5)}-${theory.id}" aria-pressed="${on}">${text}</button>`;
    return `<span class="theoryPair" role="group" aria-label="${esc(theory.name)}"><span class="small">${esc(theory.name)}</span>${half(fits, 'data-theory-fits', 'Fits')}${half(surprising, 'data-surprise', 'Surprising')}</span>`;
  }).join('');
  // Expert review A7: each mark takes a line on why the answer does not fit.
  const whys = book.surprisedBy(answerId).map((theory) => `<label class="whyNote surpriseWhy"><span class="small">Why it does not fit “${esc(theory.name)}” (optional)</span>
      <input class="field" data-surprise-why="${theory.id}" data-focus="surpriseWhy-${theory.id}" value="${esc(book.whyOf(answerId, theory.id))}" autocomplete="off"></label>`).join('');
  // Plan 8 part 3: the guess that would explain the surprise is written where
  // it comes, and goes on in the step Possible explanations.
  const guess = whys && toolOn(project, 'explanations') ? `<label class="whyNote surpriseWhy"><span class="small">What would explain it? (optional)</span>
      <input class="field" id="surpriseGuess" data-focus="surpriseGuess" value="${esc(project.explanations.from(answerId)?.text ?? '')}" autocomplete="off"></label>` : '';
  const partner = project.coders?.partner;
  const theirs = partnerSurprises(partner, answerId).map((x) => `“${esc(x.theory)}”${x.why ? `: ${esc(x.why)}` : ''}`);
  const second = theirs.length ? `<p class="small partnerSurprise">${esc(partner.name || 'The second reader')} found it surprising for ${theirs.join('; ')}.</p>` : '';
  return `<div class="surprise" role="group" aria-labelledby="surpriseLabel"><span class="small" id="surpriseLabel"><b>Theories you bring:</b></span>${pairs}</div>${whys}${guess}${second}`;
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
  for (const button of $$('[data-theory-fits]', body)) button.onclick = () => {
    const { answerId, label } = current();
    const id = button.dataset.theoryFits;
    const on = ws.project.toggleTheoryFits(answerId, id, label);
    const { name } = ws.project.theories.byId(id);
    ws.focusNext(`theory-fits-${id}`);
    ws.changed();
    ws.say(on ? `Marked as fitting ${name}.` : `No longer marked as fitting ${name}.`);
  };
  const guess = $('#surpriseGuess', body);
  if (guess) guess.onchange = () => {
    const { answerId } = current();
    const said = ws.project.explainAnswer(answerId, guess.value);
    ws.save?.();
    if (said) ws.say('Saved in Possible explanations.');
  };
  for (const field of $$('[data-surprise-why]', body)) field.onchange = () => {
    const { answerId, label } = current();
    ws.project.setSurpriseWhy(answerId, field.dataset.surpriseWhy, field.value, label);
    ws.save?.();
  };
}
