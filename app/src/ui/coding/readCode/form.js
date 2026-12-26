// Part of the coding screen (ui/coding/readCodeTab.js), split out by
// responsibility in plan 2's code-health day (Lane A, 9 Dec).
import { codeTint, codeTintWords } from '../../highlight.js';
import { rulerHtml } from '../../ruler.js';
import { groupWords, codebookName } from '../../../core/methods.js';
import { $, esc } from '../../dom.js';
import { plural } from '../../plural.js';
import { memoBlockHtml } from '../../memoBlock.js';
import { keepAnswer } from '../../keepDraft.js';
import { quoteText } from '../../../core/quotes.js';
import { partsOf, placeWords } from '../parts.js';
import { usesVariables, variableOf, valueVariables, valueNumber, isOrdinal, appliesTo, valueOn } from '../../../core/variables.js';
import { key } from './partsWiring.js';
import { waitingAttrs } from '../../computerWait.js';
import { promptName } from './scope.js';
import { bookButtonHtml } from './yourCodes.js';
import { definitionHtml, guidelineHereHtml, holdsRule } from './guidelineHere.js';
import { codeCounts, codeCountWords, countWords } from '../codeCount.js';

// Pressing a code opens its small card under the codes, over the page, so
// nothing moves (epic A1, option C). Taking a code off takes two presses.
// Design round 30: a code applied from a computer suggestion keeps a
// dashed edge (the computer's mark) until the person moves on from the answer.
export const chip = (ws, code) => {
  const tint = codeTint(ws.project.categories, code);
  const open = ws.peekCode === code;
  const suggested = ws.project.suggested.unseen(ws.answer(ws.current).id, code);
  return `<button class="code${open ? ' chosen' : ''}${suggested ? ' fromSuggestion' : ''}"${tint} data-peek="${esc(code)}" data-focus="chip-${esc(code)}" aria-expanded="${open}" aria-controls="peekCard">${esc(code)}${codeTintWords(ws.project.categories, code)}${suggested ? '<span class="srOnly">, applied from a suggestion</span>' : ''}</button>`;
};

// Design round 7, option C (round 6, T1 and T12): codes on the whole
// answer are chips; each coded part is a numbered row with its place and
// codes, the number matching the one after its words. In Graneheim and
// Lundman's kind the row also holds the condensed meaning unit, so the
// table on screen is theirs: meaning unit, condensed meaning unit, code.
// Design round 48: in quantitative content analysis each variable is a
// row under the answer with its values as one radio group (Neuendorf's
// coding form). Values on the answer show there, not as chips.
export function valueRows(ws) {
  if (formOn(ws) && wideBench()) return '';
  const answer = ws.answer(ws.current);
  // Design round 59: only the variables that apply to this answer's question.
  const variables = valueVariables(ws.project).filter((v) => appliesTo(v, answer.question));
  if (!variables.length) return '';
  const whole = ws.project.codes.wholeCodesOf(answer.id).map((c) => c.toLocaleLowerCase());
  const rows = variables.map((v) => {
    const values = v.codes.map((code) => {
      const on = whole.includes(code.toLocaleLowerCase());
      return `<button role="radio" class="${on ? 'on' : ''}" aria-checked="${on}" data-value="${esc(code)}" data-focus="value-${esc(v.id)}-${valueNumber(v, code)}"><span class="valueNo" aria-hidden="true">${valueNumber(v, code)}</span> ${esc(code)}</button>`;
    }).join('');
    // Design round 51: an ordinal variable reads lowest to highest.
    // The mark flows after the last value, also when the values wrap.
    const higher = isOrdinal(v) ? '<span class="small valueEnd" aria-hidden="true">→ higher</span>' : '';
    return `<div class="valueRow"><span class="valueName" id="var-${esc(v.id)}">${esc(v.name)}${isOrdinal(v) ? '<span class="srOnly"> (in order, lowest first)</span>' : ''}</span><div class="seg" role="radiogroup" data-arrows data-variable="${esc(v.id)}" aria-labelledby="var-${esc(v.id)}">${values}${higher}</div></div>`;
  }).join('');
  return `<div class="valueRows" role="group" aria-label="${esc(groupWords(ws.project.method).Many)}">${rows}</div>`;
}

// Design round 65 (9 Dec, laptop review after round 16): in quantitative
// content analysis the values under the answer made a block two windows
// tall that slid behind the code field (0 of 8 variables in view), while
// the side panel listed the same values a second time. The side panel's
// first view in this step is now the coding form (Neuendorf 2017; Riffe et
// al. 2019: the coding form beside the message): each variable a heading
// with its chosen value, its values one per line with a number and the
// answers that have each. Pressing a value applies it; a number key applies
// it and moves to the next variable. Yes-or-no codes follow, as before.
const wideBench = () => !window.matchMedia('(max-width:900px)').matches;
export const formOn = (ws) => usesVariables(ws.project.method) && formVariables(ws).length > 0;
function formVariables(ws) {
  const answer = ws.answer(ws.current);
  return valueVariables(ws.project).filter((v) => appliesTo(v, answer.question));
}

