// Design round 64 (story B8): meaning units on the coding screen. Where
// the kind condenses (Graneheim and Lundman 2004), each meaning unit of
// the answer has a condensed meaning unit field between the answer and the
// code field, in the same place on every answer, so nothing moves. Empty
// is allowed: "not all texts need to be condensed" (Lindgren, Lundman and
// Graneheim 2020); Enter or Esc in an empty field goes on to the code
// field. In kinds with a residue step, Not relevant (N) beside Next answer
// marks the answer with a reason, the question in view, and moves on.
import { $, $$, esc } from '../dom.js';
import { rulesFor } from '../../core/kindRules.js';
import { toolOn } from '../../core/route.js';
import { UNIT_ROLES, REASONS, REASON_NAMES, reasonsFor, condensedOf, relevanceOf, unitCounts, wholeUnit, partUnit } from '../../core/meaningUnits.js';
import { partsOf, placeWords } from './parts.js';
import { waitsForPart } from './readCode/unitFirst.js';
import { askWhichPart, keepTypedUnit, takeTypedUnit, typedUnitHere } from './readCode/typedCode.js';

const key = (letter) => `<kbd class="keyHint" aria-hidden="true">${letter}</kbd>`;
export const condenses = (ws) => rulesFor(ws.project).condense === 'on';
export const marksNotRelevant = (ws) => Boolean(ws.project.method) && (toolOn(ws.project, 'noCodeFits') || rulesFor(ws.project).relevance === 'selection criterion');

// { units, condensed, … } over the whole file; no units where the method
// condenses none. The step, the list of steps and the report say these.
export function meaningUnitCounts(ws) {
  if (!condenses(ws)) return { units: 0, condensed: 0 };
  return unitCounts({ answers: ws.answers.map((a) => ({ id: String(a.id), text: a.text })), codes: ws.project.codes, judgements: ws.project.judgements });
}

// Walk change 5: progress on the step in counts. It stands under the work
// (plan 5, week 3), so the answer has the room above the fields.
export function unitCountsHtml(ws) {
  if (!condenses(ws)) return '';
  const c = meaningUnitCounts(ws);
  // The line is always there, so the first code does not push the field down.
  if (!c.units) return '<p class="small unitCounts" id="unitCounts">No meaning units coded or condensed yet</p>';
  // Six-week plan, week 5: "4 meaning units" read as this answer's; the
  // line says it counts the whole step, and "left as written" (units less
  // condensed) is not repeated.
  return `<p class="small unitCounts" id="unitCounts">All answers: ${c.units} meaning unit${c.units === 1 ? '' : 's'}, ${c.condensed} condensed${c.relevantUncoded ? ` · ${c.relevantUncoded} marked relevant, no code yet` : ''}</p>`;
}

const IN_FEWER_WORDS = 'In fewer words';

// The condensed meaning unit of what is chosen at the code field: the whole
// answer, or a part of it (plan 5, week 3; a panel reader asked whether to
// choose the unit before condensing it). The method's order: choose the
// meaning unit, condense it, code it. Always in the same place.
export function chosenUnitHtml(ws) {
  if (!condenses(ws)) return '';
  return `<div class="meaningUnits unitRow"><label class="small" for="condensed-whole">Condensed meaning unit</label>
      <input class="field condenseField" id="condensed-whole" data-focus="condensed-whole" value="${esc(condensedChosen(ws))}" autocomplete="off" placeholder="${IN_FEWER_WORDS}" aria-describedby="partWhere unitCounts">${LANGUAGE_HELP}</div>
    <p class="small wholeCondensed" id="wholeCondensed" hidden></p>`;
}

// What was condensed for the whole answer, while a part with no condensed
// words of its own is chosen. The words left the field when a part was chosen
// after them, and nothing said where they were (backlog 22.3, 28 Dec 2026).
// Only then does it take room from the answer above. It keeps its height
// while words are typed for the part, so the fields under it stay.
function wholeCondensedHtml(ws) {
  if (!ws.chosen || condensedChosen(ws)) return '';
  const words = condensedOf(ws.project.judgements, wholeUnit(ws.chosen.answerId));
  if (!words) return '';
  const place = placeWords(ws.answer(ws.current), [ws.chosen]);
  return `<span>Whole answer: “<span data-own>${esc(words)}</span>”</span><button type="button" class="btn small" id="moveCondensed" data-focus="moveCondensed">Move to ${esc(place)}</button>`;
}

function drawWholeCondensed(body, ws) {
  const line = $('#wholeCondensed', body);
  line.innerHTML = wholeCondensedHtml(ws);
  line.hidden = !line.innerHTML;
  const move = $('#moveCondensed', line);
  if (move) move.onclick = () => moveCondensedHere(ws);
}

