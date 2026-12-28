// Answers no code fits (directed content analysis, Hsieh and Shannon
// 2005): text that the codebook from theory could not code is found and
// coded afterwards, with a new code or, on a second look, a codebook code.
// One item at a time, like the second part of focused coding. Keys: a
// number gives that codebook code, N goes to the Not relevant reasons, J
// leaves the item for later.
// Design round 64 (D4, D6): one saved queue, the residue as the chosen
// strategy defines it (meaningUnits.residueOf): answers read with no code,
// meaning units marked relevant or made by hand with no code yet, and the
// uncoded sentences of coded answers when coding at once. Each item: a
// code, Not relevant with a reason (the question beside it, so a short
// real answer is not called a non-answer by mistake), or Leave for later
// (saved; such items come last).
import { $, $$, esc } from '../dom.js';
import { plural } from '../plural.js';
import { partsDecorator } from './parts.js';
import { attachCodeSuggest } from '../codeSuggest.js';
import { shownHtml } from '../shownText.js';
import { answersLeftBehind } from '../../core/readForCoding.js';
import { rulesFor } from '../../core/kindRules.js';
import { residueOf, STRATEGY, REASON_NAMES, UNIT_ROLES, reasonsFor } from '../../core/meaningUnits.js';

const key = (letter) => `<kbd class="keyHint" aria-hidden="true">${letter}</kbd>`;
// Backlog 7.8 (real size, 91 codes): one button per code made a wall of
// 46 and more to press. The nine codes used most get buttons and keys 1 to
// 9 (look-up lists show the top few, design round 24); every other code is
// offered as you type in the code field, as on the coding screen.
const SHORTCUTS = 9;
export function shortcutCodes(codes) {
  const names = codes.names();
  if (names.length <= SHORTCUTS) return names;
  const uses = new Map(names.map((n) => [n, codes.answersWith(n).length]));
  return [...names].sort((a, b) => uses.get(b) - uses.get(a)).slice(0, SHORTCUTS);
}

const strategyOf = (project) => rulesFor(project).strategy ?? STRATEGY.AT_ONCE;

// The residue, in reading order.
export function residueItems(ws) {
  const answers = ws.order.map((i) => ws.answers[i]).map((a) => ({ id: String(a.id), text: a.text }));
  return residueOf({ answers, codes: ws.project.codes, judgements: ws.project.judgements, judged: answersLeftBehind(ws.project), strategy: strategyOf(ws.project) });
}

// Kept for the methods draft and older callers: answers read with no code.
export const answersNoCodeFits = (ws) => residueItems(ws).filter((item) => item.why === 'no code' && item.unit.segment == null).map((item) => item.unit.answer);

export function renderNoCodeTab(body, ws) {
  body.innerHTML = `<div class="focusedStep">
    <section class="box" aria-labelledby="noCodeTitle">${queueHtml(ws)}</section>
  </div>`;
  wire(body, ws);
}

const WHY = {
  'no code': 'Read, no code yet.',
  relevant: 'Marked relevant, no code yet.',
  rest: 'Coded in part. The underlined sentence and the others without a mark have no code.',
};

// The answer with its parts marked; for the rest of a coded answer, its
// first sentence without a code underlined.
function textHtml(ws, item, answer) {
  const near = item.why === 'rest' ? item.sentences[0] : null;
  return shownHtml(ws.project, answer, partsDecorator(ws, answer, { open: null, sentences: false, near }));
}

function undoHtml(ws) {
  return ws.noCodeUndo ? `<p class="small" role="status">${esc(ws.noCodeUndo.said)} <button class="btn small" id="noCodeUndo" data-focus="noCodeUndo">Undo</button></p>` : '';
}

function queueHtml(ws) {
  const { project } = ws;
  const items = residueItems(ws);
  const marking = strategyOf(project) === STRATEGY.MARK_FIRST;
  const head = `<h3 id="noCodeTitle">${plural(items.length, 'item')} to look at</h3>`;
  if (!project.readAnswers.size && !items.length) return `${head}<p>You have not read any answers yet. Code the answers first; ${marking ? project.words('what you mark relevant and leave without a code comes here') : project.words('what you leave without a code comes here')}.</p>`;
  if (!items.length) return `${head}${undoHtml(ws)}<p>${marking ? project.words('Everything you marked relevant has a code.') : project.words('Everything you have read has a code or is marked not relevant.')}</p>`;
  const item = items[0];
  const i = ws.indexById.get(item.unit.answer);
  const answer = ws.answers[i];
  const codes = shortcutCodes(project.codes);
  const more = project.codes.names().length > codes.length;
  const codable = item.why !== 'rest';
  const question = answer.question ? `<p class="small noCodeQuestion"><b>Question:</b> ${esc(project.deid.shown(String(answer.question), null))}</p>` : '';
  return `${head}${undoHtml(ws)}
    <div class="recodeCard" data-answer="${esc(item.unit.answer)}" data-segment="${esc(item.unit.segment ?? '')}" data-why="${esc(item.why)}">
      <p class="small">${ws.answerSourceHtml(i)} · ${esc(WHY[item.why])}${item.later ? ' You left it for later.' : ''}</p>
      ${question}
      <p class="quote recodeQuote" tabindex="-1" data-focus="noCodeQuote">${textHtml(ws, item, answer)}</p>
      ${codable ? `<form class="noCodeNew" id="noCodeForm">
        <label class="small" for="noCodeField">Code</label>
        <div class="nav"><input class="field" id="noCodeField" data-focus="noCodeField" autocomplete="off">
        <button class="btn small make" type="submit" data-focus="noCodeAdd">${project.words('Apply code')}</button></div>
      </form>
      ${codes.length ? `<p class="small">${more ? project.words('Or one of the codes you use most:') : project.words('Or a code you already have:')}</p>
      <div class="nav recodeButtons" role="group" data-arrows aria-label="${more ? project.words('The codes you use most') : project.words('Codes you already have')}">
        ${codes.map((code, k) => `<button class="btn small make" data-apply="${esc(code)}" data-focus="apply-${k}"${k < 9 ? ` aria-keyshortcuts="${k + 1}"` : ''}>${esc(code)}${k < 9 ? ` ${key(k + 1)}` : ''}</button>`).join('')}
      </div>` : ''}`
      : `<div class="nav"><button class="btn small go" id="noCodeOpen" data-focus="noCodeOpen">Code it in the answer</button>
        <button class="btn small decide" id="noCodeRest" data-focus="noCodeRest">The rest of this answer is not relevant</button></div>`}
      ${codable ? `<div class="nav notRelevant" role="group" aria-label="Not relevant" aria-keyshortcuts="N"><span class="small">Not relevant:</span>
        ${reasonsFor(rulesFor(ws.project)).map((reason, k) => `<button class="btn small decide" data-reason="${esc(reason)}" data-focus="reason-${k}">${esc(REASON_NAMES[reason])}</button>`).join('')}</div>` : ''}
      <div class="nav"><button class="btn small" id="noCodeLater" data-focus="noCodeLater" aria-keyshortcuts="J">Leave for later ${key('J')}</button></div>
    </div>`;
}

