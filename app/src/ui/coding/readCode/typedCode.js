// What is typed in the code field and not applied yet. It is kept with its
// answer, whatever redraws the screen, and moving on asks about it, so that no
// typed code is lost without a sign (28 Dec 2026: 8 of 19 simulated users chose
// the question; 8 refused a code applied unasked). Back does not ask: people
// look at the answer before and return with Next answer, and the words are
// there (three simulated users had only an unfinished code or none to choose).
import { $, esc } from '../../dom.js';
import { waitsForPart } from './unitFirst.js';
import { howToChoose } from './chosenPart.js';

const MOVED_BY = { j: 'for the next answer', k: 'for the answer before', d: 'for the most different answer' };

const answerId = (ws) => ws.answer(ws.current).id;
const plain = (text) => text.trim().toLocaleLowerCase();

export function keepTyped(ws, text) {
  if (text.trim()) ws.typedCodes.set(answerId(ws), text);
  else forgetTyped(ws);
  ws.heldMove = null;
}

export const typedHere = (ws) => ws.typedCodes.get(answerId(ws)) ?? '';

export const forgetTyped = (ws) => ws.typedCodes.delete(answerId(ws));

// Once a code is applied, what was typed to find it is done with.
export function forgetTypedFor(ws, code) {
  if (plain(code).includes(plain(typedHere(ws)))) forgetTyped(ws);
}

// A condensed meaning unit typed before its part of the answer was chosen: it
// waits on its answer, as a code does.
export function keepTypedUnit(ws, text) {
  if (text.trim()) ws.typedUnits.set(answerId(ws), text);
  else ws.typedUnits.delete(answerId(ws));
  ws.heldMove = null;
}

export const typedUnitHere = (ws) => ws.typedUnits.get(answerId(ws)) ?? '';

export function takeTypedUnit(ws) {
  const typed = typedUnitHere(ws);
  ws.typedUnits.delete(answerId(ws));
  return typed;
}

// J, K and D move only outside the field. In it they are letters, so a field
// that holds nothing else was a try at moving, not a code.
export function onlyMoveKeys(ws, typed) {
  return /^[jkd]+$/i.test(typed.trim()) && !ws.project.findCode(typed.trim());
}

export function forgetMoveKeys(ws) {
  if (onlyMoveKeys(ws, typedHere(ws))) forgetTyped(ws);
}

export function moveKeyWords(typed) {
  const letter = typed.trim()[0].toLowerCase();
  return `Press Enter again to apply “${typed.trim()}” as a code. Or press Esc and then ${letter.toUpperCase()} ${MOVED_BY[letter]}.`;
}

function notApplied(ws) {
  const typed = typedHere(ws).trim();
  return !typed || onlyMoveKeys(ws, typed) || ws.project.codes.hasCode(answerId(ws), typed) ? '' : typed;
}

// Returns whether the move waits for an answer. goOn: the move, made after it.
export function asksAboutTyped(ws, goOn) {
  if (ws.tab !== 'code' || !$('#codeField', ws.container)) return false;
  if (waitsForPart(ws) && withoutPart(ws)) { ws.heldMove = goOn; askWhichPart(ws); return true; }
  if (!notApplied(ws)) return false;
  ws.heldMove = goOn;
  drawTypedQuestion(ws);
  $('#applyTyped', ws.container).focus({ preventScroll: true });
  return true;
}

// What is typed for a part of the answer that is not chosen yet.
const withoutPart = (ws) => notApplied(ws) || typedUnitHere(ws).trim();

// Where a part is chosen first (Graneheim and Lundman), what was typed before
// that is kept, and the line asks which part it is for (28 Dec 2026: 14 of 15
// simulated users who code; the field used to drop every letter).
export function askWhichPart(ws) {
  ws.asksWhichPart = true;
  drawWhichPart(ws);
  $(`#${notApplied(ws) ? 'codeField' : 'condensed-whole'}`, ws.container).focus({ preventScroll: true });
  ws.arrowsChoose = true; // though something is typed in the field
}

function drawWhichPart(ws) {
  const how = howToChoose(ws);
  const line = $('#codeError', ws.container);
  const goOnWithout = ws.heldMove ? '<span class="nav"><button type="button" class="btn small" id="leaveTyped" data-focus="leaveTyped">Go on without it</button></span>' : '';
  line.innerHTML = `<span class="askTitle">Which part of the answer is “${esc(withoutPart(ws))}” for? ${how.charAt(0).toUpperCase()}${how.slice(1)}.</span>${goOnWithout}`;
  const leave = $('#leaveTyped', line);
  if (leave) leave.onclick = () => {
    const goOn = ws.heldMove;
    ws.heldMove = null;
    forgetTyped(ws);
    takeTypedUnit(ws);
    whichPartAnswered(ws);
    goOnAndDraw(ws, goOn);
  };
}

// A part is chosen, or something else is typed: the question is closed.
export function whichPartAnswered(ws) {
  if (!ws.asksWhichPart) return;
  ws.asksWhichPart = false;
  ws.heldMove = null;
  $('#codeError', ws.container).textContent = '';
}

// Drawn again with the screen while the question is open.
export function drawTypedQuestion(ws) {
  if (ws.asksWhichPart && waitsForPart(ws) && withoutPart(ws)) { drawWhichPart(ws); return; }
  ws.asksWhichPart = false;
  const typed = notApplied(ws);
  if (!ws.heldMove || !typed) { ws.heldMove = null; return; }
  const line = $('#codeError', ws.container);
  line.innerHTML = ws.project.words`<span class="askTitle">“${esc(typed)}” is not applied yet.</span><span class="nav"><button type="button" class="btn small make" id="applyTyped" data-focus="applyTyped">Apply it and go on</button><button type="button" class="btn small" id="leaveTyped" data-focus="leaveTyped">Go on without it</button></span>`;
  const settle = () => {
    const goOn = ws.heldMove;
    ws.heldMove = null;
    line.textContent = '';
    return goOn;
  };
  $('#applyTyped', line).onclick = () => {
    const goOn = settle();
    if (ws.applyTyped()) goOnAndDraw(ws, goOn);
  };
  $('#leaveTyped', line).onclick = () => {
    const goOn = settle();
    forgetTyped(ws);
    goOnAndDraw(ws, goOn);
  };
  line.onkeydown = (event) => {
    if (event.key === 'Tab') return;
    event.stopPropagation(); // no letter moves on or marks the answer while it is asked
    if (event.key !== 'Escape') return;
    event.preventDefault();
    settle();
    ws.focusNext('codeField');
    ws.render(); // a choice that led here, such as another question, shows what is open again
  };
}

// A code just applied is drawn also where there is no other answer to go to.
export function goOnAndDraw(ws, goOn) {
  const { current } = ws;
  goOn();
  if (ws.tab === 'code' && ws.current === current && !ws.heldMove) { ws.focusNext('codeField'); ws.render(); }
}
