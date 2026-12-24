// Abductive analysis: what would explain the surprises, tried on other answers
// (core/explanations.js). Methods of Project (core/project.js), kept in their
// own file to keep each file short. label: the student, for the audit trail.
import { OUTCOME, UNCLEAR, EVIDENCE, tryOn, triedOn, forgetTried } from '../explanations.js';
import { sameName } from '../names.js';
import { METHOD } from './shared.js';

// The audit trail's sentence for each of the screen's buttons: Fits, Contradicts, Cannot tell.
const TRIED = {
  [EVIDENCE.SUPPORTS]: (label, explanation) => `The answer from ${label} fits ${explanation}`,
  [EVIDENCE.CONTRADICTS]: (label, explanation) => `The answer from ${label} contradicts ${explanation}`,
  [UNCLEAR]: (label, explanation) => `Cannot tell if the answer from ${label} fits ${explanation}`,
};

export class ProjectExplanations {
  addExplanation(text, from = []) {
    const explanation = this.explanations.add(text, from);
    this.history.add(`Wrote a possible explanation: ${explanation.text}`, METHOD);
    return explanation;
  }

  // The guess written beside a surprising answer while reading: the same words
  // as an explanation you have add the answer to it, words changed on an
  // explanation made from this answer alone reword it, and an emptied field
  // takes the answer off it. Returns whether anything changed.
  explainAnswer(answerId, text) {
    const words = text.trim();
    const was = this.explanations.from(answerId);
    if (words === (was?.text ?? '')) return false;
    const known = this.explanations.explanations.find((e) => sameName(e.text, words));
    if (was && words && !known && was.from.length === 1) return this.rewordExplanation(was.id, words);
    if (was) this.leaveOut(was, answerId);
    if (known) known.from.push(answerId);
    else if (words) this.addExplanation(words, [answerId]);
    return true;
  }

  // An explanation left with no answer and no test was only that guess.
  leaveOut(explanation, answerId) {
    explanation.from = explanation.from.filter((id) => id !== answerId);
    const { supports, contradicts, unclear } = triedOn(this, explanation);
    if (!explanation.from.length && !supports.length && !contradicts.length && !unclear.length) this.removeExplanation(explanation.id);
  }

  // Returns whether the words changed.
  rewordExplanation(id, text) {
    const explanation = this.explanations.byId(id);
    const words = text.trim();
    if (!explanation || !words || words === explanation.text) return false;
    this.history.add(`Changed a possible explanation, from “${explanation.text}” to “${words}”`, METHOD);
    explanation.text = words;
    explanation.revised += 1;
    return true;
  }

  removeExplanation(id) {
    const explanation = this.explanations.remove(id);
    if (!explanation) return null;
    forgetTried(this, id);
    this.history.add(`Removed the possible explanation “${explanation.text}”`, METHOD);
    return explanation;
  }

  // Whether the explanation was made to explain this surprising answer.
  toggleExplains(id, answerId, label) {
    const explanation = this.explanations.byId(id);
    const on = !explanation.from.includes(answerId);
    explanation.from = on ? [...explanation.from, answerId] : explanation.from.filter((x) => x !== answerId);
    if (on) tryOn(this, explanation, answerId, null); // it cannot also test it
    this.history.add(`“${explanation.text}” ${on ? 'would explain' : 'is no longer said to explain'} the answer from ${label}`, METHOD);
    return on;
  }

  tryExplanation(id, answerId, role, label) {
    const explanation = this.explanations.byId(id);
    tryOn(this, explanation, answerId, role);
    const tested = `the possible explanation “${explanation.text}”`;
    this.history.add(role ? TRIED[role](label, tested) : `Removed the answer from ${label} from the tests of ${tested}`, METHOD);
  }

  // outcome: OUTCOME.KEPT, OUTCOME.DROPPED or null.
  decideExplanation(id, outcome) {
    const explanation = this.explanations.byId(id);
    explanation.outcome = outcome;
    const said = { [OUTCOME.KEPT]: 'Kept', [OUTCOME.DROPPED]: 'Dropped' }[outcome] ?? 'Reopened';
    this.history.add(`${said} the possible explanation “${explanation.text}”`, METHOD);
  }

  whyExplanation(id, why) {
    const explanation = this.explanations.byId(id);
    if (explanation.why === why.trim()) return false;
    explanation.why = why.trim();
    this.history.add(`Wrote why, for the possible explanation “${explanation.text}”`, { ...METHOD, note: explanation.why });
    return true;
  }
}
