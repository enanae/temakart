// The "Remember the similar answers on this computer" tick box, shown on
// both check screens (Ane, 2026-12-03: opt-in, asked each time). The words
// must stay exactly true: what is kept, where, and how to undo it.
import { $ } from './dom.js';

const REMEMBER_HELP = 'Next time you open this file in this browser, it opens in seconds instead of being read again. '
  + 'What is kept is the list of numbers the model makes for each paragraph, not the text. The numbers are made from the text, so leave this off on a shared computer.';
const REMEMBERED_NOTE = ' This file is remembered from last time; untick to forget it.';

export const rememberChoiceHtml = () => `<label class="toggle remember"><input type="checkbox" id="remember" aria-describedby="rememberNote"><span><b>Remember the similar answers on this computer</b>
  <span class="small" id="rememberNote">${REMEMBER_HELP}</span></span></label>`;

// Wires the box inside container. isRemembered(answers) resolves true when
// this browser already keeps a reading of these answers; the box then
// starts ticked, unless the person has already ticked or unticked it.
export function wireRememberChoice(container, isRemembered) {
  let touched = false;
  $('#remember', container).onchange = () => { touched = true; };
  return {
    async check(answers) {
      const known = await isRemembered(answers);
      const box = $('#remember', container);
      if (!box) return;
      if (!touched) box.checked = known;
      $('#rememberNote', container).textContent = REMEMBER_HELP + (known ? REMEMBERED_NOTE : '');
    },
    get remembering() { return $('#remember', container).checked; },
  };
}
