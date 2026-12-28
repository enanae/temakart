// The frame every flagged answer is shown in, one at a time (design round
// 30): the decisions and their keys, the box beside the answer, what is
// shown once decided, and the skipped list. Split from flaggedTab.js on
// code-health day (plan 2, Lane B); patternCheckView.js uses it too.
import { kbd } from '../keys.js';
import { esc } from '../dom.js';
import { keepTyped, usesTyped } from '../typedFields.js';
import { plural } from '../plural.js';
import { markedHtml } from './parts.js';

export const FLAG_KINDS = Object.freeze({ SUGGESTIONS: 'suggestions', NEGATIVE: 'negative', OUTLIERS: 'outliers' });


export const searchAsked = (ws) => ws.closeFor?.tab === ws.tab && ws.closeFor?.tool === ws.routeNav.step?.tool;
export const sampleMode = (ws) => ws.routeNav.step?.label === 'Pattern confirmation' && !searchAsked(ws);

// Skipped answers go to the end of their list, for this visit only.
export function skippedSet(ws, kind, code) {
  ws.flagSkipped ??= new Map();
  const key = `${kind}\n${code ?? ''}`;
  if (!ws.flagSkipped.has(key)) ws.flagSkipped.set(key, new Set());
  return ws.flagSkipped.get(key);
}

export function skippedLast(list, skipped, indexOf) {
  return [...list.filter((x) => !skipped.has(indexOf(x))), ...list.filter((x) => skipped.has(indexOf(x)))];
}

// Ane, 8 Dec: where the reason is hidden until you decide, the answer you
// just decided stays, and what was hidden opens in the dashed box beside
// it, where it said it would show (design guidelines 2: show what just
// happened where you are looking). You move on with Next answer (J), so
// you can think about it first. ws.flagShown: { key, html, note }.
export function shownKey(ws, open, listKey) { return `${ws.tab}\n${open}\n${listKey ?? ''}`; }

// Ane, 8 Dec (stillness sweep): after Fits / Doesn't fit the line above
// the answer went away, the answer jumped up and the buttons moved. Now
// the decided view keeps the same frame as the view before it: the same
// line above (lead), the same answer box, the why field where it was, and
// Next answer in the row the decision was pressed in, with the note field
// beside it when one is asked for, and the same line below (after).
export function shownHtml(ws, key) {
  const shown = ws.flagShown;
  if (!shown || shown.key !== key) return null;
  const next = `<button class="btn small go" ${usesTyped('flagWhy')} id="flagNext" data-focus="flagNext" aria-keyshortcuts="J">Next answer <kbd class="keyHint" aria-hidden="true">J</kbd></button>`;
  const note = shown.note && !shown.whyAbove
    ? `<label class="whyNote inline"><span class="small">Why (optional, kept in the audit trail)</span><input class="field" id="flagWhy" data-focus="flagWhy" ${keepTyped(shown.about)} autocomplete="off"></label>`
    : '';
  // The decision row stays: the pressed decision shows as pressed, the
  // others are off until Next answer.
  const decided = (shown.decisions ?? []).map(([label, id, key]) => `<button class="btn small ${id === 'flagSkip' ? '' : 'decide'}${id === shown.chosen ? ' on' : ''}" disabled aria-pressed="${id === shown.chosen}">${esc(label)} ${kbd(key)}</button>`).join('');
  return `${shown.lead ?? ''}${shown.html}
    ${shown.whyAbove ? whyField(shown.about) : ''}
    <div class="yesNo">${decided}${next}${note}</div>
    ${shown.after ?? ''}`;
}

// The box beside the answer, opened: heading and one line, solid edge.
export function revealedSide(heading, line) {
  return `<div class="flagSide revealedSide" role="status"><h3 class="small">${heading}</h3>${line ? `<p>${line}</p>` : ''}</div>`;
}

// about: the answer decided on, and what it is held against.
export function whyField(about) {
  return `<label class="whyNote"><span class="small">Why (optional, kept in the audit trail)</span>
    <input class="field" id="flagWhy" data-focus="flagWhy" ${keepTyped(about)} autocomplete="off"></label>`;
}

export function shared(ws, i, j) {
  const words = ws.sharedWords.between(i, j);
  return words.length ? ` · words in common: ${words.map((w) => `<span class="shared">${esc(w)}</span>`).join(', ')}` : '';
}

// "3 students wrote this" when answers with the same words are one decision.
export function sameNote(ws, item) {
  if (item.same.length < 2) return ws.answerSourceHtml(item.index);
  const students = new Set(item.same.map((i) => ws.answer(i).personId)).size;
  return students > 1 ? `${students} students wrote this` : `${item.same.length} answers say this`;
}

export function side(heading, ws, index, code, note) {
  return `<div class="flagSide">
    <h3 class="small">${heading}</h3>
    <p tabindex="-1" data-focus="flagAnswer">${markedHtml(ws, ws.answer(index), code)}</p>
    <small class="small">${note}</small>
  </div>`;
}

// keys: [[label, id, key]], the two decisions and Skip.
export function decisionsHtml(keys) {
  return `<div class="yesNo">${keys.map(([label, id, key]) => `<button class="btn small ${id === 'flagSkip' ? '' : id === 'flagNext' ? 'go' : 'decide'}" id="${id}" data-focus="${id}" aria-keyshortcuts="${key}"${id === 'flagSkip' ? '' : ` ${usesTyped('flagWhy')}`}>${esc(label)} ${kbd(key)}</button>`).join('')}</div>`;
}

// Which decision a reason belongs to: the answer, and what it is held against.
export const decisionOn = (ws, index, against) => `${ws.answers[index].id}|${against ?? ''}`;

export const PATTERN_DECISIONS = (name) => [[`Fits “${name}”`, 'patternFits', 'Y'], ['Doesn’t fit', 'patternNot', 'N'], ['Skip', 'flagSkip', 'J']];
// Design round "Short answers and non-answers" (9 Dec): an answer that
// says nothing about the question is set aside where the computer shows
// it, with key 0 (survey codebooks number "no answer" 0 or 99).
export const NON_ANSWER = ['Non-answer', 'nonAnswer', '0'];
export const SUGGESTION_DECISIONS = [['Apply the code', 'addCode', 'Y'], ['Not this', 'notThis', 'N'], NON_ANSWER, ['Skip', 'flagSkip', 'J']];
export const NEGATIVE_DECISIONS = (code) => [['Fits the code', 'keepCode', 'Y'], ['Negative case', 'negativeCase', 'X'], [`Remove “${code}”`, 'removeCode', 'Backspace'], NON_ANSWER, ['Skip', 'flagSkip', 'J']];
export const OUTLIER_DECISIONS = (ws) => [[`Open in ${ws.routeNav.nameOf(['readCode'], 'the coding step')}`, 'outlierOpen', 'Enter'], ['Mark as read', 'outlierRead', 'N'], NON_ANSWER, ['Skip', 'flagSkip', 'J']];

// Below the decisions, so nothing above the answer moves: how many are
// left, and how many non-answers every list now leaves out.
export function left(n, ws) {
  const more = n > 1 ? `${plural(n - 1, 'more answer')} after this one` : '';
  const set = ws.nonAnswerIndexes().size;
  const out = set ? `${plural(set, 'non-answer')} left out` : '';
  const line = [more, out].filter(Boolean).join(' · ');
  return line ? `<p class="small">${line}.</p>` : '';
}
