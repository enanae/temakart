// Epic B2: answer text as it shows in the project, with each replaced word
// as a placeholder tag. The tag has a grey edge, never highlighter fill,
// and a screen reader hears "placeholder, person 1, hides a name".
import { esc } from './dom.js';
import { HIDES } from '../core/deidentify.js';
import { paragraphId } from '../core/units.js';

const tagHtml = (piece) => `<span class="placeholder"><span class="srOnly">placeholder, </span>${esc(piece.label)}<span class="srOnly">, hides ${esc(HIDES[piece.kind])}</span></span>`;

function paragraphHtml(project, text, personId, textId, decorate) {
  return project.deid.segments(text, personId, textId).map((piece) => (piece.label ? tagHtml(piece) : decorate(piece.text))).join('');
}

// item: a paragraph ({ id, text, personId }) or a whole answer, which also
// has unitIndexes and is its paragraphs joined by blank lines. Decisions
// use by use are kept per paragraph, so an answer is shown paragraph by
// paragraph. decorate: how plain pieces become HTML; esc by default.
export function shownHtml(project, item, decorate = esc) {
  if (!item.unitIndexes) return paragraphHtml(project, item.text, item.personId, item.id ?? null, decorate);
  const paragraphs = item.text.split('\n\n');
  return paragraphs.map((text, i) => paragraphHtml(project, text, item.personId, paragraphId(item.id, i, paragraphs.length), decorate)).join(decorate('\n\n'));
}
