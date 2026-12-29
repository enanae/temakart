// When each answer got each code, so a codebook change can show which
// answers were coded before it (epic A2). Codes from before this was kept
// have no time, and count as coded before any change.
import { PerAnswerAndCode } from './perAnswerAndCode.js';

export class CodingTimes extends PerAnswerAndCode {
  // The value is the time in milliseconds.
  mark(answerId, code, at = Date.now()) { super.mark(answerId, code, at); }
}
