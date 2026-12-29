// Design round 64 (story B8, 9 December 2026), condensing answers and what
// is left over. A meaning unit (Graneheim and Lundman 2004) is the stretch
// of text the person treats as one unit: every answer is meaning unit 1,
// and a part of it made with M (a segment in the code book) is another.
// A meaning unit exists without a code. What the person says about a unit
// before or beside a code is a judgement in the one store:
//   the condensed meaning unit   role 'condensed', value the text
//   relevant, not coded yet      role 'relevant' (Hsieh and Shannon's
//                                first strategy: mark, then code)
//   not relevant, with a reason  role 'not relevant', value a REASON
//   the rest of a coded answer   role 'rest not relevant'
//   left for later               role 'later' (kept in the residue, last)
// Pure functions over the code book and the judgement book.
import { sentenceRanges } from './closestSentence.js';

export const UNIT_LABEL = Object.freeze({ CONDENSED: 'unit:condensed', RELEVANCE: 'unit:relevance' });
export const UNIT_ROLES = Object.freeze({ CONDENSED: 'condensed', RELEVANT: 'relevant', NOT_RELEVANT: 'not relevant', REST: 'rest not relevant', LATER: 'later' });
const RELEVANCE_ROLES = [UNIT_ROLES.RELEVANT, UNIT_ROLES.NOT_RELEVANT, UNIT_ROLES.REST, UNIT_ROLES.LATER];

// Why a unit is not relevant (directed expert: a non-answer and an answer
// about something else are reported apart; item nonresponse is counted).
export const REASONS = Object.freeze({ NON_ANSWER: 'non-answer', OFF_TOPIC: 'not about the question', OUTSIDE: 'outside the selection criterion' });
export const REASON_NAMES = Object.freeze({ [REASONS.NON_ANSWER]: 'Non-answer', [REASONS.OFF_TOPIC]: 'Not about the question', [REASONS.OUTSIDE]: 'Outside the selection criterion' });

// The reasons offered for a kind. Walk round 17 (Mayring, fresh eyes): in
// Mayring's inductive category formation the selection criterion decides
// what is relevant, and text outside it is passed over (Mayring 2014), so
// that is the reason offered there instead of "Not about the question".
export const reasonsFor = (rules) => (rules?.relevance === 'selection criterion'
  ? [REASONS.NON_ANSWER, REASONS.OUTSIDE] : [REASONS.NON_ANSWER, REASONS.OFF_TOPIC]);

// Hsieh and Shannon's (2005) two strategies for directed content analysis.
// They define the residue differently: after marking first, unmarked text is
// not relevant by default; when coding at once, all read text with no code
// is left over unless judged not relevant.
export const STRATEGY = Object.freeze({ MARK_FIRST: 'mark first', AT_ONCE: 'code at once' });

export const wholeUnit = (answerId) => ({ answer: String(answerId) });
export const partUnit = (segment) => ({ answer: String(segment.answerId), segment: String(segment.id) });
const unitKey = (unit) => `${unit.answer}|${unit.segment ?? ''}`;

export function condensedOf(judgements, unit) {
  return judgements.find(unit, UNIT_LABEL.CONDENSED, UNIT_ROLES.CONDENSED)?.value ?? '';
}

// Sets or clears the condensed meaning unit. Returns true when it changed.
export function condense(judgements, unit, text, at = new Date().toISOString()) {
  const clean = String(text ?? '').trim();
  const before = condensedOf(judgements, unit);
  if (clean === before) return false;
  judgements.remove(unit, UNIT_LABEL.CONDENSED, UNIT_ROLES.CONDENSED);
  if (clean) judgements.add({ unit, label: UNIT_LABEL.CONDENSED, role: UNIT_ROLES.CONDENSED, value: clean, at });
  return true;
}

// Design round "Short answers and non-answers" (9 Dec, round 17 cause B):
// the answers the person judged non-answers ("vet ikke", "Nei, det var vel
// det"), as a set of answer ids. Only a person can tell a non-answer from a
// short real answer ("Uenighet"), so this is the one record every computer
// tool leaves out, and no length rule stands in for it.
export function nonAnswerIds(judgements) {
  return new Set(judgements.where({ label: UNIT_LABEL.RELEVANCE, role: UNIT_ROLES.NOT_RELEVANT })
    .filter((j) => j.value === REASONS.NON_ANSWER && j.unit.segment == null && j.unit.answer != null)
    .map((j) => j.unit.answer));
}

