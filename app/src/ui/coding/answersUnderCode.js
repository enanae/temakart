// Design round of 27 Dec 2026, "Show when first codes are good enough": a
// person judges a code by reading its answers together (constant comparison,
// Glaser and Strauss 1967; external cognition, Zhang and Norman 1994). They
// were the last thing in the code's entry, behind a button, and stood in
// three lists: to see, to split and to choose an example from. Now there is
// one list, beside the definition, with what can be done to the answers
// ticked in it. Nothing here says whether a code is good: that is for the
// person to judge.
import { kbd, keyHandler } from '../keys.js';
import { $, $$, esc } from '../dom.js';
import { keepTyped, usesTyped } from '../typedFields.js';
import { plural } from '../plural.js';
import { quoteSourceHtml } from '../quoteSource.js';
import { attachCodes } from './similarNames.js';
import { exampleName } from '../../core/methods.js';
import { sameName } from '../../core/names.js';
import { UNCODED } from '../../core/uncoded.js';
import { rulesFor } from '../../core/kindRules.js';
import { isFull, readsPart, stepProgress } from '../stepProgress.js';
import { answerLine } from './codebookTab.js';
import { embedSentences, haveSentences, orderBySentence, sentencesReady } from './similarSentences.js';
import { hasSentences } from './readCode/similar.js';
import { keepRowPlace, wireRows } from './pressSentences.js';
import { openedWords } from './codeOrder.js';
import { appliedWhere } from './appliedInList.js';
import { bringIntoList } from './intoList.js';
import { answersWithoutHtml, chooseWithout, readsWithout, wireAnswersWithout, withOrWithoutHtml } from './answersWithout.js';
import { splitHtml, withNewWords, wireSplit } from './splitPass.js';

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
  const inPart = readsPart(ws.project) && ws.project.codingPattern !== UNCODED; // no unread answer is left there either
  if (ws.keepsCodebook() || ws.sampleBlind || inPart || !codesToCompare(ws).length) return false;
  return isFull(stepProgress(ws, ws.routeNav.step));
}

// Until every code has been opened, this stays the main move: after a look at
// two or three codes the filled button sent people on to the next step (29 Dec
// 2026). It never blocks. How many are left stands under it, in the words of
// the list it opens: as the button's own name ("Open the 9 other codes") six
// of six simulated readers asked "other than what?".
const allOpened = (ws) => ws.project.codeNames().every((code) => ws.project.isCodeOpened(code));
export const compareButton = (ws) => `<button class="btn go" id="compareCodes" data-focus="compareCodes"${ws.project.comparedCodes && allOpened(ws) ? ' data-seen' : ''}>${ws.project.words('Compare answers by code')}</button>`;
export const comparedSoFar = (ws) => (compareHere(ws) && ws.project.comparedCodes && !allOpened(ws) ? `<p class="small comparedSoFar" id="comparedSoFar">${esc(openedWords(ws, ws.project.codeNames()))}</p>` : '');

// The first code not opened, in the order the list has: by category, then most
// used. In another order "Next code" ran past the ones higher up.
export function firstToCompare(ws, counts) {
  const { categories } = ws.project;
  const placeOf = ({ code }) => {
    const at = categories.top.findIndex((category) => categories.allCodes(category).some((name) => sameName(name, code)));
    return at < 0 ? categories.top.length : at;
  };
  const inList = [...counts].sort((a, b) => placeOf(a) - placeOf(b));
  return inList.find(({ code }) => !ws.project.isCodeOpened(code)) ?? inList[0];
}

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
// pressed: the sentences they were ticked for, by answer; near: the sentence
// to underline in each answer once they are ordered by similarity.
const noTicks = (code) => ({ code, ids: new Set(), pressed: new Map(), near: new Map(), moving: false, all: false, order: null, asked: 0, movedTo: [], wanted: false });
function ticksFor(ws, code) {
  if (ws.answerTicks?.code !== code) ws.answerTicks = noTicks(code);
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
  return { ...ticks, ids: new Set(), pressed: new Map(), moving: false, wanted: false, movedTo, order };
}

// Answers coded in a list and never opened come first: the person
// has not judged them in full yet. Unless the person asked for the answers
// similar to those ticked.
function inReadingOrder(ws, code, order) {
  const ids = ws.answersWithCode(code);
  if (order) return [...order.filter((id) => ids.includes(id)), ...ids.filter((id) => !order.includes(id))];
  const unseen = (id) => ws.project.suggested.unseen(id, code);
  return [...ids.filter(unseen), ...ids.filter((id) => !unseen(id))];
}

