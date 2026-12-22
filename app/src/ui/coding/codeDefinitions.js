// Plan 5, week 4 (framework teacher): a working analytical framework is
// codes grouped in categories "which are then clearly defined" (Gale et al.
// 2013), so on that step each code in the open theme has a short definition
// beside it. It is the code's own definition, the one its entry shows while
// indexing: one text, one home (core/codeCards.js).
import { $$, esc } from '../dom.js';

export const definesCodes = (ws) => ws.project.method?.id === 'fw';

// codeItem(ws, code): the code as the grouping step draws it.
export function codesWithDefinitions(ws, codes, codeItem) {
  return codes.map((code) => `<div class="codeDefined">${codeItem(ws, code)}<textarea class="field small" rows="1" data-define-code="${esc(code)}" data-focus="define-${esc(code)}" placeholder="Short definition" aria-label="Definition of “${esc(code)}”">${esc(ws.project.codeCards.of(code).definition)}</textarea></div>`).join('');
}

export function wireCodeDefinitions(body, ws) {
  for (const field of $$('[data-define-code]', body)) {
    const code = field.dataset.defineCode;
    field.oninput = () => ws.draftCard(code, 'definition', field.value);
    field.onchange = () => ws.noteCard(code, 'definition');
  }
}
