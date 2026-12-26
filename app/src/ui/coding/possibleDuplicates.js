// Codes whose names look alike, each pair with Merge: in Your codes while
// coding, and beside the codes in no category while grouping (backlog 12.9:
// the pair was pointed out in one step and not in the next).
import { $, $$, esc } from '../dom.js';
import { lookAlikePairs } from '../codeSuggest.js';

// Design round "Coming back tidy" (9 Dec, walk chose A): look-alike codes
// in pairs above the list, each with Merge, into the code more students
// have (it keeps its definition; Undo in the top bar takes it back). Any two
// codes can still be merged from a code's entry ("Merge with another code").
// First hour measured a fourth time (9 Dec): about 30 pairs made a long
// column of Merge buttons that all three readers said pulled them away
// from coding. The closest few show; the rest behind "Show N more".
const PAIRS_SHOWN = 3;

// counts: [{ code, count }]. shown: how many pairs before "Show N more".
export function duplicatesHtml(ws, counts, { shown: most = PAIRS_SHOWN } = {}) {
  const uses = new Map(counts.map((c) => [c.code, c.count]));
  // Two codes set in advance are two concepts of the theory, however alike
  // their names (perspective making and perspective taking).
  const setInAdvance = (code) => ws.project.codeCards.of(code).fromCodebook;
  const pairs = lookAlikePairs(counts.map((c) => c.code)).filter((pair) => !pair.every(setInAdvance));
  if (!pairs.length) return '';
  // The person picks the name that stays: with even counts the first one
  // could be the misspelled one (Lane D, 9 Dec). The one more students
  // have comes first.
  const keep = (into, from) => `<button class="btn small pairKeep" data-merge-from="${esc(from)}" data-merge-into="${esc(into)}" data-arrow-cell data-focus="merge-${esc(from)}" aria-label="Merge “${esc(from)}” into “${esc(into)}”" title="${esc(into)}">${esc(into)}</button>`;
  const item = ([a, b]) => {
    const [first, second] = uses.get(b) > uses.get(a) ? [b, a] : [a, b];
    return `<li><span class="small pairInto">Merge into</span>${keep(first, second)}${keep(second, first)}</li>`;
  };
  const shown = pairs.slice(0, most);
  const rest = pairs.slice(most);
  const more = rest.length ? `<details class="morePairs"${ws.pairsOpen ? ' open' : ''}><summary class="btn small show">Show ${rest.length} more</summary><ul class="codePairs" data-arrows aria-label="More possible duplicates">${rest.map(item).join('')}</ul></details>` : '';
  return `<p class="small codesHead">Possible duplicates</p><ul class="codePairs" data-arrows aria-label="Possible duplicates">${shown.map(item).join('')}</ul>${more}`;
}

export function wireDuplicates(body, ws, { onBoard = false } = {}) {
  for (const button of $$('[data-merge-from]', body)) button.onclick = () => ws.mergeCode(button.dataset.mergeFrom, button.dataset.mergeInto, { inList: !onBoard, onBoard });
  $('.morePairs', body)?.addEventListener('toggle', (event) => { ws.pairsOpen = event.currentTarget.open; });
}
