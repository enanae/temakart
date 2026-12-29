// Backlog 18.1 (28 Dec 2026): when a large code is split, nothing said how far
// one had come. A list by similarity cannot say it: among made-up answers, the
// last ones sharing an idea stood at the far end of 113, and a run of answers
// without it was no sign that there were none left. So the end is not found by
// the computer. It is that every answer has been gone through once with all
// the new codes at hand (the framework method's second pass, Gale et al. 2013),
// which is needed before saying how many, and not for finding examples.
// This file draws how far that is, on the code's own page and on the coding
// step while it is done; the work is in core/project/splitting.js.
import { $, $$, esc } from '../dom.js';
import { plural } from '../plural.js';
import { CHANGE } from '../../core/changes.js';
import { sameName } from '../../core/names.js';
import { kbd, meaningOf } from '../keys.js';
import { codeTint } from '../highlight.js';
import { aboutWords, readingMinutes } from '../../core/timeToday.js';

const share = (n, of) => `${(100 * n) / of}%`;

// Three kinds of answer that must not be mistaken for one another: with a new
// code, gone through and without one, and not gone through yet.
function stripHtml({ all, goneWithNew, gone }) {
  return `<span class="splitStrip" aria-hidden="true"><span class="withNew" style="width:${share(goneWithNew.length, all.length)}"></span><span class="without" style="width:${share(gone.length - goneWithNew.length, all.length)}"></span></span>`;
}

// "About 35 minutes of reading."
function timeWords(ws, ids) {
  const about = aboutWords(readingMinutes(ids.map((id) => ws.answers[ws.indexById.get(id)]).filter(Boolean)));
  return about && `${about.replace(/^a/, 'A')} of reading.`;
}

const goButton = (words) => `<button type="button" class="btn small go" id="goThroughSplit" data-focus="goThroughSplit">${words}</button>`;

const notBegunHtml = (ws, { all }) => ws.project.words`${goButton(`Go through the ${all.length} answers`)}
    <p class="small">You need this before you say how many answers hold each idea, not for finding examples. ${timeWords(ws, all)}</p>`;

// Not "only the first code": that was read as if they held no other idea
// (blind sessions, 28 Dec 2026).
const goneWords = ({ goneWithNew, gone }) => `${goneWithNew.length} have a new code, ${gone.length - goneWithNew.length} have none`;

// A code made on the way was not there for the answers before it.
const madeLate = (ws, { into }) => ws.project.openChanges().filter(({ what, label }) => what === CHANGE.NEW && into.some((name) => sameName(name, label)));

const lateHtml = (ws, state) => madeLate(ws, state).map(({ id, label, ids }) => ws.project.words`<p class="small">${plural(ids.length, 'answer')} ${ids.length === 1 ? 'was' : 'were'} gone through before “${esc(label)}” was made.</p>
    <button type="button" class="btn small go" data-made-late="${esc(id)}" data-focus="madeLate-${esc(id)}">Look at ${ids.length === 1 ? 'it' : `these ${ids.length}`} again</button>`).join('');

function begunHtml(ws, state) {
  return ws.project.words`<p><b>${state.gone.length} of ${state.all.length} answers gone through:</b> ${goneWords(state)}.</p>${stripHtml(state)}
    <div class="nav">${goButton(`Go through the ${plural(state.left.length, 'answer')} left`)}<span class="small">${timeWords(ws, state.left)}</span></div>`;
}

function doneHtml(ws, code, state) {
  const both = state.withNew.filter((id) => ws.project.codes.hasCode(id, code)).length;
  const remove = both ? `<div class="nav"><button type="button" class="btn small away" id="removeSplitSource" data-focus="removeSplitSource">Remove “${esc(code)}” from the ${plural(both, 'answer')} with a new code</button></div>` : '';
  return ws.project.words`<p><b>All ${state.all.length} answers gone through:</b> ${goneWords(state)}.</p>${stripHtml(state)}${lateHtml(ws, state)}${remove}`;
}

function sourceHtml(ws, code, state, inView) {
  if (state.pass) return state.left.length ? begunHtml(ws, state) : doneHtml(ws, code, state);
  // The answers of a small code are all in the list below: reading that is going through them.
  return state.all.length > inView ? notBegunHtml(ws, state) : '';
}

