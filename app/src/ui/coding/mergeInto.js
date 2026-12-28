// The one way to merge two codes, wherever they are met: in Possible
// duplicates, beside two codes pressed while grouping, and in a code's entry.
// The person picks the name that stays (Lane D, 9 Dec): where the direction
// was fixed, the code opened first lost its name whichever was the better
// one (walk of 28 Dec 2026).
import { $$, esc } from '../dom.js';

const keepButton = (into, from) => `<button type="button" class="btn small pairKeep" data-merge-from="${esc(from)}" data-merge-into="${esc(into)}" data-arrow-cell data-focus="merge-${esc(from)}" aria-label="Merge “${esc(from)}” into “${esc(into)}”" title="${esc(into)}">${esc(into)}</button>`;

// first: the name offered first, the one more students have. lead: the words
// the two names follow.
export const mergeIntoHtml = (first, second, lead = 'Merge into') => `<span class="small pairInto">${lead}</span>${keepButton(first, second)}${keepButton(second, first)}`;

export function wireMergeInto(body, ws, places) {
  for (const button of $$('[data-merge-from]', body)) button.onclick = () => ws.mergeCode(button.dataset.mergeFrom, button.dataset.mergeInto, places);
}
