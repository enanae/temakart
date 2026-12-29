// "Code the remaining answers": the answers left once the codes to go on with
// are chosen, one at a time. Focused coding (Charmaz 2014) and selective coding
// (Glaser 1978) share it. The codes stand beside the answer with what each
// means, so nobody has to remember a list chosen on another part of the step
// (29 Dec 2026: 4 of 4 simulated students looked them up again); an answer that
// holds something else can get a new code in the same place.
// Applying a code stays on the answer, as in the first coding, so it can get
// one more. Keys: a number applies that code, N says none fits, J goes on.
//
// pass, what a step says about its own remaining answers:
//   name            keeps the answers skipped, and the one open, apart by step
//   codes           the codes to go on with
//   left            the answer ids still to go through
//   status, allDone in words
//   codesTitle      heading over the codes
//   none            { label, said, mark(id, who) }: no code here fits
//   promote         { label, run(code) }: a new code joins the codes beside
import { $, $$, esc } from '../dom.js';
import { plural } from '../plural.js';
import { markedHtml } from './parts.js';
import { codeMeaning } from './readCode/codeBeside.js';
import { codingWords } from '../../core/methods.js';
import { newMaterialFirst } from '../../core/remainingOrder.js';
import { attachCodeSuggest } from '../codeSuggest.js';
import { keepTyped } from '../typedFields.js';

const NUMBERED = 9; // codes with a number key
const QUOTE = 'recodeQuote';
const key = (letter) => `<kbd class="keyHint" aria-hidden="true">${letter}</kbd>`;

// Where the person is among the remaining answers, for this visit.
function placeIn(ws, name) {
  ws.remainingPlaces ??= {};
  ws.remainingPlaces[name] ??= { skipped: new Set(), open: null, coded: null, added: null };
  return ws.remainingPlaces[name];
}

export function inOrder(ws) {
  const { codes, readAnswers } = ws.project;
  return newMaterialFirst(ws.order.map((i) => ws.answers[i].id), { isOpened: (id) => readAnswers.has(id), isCoded: (id) => codes.codesOf(id).length > 0 });
}

// The answer that is open stays open until the person goes on, also when a
// code has taken it out of the answers left.
const isCodedNow = ({ open, coded }) => open !== null && open === coded;

function openAnswer(place, left) {
  if (isCodedNow(place)) return place.open;
  if (!left.includes(place.open) || place.skipped.has(place.open)) place.open = left.find((id) => !place.skipped.has(id)) ?? null;
  return place.open;
}

export function remainingHtml(ws, pass) {
  const place = placeIn(ws, pass.name);
  const status = `<p class="small" role="status">${pass.status}</p>`;
  if (!pass.left.length && !isCodedNow(place)) return `${status}<p>${pass.allDone}</p>`;
  const id = openAnswer(place, pass.left);
  if (id === null) return `${status}<p>You skipped the ${plural(pass.left.length, 'answer')} left.</p><button class="btn small" id="skippedAgain" data-focus="skippedAgain">Go through the skipped answers again</button>`;
  return `${status}<div class="recodeCard" data-answer="${esc(id)}">${answerHtml(ws, pass, id, place)}${codesHtml(ws, pass, ws.project.codes.codesOf(id))}</div>`;
}

function answerHtml(ws, pass, id, place) {
  const { added } = place;
  const i = ws.indexById.get(id);
  const had = ws.project.codes.codesOf(id);
  const { field } = codingWords(ws.project.method, 'readCode');
  return `<div class="recodeAnswer">
      <p class="small">${ws.answerSourceHtml(i)}</p>
      <p class="quote recodeQuote" tabindex="-1" data-focus="${QUOTE}">${markedHtml(ws, ws.answers[i])}</p>
      <p class="small">${had.length ? `Codes for this answer: <span data-own>${had.map(esc).join(', ')}</span>` : 'No codes yet'}</p>
      <form class="newTheme" id="recodeNew">
        <input class="field" id="recodeField" data-focus="recodeField" ${keepTyped(id)} placeholder="${esc(field)}" aria-label="A new code" autocomplete="off" enterkeyhint="done">
        <button class="btn make" type="submit" data-focus="recodeField">Apply code</button>
      </form>
      <div class="nav">
        ${pass.left.includes(id) ? `<button class="btn small" id="noneFits" data-focus="noneFits" aria-keyshortcuts="N">${pass.none.label} ${key('N')}</button>` : ''}
        <button class="btn small go" id="recodeNext" data-focus="recodeNext"${isCodedNow(place) ? ' data-coded' : ''} aria-keyshortcuts="J">${isCodedNow(place) ? 'Next answer' : 'Skip'} ${key('J')}</button>
      </div>
      ${added?.id === id && had.includes(added.code) ? `<p class="small">New code: “<span data-own>${esc(added.code)}</span>” <button class="btn small" id="recodePromote" data-focus="recodePromote">${pass.promote.label}</button></p>` : ''}
    </div>`;
}

