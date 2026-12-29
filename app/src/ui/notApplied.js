// Codes typed and never applied, on answers the person has left. Back keeps
// the word on its answer without a question (readCode/typedCode.js), so a word
// left there was forgotten where the answer was not opened again. One line
// says so, in the list of steps under the coding step and on the Overview
// under Continue at, however many there are (28 Dec 2026: 11 of 19 simulated
// users chose this place). Pressing it opens the answer, with the word in the
// field; Remove drops it, and can be undone.
import { $, $$, esc } from './dom.js';
import { TYPED } from '../core/typedText.js';
import { notAppliedOn } from './coding/readCode/typedCode.js';

const LONGEST = 40; // characters of the word that are shown
const short = (words) => (words.length > LONGEST ? `${words.slice(0, LONGEST).trimEnd()}…` : words);

// [{ kind, id, entry, words }], the first one typed first. An open answer
// shows its own words in the field.
export function notApplied(ws) {
  if (!ws.answers || !ws.typed) return [];
  const open = ws.tab === 'code' ? String(ws.answer(ws.current).id) : null;
  const waiting = (kind, wordsOf) => ws.typed.entries(kind)
    .filter(([id]) => id !== open && ws.indexById.has(id))
    .map(([id, entry]) => ({ kind, id, entry, words: wordsOf(id, entry) }))
    .filter(({ words }) => words);
  return [...waiting(TYPED.CODES, (id) => notAppliedOn(ws, id)), ...waiting(TYPED.UNITS, (id, { text }) => text.trim())];
}

function lineWords(ws, waiting) {
  if (waiting.length > 1) return ws.project.words(`${waiting.length} codes typed and not applied`);
  const [{ id, words }] = waiting;
  return `Not applied yet: “${short(words)}”, ${ws.studentName(ws.indexById.get(id)).toLowerCase()}`;
}

// where: 'steps' or 'overview', for the cursor after a press.
export function notAppliedHtml(ws, where) {
  const waiting = notApplied(ws);
  if (waiting.length) {
    return `<div class="notApplied"><button type="button" class="btn small go" data-not-applied="open" data-focus="notApplied-${where}">${esc(lineWords(ws, waiting))}</button><button type="button" class="btn small away" data-not-applied="drop" data-focus="notAppliedDrop-${where}">${waiting.length > 1 ? 'Remove all' : 'Remove'}</button></div>`;
  }
  if (!ws.typedRemoved) return '';
  return `<div class="notApplied"><span class="small">Removed</span><button type="button" class="btn small back" data-not-applied="undo" data-focus="notApplied-${where}">Undo</button></div>`;
}

function openFirst(ws) {
  const i = ws.indexById.get(notApplied(ws)[0].id);
  if (ws.tab !== 'code') ws.openStepWithTab('code');
  ws.focusNext('codeField');
  ws.go(i);
}

function drop(ws) {
  ws.typedRemoved = notApplied(ws);
  for (const { kind, id } of ws.typedRemoved) ws.typed.forget(kind, id);
}

function putBack(ws) {
  for (const { kind, id, entry } of ws.typedRemoved) ws.typed.keep(kind, id, entry.text, entry);
  ws.typedRemoved = null;
}

// redraw(): draws the line again where it stands.
export function wireNotApplied(root, ws, redraw) {
  const acts = {
    open: () => openFirst(ws),
    drop: () => { drop(ws); redraw(); },
    undo: () => { putBack(ws); redraw(); },
  };
  for (const button of $$('[data-not-applied]', root)) button.onclick = () => acts[button.dataset.notApplied]();
}

// The line under the coding step in the list of steps.
export function markNotApplied(container, ws) {
  for (const old of $$('.route .notApplied', container)) old.remove();
  if (ws.tab === 'home') return; // it stands under Continue at there
  const at = ws.stepIndexWithTab('code');
  const row = $(`.route [data-step="${at}"]`, container)?.parentElement;
  if (!row) return;
  row.insertAdjacentHTML('beforeend', notAppliedHtml(ws, 'steps'));
  wireNotApplied(row, ws, () => {
    markNotApplied(container, ws);
    $('.route .notApplied button', container)?.focus({ preventScroll: true });
  });
}