// On the page of a code that was split off: its count is not final yet.
function madeHtml(ws, code, inView) {
  const open = ws.project.splits.thatMade(code).map(({ from }) => ({ from, ...ws.project.splitState(from) }))
    .filter(({ all, left }) => left.length && all.length > inView);
  return open.map(({ from, all, left }) => ws.project.words`<p class="small">Split from “${esc(from)}”. ${left.length} of its ${plural(all.length, 'answer')} are not gone through yet, so more of them may belong here.</p>`).join('');
}

// Beside the number of answers under a code: how many got a new code, so the
// work shows whether or not they keep this one.
export function withNewWords(ws, code) {
  const { withNew = [], pass = null } = ws.project.splitState(code) ?? {};
  if (pass) return ''; // said under it, with how far it is
  const kept = withNew.filter((id) => ws.project.codes.hasCode(id, code)).length;
  const moved = withNew.length - kept;
  return `${kept ? `, ${kept} with a new code` : ''}${moved ? `, ${moved} moved to a new code` : ''}`;
}

// inView: how many answers the list under the code shows at once.
export function splitHtml(ws, code, { inView }) {
  const state = ws.project.splitState(code);
  const html = `${state ? sourceHtml(ws, code, state, inView) : ''}${madeHtml(ws, code, inView)}`;
  return html && `<div class="splitState" id="splitState" tabindex="-1" data-focus="splitState">${html}</div>`;
}

export function wireSplit(body, ws, code) {
  $('#goThroughSplit', body)?.addEventListener('click', () => ws.goThroughSplit(code));
  for (const button of $$('[data-made-late]', body)) button.onclick = () => ws.lookAtMadeLate(button.dataset.madeLate);
  $('#removeSplitSource', body)?.addEventListener('click', () => ws.removeSplitSource(code));
}

function newCodeButton(ws, answerId, code, k) {
  const on = ws.project.codes.hasCode(answerId, code);
  return `<button type="button" class="code applyOne"${codeTint(ws.project.categories, code)} data-split-code="${esc(code)}" data-focus="splitCode-${k}" aria-pressed="${on}" title="${on ? `Remove “${esc(code)}”` : ws.project.words`Apply code “${esc(code)}”`}"><span aria-hidden="true">${on ? '✓' : '+'}</span> ${esc(code)}${k < 9 ? ` ${kbd(k + 1)}` : ''}</button>`;
}

// The bar on the coding step, on each answer of the split code.
export function splitBarHtml(ws, { label, listed }, answerId, { leave, form }) {
  const state = ws.project.splitState(label);
  if (!state || !listed.includes(answerId)) return '';
  return ws.project.words`<div class="changeBar splitBar" role="group" aria-labelledby="changeAsk">
    <div class="splitHead"><p class="small" id="changeAsk"><b>“${esc(label)}”: ${state.gone.length} of ${state.all.length} answers gone through</b></p>${leave}</div>${stripHtml(state)}${form}</div>`;
}

// The new codes to press on this answer. They stand under the field for a code
// in one's own words, as one choice in one place: over the moves and apart from
// the field, the nearest of them was pressed when none fitted (29 Dec 2026).
// Under it, one more code does not move Next answer either.
export function splitCodesHtml(ws, change, answerId) {
  const state = change && ws.project.splitState(change.label);
  if (!state || !change.listed.includes(answerId)) return '';
  return ws.project.words`<div class="changeActs splitCodes"><span class="small">Press those that fit:</span><span class="applyCodes" role="group" data-arrows aria-label="New codes">${state.into.map((code, k) => newCodeButton(ws, answerId, code, k)).join('')}</span></div>`;
}

export function wireSplitBar(body, ws, change) {
  for (const button of $$('[data-split-code]', body)) button.onclick = () => ws.pressSplitCode(change, button.dataset.splitCode, button.dataset.focus);
}

// 1 to 9 press the new codes in their order. Returns whether the key was one.
export function splitKey(event, body) {
  const key = meaningOf(event);
  const button = key?.meaning === 'choice' && $$('[data-split-code]', body)[key.n - 1];
  if (!button) return false;
  event.preventDefault();
  button.click();
  return true;
}
