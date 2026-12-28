// The code field of the coding step: applying what is typed, and going on
// from it with the keyboard. Split out of ui/coding/readCodeTab.js.
import { $ } from '../../dom.js';
import { attachCodeSuggest } from '../../codeSuggest.js';
import { asksBeforeAdding, askBeforeAdding } from '../newCodeQuestion.js';
import { scrollAnswerBox } from './answerBox.js';
import { codeMeaning } from './codeBeside.js';
import { askWhichPart, drawTypedQuestion, forgetTyped, goOnAndDraw, keepTyped, moveKeyWords, onlyMoveKeys, typedHere, whichPartAnswered } from './typedCode.js';
import { FIRST_CHOOSE, waitsForPart } from './unitFirst.js';
import { entersRelevant, showCodePlaceholder } from './chosenPart.js';
import { makeUnitOf } from '../../selectionBar.js';
import { wordsForCode } from '../meaningUnitsView.js';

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
    if (!onlyMoveKeys(ws, field.value) || askedAbout === field.value) return null;
    askedAbout = field.value;
    return ws.project.words(moveKeyWords(field.value));
  };

  // Returns whether the code was added. draw: false when the next answer opens at once.
  const apply = ({ draw = true } = {}) => {
    if (outsideFixedCodebook()) return false;
    if (waitsForPart(ws)) {
      if (field.value.trim()) askWhichPart(ws);
      else errorLine.textContent = `${FIRST_CHOOSE}.`;
      return false;
    }
    const wait = reasonToWait();
    if (wait) { errorLine.textContent = wait; return false; }
    if (!field.value.trim() && entersRelevant(ws)) { makeUnitOf(ws, ws.chosen); return false; }
    if (!field.value.trim()) field.value = wordsForCode(ws); // as its placeholder says
    const part = ws.chosen;
    const typed = field.value;
    forgetTyped(ws); // before the screen is drawn with the code on the answer
    const stay = (why) => { keepTyped(ws, typed); errorLine.textContent = why; field.focus(); };
    try {
      const { code, added } = part ? ws.codePart(part, field.value, { draw, focus: 'codeField' }) : ws.addCode(field.value, { draw });
      const already = part ? `These words already have “${code}”.` : `This answer already has “${code}”.`;
      ws.say(added ? `Coded “${code}”${part ? ' in the chosen part' : ''}.` : already);
      if (!added) stay(already);
      return added;
    } catch (error) {
      stay(error.message);
      return false;
    }
  };

  // Always the next answer, as the key drawn on Next answer says. It went to
  // the next sentence from a chosen part (until 28 Dec 2026); ↓ does that.
  const goOn = () => goOnAndDraw(ws, () => {
    ws.movingByKey = true;
    openNext();
    ws.movingByKey = false;
  });

  field.value = typedHere(ws);
  field.addEventListener('focus', () => showCodePlaceholder(field, ws));
  attachCodeSuggest(field, () => ws.project.codeNames(), ws.project.words('Codes you have'), (code) => codeMeaning(ws, code));
  ws.askAboutCodebook = outsideFixedCodebook; // asked again after the computer redraws
  ws.applyTyped = () => apply({ draw: false });
  $('#newCode', body).onsubmit = (event) => {
    event.preventDefault();
    apply();
  };
  field.oninput = () => {
    askedAbout = null;
    ws.arrowsChoose = false;
    whichPartAnswered(ws);
    keepTyped(ws, field.value);
    errorLine.textContent = '';
  };
  ws.partChosen = () => { whichPartAnswered(ws); keepTyped(ws, field.value); ws.arrowsChoose = true; };
  drawTypedQuestion(ws);
  field.onkeydown = (event) => {
    if (scrollAnswerBox(event, body)) return;
    // Esc leaves the field for the answer, so the move keys work again.
    if (event.key === 'Escape') $('.quote', body).focus({ preventScroll: true });
    if (event.key !== 'Enter' || !event.shiftKey) return;
    event.preventDefault();
    if (event.repeat) return; // a held key opens one answer
    if (field.value.trim() && !apply({ draw: false })) return;
    goOn();
  };
  return goOn;
}