function moveCondensedHere(ws) {
  const { answerId, from, to } = ws.chosen;
  const whole = wholeUnit(answerId);
  const words = condensedOf(ws.project.judgements, whole);
  const who = ws.studentName(ws.current).toLowerCase();
  const segment = segmentOf(ws, ws.chosen) ?? ws.project.makeUnit(answerId, from, to);
  ws.project.condenseUnit(whole, '', who);
  ws.project.condenseUnit(partUnit(segment), words, who);
  ws.aboutThisAnswer('Moved the condensed meaning unit');
  ws.focusNext('codeField');
  ws.changed();
  ws.say('Moved to the chosen part.');
}

const segmentOf = (ws, place) => ws.project.codes.segmentsOf(place.answerId).find((s) => s.from === place.from && s.to === place.to);

function condensedChosen(ws) {
  if (waitsForPart(ws)) return typedUnitHere(ws);
  if (!ws.chosen) return condensedOf(ws.project.judgements, wholeUnit(ws.answer(ws.current).id));
  const segment = segmentOf(ws, ws.chosen);
  return segment ? condensedOf(ws.project.judgements, partUnit(segment)) : '';
}

const LONGEST_CODE = 60; // characters; longer condensed words are not a code

// The condensed words, where the chosen unit has no code yet and they are
// short enough to be one; otherwise ''.
export function wordsForCode(ws) {
  if (!condenses(ws) || waitsForPart(ws)) return '';
  const words = condensedChosen(ws).trim();
  const coded = ws.chosen ? segmentOf(ws, ws.chosen)?.codes.length : ws.project.codes.wholeCodesOf(ws.answer(ws.current).id).length;
  return coded || words.length > LONGEST_CODE ? '' : words;
}

// The field follows when another part, or the whole answer, is chosen. Words
// typed before the choice are for what is chosen now, after any it has.
export function showChosenUnit(body, ws) {
  const field = $('#condensed-whole', body);
  if (!field) return;
  const typed = waitsForPart(ws) ? '' : takeTypedUnit(ws).trim();
  field.value = [condensedChosen(ws), typed].filter(Boolean).join('; ');
  if (typed) keepChosen(ws, field);
  drawWholeCondensed(body, ws);
}

// Keeps what is written for the chosen unit. A part becomes a meaning unit
// of its own with its first condensed words.
function keepChosen(ws, field) {
  if (waitsForPart(ws)) return;
  const { answerId } = ws.chosen ?? { answerId: ws.answer(ws.current).id };
  const segment = ws.chosen && (segmentOf(ws, ws.chosen) ?? (field.value.trim() && ws.project.makeUnit(answerId, ws.chosen.from, ws.chosen.to)));
  if (ws.chosen && !segment) return;
  const unit = segment ? partUnit(segment) : wholeUnit(answerId);
  if (ws.project.condenseUnit(unit, field.value, ws.studentName(ws.current).toLowerCase())) ws.save();
}

// The parts already marked in this answer, each with its condensed meaning
// unit, under the work.
export function partUnitsHtml(ws) {
  if (!condenses(ws)) return '';
  const answer = ws.answer(ws.current);
  const parts = partsOf(answer, ws.project.codes.segmentsOf(answer.id));
  if (!parts.length) return '';
  const rows = parts.map((segment, k) => {
    const id = `condensed-${segment.id}`;
    return `<li class="unitRow"><span class="partNo" aria-hidden="true">${k + 1}</span><span class="small partWhere">${esc(placeWords(answer, [segment]))}</span>
      <label class="srOnly" for="${id}">Condensed meaning unit for part ${k + 1}</label>
      <input class="field condenseField" id="${id}" data-part-unit="${esc(segment.id)}" data-focus="${id}" value="${esc(condensedOf(ws.project.judgements, partUnit(segment)))}" autocomplete="off" placeholder="Condensed meaning unit, fewer words" aria-describedby="unitCounts"></li>`;
  }).join('');
  return `<ol class="unitList" aria-label="Meaning units">${rows}</ol>`;
}

// Backlog 3.3: condensing answers written in another language than the
// report. Behind Help, as every explanation is (design round 23).
const LANGUAGE_HELP = '<p data-help="Condensing in another language">Answers in Norwegian and a report in English: condense in the language of the answers as long as you can, so meaning is not lost in translation, and translate at the category or theme (van Nes et al. 2010). If you condense in English, the condensed meaning unit is also your translation: say so in the methods section.</p>';

function notRelevantButton(ws) {
  return `<button class="btn small decide" id="notRelevant" data-focus="notRelevant" aria-keyshortcuts="N" aria-expanded="${Boolean(ws.notRelevantOpen)}" aria-controls="notRelevantRow">Not relevant ${key('N')}</button>`;
}

