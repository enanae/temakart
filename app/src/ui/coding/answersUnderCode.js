// Design round of 27 Dec 2026, "Show when first codes are good enough": a
// person judges a code by reading its answers together (constant comparison,
// Glaser and Strauss 1967; external cognition, Zhang and Norman 1994). They
// were the last thing in the code's entry, behind a button, and stood in
// three lists: to see, to split and to choose an example from. Now there is
// one list, beside the definition, with what can be done to the answers
// ticked in it. Nothing here says whether a code is good: that is for the
// person to judge.
import { $, $$, esc } from '../dom.js';
import { plural } from '../plural.js';
import { quoteSourceHtml } from '../quoteSource.js';
import { attachCodeSuggest } from '../codeSuggest.js';
import { exampleName } from '../../core/methods.js';
import { sameName } from '../../core/names.js';
import { rulesFor } from '../../core/kindRules.js';
import { isFull, readsPart, stepProgress } from '../stepProgress.js';
import { answerLine } from './codebookTab.js';

const SHOWN = 20; // answers drawn at once: a code of a large project can have hundreds
const COMPARABLE = 2; // one answer has no other to be compared with

// The reliability sample is coded blind, so earlier answers stay hidden.
export const showsAnswersUnder = (ws) => !ws.sampleBlind && ws.project.codes.byAnswer.size > 0;

// The entry opened from a coding step, not on a step of its own.
export const openedWhileCoding = (ws) => Boolean(ws.routeNav?.step) && ws.routeNav.step.home?.tab !== 'codebook';

export const codesToCompare = (ws) => ws.project.codes.names().filter((code) => ws.project.codes.answersWith(code).length >= COMPARABLE);

// Design round of 27 Dec 2026: whether first codes are good enough shows in
// the answers under each of them, not in how many answers are coded. Methods
// that keep a codebook go to that step next, where the same answers stand
// beside each definition; the others go on to grouping, so they get the way
// there where the last answer was coded.
export function compareHere(ws) {
  if (ws.keepsCodebook() || ws.sampleBlind || readsPart(ws.project) || !codesToCompare(ws).length) return false;
  return isFull(stepProgress(ws, ws.routeNav.step));
}
export const compareButton = (ws) => `<button class="btn go" id="compareCodes" data-focus="compareCodes"${ws.project.comparedCodes ? ' data-seen' : ''}>${ws.project.words('Compare answers by code')}</button>`;

// What the first press of the next step says while nobody has read the
// answers by code: that every answer is coded was read as "done" (second
// comparison, 27 Dec 2026). It is said once, and never blocks.
export function notCompared(ws) {
  if (ws.project.comparedCodes || !compareHere(ws)) return null;
  return {
    words: 'You have not opened the answers code by code yet.',
    says: 'Reading them together lets you see if a code mixes several ideas, or is the same as another code.',
    go: 'Go on, come back later',
    fix: { label: 'Compare answers by code', tool: ws.routeNav.step.tool, press: 'compareCodes' },
  };
}

// Most used first, as when the entry opened: moving answers changes the
// counts, and rows that changed places would make Next code skip some.
export function inKeptOrder(ws, counts) {
  if (!openedWhileCoding(ws)) return counts;
  const names = counts.map(({ code }) => code);
  const kept = (ws.codeOrder ?? []).filter((code) => names.includes(code));
  ws.codeOrder = [...kept, ...names.filter((code) => !kept.includes(code))];
  return [...counts].sort((a, b) => ws.codeOrder.indexOf(a.code) - ws.codeOrder.indexOf(b.code));
}

// The answers ticked under the open code; another code starts with none.
function ticksFor(ws, code) {
  if (ws.answerTicks?.code !== code) ws.answerTicks = { code, ids: new Set(), moving: false, all: false, order: null, asked: 0, movedTo: [] };
  return ws.answerTicks;
}

// Splitting a code takes several moves: the codes answers went to stay as
// buttons, and an order asked for stays (walk of 28 Dec 2026: of 113 answers
// 0 to 3 were moved, one group at a time in the file's order).
const MOVED_TO_KEPT = 3;
export function afterMove(ticks, moved, to) {
  const movedTo = [to, ...ticks.movedTo.filter(({ name }) => !sameName(name, to.name))].slice(0, MOVED_TO_KEPT);
  // Answers that keep this code too have been dealt with: they go last.
  const order = ticks.order && [...ticks.order.filter((id) => !moved.includes(id)), ...moved];
  return { ...ticks, ids: new Set(), moving: false, movedTo, order };
}

