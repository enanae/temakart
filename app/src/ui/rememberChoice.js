// The "Remember this file on this computer" tick box, shown on
// both check screens (Ane, 2026-12-03: opt-in, asked each time). The words
// must stay exactly true: what is kept, where, and how to undo it.
import { $ } from './dom.js';

// Design round 23: the short line says exactly what is stored and where;
// the rest is under Help.
const REMEMBER_SHORT = 'Keeps a copy of the file, with its answer text, its embeddings and its similar answers in this browser. Tick it only on your own computer.';
// Lane A (A3 cause 2, 9 Dec): readers took an unticked box as "my work may
// be lost". Checked in code (core/session.js saveSession, main.js): codes,
// memos and the rest of the work are saved as you work, ticked or not; the
// box is only about the copy of the file. Shown as the A4 mark, in place.
const WORK_KEPT = '<span class="laterMark">Ticked or not, your codes and memos are saved in this browser as you work</span>';
const REMEMBER_HELP = 'Next time, open it again from the start page with one click, also after the app is updated, and the similar answers are ready in seconds. '
  + 'This keeps a copy of the file, so the answer text is stored in this browser, together with the embedding of each paragraph, which paragraphs are closest to it, and its place on the map of all answers. '
  + 'Only tick this on your own computer, never on a shared one. You can delete the copy on the start page at any time, or untick this box.';
const REMEMBERED_NOTE = ' This file is remembered from last time; untick to delete the copy and the remembered similar answers and map.';

export const rememberChoiceHtml = () => `<label class="toggle remember"><input type="checkbox" id="remember" aria-describedby="rememberNote"><span><b>Remember this file on this computer</b>
  <span class="small" id="rememberNote">${REMEMBER_SHORT}</span>${WORK_KEPT}</span></label>
  <p data-help="Remember this file on this computer">${REMEMBER_HELP}</p>`;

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
