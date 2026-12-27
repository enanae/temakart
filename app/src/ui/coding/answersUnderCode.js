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
import { attachCodeSuggest } from '../codeSuggest.js';
import { exampleName } from '../../core/methods.js';
import { sameName } from '../../core/names.js';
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
  if (ws.answerTicks?.code !== code) ws.answerTicks = { code, ids: new Set(), moving: false, all: false };
  return ws.answerTicks;
}

// Answers coded from a suggestion and never opened come first: the person
// has not judged them in full yet.
function inReadingOrder(ws, code) {
  const ids = ws.project.codes.answersWith(code);
  const unseen = (id) => ws.project.suggested.unseen(id, code);
  return [...ids.filter(unseen), ...ids.filter((id) => !unseen(id))];
}

// Which question it answers: what is good and what is bad about something can
// end up under one name.
function questionOf(ws, i) {
  const several = new Set(ws.answers.map(({ question }) => question)).size > 1;
  return several ? ws.corpus.questionShort(ws.answer(i).question) : '';
}

function rowHtml(ws, code, id, k, ticked) {
  const line = answerLine(ws, id, code);
  if (!line) return '';
  const { example } = ws.project.codeCards.of(code);
  const others = ws.project.codes.codesOf(id).filter((other) => !sameName(other, code));
  const notes = [line.who, questionOf(ws, line.i)];
  if (others.length) notes.push(`also coded “${others.join('”, “')}”`);
  if (example === id) notes.push(exampleName(ws.project.method));
  if (ws.project.suggested.unseen(id, code)) notes.push('applied from a suggestion, not opened since');
  return `<label class="pickAnswer"><input type="checkbox" value="${esc(id)}" data-focus="under-${k}"${ticked ? ' checked' : ''}><span><span class="t">${line.html}</span> <small>${esc(notes.filter(Boolean).join(' · '))}</small></span></label>`;
}

// What to look for, where the buttons for ticked answers come: readers who
// were only shown the answers read past a name that fits almost anything
// (first comparison, 27 Dec 2026).
const lookFor = (ws, answers) => ws.project.words(answers === 1
  ? 'On one answer so far, which is not a mistake. If another code holds the same idea, merge the two.'
  : 'Do these answers belong under one code? Tick those that say something else, to move them to another code or a new one. If the name would fit almost any answer, change it to what these share.');

function actionsHtml(ws, count, answers) {
  const action = (id, label, ready, style = '') => `<button type="button" class="btn small${style}" data-under="${id}" data-focus="under-${id}"${ready ? '' : ' disabled'}>${label}</button>`;
  return ws.project.words`<div class="underTop"><p class="small" id="lookFor"${count ? ' hidden' : ''}>${lookFor(ws, answers)}</p>
    <div class="nav" id="underActs" role="group" aria-label="The ticked answers"${count ? '' : ' hidden'}>
    ${action('move', 'Move to another code', count > 0)}
    ${action('remove', 'Remove from answer', count > 0, ' away')}
    ${action('example', `Use as the ${exampleName(ws.project.method)}`, count === 1)}
    ${action('open', 'Open the answer', count === 1, ' go')}</div></div>`;
}

const moveWords = (count) => `Move ${plural(count, 'answer')}`;

function moveForm(ws, count) {
  return `<form class="bookForm" id="moveForm">
    <label class="small label" for="moveTo">Move to</label>
    <input class="field" id="moveTo" data-focus="moveTo" placeholder="${ws.project.words('A new code, or one you have')}" autocomplete="off" aria-describedby="moveError">
    <p class="formError" id="moveError" role="alert"></p>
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
  const ids = inReadingOrder(ws, code);
  ticks.ids = new Set(ids.filter((id) => ticks.ids.has(id)));
  const shown = ticks.all ? ids : ids.slice(0, SHOWN);
  const more = ids.length > SHOWN ? `<button class="btn small show" id="underAll" data-focus="underAll" aria-expanded="${ticks.all}">${ticks.all ? 'Show fewer' : `Show all ${ids.length}`}</button>` : '';
  const next = openedWhileCoding(ws) ? ws.project.words('<div class="nextCode"><span class="small" id="codePlace"></span><button class="btn small go" id="nextCode" data-focus="nextCode">Next code</button></div>') : '';
  return `<section class="underCode pane" aria-labelledby="underTitle">
    <div class="underHead"><div class="underName"><h2 id="underTitle" tabindex="-1" data-focus="underTitle" data-own>${esc(code)}</h2><span class="small">${answerCountWords(ws, ids)}</span></div>${next}</div>
    ${ids.length ? actionsHtml(ws, ticks.ids.size, ids.length) : ws.project.words('<p class="small">No answer has this code yet.</p>')}
    ${ticks.moving ? moveForm(ws, ticks.ids.size) : ''}
    <div class="underAnswers" data-least-room="240" data-list-key="${esc(code)}">${shown.map((id, k) => rowHtml(ws, code, id, k, ticks.ids.has(id))).join('')}${more}</div>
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
  field.oninput = () => { error.textContent = ''; };
  form.onsubmit = (event) => {
    event.preventDefault();
    error.textContent = ws.moveAnswers(code, [...ticks.ids], field.value) ?? '';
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
    action('example').disabled = action('open').disabled = count !== 1;
    const go = $('#moveGo', body);
    if (go) { go.textContent = moveWords(count); go.disabled = count === 0; }
  };
  for (const box of $$('.underAnswers input', body)) box.onchange = () => {
    if (box.checked) ticks.ids.add(box.value); else ticks.ids.delete(box.value);
    followTicks();
  };
  const only = () => [...ticks.ids][0];
  const actions = {
    move: () => { ticks.moving = true; ws.focusNext('moveTo'); ws.render(); },
    remove: () => ws.removeFromAnswers(code, [...ticks.ids]),
    example: () => { const id = only(); ticks.ids.clear(); ws.chooseExample(code, id, 'underTitle'); },
    open: () => ws.go(ws.indexById.get(only())),
  };
  for (const [id, act] of Object.entries(actions)) { const button = action(id); if (button) button.onclick = act; }
  $('#underAll', body)?.addEventListener('click', () => { ticks.all = !ticks.all; ws.focusNext('underAll'); ws.render(); });
  wireMoveForm(body, ws, code, ticks);
  wireNextCode(body, ws);
  showRow(body);
}