function codesHtml(ws, { codes, codesTitle }, had) {
  const row = (code, k) => {
    const numbered = k < NUMBERED;
    const meaning = codeMeaning(ws, code);
    return `<li><button class="btn make recodeCode" data-apply="${esc(code)}" data-focus="apply-${k}"${had.includes(code) ? ' disabled' : ''}${numbered ? ` aria-keyshortcuts="${k + 1}"` : ''}><span data-own>${esc(code)}</span>${numbered ? ` ${key(k + 1)}` : ''}</button>${meaning ? `<span class="small codeWords" data-own>${esc(meaning)}</span>` : ''}</li>`;
  };
  return `<div class="recodeCodes"><h3 id="recodeCodesTitle">${codesTitle}</h3>
      <ul class="recodeButtons" data-list-key="recode" aria-labelledby="recodeCodesTitle">${codes.map(row).join('')}</ul></div>`;
}

export function wireRemaining(body, ws, pass) {
  const place = placeIn(ws, pass.name);
  $('#skippedAgain', body)?.addEventListener('click', () => { place.skipped.clear(); ws.focusNext(QUOTE); ws.render(); });
  const card = $('.recodeCard', body);
  if (!card) return;
  const { project } = ws;
  const id = card.dataset.answer;
  const who = ws.studentName(ws.indexById.get(id));
  // Coding what is left ends the first sample (Charmaz 2014; Glaser and
  // Holton 2004: open coding ends at the core category).
  const work = (doIt, said, focus = QUOTE) => {
    if (project.activeSample) project.codeRemainingAnswers();
    doIt();
    ws.focusNext(focus);
    ws.changed();
    ws.say(said);
  };
  const apply = (code) => {
    if (project.codes.hasCode(id, code)) return;
    work(() => { project.codeAnswer(id, code); place.coded = id; }, `Coded the answer from ${who} “${code}”.`, 'recodeNext');
  };
  const none = () => work(() => { pass.none.mark(id, who); place.coded = null; }, pass.none.said);
  const goOn = () => {
    if (pass.left.includes(id)) place.skipped.add(id);
    Object.assign(place, { open: null, coded: null });
    ws.focusNext(QUOTE);
    ws.render();
  };
  for (const button of $$('[data-apply]', card)) button.onclick = () => apply(button.dataset.apply);
  $('#noneFits', card)?.addEventListener('click', none);
  $('#recodeNext', card).onclick = goOn;
  attachCodeSuggest($('#recodeField', card), () => project.codeNames(), { describe: (code) => codeMeaning(ws, code) });
  $('#recodeNew', card).onsubmit = (event) => {
    event.preventDefault();
    const typed = $('#recodeField', card).value.trim();
    if (!typed) return;
    const isNew = !project.findCode(typed);
    work(() => {
      const code = project.codeAnswer(id, typed) ?? project.findCode(typed);
      place.added = isNew ? { id, code } : null;
      place.coded = id;
    }, `Coded the answer from ${who} “${typed}”.`, isNew ? 'recodePromote' : 'recodeNext');
  };
  $('#recodePromote', card)?.addEventListener('click', () => { const { code } = place.added; work(() => pass.promote.run(code), `${pass.promote.label}: “${code}”.`, 'recodeNext'); });
  document.onkeydown = (event) => {
    if (event.target.closest('input, select, textarea') || event.metaKey || event.ctrlKey || event.altKey) return;
    const pressed = event.key.toLowerCase();
    const code = /^[1-9]$/.test(pressed) ? pass.codes[Number(pressed) - 1] : null;
    const act = code ? () => apply(code) : { n: $('#noneFits', card) && none, j: goOn }[pressed];
    if (!act) return;
    event.preventDefault();
    act();
  };
}

// The two parts of the step: choosing the codes, and coding with them. Once
// codes are chosen a new visit opens on the coding, which is the work left
// (backlog 29.2: it lay below a list of 111 codes).
export const PARTS = Object.freeze({ CHOOSE: 'choose', CODE: 'code' });
const nameOfPart = (part) => `stepPart-${part}`;

export function openPart(ws, name, { ready }) {
  ws.stepParts ??= {};
  if (!ready) return PARTS.CHOOSE;
  return (ws.stepParts[name] ??= PARTS.CODE);
}

// While the codes are being chosen for the first time the step stays there.
export const stayOnChoosing = (ws, name) => { ws.stepParts = { ...ws.stepParts, [name]: PARTS.CHOOSE }; };

export function showParts(ws, name, { open, ready, chooseLabel, left }) {
  const slot = $('#viewSlot', ws.container);
  if (!slot) return;
  const button = (part, label, off = false) => `<button class="${part === open ? 'on' : ''}" data-step-part="${part}" data-focus="${nameOfPart(part)}" aria-pressed="${part === open}"${off ? ' disabled' : ''}>${label}</button>`;
  slot.innerHTML = `<div class="seg" role="group" data-arrows aria-label="Part of the step">${button(PARTS.CHOOSE, chooseLabel)}${button(PARTS.CODE, `Code the remaining answers${left ? ` <span class="n">${left.toLocaleString('en-GB')}</span>` : ''}`, !ready)}</div>`;
  for (const b of $$('[data-step-part]', slot)) b.onclick = () => {
    ws.stepParts = { ...ws.stepParts, [name]: b.dataset.stepPart };
    if (b.dataset.stepPart === PARTS.CODE) ws.focusNext(QUOTE); else ws.focusNext(nameOfPart(PARTS.CHOOSE));
    ws.render();
  };
}
