// The check of a file that already has saved work in this browser says so
// (28 Dec 2026: dropping the file again asked about its columns as if it were
// new, and another choice of columns opened an empty project).
import { $, esc } from './dom.js';
import { placeOf, when, OPEN_LABEL } from './carryOn.js';

// saved: the newest saved work on the file, or null.
export function savedHereHtml(saved) {
  if (!saved) return '';
  const { method, step } = placeOf(saved.key);
  return `<div class="box savedHere" role="note"><p><b>You have saved work on this file.</b> ${esc([method, step].filter(Boolean).join(' · '))}. Last opened ${when(saved.savedAt)}.</p>
    <button class="btn go" id="openSaved">${OPEN_LABEL}</button></div>`;
}

export function wireSavedHere(container, onOpen) {
  $('#openSaved', container)?.addEventListener('click', onOpen);
}