// Answers coded from a suggestion and never opened come first: the person
// has not judged them in full yet. Unless the person asked for the answers
// similar to those ticked.
function inReadingOrder(ws, code, order) {
  const ids = ws.answersWithCode(code);
  if (order) return [...order.filter((id) => ids.includes(id)), ...ids.filter((id) => !order.includes(id))];
  const unseen = (id) => ws.project.suggested.unseen(id, code);
  return [...ids.filter(unseen), ...ids.filter((id) => !unseen(id))];
}

function rowHtml(ws, code, id, k, ticked) {
  const line = answerLine(ws, id, code);
  if (!line) return '';
  const { example } = ws.project.codeCards.of(code);
  const others = ws.project.codes.codesOf(id).filter((other) => !sameName(other, code));
  const notes = [];
  if (others.length) notes.push(`also coded “${others.join('”, “')}”`);
  if (example === id) notes.push(exampleName(ws.project.method));
  if (ws.project.suggested.unseen(id, code)) notes.push('applied from a suggestion, not opened since');
  return `<label class="pickAnswer"><input type="checkbox" value="${esc(id)}" data-focus="under-${k}"${ticked ? ' checked' : ''}><span><span class="t" data-own>${line.html}</span> <small>${quoteSourceHtml(line.who, `data-open-under="${esc(id)}" data-focus="openUnder-${k}"`)}${notes.length ? `<span class="underNotes">${notes.map(esc).join(' · ')}</span>` : ''}</small></span></label>`;
}

// What to look for in every code, said once over all of them: readers who
// were only shown the answers read past a name that fits almost anything
// (first comparison, 27 Dec 2026), but the same question over each code was
// taken as a verdict on that one, sound codes too (walk of 28 Dec 2026).
export function whatToLookFor(ws) {
  if (!showsAnswersUnder(ws) || !codesToCompare(ws).length) return '';
  return ws.project.words('<p class="small" id="whatToLookFor">Do the answers under each code belong together? A name that would fit almost any answer often covers several ideas, and two codes can hold the same idea.</p>');
}

// Where the buttons for ticked answers come: how to split, not whether to.
const lookFor = (ws, answers) => (answers < COMPARABLE ? '' : ws.project.words('To split this code, tick the answers that share an idea of their own.'));

const SIMILAR_FIRST = '<span>The answers most similar to those you ticked come first. Tick the ones that share the idea.</span> <button type="button" class="btn small" id="originalOrder" data-focus="originalOrder">Original order</button>';

// Where one code is chosen per answer, a second one beside it would break the rule.
const canKeepBoth = (ws) => !rulesFor(ws.project).exclusive;

const movedToButton = ({ name, keep }, k, ready) => `<button type="button" class="btn small movedTo" data-moved-to="${k}" data-focus="movedTo-${k}" title="${esc(name)}"${ready ? '' : ' disabled'}>${keep ? 'Add' : 'Move to'} “${esc(name)}”</button>`;

const similarButton = (ws, count, ticks) => `<button type="button" class="btn small" data-under="similar" data-focus="under-similar" ${count && ws.similarOrderReady(ticks.code) ? '' : 'disabled'}>Show similar answers first</button><span id="similarWait">${similarWait(ws, count, ticks.code)}</span>`;

// Greyed without a word it was not understood by anyone (walk of 28 Dec
// 2026). The line brings the meter in the top bar, which says how long.
const similarWait = (ws, count, code) => (count && !ws.similarOrderReady(code) ? ws.meaningStatus?.slot() ?? '' : '');

function actionsHtml(ws, count, answers, ticks) {
  const action = (id, label, ready, style = '') => `<button type="button" class="btn small${style}" data-under="${id}" data-focus="under-${id}"${ready ? '' : ' disabled'}>${label}</button>`;
  return ws.project.words`<div class="underTop${ticks.movedTo.length > 1 ? ' moreMoves' : ''}"><div class="small" id="lookFor"${count ? ' hidden' : ''}>${ticks.order ? SIMILAR_FIRST : lookFor(ws, answers)}</div>
    <div class="nav" id="underActs" role="group" aria-label="The ticked answers"${count ? '' : ' hidden'}>
    <span class="small" id="tickedCount">${tickedWords(count)}</span>
    ${action('move', 'Move to another code', count > 0)}
    ${similarButton(ws, count, ticks)}
    ${action('remove', 'Remove code from answer', count > 0, ' away')}
    ${ticks.movedTo.map((to, k) => movedToButton(to, k, count > 0)).join('')}</div></div>`;
}

