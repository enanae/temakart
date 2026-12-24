// Abductive analysis, plan 8 part 3: what would explain the surprising
// answers, and the answers for and against it. Abduction is "producing new
// hypotheses and theories based on surprising research evidence" (Timmermans
// and Tavory 2012); each guess is then tried on other answers, looking for
// negative cases. An answer that gave rise to an explanation cannot also test
// it, so the two are kept apart. Fits and contradicts are judgements in the
// one store (evidence.js); "cannot tell" is kept here, so the answer is not
// asked about again.
import { EVIDENCE, evidenceFor, setEvidence, forgetEvidence } from './evidence.js';
import { sameName } from './names.js';

export const OUTCOME = Object.freeze({ KEPT: 'kept', DROPPED: 'dropped' });
const OUTCOMES = Object.values(OUTCOME);

export const explanationLabel = (id) => `explanation:${id}`;

const strings = (list) => (Array.isArray(list) ? list.filter((x) => typeof x === 'string') : []);

const clean = (e) => ({
  id: e.id, text: e.text, at: e.at ?? null, from: strings(e.from), unclear: strings(e.unclear),
  revised: Number.isInteger(e.revised) ? e.revised : 0,
  outcome: OUTCOMES.includes(e.outcome) ? e.outcome : null, why: typeof e.why === 'string' ? e.why : '',
});

export class ExplanationBook {
  // explanations: [{ id, text, at, from: [answer ids it was made to explain],
  // unclear: [answer ids], revised: times reworded, outcome, why }].
  constructor({ explanations = [], next = 1 } = {}) {
    this.explanations = (Array.isArray(explanations) ? explanations : []).filter((e) => e?.id && typeof e.text === 'string').map(clean);
    this.next = next;
  }

  static fromJSON(json) { return new ExplanationBook(json ?? {}); }

  toJSON() { return { explanations: this.explanations, next: this.next }; }

  get size() { return this.explanations.length; }

  byId(id) { return this.explanations.find((e) => e.id === id) ?? null; }

  // The explanation made from an answer, the latest first.
  from(answerId) { return this.explanations.findLast((e) => e.from.includes(answerId)) ?? null; }

  add(text, from = [], at = Date.now()) {
    const words = text.trim();
    if (!words) throw new Error('Write what would explain them first.');
    if (this.explanations.some((e) => sameName(e.text, words))) throw new Error('You already have this explanation.');
    const explanation = clean({ id: `x${this.next++}`, text: words, from, at });
    this.explanations.push(explanation);
    return explanation;
  }

  remove(id) {
    const explanation = this.byId(id);
    this.explanations = this.explanations.filter((e) => e !== explanation);
    return explanation;
  }
}

// { supports, contradicts, unclear }: the answers it was tried on, without the
// ones it was made to explain.
export function triedOn(project, explanation) {
  const { supports, contradicts } = evidenceFor(project, explanationLabel(explanation.id));
  const others = (ids) => ids.filter((id) => !explanation.from.includes(id));
  return { supports: others(supports), contradicts: others(contradicts), unclear: others(explanation.unclear) };
}

// Marks an answer: EVIDENCE.SUPPORTS, EVIDENCE.CONTRADICTS, 'unclear', or
// null to take the mark away.
export function tryOn(project, explanation, answerId, role) {
  const unclear = role === UNCLEAR;
  explanation.unclear = explanation.unclear.filter((id) => id !== answerId);
  if (unclear) explanation.unclear.push(answerId);
  setEvidence(project, explanationLabel(explanation.id), answerId, unclear ? null : role);
}
export const UNCLEAR = 'unclear';
export { EVIDENCE };

export const forgetTried = (project, id) => forgetEvidence(project, explanationLabel(id));

// The codes on the answers it was made to explain, most used first: where a
// case that goes against it is likely to be found.
export function codesOfSurprises(project, explanation) {
  const counts = new Map();
  for (const id of explanation.from) for (const code of project.codes.codesOf(id)) counts.set(code, (counts.get(code) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1]).map(([code]) => code);
}

// The answers still to try it on, in the order given. ids: every answer.
// code: only answers with this code; null: any code of its surprises; '' for
// every answer.
export function leftToTry(project, explanation, ids, code = null) {
  const { supports, contradicts, unclear } = triedOn(project, explanation);
  const done = new Set([...explanation.from, ...supports, ...contradicts, ...unclear]);
  const codes = code === null ? codesOfSurprises(project, explanation) : [code];
  const inScope = (id) => code === '' || project.codes.codesOf(id).some((c) => codes.some((k) => sameName(k, c)));
  return ids.filter((id) => !done.has(id) && inScope(id));
}
