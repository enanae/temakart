// Where coding starts on a coding step: the condensed meaning unit where
// the method condenses, else the code field. Null when the step has neither,
// when the whole answer is not in view (it is read before it is coded), and
// on a touch screen, where a field would raise the keyboard over the answer.
import { $ } from '../dom.js';

export function firstCodingField(container) {
  if (!matchMedia('(pointer: fine)').matches || !wholeAnswerInView(container)) return null;
  const field = $('#tabBody [data-focus="condensed-whole"]', container) ?? $('#codeField', container);
  return field?.readOnly ? $('#tabBody .answer .quote', container) : field; // a part of the answer is chosen first
}

function wholeAnswerInView(container) {
  const text = $('#tabBody .answer .quote', container);
  if (!text) return false;
  const box = text.closest('.answerRead');
  if (box && box.scrollHeight > box.clientHeight + 1) return false;
  return text.getBoundingClientRect().bottom <= innerHeight;
}

// A press with the mouse or trackpad; Enter and Space report no clicks.
export const isMousePress = (event) => event.detail > 0;