const tickedWords = (count) => `${count} ticked`;
const moveWords = (count, keep = false) => (keep ? `Add to ${plural(count, 'answer')}` : `Move ${plural(count, 'answer')}`);

function moveForm(ws, code, count) {
  return `<form class="bookForm" id="moveForm">
    <label class="small label" for="moveTo">Move to</label>
    <input class="field" id="moveTo" data-focus="moveTo" placeholder="${ws.project.words('A new code, or one you have')}" autocomplete="off" aria-describedby="moveError">
    <p class="formError" id="moveError" role="alert"></p>
    ${canKeepBoth(ws) ? `<label class="toggle small"><input type="checkbox" id="moveKeep" data-focus="moveKeep"> Also keep “${esc(code)}”, for answers with more than one idea</label>` : ''}
    <div class="nav"><button class="btn small make" type="submit" id="moveGo" data-focus="moveGo"${count ? '' : ' disabled'}>${moveWords(count)}</button><button class="btn small" type="button" id="moveCancel">Cancel</button></div>
  </form>`;
}

// Answers, and how many students they come from where that is fewer: the list
// of codes counts students.
function answerCountWords(ws, ids) {
  const students = new Set(ids.map((id) => ws.studentOf(id))).size;
  return `${plural(ids.length, 'answer')}${students < ids.length ? ` from ${plural(students, 'student')}` : ''}`;
}

export function answersUnderHtml(ws, code) {
  const ticks = ticksFor(ws, code);
  ticks.movedTo = ticks.movedTo.filter(({ name }) => ws.project.findCode(name) && !sameName(name, code)); // renamed or merged since
  const ids = inReadingOrder(ws, code, ticks.order);
  ticks.ids = new Set(ids.filter((id) => ticks.ids.has(id)));
  const shown = ticks.all ? ids : ids.slice(0, SHOWN);
  const more = ids.length > SHOWN ? `<button class="btn small show" id="underAll" data-focus="underAll" aria-expanded="${ticks.all}">${ticks.all ? 'Show fewer' : `Show all ${ids.length}`}</button>` : '';
  const next = openedWhileCoding(ws) ? ws.project.words('<div class="nextCode"><span class="small" id="codePlace"></span><button class="btn small go" id="nextCode" data-focus="nextCode">Next code</button></div>') : '';
  return `<section class="underCode pane" aria-labelledby="underTitle">
    <div class="underHead"><div class="underName"><h2 id="underTitle" tabindex="-1" data-focus="underTitle" data-own>${esc(code)}</h2><span class="small">${ticks.order ? `${plural(ids.length, 'answer')}, most similar first` : answerCountWords(ws, ids)}</span></div>${next}</div>
    ${ids.length ? actionsHtml(ws, ticks.ids.size, ids.length, ticks) : ws.project.words('<p class="small">No answer has this code yet.</p>')}
    ${ticks.moving ? moveForm(ws, code, ticks.ids.size) : ''}
    <div class="underAnswers" data-least-room="240" data-list-key="${esc(code)}${ticks.order ? `|similar ${ticks.asked}` : ''}">${shown.map((id, k) => rowHtml(ws, code, id, k, ticks.ids.has(id))).join('')}${more}</div>
  </section>`;
}

// Where the open code is in the list, and the row after it. Codes on one answer
// are not passed over: two of them can be the same idea, and an end before the
// list's own end was read as "all checked" (first comparison, 27 Dec 2026).
function placeInList(body) {
  const rows = $$('[data-book]', body);
  const at = rows.findIndex((row) => row.classList.contains('on'));
  return { words: `${at + 1} of ${rows.length}`, next: rows[at + 1] ?? null };
}

// The open code's row stays in view in the list; once the lists have their
// height (bench.js, on the next frame).
const showRow = (body) => bringIntoList(() => $('.bookRow.on', body));