function wire(body, ws) {
  const { project } = ws;
  $('#noCodeUndo', body)?.addEventListener('click', () => {
    const { unit, before } = ws.noCodeUndo;
    project.markUnit(unit, before?.role ?? null, before?.value ?? null, '');
    ws.noCodeUndo = null;
    ws.focusNext('noCodeQuote');
    ws.changed();
  });
  const card = $('.recodeCard', body);
  if (!card) return;
  const unit = { answer: card.dataset.answer, ...(card.dataset.segment ? { segment: card.dataset.segment } : {}) };
  const label = ws.studentName(ws.indexById.get(unit.answer));
  const done = (focus, said, undo = null) => { ws.noCodeUndo = undo; ws.focusNext(focus); ws.changed(); ws.say(said); };
  const apply = (code, focus) => {
    const name = code.trim();
    if (!name) { ws.say(project.words('Write the new code first.')); return; }
    const segment = unit.segment ? project.codes.segmentById(unit.segment) : null;
    const added = segment ? project.codeSegment(unit.answer, segment.from, segment.to, name).code : project.codeAnswer(unit.answer, name);
    if (added !== null) project.history.add(`Applied “${name}” to an answer no code fit (${label.toLowerCase()})`);
    done(focus, project.words`Applied the code “${name}” to the ${segment ? 'meaning unit' : 'answer'} from ${label}.`);
  };
  const mark = (role, value, said, focus) => {
    const before = project.unitMark(unit);
    project.markUnit(unit, role, value, label.toLowerCase());
    done(focus, said, { unit, before, said });
  };
  const field = $('#noCodeField', body);
  if (field) {
    // Typed and not applied, it is there again when the answer comes back.
    ws.noCodeTyped ??= new Map();
    const place = `${unit.answer}|${unit.segment ?? ''}`;
    field.value = ws.noCodeTyped.get(place) ?? '';
    field.addEventListener('input', () => ws.noCodeTyped.set(place, field.value));
  }
  attachCodeSuggest(field, () => project.codeNames());
  $('#noCodeForm', body)?.addEventListener('submit', (event) => { event.preventDefault(); apply($('#noCodeField', body).value, 'noCodeField'); });
  for (const button of $$('[data-apply]', body)) button.onclick = () => apply(button.dataset.apply, 'noCodeQuote');
  for (const button of $$('[data-reason]', body)) {
    button.onclick = () => mark(UNIT_ROLES.NOT_RELEVANT, button.dataset.reason, `Marked not relevant (${REASON_NAMES[button.dataset.reason].toLowerCase()}): the ${unit.segment ? 'meaning unit' : 'answer'} from ${label}.`, 'noCodeQuote');
  }
  $('#noCodeRest', body)?.addEventListener('click', () => mark(UNIT_ROLES.REST, null, `The rest of the answer from ${label} is marked not relevant.`, 'noCodeQuote'));
  const later = () => mark(UNIT_ROLES.LATER, null, `Left for later: the ${unit.segment ? 'meaning unit' : 'answer'} from ${label}. It comes back at the end.`, 'noCodeQuote');
  $('#noCodeLater', body).onclick = later;
  $('#noCodeOpen', body)?.addEventListener('click', () => ws.go(ws.indexById.get(unit.answer))); // go() opens the coding view
  const codes = shortcutCodes(project.codes);
  document.onkeydown = (event) => {
    if (event.target.closest('input, select, textarea') || event.metaKey || event.ctrlKey || event.altKey) return;
    const k = event.key.toLowerCase();
    const n = Number(k);
    if ($('#noCodeForm', body) && Number.isInteger(n) && n >= 1 && n <= Math.min(9, codes.length)) { event.preventDefault(); apply(codes[n - 1], 'noCodeQuote'); }
    else if (k === 'n') { const first = $('[data-reason]', body); if (first) { event.preventDefault(); first.focus(); } }
    else if (k === 'c' && field) { event.preventDefault(); field.focus(); } // C is the code field on every step
    else if (k === 'j' && !event.repeat) { event.preventDefault(); later(); }
  };
}
