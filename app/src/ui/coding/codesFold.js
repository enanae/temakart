// The codes of a theme, one press away (backlog 7.8): fourteen names in grey
// stood over every text field of the theme steps, and most people looked past
// them. Open in one step, they stay open in the next.
import { $$, esc } from '../dom.js';
import { plural } from '../plural.js';

export const codesFoldHtml = (ws, codes, shown = (code) => code) => (codes.length
  ? `<details class="codesFold"${ws.codesUnfolded ? ' open' : ''}><summary class="btn small show">${plural(codes.length, ...ws.project.codeNoun)}</summary><p class="small" data-own>${codes.map((code) => esc(shown(code))).join(', ')}</p></details>` : '');

export function wireCodesFold(body, ws) {
  for (const fold of $$('.codesFold', body)) fold.ontoggle = () => { ws.codesUnfolded = fold.open; };
}
