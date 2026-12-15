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
import { UNIT_ROLES, REASONS, REASON_NAMES, reasonsFor, meaningUnitsOf, condensedOf, relevanceOf, unitCounts, wholeUnit } from '../../core/meaningUnits.js';
import { partsOf, placeWords } from './parts.js';
import { hasSentences } from './readCode/similar.js';

const key = (letter) => `<kbd class="keyHint" aria-hidden="true">${letter}</kbd>`;
export const condenses = (ws) => rulesFor(ws.project).condense === 'on';
// Design round 59 turned sentence choosing off on short survey files; where
// the kind condenses meaning units, choosing a sentence is its core move, so
// it stays on (week 5: Graneheim readers could not see how to split an
// answer). One-sentence answers offer no sentences either way.
export const choosesSentences = (ws) => condenses(ws) || !ws.isSurveyFile();
export const marksNotRelevant = (ws) => Boolean(ws.project.method) && (toolOn(ws.project, 'noCodeFits') || rulesFor(ws.project).relevance === 'selection criterion');
const fieldId = (unit) => `condensed-${unit.segment ?? 'whole'}`;

// Walk change 2: one line under the field on the first answers (it
// changes only on moving to another answer, so nothing moves while coding).
// Six-week plan, week 5: Graneheim readers could not see how to split an
// answer, so the hint starts with it where the answer has sentences to choose.
function hintHtml(ws) {
  if ((ws.project.judgedAnswers?.size ?? 0) >= 3) return '';
  // Plan 4, week 3 (Graneheim at 1366 x 768): one line; how to condense is
  // the field's placeholder, so the answer keeps more than two lines.
  if (!(choosesSentences(ws) && hasSentences(ws.answer(ws.current).text))) return '';
  return '<p class="small condenseHint" id="condenseHint">Click a sentence to make it a meaning unit of its own.</p>';
}

// Walk change 5: progress on the step in counts.
function countsHtml(ws) {
  const answers = ws.answers.map((a) => ({ id: String(a.id), text: a.text }));
  const c = unitCounts({ answers, codes: ws.project.codes, judgements: ws.project.judgements, judged: ws.project.judgedAnswers ?? ws.project.readAnswers });
  // The line is always there, so the first code does not push the field down.
  if (!c.units) return '<p class="small unitCounts" id="unitCounts">No meaning units coded or condensed yet</p>';
  // Six-week plan, week 5: "4 meaning units" read as this answer's; the
  // line says it counts the whole step, and "left as written" (units less
  // condensed) is not repeated.
  return `<p class="small unitCounts" id="unitCounts">All answers: ${c.units} meaning unit${c.units === 1 ? '' : 's'}, ${c.condensed} condensed (Graneheim and Lundman 2004)${c.relevantUncoded ? ` · ${c.relevantUncoded} marked relevant, no code yet` : ''}</p>`;
}

// The answer's meaning units, each with its condensed meaning unit field.
export function unitsHtml(ws) {
  if (!condenses(ws)) return '';
  const answer = ws.answer(ws.current);
  const units = meaningUnitsOf({ id: String(answer.id), text: answer.text }, ws.project.codes, ws.project.judgements);
  const parts = partsOf(answer, ws.project.codes.segmentsOf(answer.id));
  const rows = units.map(({ unit }) => {
    const segment = unit.segment != null ? ws.project.codes.segmentById(unit.segment) : null;
    const n = segment ? parts.indexOf(segment) + 1 : 0;
    const where = segment ? `<span class="partNo" aria-hidden="true">${n}</span><span class="small partWhere">${esc(placeWords(answer, [segment]))}</span>` : '<span class="small partWhere">Whole answer</span>';
    const name = segment ? `part ${n}` : 'the whole answer';
    return `<li class="unitRow">${where}
      <label class="srOnly" for="${fieldId(unit)}">Condensed meaning unit for ${name}</label>
      <input class="field condenseField" id="${fieldId(unit)}" data-unit-answer="${esc(unit.answer)}" data-unit-segment="${esc(unit.segment ?? '')}" data-focus="${fieldId(unit)}" value="${esc(condensedOf(ws.project.judgements, unit))}" autocomplete="off" placeholder="Condensed meaning unit: fewer words, close to the text, or empty" aria-describedby="condenseHint unitCounts"></li>`;
  }).join('');
  return `<div class="meaningUnits"><ol class="unitList" aria-label="Meaning units">${rows}</ol>${hintHtml(ws)}${countsHtml(ws)}${LANGUAGE_HELP}</div>`;
}

// Backlog 3.3: condensing answers written in another language than the
// report. Behind Help, as every explanation is (design round 23).
const LANGUAGE_HELP = '<p data-help="Condensing in another language">Answers in Norwegian and a report in English: condense in the language of the answers as long as you can, so meaning is not lost in translation, and translate at the category or theme (van Nes and colleagues 2010). If you condense in English, the condensed meaning unit is also your translation: say so in the methods section.</p>';

// The first empty condensed field, where the cursor lands after Next.
export const firstUnitField = (body) => $$('.condenseField', body).find((f) => !f.value) ?? null;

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

// next(): moves on to the next answer after a mark.
export function wireUnits(body, ws, next) {
  const fields = $$('.condenseField', body);
  const keep = (field) => {
    const unit = { answer: field.dataset.unitAnswer, ...(field.dataset.unitSegment ? { segment: field.dataset.unitSegment } : {}) };
    if (ws.project.condenseUnit(unit, field.value, ws.studentName(ws.current).toLowerCase())) ws.save();
  };
  fields.forEach((field, i) => {
    field.onchange = () => keep(field);
    field.onkeydown = (event) => {
      if (event.key !== 'Enter' && event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      if (event.key === 'Enter') keep(field);
      (fields[i + 1] ?? $('#codeField', body))?.focus();
    };
  });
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
      next();
    };
  }
  $('#relevantAgain', body)?.addEventListener('click', () => {
    ws.project.markUnit(wholeUnit(answerId), null, null, label.toLowerCase());
    ws.focusNext('notRelevant');
    ws.changed();
  });
}

