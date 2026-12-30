// Answers cut to a few lines in a list, where they are judged: a button says
// how many lines are left and shows them. They ended in "…" before, with no
// way to read on, so an answer was judged by how it begins (28 Dec 2026;
// visibility of system status, Nielsen 1994).
import { $$ } from './dom.js';
import { plural } from './plural.js';

const CUT = '.relateQuote, .reviewCard .quote, .cutAround';
const SLACK = 4; // px
const shownInFull = new Set(); // by its words, so a redraw keeps the answer open

const buttonOf = (text) => (text.nextElementSibling?.matches('.cutMore') ? text.nextElementSibling : null);

function linesCut(text) {
  const hidden = text.scrollHeight - text.clientHeight;
  return hidden > SLACK ? Math.round(hidden / parseFloat(getComputedStyle(text).lineHeight)) : 0;
}

// A long answer that was found for one sentence is cut around that sentence.
function showUnderlined(text) {
  const near = text.matches('.cutAround') && text.querySelector('u.near');
  if (near) text.scrollTop = near.offsetTop - parseFloat(getComputedStyle(text).lineHeight);
}

function addButton(text) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'btn small show cutMore';
  button.addEventListener('click', (event) => {
    event.stopPropagation(); // the card it stands in is pressed for other things
    const words = text.textContent;
    if (!shownInFull.delete(words)) shownInFull.add(words);
    offerRest(text);
  });
  text.after(button);
  return button;
}

function offerRest(text) {
  const open = shownInFull.has(text.textContent);
  text.classList.toggle('inFull', open);
  const lines = open ? 0 : linesCut(text);
  if (!open) showUnderlined(text);
  if (!open && !lines) { buttonOf(text)?.remove(); return; }
  const button = buttonOf(text) ?? addButton(text);
  const label = open ? 'Show fewer lines' : `Show ${plural(lines, 'more line')}`;
  if (button.textContent !== label) button.textContent = label; // unchanged words are no redraw
}

// Those not drawn have no height, and are looked at once they are.
export function offerCutText(container) {
  for (const text of $$(CUT, container)) if (text.clientHeight) offerRest(text);
}
