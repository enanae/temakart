// Coming back to a large project (25 Dec 2026): what weighed most was not
// finding the way back but remembering what a hundred codes mean, and
// looking one up took the answer being coded off the screen. A code pressed
// in the side panel now opens there, beside the answer: what it means and
// the answers that have it (details on demand, Shneiderman 1996; constant
// comparison, Charmaz 2014; recognition over recall, Nielsen 1994).
import { forgetTyped } from './typedCode.js';
import { $, esc } from '../../dom.js';
import { keepAnswer } from '../../keepDraft.js';
import { hlName } from '../../highlight.js';
import { exampleName, codebookName } from '../../../core/methods.js';
import { agreementRule, AGREEMENT } from '../../../core/kindRules.js';
import { sameName } from '../../../core/names.js';
import { codeCountWords } from '../codeCount.js';
import { answersHtml, clearestWords, codedWords, SHOWN } from '../codeAnswers.js';
import { whatDecides } from './guidelineHere.js';
import { FIRST_CHOOSE, waitsForPart } from './unitFirst.js';

const DOUBLE_CLICK = 500; // ms: the second press of a double click on a row must not apply the code
const WORDS_SHOWN = 90; // characters of an answer under a code's name: one or two lines

// The code open beside the answer, or null for the list.
export const besideCode = (ws) => (ws.besideCode && ws.project.codeNames().find((code) => sameName(code, ws.besideCode))) || null;

// Where coders are held to agreement, the codebook decides and not how
// the answers before were coded (Krippendorff 2019; Neuendorf 2017).
export const codebookDecides = (ws) => agreementRule(ws.project.method).use === AGREEMENT.ON || ws.sampleBlind;

// What a code means in one line, for the list under the code field: its
// definition, otherwise words from an answer that has it, in quotation marks.
export function codeMeaning(ws, code) {
  const decides = whatDecides(ws, code) || ws.project.codeCards.of(code).definition;
  if (decides) return decides;
  if (codebookDecides(ws)) return ws.keepsCodebook() ? 'No definition yet' : '';
  const words = clearestWords(ws, code);
  return words && `“${shortened(words)}”`;
}

// Cut after a whole word.
function shortened(words) {
  return words.length > WORDS_SHOWN ? `${words.slice(0, WORDS_SHOWN + 1).replace(/\s+\S*$/, '')}…` : words;
}

// What the button would code: the words chosen in the answer, or the whole
// answer. Off once there is nothing to apply, so a second press does nothing.
function applyState(ws, code) {
  if (ws.chosen) return { label: 'Apply to the chosen part', ready: true };
  if (ws.project.codes.hasCode(ws.answer(ws.current).id, code)) return { label: `Coded “${code}”`, ready: false };
  if (waitsForPart(ws)) return { label: FIRST_CHOOSE, ready: false };
  return { label: 'Apply to this answer', ready: true };
}

function meaningHtml(ws, code) {
  const { definition, rule, example } = ws.project.codeCards.of(code);
  const lines = [];
  if (definition) lines.push(`<p data-own>${esc(definition)}</p>`);
  else if (ws.keepsCodebook()) lines.push('<p class="small">No definition yet</p>');
  if (rule) lines.push(`<p class="small">Coding rule: <span data-own>${esc(rule)}</span></p>`);
  if (codebookDecides(ws) && ws.indexById.has(example)) {
    const name = exampleName(ws.project.method);
    lines.push(`<p class="small">${name.charAt(0).toUpperCase()}${name.slice(1)}: <q data-own>${esc(codedWords(ws, example, code))}</q></p>`);
  }
  return lines.join('');
}

function answersBesideHtml(ws, code) {
  if (codebookDecides(ws)) return '';
  const count = ws.project.codes.answersWith(code).length;
  const all = ws.besideAll;
  const more = count > SHOWN ? `<button class="btn small show" id="besideAll" data-focus="besideAll" aria-expanded="${Boolean(all)}">${all ? 'Show fewer' : `Show all ${count}`}</button>` : '';
  return `<div class="focusAnswers" data-least-room="240"><div class="answersRead" data-own>${answersHtml(ws, code, all ? Infinity : SHOWN, { codedOnly: true }) || ws.project.words('<p class="small">No answer has this code yet.</p>')}</div>${more}</div>`;
}