// The one relevance mark a unit holds: { role, value } or null.
// The answers marked not relevant as a whole.
export const notRelevantAnswers = (judgements) => new Set(judgements.where({ label: UNIT_LABEL.RELEVANCE, role: UNIT_ROLES.NOT_RELEVANT })
  .filter(({ unit }) => !unit.segment).map(({ unit }) => String(unit.answer)));

export function relevanceOf(judgements, unit) {
  for (const role of RELEVANCE_ROLES) {
    const found = judgements.find(unit, UNIT_LABEL.RELEVANCE, role);
    if (found) return { role, value: found.value ?? null, at: found.at ?? null };
  }
  return null;
}

// Puts one relevance mark on a unit (a unit holds one at a time); role
// null takes the mark off. Returns true when it changed.
export function markRelevance(judgements, unit, role, value = null, at = new Date().toISOString()) {
  const before = relevanceOf(judgements, unit);
  if ((before?.role ?? null) === role && (before?.value ?? null) === (value ?? null)) return false;
  for (const r of RELEVANCE_ROLES) judgements.remove(unit, UNIT_LABEL.RELEVANCE, r);
  if (role) judgements.add({ unit, label: UNIT_LABEL.RELEVANCE, role, ...(value != null ? { value } : {}), at });
  return true;
}

// Saved projects from before round 64 kept the condensed text on the
// segment; it moves into the judgement store once. Returns how many moved.
export function moveCondensedIn(codes, judgements) {
  let moved = 0;
  for (const segment of codes.segments) {
    if (!segment.condensed) continue;
    if (!condensedOf(judgements, partUnit(segment))) condense(judgements, partUnit(segment), segment.condensed, null);
    delete segment.condensed;
    moved += 1;
  }
  return moved;
}

// A segment with no code is kept when it is a meaning unit the person made,
// holds a condensed meaning unit, or carries a relevance mark.
export function keepsWithoutCode(segment, judgements) {
  if (segment.unit) return true;
  const unit = partUnit(segment);
  return Boolean(condensedOf(judgements, unit) || relevanceOf(judgements, unit));
}

// The meaning units of one answer, in order: the whole answer (unit 1)
// unless the answer is split into parts and holds nothing of its own, then
// each part. answer: { id, text }.
export function meaningUnitsOf(answer, codes, judgements) {
  const whole = wholeUnit(answer.id);
  const parts = codes.segmentsOf(answer.id).filter((s) => s.from > 0 || s.to < answer.text.length);
  const ownWhole = codes.wholeCodesOf(answer.id).length || condensedOf(judgements, whole) || relevanceOf(judgements, whole);
  const units = [];
  if (!parts.length || ownWhole) units.push({ unit: whole, from: 0, to: answer.text.length, codes: codes.wholeCodesOf(answer.id) });
  for (const s of parts) units.push({ unit: partUnit(s), from: s.from, to: s.to, codes: [...s.codes] });
  return units;
}

// Sentences of an answer that no part and no whole-answer code covers.
export function uncoveredSentences(answer, codes) {
  if (codes.wholeCodesOf(answer.id).length) return [];
  const parts = codes.segmentsOf(answer.id).filter((s) => s.codes.length);
  return sentenceRanges(answer.text).filter((r) => !parts.some((s) => s.from < r.end && r.start < s.to));
}

