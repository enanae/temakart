// "Codes added to 28 coded answers today": the answers gone back to, beside the count they do
// not move (core/changedToday.js). It is a button that opens these answers, and
// pressed again all answers, so what was changed is shown instead of described
// (direct manipulation, Shneiderman 1983; 30 Dec 2026). "28 recoded today" was
// shorter, but five of six simulated readers took it for codes replaced, and
// "Codes added to 28 today" left them asking 28 of what.
import { $ } from './dom.js';
import { plural } from './plural.js';
import { CHANGED_TODAY } from '../core/changedToday.js';

export const CODES_CHANGED = 'codes changed today';
export const SCOPE_WORDS = 'the answers with codes changed today';

const change = ({ added, removed }) => (!removed ? 'added to' : !added ? 'removed from' : 'changed on');

export function codesChangedHtml(ws) {
  const changed = ws.changedToday?.();
  if (!changed) return '';
  const isOpen = ws.project.codingPattern === CHANGED_TODAY;
  const [one, many] = ws.project.codeNoun;
  const noun = changed.added + changed.removed === 1 ? `1 ${one}` : `${many.charAt(0).toUpperCase()}${many.slice(1)}`;
  return `<button class="btn small codesChanged" id="codesChanged" data-focus="codesChanged" aria-pressed="${isOpen}">${noun} ${change(changed)} ${plural(changed.ids.length, 'coded answer')} today</button>`;
}

export function wireCodesChanged(line, ws) {
  const button = $('#codesChanged', line);
  if (!button) return;
  button.onclick = () => {
    ws.focusNext('codesChanged');
    if (ws.project.codingPattern === CHANGED_TODAY) ws.codeQuestion(null);
    else ws.readPattern(CHANGED_TODAY, SCOPE_WORDS);
  };
}
