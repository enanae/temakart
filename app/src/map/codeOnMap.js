// Coding from the map (design round of 28 Dec 2026, "Code several similar
// answers at once"): the answer picked on the map is coded beside the map,
// and its codes stand under each similar answer, to press where they fit, as
// in the list. So the code is applied where the group is noticed (gulf of
// execution: Norman 2013), one press per answer, under the words it is about.
// Coding a drawn area, or a run of answers, was turned down: it codes answers
// nobody has read.
import { $, esc } from '../ui/dom.js';
import { codesToApplyHtml, wireCodesToApply } from '../ui/coding/readCode/codesToApply.js';
import { wireOwnCode } from '../ui/coding/readCode/ownCode.js';
import { codingWords } from '../core/methods.js';
import { codesHtml } from './setPanel.js';

// The way to the picked answer in the list: the main move where nothing can be
// coded beside the map.
export const openHtml = (look) => `<button type="button" class="btn ${look}" id="mapOpen" data-focus="mapOpen">Open in the list</button>`;

// Under the picked answer: its codes, and the field for one more.
export function codePickedHtml(ws, picked) {
  return ws.project.words`<div class="pickedCodes">${codesToApplyHtml(ws, picked, 'picked', picked)}</div>
    <form class="newTheme" id="pickedCodeForm">
      <input class="field" id="pickedCodeField" data-focus="pickedCodeField" placeholder="${esc(codingWords(ws.project.method, ws.routeNav?.step?.tool).field)}" aria-label="Code for the whole answer" aria-describedby="pickedCodeError" autocomplete="off" enterkeyhint="done">
      <button class="btn make" type="submit" data-focus="pickedCodeField">Apply code</button>
      ${openHtml('small')}
      <p class="formError" id="pickedCodeError" role="alert"></p>
    </form>`;
}

// Under a similar answer: the picked answer's codes to press, beside its own.
// In a first sample every answer is opened and coded in turn, so there its
// own codes only stand there, as in the list.
export function codesUnderHtml(ws, index, k, picked) {
  if (ws.project.activeSample) return codesHtml(ws, index, null);
  return codesToApplyHtml(ws, index, `apply-${k}`, picked) || codesHtml(ws, index, null);
}

// redraw(focus): draws the panel again where it stands.
export function wireCodeOnMap(side, ws, picked, redraw) {
  const foundAs = (j) => (j === picked ? 'an answer picked on the map' : 'a similar answer, on the map');
  wireCodesToApply(side, ws, foundAs, { centre: picked, redraw });
  const form = $('#pickedCodeForm', side);
  if (!form) return;
  wireOwnCode(ws, {
    form,
    field: $('#pickedCodeField', form),
    error: $('#pickedCodeError', form),
    index: picked,
    apply: (name) => ws.codeOnMap(picked, name),
    done: (code) => {
      ws.changedInPlace();
      redraw('pickedCodeField');
      ws.say(`Coded “${code}”.`);
    },
  });
}