// Under the answer, one small button per variable with its value number (or
// a dash): which variables this answer still lacks, without scrolling the
// form (walk fix, from option C). Pressing one goes to it in the form.
export function formSummary(ws) {
  if (!formOn(ws) || !wideBench()) return '';
  const answer = ws.answer(ws.current);
  const items = formVariables(ws).map((v) => {
    const chosen = valueOn(ws.project, answer.id, v);
    return `<button class="formJump${chosen ? ' set' : ''}" data-form-jump="${esc(v.id)}" style="--c:var(${esc(v.colour)})" aria-label="${esc(v.name)}: ${chosen ? esc(chosen) : 'no value'}">${esc(v.name)} <b>${chosen ? valueNumber(v, chosen) : '–'}</b></button>`;
  }).join('');
  return `<div class="formSummary" data-arrows role="group" aria-label="Values on this answer">${items}</div>`;
}

// Backlog 12.11: what a value means could only be read once it was given. The
// switch shows every value's definition where the value is chosen (Krippendorff
// 2019: coders work from the written instructions, not from memory).
const definitionOf = (ws, code) => ws.project.codeCards.of(code).definition;
const valueMeaning = (ws, code) => (ws.valueDefinitions && definitionOf(ws, code) ? `<span class="valueMeaning small" data-own>${esc(definitionOf(ws, code))}</span>` : '');
const definitionsSwitch = (ws, variables) => (variables.some((v) => v.codes.some((code) => definitionOf(ws, code))) ? `<label class="toggle small"><input type="checkbox" id="valueDefinitions" data-focus="valueDefinitions"${ws.valueDefinitions ? ' checked' : ''}> Show definitions</label>` : '');

export function wireDefinitionsSwitch(body, ws) {
  $('#valueDefinitions', body)?.addEventListener('change', (event) => {
    ws.valueDefinitions = event.target.checked; // for this visit
    ws.focusNext('valueDefinitions');
    keepAnswer(() => ws.render());
  });
}

export function codingForm(ws) {
  const answer = ws.answer(ws.current);
  const counts = new Map(codeCounts(ws).map((c) => [c.code.toLocaleLowerCase(), c.count]));
  const variables = formVariables(ws);
  const most = Math.max(1, ...counts.values());
  const vars = variables.map((v) => {
    const chosen = valueOn(ws.project, answer.id, v);
    const values = v.codes.map((code) => {
      const on = Boolean(chosen) && chosen.toLocaleLowerCase() === code.toLocaleLowerCase();
      const n = counts.get(code.toLocaleLowerCase()) ?? 0;
      return `<button role="radio" class="formValue${on ? ' on' : ''}" aria-checked="${on}" data-value="${esc(code)}" data-focus="value-${esc(v.id)}-${valueNumber(v, code)}"><span class="valueNo" aria-hidden="true">${valueNumber(v, code)}</span><span class="codeName" data-own>${esc(code)}</span>${rulerHtml(n, most, v.colour)}<span class="n" aria-label="${countWords(ws, n)}">${n}</span>${valueMeaning(ws, code)}</button>`;
    }).join('');
    const now = chosen ? `<span class="formChosen">${valueNumber(v, chosen)} ${esc(chosen)}</span>` : '<span class="formChosen none">no value</span>';
    const order = isOrdinal(v) ? '<span class="srOnly"> (in order, lowest first)</span>' : '';
    return `<section class="formVar" style="--c:var(${esc(v.colour)})"><h3 class="formHead"><span id="var-${esc(v.id)}">${esc(v.name)}${order}</span>${now}</h3>
      <div class="formValues" role="radiogroup" data-arrows data-variable="${esc(v.id)}" aria-labelledby="var-${esc(v.id)}">${values}</div></section>`;
  }).join('');
  const inForm = new Set(variables.flatMap((v) => v.codes.map((c) => c.toLocaleLowerCase())));
  const loose = [...counts].filter(([code]) => !inForm.has(code) && !variableOf(ws.project, code));
  const named = (lower) => ws.project.codeNames().find((c) => c.toLocaleLowerCase() === lower) ?? lower;
  const yesNo = loose.length ? `<section class="formVar"><h3 class="formHead"><span>Yes-or-no codes</span></h3><ul class="codeRows" data-arrows aria-label="Yes-or-no codes">${loose.map(([lower, n]) => { const code = named(lower); return `<li><button class="codeRow" data-code-row="${esc(code)}" data-arrow-cell data-focus="codeRow-${esc(code)}"><span class="codeName" data-own>${esc(code)}</span>${rulerHtml(n, most)}<span class="n" aria-label="${countWords(ws, n)}">${n}</span></button></li>`; }).join('')}</ul></section>` : '';
  return `<div class="codingForm" role="group" aria-label="Coding form"><p class="small codesHead"><span class="srOnly">${esc(ws.studentName(ws.current))}, ${esc(promptName(ws, answer.question) || 'this answer')}: </span>${plural(variables.length, 'variable')} · answers with each value</p>${definitionsSwitch(ws, variables)}${vars}${yesNo}</div>
    ${bookButtonHtml(ws)}`;
}

