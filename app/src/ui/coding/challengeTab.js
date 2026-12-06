// Negative cases (negative case analysis, internally "challenge"): the computer's first appearance in the code-first way
// of working. For one code it shows, one answer at a time, answers close
// in meaning that are not coded, and coded answers unlike the rest. The
// person decides each, with an optional "why" for the project history.
// No agreement score or percentage, anywhere.
import { readyLineHtml } from './readyLine.js';
import { $, $$, esc } from '../dom.js';
import { plural } from '../plural.js';
import { closenessLabel } from '../../core/closeness.js';
import { markedHtml } from './parts.js';

const PREVIEWS = 2; // later answers shown under the first, without buttons

function shared(ws, i, j) {
  const words = ws.sharedWords.between(i, j);
  return words.length ? ` · words in common: ${words.map((w) => `<span class="shared">${esc(w)}</span>`).join(', ')}` : '';
}

function whyField(id) {
  return `<label class="whyNote"><span class="small">Why (optional, kept in the audit trail)</span>
    <input class="field" id="${id}" data-focus="${id}" autocomplete="off"></label>`;
}

// "3 students wrote this" when answers with the same words are one decision.
function sameNote(ws, item) {
  if (item.same.length < 2) return ` · ${esc(ws.studentName(item.index))}`;
  const students = new Set(item.same.map((i) => ws.answer(i).personId)).size;
  return ` · ${students > 1 ? `${students} students wrote this` : `${item.same.length} answers say this`}`;
}

function closeList(ws, code, list) {
  const head = `<h2>Close in meaning, but not coded “${esc(code)}”</h2>`;
  if (!list.length) return `${head}<p class="small" tabindex="-1" data-focus="closeEnd">No answer without this code is close in meaning to the coded ones.</p>`;
  const [first, ...rest] = list;
  const card = `<div class="proposal first">
      <p>${markedHtml(ws, ws.answer(first.index), code)}</p>
      <small class="small">${closenessLabel(first.similarity)}${shared(ws, first.index, first.nearest)}${sameNote(ws, first)}</small>
      ${whyField('closeWhy')}
      <div class="yesNo"><button class="btn small decide" id="addCode" data-focus="addCode">Add the code</button><button class="btn small decide" id="notThis" data-focus="notThis">Not this</button></div>
    </div>`;
  const later = rest.slice(0, PREVIEWS).map((c) => `<div class="proposal"><p>${markedHtml(ws, ws.answer(c.index), code)}</p><small class="small">${closenessLabel(c.similarity)}${c.same.length > 1 ? sameNote(ws, c) : ''}</small></div>`).join('');
  const more = rest.length > PREVIEWS ? `<p class="small">${plural(rest.length - PREVIEWS, 'more answer')} after these.</p>` : '';
  return head + card + later + more;
}

function unlikeList(ws, code, list, codedCount) {
  const head = '<h2>Coded, but unlike the others</h2>';
  if (codedCount < 3) return `${head}<p class="small">Needs at least three coded answers to compare.</p>`;
  if (!list.length) return `${head}<p class="small" tabindex="-1" data-focus="unlikeEnd">None stands further from the rest than the others do.</p><p data-help="">That does not mean the answers are alike: in a mixed code, the answers can all be far apart. Very short answers are never flagged, since a few words carry little meaning.</p>`;
  const [first] = list;
  const maybe = ws.maybeOtherCode(first.index, code);
  return `${head}<div class="proposal first">
      <p>${markedHtml(ws, ws.answer(first.index), code)}</p>
      <small class="small">Furthest from the rest of this code${maybe ? ` · maybe “${esc(maybe)}”?` : ''} · ${esc(ws.studentName(first.index))}</small>
      ${whyField('unlikeWhy')}
      <div class="yesNo"><button class="btn small decide" id="keepCode" data-focus="keepCode">Keep the code</button><button class="btn small decide" id="removeCode" data-focus="removeCode">Remove the code</button></div>
    </div>
    <p class="small">${list.length} of ${codedCount} ${list.length === 1 ? 'stands' : 'stand'} apart. The others sit close together.</p>`;
}

export function renderChallengeTab(body, ws) {
  const codes = ws.project.codes.countsByStudent((id) => ws.studentOf(id));
  // One model for themes (6 Dec 2026): Theme suggestions open this list too.
  const suggesting = ws.routeNav.step?.tool === 'growTheme';
  const intro = suggesting
    ? '<p data-help="">Nothing gets the code until you say yes. The computer points, you decide. It reads meaning, not opinion, and may miss irony or dialect.</p>'
    : '<p data-help="">Negative case analysis: look for answers that do not fit a code, or that the code missed. The computer points, you decide. It reads meaning, not opinion, and may miss irony or dialect.</p>';
  if (!codes.length) {
    body.innerHTML = `${intro}<div class="empty"><p>No codes yet. Code some answers in ${ws.routeNav.nameOf(['readCode'], 'the coding step')} first, then ${suggesting ? 'see the suggestions' : 'look for negative cases'} here.</p><button class="btn go" id="toRead">Go to ${ws.routeNav.nameOf(['readCode'], 'the coding step')}</button></div>`;
    $('#toRead', body).onclick = () => ws.showTab('code');
    return;
  }
  const code = ws.challengeCode ?? codes[0].code;
  ws.challengeCode = code;
  const picker = `<label class="pick challengePick"><span><b>Code to check</b></span>
    <select class="field" id="challengeCode" data-focus="challengeCode">${codes.map((c) => `<option value="${esc(c.code)}" ${c.code === code ? 'selected' : ''}>${esc(c.code)} (${plural(c.students, 'student')})</option>`).join('')}</select></label>`;
  if (!ws.hasMeaning) {
    body.innerHTML = `${intro}${readyLineHtml(ws, 'Negative cases are found by comparing each code with the answers closest to it. The computer is still finding the similar answers.', { waiting: true })}`;
  } else {
    const { close, unlike, codedCount, together } = ws.challenge(code);
    const whole = together.length
      ? `<p data-help="">${plural(together.length, 'student')} got this code from the file's codes column, which codes the whole student. For each, the computer uses the one answer closest to the code's other answers.</p>`
      : '';
    body.innerHTML = `${intro}${picker}${whole}<div class="chal">
      <div class="side">${closeList(ws, code, close)}</div>
      <div class="side">${unlikeList(ws, code, unlike, codedCount)}</div>
    </div>`;
  }
  if (ws.hasMeaning) wire(body, ws);
}

function wire(body, ws) {
  $('#challengeCode', body).onchange = (event) => { ws.challengeCode = event.target.value; ws.focusNext('challengeCode'); ws.render(); };
  const why = (id) => $(`#${id}`, body)?.value ?? '';
  const act = (id, fn) => { const b = $(`#${id}`, body); if (b) b.onclick = fn; };
  act('addCode', () => ws.decideClose(true, why('closeWhy')));
  act('notThis', () => ws.decideClose(false, why('closeWhy')));
  act('keepCode', () => ws.decideUnlike(true, why('unlikeWhy')));
  act('removeCode', () => ws.decideUnlike(false, why('unlikeWhy')));
  for (const field of $$('.whyNote input', body)) {
    field.onkeydown = (event) => { if (event.key === 'Escape') field.blur(); };
  }
}