// Walk change 6: the reasons with the question beside them.
// A non-answer set aside where a computer list showed it (design round
// "Short answers and non-answers", 9 Dec) shows here in every method, so
// it can be undone where the answer is read.
export function notRelevantHtml(ws) {
  const answer = ws.answer(ws.current);
  const mark = relevanceOf(ws.project.judgements, wholeUnit(answer.id));
  if (!marksNotRelevant(ws) && mark?.value !== REASONS.NON_ANSWER) return '';
  if (mark?.role === UNIT_ROLES.NOT_RELEVANT) {
    return `<p class="small notRelevantLine" id="notRelevantRow">Marked not relevant: ${esc(REASON_NAMES[mark.value] ?? mark.value)}. <button class="btn small" id="relevantAgain" data-focus="relevantAgain">Undo</button></p>`;
  }
  if (!ws.notRelevantOpen) return `<div class="nav notRelevantRow" id="notRelevantRow">${notRelevantButton(ws)}</div>`;
  const question = ws.corpus?.questionName?.(answer.question) || answer.question;
  const criterion = rulesFor(ws.project).relevance === 'selection criterion' && ws.project.selection?.criterion;
  const lead = criterion ? `Against your selection criterion (“${esc(criterion)}”), this answer is:` : question ? `To “${esc(String(question))}”, this answer is:` : 'This answer is:';
  return `<div class="nav notRelevantRow" id="notRelevantRow" role="group" aria-label="Why is this answer not relevant?">
    <span class="small">${lead}</span>
    ${reasonsFor(rulesFor(ws.project)).map((reason, k) => `<button class="btn small decide" data-reason="${esc(reason)}" data-focus="reason-${k}">${esc(REASON_NAMES[reason])}</button>`).join('')}
    <button class="btn small" id="notRelevantCancel" data-focus="notRelevant">Cancel</button></div>`;
}

export function openNotRelevant(ws) {
  if (!marksNotRelevant(ws)) return false;
  ws.notRelevantOpen = true;
  ws.focusNext('reason-0');
  ws.render();
  return true;
}

// Enter keeps the words and goes to the next field; Esc only goes there.
// Shift+Enter keeps them and goes on from the answer, as in the code field.
// asks(): whether Enter first asks about the words.
function wireField(field, keep, nextField, goOn, asks = () => false) {
  field.onchange = keep;
  field.onkeydown = (event) => {
    if (event.key !== 'Enter' && event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    if (event.key === 'Enter' && asks()) return;
    if (event.key === 'Enter') keep();
    if (event.key === 'Enter' && event.shiftKey) { if (!event.repeat) goOn(); return; }
    nextField()?.focus();
  };
}

// afterMark(): moves on to the next answer; goOn(): what Shift+Enter does.
export function wireUnits(body, ws, { afterMark, goOn }) {
  const chosen = $('#condensed-whole', body);
  if (chosen) {
    wireField(chosen, () => keepChosen(ws, chosen), () => $('#codeField', body), goOn, () => {
      if (!waitsForPart(ws) || !chosen.value.trim()) return false;
      askWhichPart(ws);
      return true;
    });
    chosen.oninput = () => {
      ws.arrowsChoose = false;
      if (waitsForPart(ws)) keepTypedUnit(ws, chosen.value);
      if (chosen.value) $('#wholeCondensed', body).textContent = ''; else drawWholeCondensed(body, ws);
    };
    drawWholeCondensed(body, ws);
  }
  const parts = $$('[data-part-unit]', body);
  parts.forEach((field, i) => wireField(field, () => {
    const segment = ws.project.codes.segmentById(field.dataset.partUnit);
    if (segment && ws.project.condenseUnit(partUnit(segment), field.value, ws.studentName(ws.current).toLowerCase())) ws.save();
  }, () => parts[i + 1] ?? $('#codeField', body), goOn));
  $('#notRelevant', body)?.addEventListener('click', () => {
    ws.notRelevantOpen = !ws.notRelevantOpen;
    ws.focusNext(ws.notRelevantOpen ? 'reason-0' : 'notRelevant');
    ws.render();
  });
  $('#notRelevantCancel', body)?.addEventListener('click', () => { ws.notRelevantOpen = false; ws.focusNext('notRelevant'); ws.render(); });
  const answerId = String(ws.answer(ws.current).id);
  const label = ws.studentName(ws.current);
  for (const button of $$('[data-reason]', body)) {
    button.onclick = () => {
      ws.notRelevantOpen = false;
      ws.project.markUnit(wholeUnit(answerId), UNIT_ROLES.NOT_RELEVANT, button.dataset.reason, label.toLowerCase());
      ws.say(`Marked not relevant (${REASON_NAMES[button.dataset.reason].toLowerCase()}): the answer from ${label}. It is listed in the analysis table.`);
      afterMark();
    };
  }
  $('#relevantAgain', body)?.addEventListener('click', () => {
    ws.project.markUnit(wholeUnit(answerId), null, null, label.toLowerCase());
    ws.focusNext('notRelevant');
    ws.changed();
  });
}

