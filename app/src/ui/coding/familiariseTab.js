// Familiarisation (round 1 design, option A): one whole interview at a
// time, every answer under its question, a memo on the interview for first
// ideas, and no codes on this screen. J opens the next interview and K the
// one before, as in every other step. Group names stay hidden.
import { $, esc } from '../dom.js';
import { plural } from '../plural.js';
import { shownHtml } from '../shownText.js';
import { memoWhen } from '../memoBlock.js';
import { interviewsOf, orderInterviews, ORDERS } from '../../core/familiarisation.js';

const key = (letter) => `<kbd class="keyHint" aria-hidden="true">${letter}</kbd>`;

// Interviews worked out once per file and order.
const known = new WeakMap();
function interviews(ws) {
  let kept = known.get(ws.answers);
  if (!kept) { kept = { all: interviewsOf(ws.answers) }; known.set(ws.answers, kept); }
  const { order } = ws.project.familiarisation;
  if (kept.order !== order) { kept.order = order; kept.list = orderInterviews(kept.all, order); }
  return kept.list;
}

function questionName(ws, question) {
  const name = ws.corpus.questionName(question);
  return name ? name.charAt(0).toLocaleUpperCase() + name.slice(1) : '';
}

export function renderFamiliariseTab(body, ws) {
  const fam = ws.project.familiarisation;
  const list = interviews(ws);
  let at = list.findIndex((iv) => iv.personId === fam.current);
  if (at < 0) { at = 0; fam.open(list[0].personId); ws.save(); }
  const interview = list[at];
  const memos = ws.project.memos.about('interview', interview.personId);
  const draft = ws.interviewDraft?.personId === interview.personId ? ws.interviewDraft.text : '';
  body.innerHTML = `<div class="famStep">
    <div class="famBar">
      <div class="nav moveBar">
        <button class="btn back" id="famBack" data-focus="famBack" aria-keyshortcuts="K"${at ? '' : ' disabled'}><span aria-hidden="true">←</span> Back ${key('K')}</button>
        <button class="btn go" id="famNext" data-focus="famNext" aria-keyshortcuts="J"${at < list.length - 1 ? '' : ' disabled'}>Next interview ${key('J')}</button>
      </div>
      <p class="famCount" role="status"><b>Interview ${at + 1} of ${list.length}</b> · ${fam.read.size} read${fam.order === ORDERS.SPREAD ? ' · taking turns between groups; group names stay hidden' : ''}</p>
      <label class="famOrder"><span class="small">Order</span>
        <select class="field small" id="famOrder" data-focus="famOrder">
          <option value="${ORDERS.FILE}"${fam.order === ORDERS.FILE ? ' selected' : ''}>File order</option>
          <option value="${ORDERS.SPREAD}"${fam.order === ORDERS.SPREAD ? ' selected' : ''}>A spread across groups</option>
        </select></label>
    </div>
    <div class="famCols">
      <article class="box famInterview" aria-labelledby="famWho">
        <h3 id="famWho" tabindex="-1" data-focus="famWho">${esc(ws.personName(interview.personId))} · ${plural(interview.answers.length, 'answer')}</h3>
        ${interview.answers.map((answer) => `<section class="famAnswer">${questionName(ws, answer.question) ? `<h4>${esc(questionName(ws, answer.question))}</h4>` : ''}<p class="quote">${shownHtml(ws.project, answer)}</p></section>`).join('')}
      </article>
      <section class="box famMemo" aria-labelledby="famMemoTitle">
        <h3 id="famMemoTitle">First ideas about this interview</h3>
        <p class="small" id="famMemoHelp">A memo, without codes. Note what strikes you; coding comes in a later step.</p>
        <form id="famMemoForm" class="memoFormStep">
          <label class="srOnly" for="interviewMemo">First ideas about this interview</label>
          <textarea class="field" id="interviewMemo" data-focus="interviewMemo" rows="5" aria-describedby="famMemoHelp">${esc(draft)}</textarea>
          <p class="formError" id="famMemoError" role="alert"></p>
          <div class="nav"><button class="btn make" type="submit" data-focus="famMemoSave">Save memo</button></div>
        </form>
        ${memos.length ? `<ul class="memoList">${memos.map((m) => `<li><span class="small">${esc(memoWhen(m.at))}</span><p>${esc(m.text)}</p></li>`).join('')}</ul>` : ''}
      </section>
    </div>
  </div>`;
  wire(body, ws, list, at);
}

function wire(body, ws, list, at) {
  const fam = ws.project.familiarisation;
  const move = (to) => {
    if (to < 0 || to >= list.length) return;
    fam.open(list[to].personId);
    ws.focusNext('famWho');
    ws.changed();
    ws.say(`${ws.personName(list[to].personId)}, interview ${to + 1} of ${list.length}.`);
    $('.famStep')?.scrollIntoView({ block: 'start' });
  };
  $('#famBack', body).onclick = () => move(at - 1);
  $('#famNext', body).onclick = () => move(at + 1);
  $('#famOrder', body).onchange = (event) => {
    ws.project.setFamiliarisationOrder(event.target.value);
    ws.focusNext('famOrder');
    ws.changed();
  };
  const personId = list[at].personId;
  const text = $('#interviewMemo', body);
  text.oninput = () => { ws.interviewDraft = { personId, text: text.value }; $('#famMemoError', body).textContent = ''; };
  text.onkeydown = (event) => { if (event.key === 'Escape') { event.preventDefault(); $('#famWho', body).focus(); } };
  $('#famMemoForm', body).onsubmit = (event) => {
    event.preventDefault();
    try { ws.project.writeMemo({ kind: 'interview', ref: personId }, text.value, `${ws.personName(personId).toLowerCase()}'s interview`); } catch (error) {
      $('#famMemoError', body).textContent = error.message;
      text.focus();
      return;
    }
    ws.interviewDraft = null;
    ws.focusNext('interviewMemo');
    ws.changed();
    ws.say('Memo saved.');
  };
  document.onkeydown = (event) => {
    if (event.target.closest('input, select, textarea') || event.metaKey || event.ctrlKey || event.altKey) return;
    const k = event.key.toLowerCase();
    if (k === 'j') { event.preventDefault(); move(at + 1); }
    else if (k === 'k') { event.preventDefault(); move(at - 1); }
  };
}