// The residue (one saved queue, "Answers no code fits"): what the person
// has read and not yet dealt with. answers: [{ id, text }] in reading
// order; judged: the answer ids the person has judged (moved on from, not
// only opened). Items: { unit, why, later } with why
//   'relevant'  marked relevant, no code yet (both strategies)
//   'no code'   a judged answer, or a meaning unit made by hand, with no code
//   'rest'      sentences of a coded answer neither coded nor judged not
//               relevant (only when coding at once; with sentences)
// Units marked not relevant are never in it; units left for later come last.
export function residueOf({ answers, codes, judgements, judged, strategy = STRATEGY.AT_ONCE }) {
  const items = [];
  const seen = new Set();
  const push = (unit, why, extra = {}) => {
    if (seen.has(unitKey(unit))) return;
    seen.add(unitKey(unit));
    items.push({ unit, why, later: relevanceOf(judgements, unit)?.role === UNIT_ROLES.LATER, ...extra });
  };
  for (const answer of answers) {
    const whole = wholeUnit(answer.id);
    const wholeMark = relevanceOf(judgements, whole)?.role;
    if (wholeMark === UNIT_ROLES.NOT_RELEVANT) continue;
    for (const s of codes.segmentsOf(answer.id)) {
      if (s.codes.length) continue;
      const mark = relevanceOf(judgements, partUnit(s))?.role;
      if (mark === UNIT_ROLES.NOT_RELEVANT) continue;
      if (mark === UNIT_ROLES.RELEVANT) push(partUnit(s), 'relevant');
      else if (s.unit && strategy === STRATEGY.AT_ONCE) push(partUnit(s), 'no code');
    }
    const hasCode = codes.codesOf(answer.id).length > 0;
    if (wholeMark === UNIT_ROLES.RELEVANT && !hasCode) { push(whole, 'relevant'); continue; }
    if (strategy !== STRATEGY.AT_ONCE || !judged.has(String(answer.id))) continue;
    if (!hasCode) { push(whole, 'no code'); continue; }
    if (wholeMark === UNIT_ROLES.REST) continue;
    const notRelevant = codes.segmentsOf(answer.id).filter((s) => relevanceOf(judgements, partUnit(s))?.role === UNIT_ROLES.NOT_RELEVANT);
    const rest = uncoveredSentences(answer, codes).filter((r) => !notRelevant.some((s) => s.from <= r.start && r.end <= s.to));
    if (rest.length && sentenceRanges(answer.text).length > 1) push(whole, 'rest', { sentences: rest });
  }
  return [...items.filter((i) => !i.later), ...items.filter((i) => i.later)];
}

// Progress on the step, in counts (walk change 5): meaning units, how many
// hold a condensed meaning unit, how many are left empty, relevant units
// not coded yet, and not relevant by reason.
// A whole answer that was only read is no meaning unit yet: nobody has
// marked, condensed or coded it (plan 5 week 2, users and method experts).
export function unitCounts({ answers, codes, judgements }) {
  const counts = { units: 0, condensed: 0, empty: 0, relevantUncoded: 0, notRelevant: { [REASONS.NON_ANSWER]: 0, [REASONS.OFF_TOPIC]: 0, [REASONS.OUTSIDE]: 0 }, restNotRelevant: 0 };
  for (const answer of answers) {
    const whole = wholeUnit(answer.id);
    const mark = relevanceOf(judgements, whole);
    if (mark?.role === UNIT_ROLES.NOT_RELEVANT) { counts.notRelevant[mark.value] = (counts.notRelevant[mark.value] ?? 0) + 1; continue; }
    if (mark?.role === UNIT_ROLES.REST) counts.restNotRelevant += 1;
    for (const { unit, codes: own } of meaningUnitsOf(answer, codes, judgements)) {
      const unitMark = relevanceOf(judgements, unit);
      if (unit.segment && unitMark?.role === UNIT_ROLES.NOT_RELEVANT) { counts.notRelevant[unitMark.value] = (counts.notRelevant[unitMark.value] ?? 0) + 1; continue; }
      const text = condensedOf(judgements, unit);
      if (!unit.segment && !own.length && !text && !unitMark) continue;
      counts.units += 1;
      // Plan 4, week 3 (teachers): a condensation that only repeats the
      // unit's code is not condensing (Graneheim and Lundman 2004).
      const repeatsCode = text && own.some((c) => c.trim().toLowerCase() === text.trim().toLowerCase());
      if (text && !repeatsCode) counts.condensed += 1; else counts.empty += 1;
      if (unitMark?.role === UNIT_ROLES.RELEVANT && !own.length) counts.relevantUncoded += 1;
    }
  }
  return counts;
}

// Backlog 12.8: the coding step's Read choice (project.codingPattern) that
// leads back to the answers with a meaning unit left as it was written.
export const UNCONDENSED = 'uncondensed';

export function uncondensedIds({ answers, codes, judgements }) {
  return answers.filter((answer) => unitCounts({ answers: [answer], codes, judgements }).empty > 0).map(({ id }) => id);
}
