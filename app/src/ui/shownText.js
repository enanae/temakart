// Epic B2: answer text as it shows in the project, with each replaced word
// as a placeholder tag. The tag has a grey edge, never highlighter fill,
// and a screen reader hears "placeholder, person 1, hides a name".
import { esc } from './dom.js';
import { HIDES } from '../core/deidentify.js';

// item: anything with text and personId (an answer or a paragraph).
// decorate: how plain pieces become HTML; esc by default.
export function shownHtml(project, { text, personId }, decorate = esc) {
  return project.deid.segments(text, personId).map((piece) => (piece.label
    ? `<span class="placeholder"><span class="srOnly">placeholder, </span>${esc(piece.label)}<span class="srOnly">, hides ${esc(HIDES[piece.kind])}</span></span>`
    : decorate(piece.text))).join('');
}