function rowHtml(ws, code, id, k, ticks) {
  const ticked = ticks.ids.has(id);
  const { text } = ws.answers[ws.indexById.get(id)] ?? { text: '' };
  const line = answerLine(ws, id, code, { near: ticks.near.get(id), pressed: hasSentences(text) ? ticks.pressed.get(id) ?? new Set() : null });
  if (!line) return '';
  const { example } = ws.project.codeCards.of(code);
  const others = ws.project.codes.codesOf(id).filter((other) => !sameName(other, code));
  const notes = [];
  const firstWords = ws.project.firstWords.at(id, code);
  if (firstWords) notes.push(`you first wrote “${firstWords}”`);
  if (others.length) notes.push(`also coded “${others.join('”, “')}”`);
  if (example === id) notes.push(exampleName(ws.project.method));
  if (ws.project.suggested.unseen(id, code)) notes.push(`applied ${appliedWhere(ws, id, code)}, not opened since`);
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
function lookFor(ws, ids) {
  if (ids.length < COMPARABLE) return '';
  return ws.project.words(haveSentences(ws, ids)
    ? 'To split this code, press the sentences that share an idea of their own. Each press ticks its answer.'
    : 'To split this code, tick the answers that share an idea of their own.');
}

const similarFirst = (ticks) => `<span>${ticks.near.size ? 'The answers with the most similar sentences come first, underlined.' : 'The answers most similar to those you ticked come first.'} Tick the ones that share the idea.</span> <button type="button" class="btn small" id="originalOrder" data-focus="originalOrder">Original order</button>`;

// Where one code is chosen per answer, a second one beside it would break the rule.
const canKeepBoth = (ws) => !rulesFor(ws.project).exclusive;

const movedToButton = ({ name, keep }, k, ready) => `<button type="button" class="btn small movedTo" data-moved-to="${k}" data-focus="movedTo-${k}" title="${esc(name)}"${ready ? '' : ' disabled'}>${keep ? 'Apply' : 'Move to'} “${esc(name)}”</button>`;

const similarButton = (ws, count, ticks) => `<button type="button" class="btn small" data-under="similar" data-focus="under-similar" ${count && ws.similarOrderReady(ticks.code) ? '' : 'disabled'}>${ticks.wanted ? comparing(0) : SIMILAR_FIRST}</button><span id="similarWait">${similarWait(ws, ticks.code)}</span>`;
const SIMILAR_FIRST = 'Show similar answers first';
const comparing = (share) => `Comparing sentences… ${Math.floor(share * 100)}%`; // in the button that was pressed, so nothing moves

// Greyed without a word it was not understood by anyone (walk of 28 Dec
// 2026). The line brings the meter in the top bar, which says how long.
const similarWait = (ws, code) => (!ws.similarOrderReady(code) ? ws.meaningStatus?.slot() ?? '' : '');

// The words and the buttons share one place, as tall as the taller of the two,
// so the list under them stays where it is when an answer is ticked.
function actionsHtml(ws, count, ids, ticks) {
  const action = (id, label, ready, style = '') => `<button type="button" class="btn small${style}" data-under="${id}" data-focus="under-${id}"${ready ? '' : ' disabled'}>${label}</button>`;
  return ws.project.words`<div class="underTop"><div class="small" id="lookFor"${count ? ' hidden' : ''}>${ticks.order ? similarFirst(ticks) : lookFor(ws, ids)}</div>
    <div class="nav" id="underActs" role="group" aria-label="The ticked answers"${count ? '' : ' hidden'}>
    <span class="small" id="tickedCount">${tickedWords(count)}</span>
    ${action('move', 'Move to another code', count > 0)}
    ${similarButton(ws, count, ticks)}
    ${action('remove', 'Remove code from answer', count > 0, ' away')}
    ${ticks.movedTo.map((to, k) => movedToButton(to, k, count > 0)).join('')}</div></div>`;
}

// A press with Shift ticks no run, since a code is only for answers that were read.
const tickedWords = (count, withShift = false) => `${count} ticked${withShift ? ', one press for each' : ''}`;
const moveWords = (count, keep = false) => (keep ? `Apply to ${plural(count, 'answer')}` : `Move ${plural(count, 'answer')}`);

// An answer ticked by one of its sentences often says something else too, so
// it keeps the code it is split from unless the person says otherwise (blind
// sessions, 28 Dec 2026: two of six passed the choice over, and most of the
// answers they moved lost a code that still fitted).
// After the first move the last choice stands: ticked for one group and not for
// the next, it was not noticed, and answers left the list being split.
const keepsFirst = (ws, ticks) => canKeepBoth(ws) && (ticks.movedTo[0]?.keep ?? ticks.pressed.size > 0);

function moveForm(ws, code, ticks) {
  const count = ticks.ids.size;
  const keep = keepsFirst(ws, ticks);
  return `<form class="bookForm" id="moveForm">
    <label class="small label" for="moveTo">Move to</label>
    <input class="field" id="moveTo" data-focus="moveTo" ${keepTyped(code)} placeholder="${ws.project.words('A new code, or one you have')}" autocomplete="off" aria-describedby="moveError">
    <p class="formError" id="moveError" role="alert"></p>
    ${canKeepBoth(ws) ? `<label class="toggle small"><input type="checkbox" id="moveKeep" data-focus="moveKeep"${keep ? ' checked' : ''}> Also keep “${esc(code)}”, for answers with more than one idea</label>` : ''}
    <div class="nav"><button class="btn small make" type="submit" id="moveGo" data-focus="moveGo"${count ? '' : ' disabled'}>${moveWords(count, keep)}</button><button class="btn small" type="button" id="moveCancel" ${usesTyped('moveTo')}>Cancel</button></div>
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
  const next = openedWhileCoding(ws) ? ws.project.words(`<div class="nextCode"><button class="btn small go" id="nextCode" data-focus="nextCode" aria-keyshortcuts="J">Next code ${kbd('J')}</button></div>`) : '';
  const without = readsWithout(ws, code);
  const head = (count) => `<div class="underHead"><div class="underName"><h2 id="underTitle" tabindex="-1" data-focus="underTitle" data-own>${esc(code)}</h2>${count}</div>${next}</div>${withOrWithoutHtml(ws, code)}`;
  if (without) return `<section class="underCode pane" aria-labelledby="underTitle">${head('')}${answersWithoutHtml(ws, code)}</section>`;
  return `<section class="underCode pane" aria-labelledby="underTitle">
    ${head(`<span class="small">${ticks.order ? `${plural(ids.length, 'answer')}, most similar first` : answerCountWords(ws, ids)}${withNewWords(ws, code)}</span>`)}
    ${splitHtml(ws, code, { inView: SHOWN })}
    ${ids.length ? actionsHtml(ws, ticks.ids.size, ids, ticks) : ws.project.words('<p class="small">No answer has this code yet.</p>')}
    ${ticks.moving ? moveForm(ws, code, ticks) : ''}
    <div class="underAnswers" data-least-room="240" data-list-key="${esc(code)}${ticks.order ? `|similar ${ticks.asked}` : ''}">${shown.map((id, k) => rowHtml(ws, code, id, k, ticks)).join('')}${more}</div>
  </section>`;
}

// The row after the open code's. Codes on one answer are not passed over: two
// of them can be the same idea, and an end before the list's own end was read
// as "all checked" (first comparison, 27 Dec 2026). How far the person is
// stands over the list, as codes opened: the place in the list ("2 of 96")
// felt like a queue (walk of 28 Dec 2026).
// Coming back to the list half way, people were led over codes they had seen
// while others stayed unopened, and the end of the list was read as "all
// opened" (three of three, 29 Dec 2026): codes not opened come first, from the
// open one on and then from the top.
function nextRow(body, ws) {
  const rows = $$('[data-book]', body);
  const at = rows.findIndex((row) => row.classList.contains('on'));
  const inTurn = [...rows.slice(at + 1), ...rows.slice(0, Math.max(at, 0))];
  return inTurn.find((row) => !ws.project.isCodeOpened(row.dataset.book)) ?? rows[at + 1] ?? null;
}

// The open code's row stays in view in the list.
const showRow = (body) => bringIntoList(() => $('.bookRow.on', body));

function wireNextCode(body, ws) {
  const button = $('#nextCode', body);
  if (!button) return;
  const next = nextRow(body, ws);
  if (allOpened(ws)) button.dataset.seen = '';
  button.disabled = !next;
  button.onclick = () => ws.chooseBookCode(next.dataset.book, 'nextCode');
  // J is Next on every step (backlog 13.14). A held key opens one code.
  document.onkeydown = keyHandler({ next: (event) => { if (!event.repeat && !button.disabled) button.click(); } });
}

function wireMoveForm(body, ws, code, ticks) {
  const form = $('#moveForm', body);
  if (!form) return;
  const field = $('#moveTo', body);
  const error = $('#moveError', body);
  bringIntoList(() => $('.underAnswers input:checked', body)?.closest('.pickAnswer')); // the form took room above it
  attachCodes(field, ws, { except: code });
  const keep = $('#moveKeep', body);
  if (keep) keep.onchange = () => { $('#moveGo', body).textContent = moveWords(ticks.ids.size, keep.checked); };
  field.oninput = () => { error.textContent = ''; };
  form.onsubmit = (event) => {
    event.preventDefault();
    const back = keepRowPlace(body, [...ticks.ids]);
    const problem = ws.moveAnswers(code, [...ticks.ids], field.value, { keep: Boolean($('#moveKeep', body)?.checked) });
    if (problem) error.textContent = problem;
    else back();
  };
  $('#moveCancel', body).onclick = () => { ticks.moving = false; ws.focusNext('under-move'); ws.render(); };
}

// The sentences are embedded from the first one pressed, while the person
// reads on; then the order asked for meanwhile is made.
function embedForOrder(ws, code) {
  if (!ws.readOne || ws.comparing === code || !ws.similarOrderReady(code) || sentencesReady(ws, code)) return;
  ws.comparing = code;
  const waiting = () => (ws.answerTicks?.code === code && ws.answerTicks.wanted ? ws.answerTicks : null);
  const button = () => $('[data-under="similar"]', ws.container);
  embedSentences(ws, code, (share) => { if (waiting() && button()) button().textContent = comparing(share); })
    .then(() => true, () => false)
    .then((embedded) => {
      if (ws.comparing === code) ws.comparing = null;
      if (waiting()) showSimilarFirst(ws, waiting(), { bySentences: embedded });
    });
}

// By the sentences where any were pressed; as whole answers where none was,
// or where the sentences could not be embedded.
function showSimilarFirst(ws, ticks, { bySentences = Boolean(ws.readOne) && ticks.pressed.size > 0 } = {}) {
  const { code, pressed } = ticks;
  const ids = [...ticks.ids];
  ticks.wanted = bySentences && ids.length > 0 && !sentencesReady(ws, code);
  if (ticks.wanted) {
    $('[data-under="similar"]', ws.container).textContent = comparing(0);
    embedForOrder(ws, code);
    return;
  }
  if (ids.length) {
    const { order, near } = bySentences ? orderBySentence(ws, code, ids, pressed) : { order: ws.similarOrder(code, ids), near: new Map() };
    Object.assign(ticks, { order, near, asked: ticks.asked + 1 });
  }
  if (ws.tab !== 'codebook') return; // left while the sentences were compared
  ws.focusNext(ids.length ? 'under-0' : 'under-similar'); // in the list, so that Page Down scrolls it
  ws.render();
}

export function wireAnswersUnder(body, ws, code) {
  if (!$('#underTitle', body)) return;
  if (openedWhileCoding(ws)) ws.project.comparedCodes = true;
  for (const button of $$('[data-with-code]', body)) button.onclick = () => {
    chooseWithout(ws, button.dataset.withCode === 'without');
    ws.focusNext(button.dataset.focus);
    ws.render();
  };
  for (const button of $$('[data-open-under]', body)) button.onclick = () => ws.go(ws.indexById.get(button.dataset.openUnder));
  wireNextCode(body, ws);
  if (ws.keepListPlace) ws.keepListPlace = false; else showRow(body);
  if (readsWithout(ws, code)) wireAnswersWithout(body, ws); else wireAnswersWith(body, ws, code);
}

function wireAnswersWith(body, ws, code) {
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
    $('#similarWait', body).innerHTML = similarWait(ws, code);
    $('#tickedCount', body).textContent = tickedWords(count, ticks.withShift);
    for (const button of $$('[data-moved-to]', body)) button.disabled = count === 0;
    const go = $('#moveGo', body);
    if (go) { go.textContent = moveWords(count, $('#moveKeep', body)?.checked); go.disabled = count === 0; }
  };
  ws.followUnder = () => {
    const without = $('[data-with-code="without"]', body); // it waited for the embeddings
    if (without && ws.hasMeaning) { without.disabled = false; without.removeAttribute('title'); }
    if (body.contains(action('similar'))) followTicks();
  };
  wireRows(body, ws, ticks, { ticked: followTicks, pressed: () => embedForOrder(ws, code) });
  const actions = {
    move: () => { ticks.moving = true; ws.focusNext('moveTo'); ws.render(); },
    remove: () => { const back = keepRowPlace(body, [...ticks.ids]); ws.removeFromAnswers(code, [...ticks.ids]); back(); },
    similar: () => showSimilarFirst(ws, ticks),
  };
  for (const [id, act] of Object.entries(actions)) { const button = action(id); if (button) button.onclick = act; }
  const example = $('#useTicked', body);
  if (example) example.onclick = () => { const [id] = ticks.ids; ticks.ids.clear(); ws.chooseExample(code, id, 'useTicked'); };
  for (const button of $$('[data-moved-to]', body)) button.onclick = () => {
    const { name, keep } = ticks.movedTo[Number(button.dataset.movedTo)];
    const back = keepRowPlace(body, [...ticks.ids]);
    ws.moveAnswers(code, [...ticks.ids], name, { keep });
    back();
  };
  $('#originalOrder', body)?.addEventListener('click', () => { ticks.order = null; ticks.near = new Map(); ws.focusNext('underTitle'); ws.render(); });
  $('#underAll', body)?.addEventListener('click', () => { ticks.all = !ticks.all; ws.focusNext('underAll'); ws.render(); });
  wireMoveForm(body, ws, code, ticks);
  wireSplit(body, ws, code);
}
