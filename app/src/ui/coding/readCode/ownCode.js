// A code typed for an answer that is not the open one: the answer picked on the
// map, or an answer the computer found. Typed and not applied, it waits on its
// answer, here and in the code field when the answer is opened.
import { attachCodes } from '../similarNames.js';
import { askBeforeAdding, asksBeforeAdding } from '../newCodeQuestion.js';
import { forgetTypedOn, keepTypedOn, typedOn } from './typedCode.js';

// index: the answer; apply(name): applies the code and returns its name, or
// null when the answer has it already; done(code): draws the screen again.
// goOn(): opens the next answer, where Shift+Enter does that.
export function wireOwnCode(ws, { form, field, error, index, apply, done, goOn = null }) {
  let goesOn = false;
  const { id } = ws.answers[index];
  field.value = typedOn(ws, id);
  attachCodes(field, ws, { index, pressApplies: true });
  const applied = (name) => {
    try {
      const code = apply(name);
      if (code === null) { error.textContent = `This answer already has “${name.trim()}”.`; return; }
      forgetTypedOn(ws, id);
      done(code);
      if (goesOn) goOn();
    } catch (problem) {
      error.textContent = problem.message;
    }
  };
  field.oninput = () => { keepTypedOn(ws, id, field.value); error.textContent = ''; };
  // After the list of codes has taken the key (codeSuggest.js).
  field.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' || !goOn) return;
    goesOn = event.shiftKey;
    if (!goesOn) return;
    event.preventDefault();
    if (event.repeat) return; // a held key opens one answer
    if (field.value.trim()) form.requestSubmit(); else goOn();
  });
  form.onsubmit = (event) => {
    event.preventDefault();
    if (!asksBeforeAdding(ws, field.value)) { applied(field.value); return; }
    askBeforeAdding(ws, error, field.value, { add: applied, back: () => { field.value = ''; forgetTypedOn(ws, id); field.focus(); } });
  };
}
