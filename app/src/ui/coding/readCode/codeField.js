// The code field of the coding step: applying what is typed, and going on
// from it with the keyboard. Split out of ui/coding/readCodeTab.js.
import { $ } from '../../dom.js';
import { attachCodeSuggest } from '../../codeSuggest.js';
import { asksBeforeAdding, askBeforeAdding } from '../newCodeQuestion.js';
import { scrollAnswerBox } from './answerBox.js';
import { sentenceAfter } from './chosenPart.js';
import { codeMeaning } from './codeBeside.js';
import { drawTypedQuestion, forgetTyped, goOnAndDraw, keepTyped, moveKeyWords, onlyMoveKeys, typedHere } from './typedCode.js';
import { waitsForPart } from './unitFirst.js';

// openNext(): opens the next answer. Returns what Shift+Enter does once the
// code is applied, for the other fields of the answer.
export function wireCodeField(body, ws, { openNext }) {
  const field = $('#codeField', body);
  const errorLine = $('#codeError', body);
  let askedAbout = null; // a lone J, K or D, applied as a code when Enter is pressed again

  // In quantitative content analysis a name that is not in the codebook is
  // asked about before it is added (newCodeQuestion.js).
  const outsideFixedCodebook = () => {
    if (!asksBeforeAdding(ws, field.value)) return false;
    askBeforeAdding(ws, errorLine, field.value, {
      add: (name) => {
        const { code } = ws.addCode(name);
        ws.say(`Added “${code}” to the codebook and coded this answer with it.`);
      },
      back: () => { field.value = ''; field.focus(); field.dispatchEvent(new Event('input', { bubbles: true })); },
    });
    return true;
  };

  // Why what is typed is not applied yet, or null.
  const reasonToWait = () => {
    if (waitsForPart(ws)) return 'Click a sentence or select the words first, or choose Whole answer.';
    if (!onlyMoveKeys(ws, field.value) || askedAbout === field.value) return null;
    askedAbout = field.value;
    return ws.project.words(moveKeyWords(field.value));
  };

  // Returns whether the code was added. draw: false when the next answer opens at once.
  const apply = ({ draw = true } = {}) => {
    if (outsideFixedCodebook()) return false;
    const wait = reasonToWait();
    if (wait) { errorLine.textContent = wait; return false; }
    const part = ws.chosen;
    const typed = field.value;
    forgetTyped(ws); // before the screen is drawn with the code on the answer
    const stay = (why) => { keepTyped(ws, typed); errorLine.textContent = why; field.focus(); };
    try {
      const { code, added } = part ? ws.codePart(part, field.value, { draw, focus: 'codeField' }) : ws.addCode(field.value, { draw });
      const already = part ? `These words already have “${code}”.` : `This answer already has “${code}”.`;
      ws.say(added ? `Coded “${code}”${part ? ' in the part you chose' : ''}.` : already);
      if (!added) stay(already);
      return added;
    } catch (error) {
      stay(error.message);
      return false;
    }
  };

  // After a part of the answer comes the sentence after it, and after the
  // last one the whole answer; after the whole answer, the next answer.
  const goOnFrom = (part) => {
    if (part) { ws.chosen = sentenceAfter(ws, part); ws.focusNext('codeField'); ws.changed(); return; }
    goOnAndDraw(ws, () => {
      ws.movingByKey = true;
      openNext();
      ws.movingByKey = false;
    });
  };

  field.value = typedHere(ws);
  attachCodeSuggest(field, () => ws.project.codeNames(), ws.project.words('Codes you have'), (code) => codeMeaning(ws, code));
  ws.askAboutCodebook = outsideFixedCodebook; // asked again after the computer redraws
  ws.applyTyped = () => apply({ draw: false });
  $('#newCode', body).onsubmit = (event) => {
    event.preventDefault();
    apply();
  };
  field.oninput = () => { askedAbout = null; keepTyped(ws, field.value); errorLine.textContent = ''; };
  drawTypedQuestion(ws);
  field.onkeydown = (event) => {
    if (scrollAnswerBox(event, body)) return;
    // Esc leaves the field for the answer, so the move keys work again.
    if (event.key === 'Escape') $('.quote', body).focus({ preventScroll: true });
    if (event.key !== 'Enter' || !event.shiftKey) return;
    event.preventDefault();
    if (event.repeat) return; // a held key opens one answer
    const part = ws.chosen;
    if (field.value.trim() && !apply({ draw: false })) return;
    goOnFrom(part);
  };
  return () => goOnFrom(ws.chosen);
}