// Design round of 27 Dec 2026: a code used again in the first sample shows
// the first answers that got it, under the answer that has it now, so a
// change of meaning is seen when it happens (constant comparison, Glaser and
// Strauss 1967: compare an incident with the ones coded before it).
const REUSED_SHOWN = 2;
export function alsoCodedHtml(ws) {
  const reused = ws.reusedCode;
  const { id } = ws.answer(ws.current);
  if (reused?.answerId !== id || !ws.project.activeSample || codebookDecides(ws) || !ws.project.codes.hasCode(id, reused.code)) return '';
  const others = ws.project.codes.answersWith(reused.code).filter((other) => other !== id);
  if (!others.length) return '';
  const lines = others.slice(0, REUSED_SHOWN).map((other) => `<q data-own>${esc(shortened(codedWords(ws, other, reused.code)))}</q>`).join('');
  const all = others.length > REUSED_SHOWN ? `<button type="button" class="btn small show" id="alsoCodedAll" data-focus="alsoCodedAll">All ${others.length}</button>` : '';
  return `<div class="alsoCoded small"><span>Also coded “${esc(reused.code)}”</span>${lines}${all}</div>`;
}

// back: the name of the list it came from.
export function codeBesideHtml(ws, code, back) {
  const themes = ws.project.categories.categoriesOf(code);
  const { label, ready } = applyState(ws, code);
  const open = ws.keepsCodebook() ? `Open in ${codebookName(ws.project.method)}` : ws.project.words('Open the code');
  return `<section class="codeBeside" aria-labelledby="besideTitle">
    <button class="btn small back" id="besideBack" data-focus="besideBack"><span aria-hidden="true">←</span> ${back}</button>
    <h2 id="besideTitle" tabindex="-1" data-focus="besideTitle" data-own>${esc(code)}</h2>
    <p class="small">${themes.length ? `In ${themes.map((c) => hlName(c)).join(', ')} · ` : ''}${codeCountWords(ws, code)}</p>
    ${meaningHtml(ws, code)}
    <div class="nav"><button class="btn small make" id="besideApply" data-focus="besideApply"${ready ? '' : ' disabled'}>${esc(label)}</button><button class="btn small go" id="besideOpen" data-focus="besideOpen">${open}</button></div>
    ${answersBesideHtml(ws, code)}
  </section>`;
}

// The button follows the words chosen in the answer, in place.
export function showApplyTarget(body, ws) {
  const button = $('#besideApply', body);
  if (!button) return;
  const { label, ready } = applyState(ws, besideCode(ws));
  button.textContent = label;
  button.disabled = !ready;
}

// On a phone the page scrolls, and the list is longer than an open code; on
// a laptop the place is in the window already and nothing moves. Looked at
// once the lists have their height (bench.js, on the next frame).
function bringIntoWindow(ws, key) {
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const el = $(`[data-focus="${CSS.escape(key)}"]`, ws.container);
    if (!el) return;
    const { top, bottom } = el.getBoundingClientRect();
    if (top < 0 || bottom > window.innerHeight) el.scrollIntoView({ block: 'center' });
  }));
}

// The list is drawn again where it was scrolled to (bench.js), with the
// cursor on the row that was pressed.
export function closeBeside(ws) {
  const row = `codeRow-${besideCode(ws)}`;
  ws.focusNext(row);
  ws.besideCode = null;
  keepAnswer(() => ws.render());
  bringIntoWindow(ws, row);
}

export function openBeside(ws, code) {
  ws.besideCode = code;
  ws.besideAll = false;
  ws.besideAt = performance.now();
  ws.focusNext('besideTitle');
  keepAnswer(() => ws.render());
  bringIntoWindow(ws, 'besideBack');
}

export function wireBeside(body, ws) {
  const code = besideCode(ws);
  if (!code || !$('#besideTitle', body)) return;
  $('#besideBack', body).onclick = () => closeBeside(ws);
  $('#besideOpen', body).onclick = () => ws.openCard(code);
  $('#besideApply', body).onclick = () => {
    if (performance.now() - ws.besideAt < DOUBLE_CLICK) return;
    const part = ws.chosen;
    const { added } = part ? ws.codePart(part, code, { draw: false }) : ws.addCode(code, { draw: false });
    document.getSelection()?.removeAllRanges(); // the bar over chosen words closes with them
    $('#codeField', body).value = ''; // what was typed to find the code is done with
    forgetTyped(ws);
    ws.focusNext('besideTitle');
    keepAnswer(() => ws.changed());
    ws.say(added ? `Coded “${code}”${part ? ' in the part you chose' : ''}.` : `These words already have “${code}”.`);
  };
  $('#besideAll', body)?.addEventListener('click', () => {
    ws.besideAll = !ws.besideAll;
    ws.focusNext('besideAll');
    keepAnswer(() => ws.render());
  });
}
