// The "Remember this file on this computer" tick box, shown on
// both check screens (Ane, 2026-12-03: opt-in, asked each time). The words
// must stay exactly true: what is kept, where, and how to undo it.
import { $ } from './dom.js';

// Design round 23: the short line says exactly what is stored and where;
// the rest is under Help.
const REMEMBER_SHORT = 'Also keeps a copy of the file: its answer text, embeddings and similar answers. Tick it only on your own computer.';
const REMEMBER_HELP = 'Next time, open it again from the start page with one click, also after the app is updated, and the similar answers are ready in seconds. '
  + 'This keeps a copy of the file, so the answer text is stored in this browser, together with the embedding of each paragraph, which paragraphs are closest to it, and its place on the map of all answers. '
  + 'Only tick this on your own computer, never on a shared one. You can delete the copy on the start page at any time, or untick this box.';
const REMEMBERED_NOTE = ' This file is remembered from last time; untick to delete the copy and the remembered similar answers and map.';

// Backlog 1.3 (Lane A findings, cause 2): unticked was read as "my work may
// be lost". Your work is kept whatever the box says, so that is shown first,
// with a mark; the box is only about the file.
export const rememberChoiceHtml = () => `<p class="keptAlways small"><span class="keptMark" aria-hidden="true">✓</span> Your codes, memos and progress are always kept in this browser.</p><label class="toggle remember"><input type="checkbox" id="remember" aria-describedby="rememberNote"><span><b>Remember this file on this computer</b>
  <span class="small" id="rememberNote">${REMEMBER_SHORT}</span></span></label>
  <p data-help="Remember this file on this computer">${REMEMBER_HELP}</p>`;

// Coming back to a file that is not kept (plan 5, week 5): the same choice,
// where the person waits for what it would save. Unticked, never asked
// again in a box of its own, and gone once the similar answers are ready.
export const rememberOfferHtml = (choice) => (choice?.offered ? `<label class="toggle remember rememberOffer"><input type="checkbox" id="rememberNow" data-focus="rememberNow" aria-describedby="rememberNowNote"${choice.on ? ' checked' : ''}><span><b>Remember this file on this computer</b>
  <span class="small" id="rememberNowNote">Next time the similar answers are ready in seconds. Keeps a copy of the file in this browser: its answer text, embeddings and similar answers. Tick it only on your own computer. You can delete the copy on the start page.</span></span></label>` : '');

export function wireRememberOffer(container, choice) {
  const box = $('#rememberNow', container);
  if (box) box.onchange = () => choice.set(box.checked);
}

// Wires the box inside container. isRemembered(answers) resolves true when
// this browser already keeps a reading of these answers; the box then
// starts ticked, unless the person has already ticked or unticked it.
// remembering: the box when the person has touched it or the check has
// settled; null before that, so a quick click never forgets by mistake.
export function wireRememberChoice(container, isRemembered) {
  let touched = false;
  let settled = false;
  $('#remember', container).onchange = () => { touched = true; };
  return {
    async check(answers) {
      settled = false;
      const known = await isRemembered(answers);
      settled = true;
      const box = $('#remember', container);
      if (!box) return;
      if (!touched) box.checked = known;
      $('#rememberNote', container).textContent = REMEMBER_SHORT + (known ? REMEMBERED_NOTE : '');
    },
    get remembering() { return touched || settled ? $('#remember', container).checked : null; },
  };
}