export function codeChips(ws) {
  const answer = ws.answer(ws.current);
  const whole = ws.project.codes.wholeCodesOf(answer.id).filter((code) => !variableOf(ws.project, code));
  const parts = partsOf(answer, ws.project.codes.segmentsOf(answer.id));
  if (!whole.length && !parts.length) return ws.project.words('<span class="small">No codes yet.</span>');
  // Design round 64: the condensed meaning units sit above the code field
  // (meaningUnitsView.js); a meaning unit with no code yet shows here too.
  const rows = parts.map((part, k) => {
    const n = k + 1;
    const codes = part.codes.length ? part.codes.map((code) => chip(ws, code)).join('') : `<span class="small">${part.unit ? ws.project.words('No code yet') : ''}</span>`;
    return `<li class="partRow" data-part="${n}"><span class="partNo" aria-hidden="true">${n}</span><span class="srOnly">Part ${n}, </span><span class="small partWhere">${esc(placeWords(answer, [part]))}</span><span class="codes" data-arrows>${codes}</span></li>`;
  }).join('');
  return `${whole.length ? `<span class="codes" data-arrows>${whole.map((code) => chip(ws, code)).join('')}</span>` : ''}${parts.length ? `<ol class="partList" aria-label="Coded parts">${rows}</ol>` : ''}`;
}

export function peekCard(ws) {
  const code = ws.peekCode;
  if (!code) return '';
  const { definition } = ws.project.codeCards.of(code);
  const answer = ws.answer(ws.current);
  const onWhole = ws.project.codes.onWhole(answer.id, code);
  return `<div class="peek${holdsRule(ws) ? ' withRule' : ''}" id="peekCard" role="dialog" aria-label="${codebookName(ws.project.method) === 'codebook' ? 'Codebook' : 'Coding guideline'} entry for ${esc(code)}">
    <div class="peekHead"><b>${esc(code)}</b><span class="small">${codeCountWords(ws, code)}</span></div>
    ${definitionHtml(ws, code) || `<p class="small">${definition ? esc(definition) : `No definition yet. Open ${ws.keepsCodebook() ? 'it in the codebook' : ws.project.words('the code')} to write one.`}</p>`}
    ${guidelineHereHtml(ws, code, answer.id)}
    ${segmentRows(ws, answer, code, !onWhole)}
    <div class="nav">${onWhole ? '<button class="btn small away" id="peekRemove" data-focus="peekOpen">Remove from this answer</button>' : ''}<button class="btn small go" id="peekCardOpen"${onWhole ? '' : ' data-focus="peekOpen"'}>${ws.keepsCodebook() ? `Open in ${codebookName(ws.project.method)}` : ws.project.words('Open the code')}</button>${holdsRule(ws) ? '' : `<button class="btn small show" id="peekClose" ${waitingAttrs(ws)}>${ws.closeSearchLabel()}</button>`}</div>
  </div>`;
}

// The parts of this answer that have the code, each with its words as
// they show (placeholders and all) and its own Remove. (Condensing is on
// the part's row under the answer.)
function segmentRows(ws, answer, code, focusFirst) {
  const segments = ws.project.codes.segmentsOf(answer.id).filter((s) => s.codes.some((c) => c.toLocaleLowerCase() === code.toLocaleLowerCase()));
  if (!segments.length) return '';
  const rows = segments.map((s, k) => {
    const words = quoteText(ws.project.deid, { ...s, personId: answer.personId }, answer.text);
    const quoted = ws.project.quotes.ofAnswer(answer.id).some((q) => q.from === s.from && q.to === s.to);
    return `<li><q>${esc(words)}</q>
      <div class="nav"><button class="btn small make" data-quote-seg="${esc(s.id)}" data-focus="quote-${esc(s.id)}"${quoted ? ' disabled' : ''}>${quoted ? 'Kept as a quote' : 'Use as quote'}</button><button class="btn small away" data-uncode="${esc(s.id)}" data-focus="${focusFirst && k === 0 ? 'peekOpen' : `uncode-${esc(s.id)}`}">Remove from these words</button></div></li>`;
  }).join('');
  return `<p class="small">On ${segments.length === 1 ? 'these words' : `${segments.length} parts`} of the answer:</p><ul class="segList">${rows}</ul>`;
}

export function answerMemos(ws) {
  const about = { kind: 'answer', ref: ws.answer(ws.current).id };
  return memoBlockHtml(about, ws.memosAbout(about), ws.memoWriting, { heading: 'Memos on this answer' });
}