function bringIntoList(find) {
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const row = find();
    const list = row?.closest('.boundList');
    if (!list) return;
    const [r, l] = [row.getBoundingClientRect(), list.getBoundingClientRect()];
    if (r.top < l.top || r.bottom > l.bottom - r.height) list.scrollTop += r.top - l.top - (l.height - r.height) / 2;
  }));
}

function wireNextCode(body, ws) {
  const button = $('#nextCode', body);
  if (!button) return;
  const { words, next } = placeInList(body);
  $('#codePlace', body).textContent = words;
  button.disabled = !next;
  button.onclick = () => ws.chooseBookCode(next.dataset.book, 'nextCode');
}

function wireMoveForm(body, ws, code, ticks) {
  const form = $('#moveForm', body);
  if (!form) return;
  const field = $('#moveTo', body);
  const error = $('#moveError', body);
  bringIntoList(() => $('.underAnswers input:checked', body)?.closest('.pickAnswer')); // the form took room above it
  attachCodeSuggest(field, () => ws.project.codeNames().filter((name) => name !== code));
  const keep = $('#moveKeep', body);
  if (keep) keep.onchange = () => { $('#moveGo', body).textContent = moveWords(ticks.ids.size, keep.checked); };
  field.oninput = () => { error.textContent = ''; };
  form.onsubmit = (event) => {
    event.preventDefault();
    error.textContent = ws.moveAnswers(code, [...ticks.ids], field.value, { keep: Boolean($('#moveKeep', body)?.checked) }) ?? '';
  };
  $('#moveCancel', body).onclick = () => { ticks.moving = false; ws.focusNext('under-move'); ws.render(); };
}

export function wireAnswersUnder(body, ws, code) {
  if (!$('#underTitle', body)) return;
  if (openedWhileCoding(ws)) ws.project.comparedCodes = true;
  const ticks = ticksFor(ws, code);
  const action = (id) => $(`[data-under="${id}"]`, body);
  const followTicks = () => {
    const count = ticks.ids.size;
    $('#lookFor', body).hidden = count > 0;
    $('#underActs', body).hidden = count === 0;
    action('move').disabled = action('remove').disabled = count === 0;
    const example = $('#useTicked', body);
    if (example) example.disabled = count !== 1;
    action('similar').disabled = count === 0 || !ws.similarOrderReady(code);
    $('#similarWait', body).innerHTML = similarWait(ws, count, code);
    $('#tickedCount', body).textContent = tickedWords(count);
    for (const button of $$('[data-moved-to]', body)) button.disabled = count === 0;
    const go = $('#moveGo', body);
    if (go) { go.textContent = moveWords(count, $('#moveKeep', body)?.checked); go.disabled = count === 0; }
  };
  for (const box of $$('.underAnswers input', body)) box.onchange = () => {
    if (box.checked) ticks.ids.add(box.value); else ticks.ids.delete(box.value);
    followTicks();
  };
  const actions = {
    move: () => { ticks.moving = true; ws.focusNext('moveTo'); ws.render(); },
    remove: () => ws.removeFromAnswers(code, [...ticks.ids]),
    similar: () => { ticks.order = ws.similarOrder(code, [...ticks.ids]); ticks.asked += 1; ws.focusNext('under-similar'); ws.render(); },
  };
  for (const [id, act] of Object.entries(actions)) { const button = action(id); if (button) button.onclick = act; }
  for (const button of $$('[data-open-under]', body)) button.onclick = () => ws.go(ws.indexById.get(button.dataset.openUnder));
  const example = $('#useTicked', body);
  if (example) example.onclick = () => { const [id] = ticks.ids; ticks.ids.clear(); ws.chooseExample(code, id, 'useTicked'); };
  for (const button of $$('[data-moved-to]', body)) button.onclick = () => {
    const { name, keep } = ticks.movedTo[Number(button.dataset.movedTo)];
    ws.moveAnswers(code, [...ticks.ids], name, { keep });
  };
  $('#originalOrder', body)?.addEventListener('click', () => { ticks.order = null; ws.focusNext('underTitle'); ws.render(); });
  $('#underAll', body)?.addEventListener('click', () => { ticks.all = !ticks.all; ws.focusNext('underAll'); ws.render(); });
  wireMoveForm(body, ws, code, ticks);
  wireNextCode(body, ws);
  if (ws.keepListPlace) ws.keepListPlace = false; else showRow(body);
}
