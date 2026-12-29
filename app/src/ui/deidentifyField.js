// The field in De-identify that finds a word or phrase as it is typed and
// replaces it at once (28 Dec 2026, backlog 25.1). Before, Add put the word on
// a list further down, and four of six test users believed it was hidden then.
import { $, esc } from './dom.js';
import { keepTyped } from './typedFields.js';
import { contextAt, markedWord, times, labelsHtml } from './deidentifyWords.js';

export const fieldHtml = (ws) => `<form class="deidAdd" id="deidAddForm">
      <label for="deidAdd" class="small">Replace a word or phrase <kbd class="keyHint">A</kbd></label>
      <input class="field" id="deidAdd" data-focus="deidAdd" ${keepTyped()} autocomplete="off" aria-describedby="deidFound">
      <button type="submit" class="btn small decide" data-focus="deidAddYes">Replace with a placeholder</button>
      <div class="small deidFound" id="deidFound" role="status">${ws.deidSaid ?? ''}</div>
    </form>`;

const HITS_SHOWN = 2;
const LONGER_SHOWN = 3;
const FEWEST_LETTERS = 2;
const PAUSE_MS = 200;

// What the field says about the word typed in it, from the texts as they
// show now.
function lookUpHtml(phrase, texts, deid) {
  const { readable, replaced, students, longer } = deid.lookUp(phrase, texts);
  const others = longer.length ? `<p>Other words, not replaced with it: ${longer.slice(0, LONGER_SHOWN).map((w) => `<b>${esc(w)}</b>`).join(', ')}${longer.length > LONGER_SHOWN ? ` and ${longer.length - LONGER_SHOWN} more` : ''}.</p>` : '';
  if (!readable.length && replaced) return `<p><b>Replaced already</b>, ${times(replaced)}.</p>${others}`;
  if (!readable.length) return `<p><b>“${esc(phrase)}” is not in the answers</b> or in your own text, so there is nothing to replace. Is it spelt another way?</p>${others}`;
  const hits = readable.slice(0, HITS_SHOWN).map((use) => `<li>${contextAt(texts, use, markedWord)}</li>`).join('');
  return `<p><b>Readable ${times(readable.length)}</b>${students ? `, in ${students === 1 ? 'one student’s' : `${students} students’`} answers` : ''}.</p><ul class="deidHits">${hits}</ul>${others}`;
}

// The field: what it holds is looked for as it is typed, and replaced at
// once. A word that is nowhere is not kept: there is nothing to hide, and a
// list that holds it reads as if it were hidden.
export function wireField(body, ws, texts) {
  const { project } = ws;
  const field = $('#deidAdd', body);
  const found = $('#deidFound', body);
  const typed = () => field.value.trim().replace(/\s+/gu, ' ');
  const say = () => {
    if (typed()) ws.deidSaid = '';
    found.innerHTML = typed().length < FEWEST_LETTERS ? ws.deidSaid ?? '' : lookUpHtml(typed(), texts, project.deid);
  };
  // After a pause, so half a word is not looked for at every letter.
  let waiting = null;
  field.oninput = () => { clearTimeout(waiting); waiting = setTimeout(say, PAUSE_MS); };
  $('#deidAddForm', body).onsubmit = (event) => {
    event.preventDefault();
    clearTimeout(waiting);
    const phrase = typed();
    if (!phrase) { found.textContent = 'Type a word or phrase first.'; field.focus(); return; }
    const { readable } = project.deid.lookUp(phrase, texts);
    if (!readable.length) { say(); field.focus(); return; }
    const row = project.hideDetail(phrase, texts);
    ws.deidSaid = `<p><b>“${esc(phrase)}” is replaced</b>, ${times(readable.length)}, with ${labelsHtml([row], project.deid)}.</p>`;
    field.value = '';
    ws.focusNext('deidAdd');
    ws.changed();
  };
}
