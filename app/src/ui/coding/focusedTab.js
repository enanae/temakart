// Focused coding (Charmaz 2014), round 1 design, option A. Two parts, each
// with its own heading and count: 1. Raise the initial codes that carry the
// most weight and fold others into them; 2. Sift the answers that carry no
// focused code yet, with only the raised codes. Keys while sifting: a
// number gives that focused code, N says none fits, J skips.
import { $, $$, esc } from '../dom.js';
import { plural } from '../plural.js';
import { shownHtml } from '../shownText.js';

const SHOWN = 15;
const key = (letter) => `<kbd class="keyHint" aria-hidden="true">${letter}</kbd>`;

export function renderFocusedTab(body, ws) {
  const { project } = ws;
  const counts = project.codes.countsByStudent((id) => ws.studentOf(id));
  body.innerHTML = `<div class="focusedStep">
    <h2 class="toolHead">Focused coding</h2>
    <section class="box" aria-labelledby="raiseTitle">${raiseHtml(ws, counts)}</section>
    <section class="box" aria-labelledby="siftTitle">${siftHtml(ws)}</section>
  </div>`;
  wire(body, ws);
}

function raiseHtml(ws, counts) {
  const { focused } = ws.project;
  if (!counts.length) {
    return `<h3 id="raiseTitle">1. Raise</h3><p>No initial codes yet. Code some answers in the coding step first; focused coding starts from those codes.</p>`;
  }
  const all = ws.focusedShowAll || counts.length <= SHOWN + 3;
  const rows = (all ? counts : counts.slice(0, SHOWN)).map(({ code, students }, k) => rowHtml(focused, code, students, k)).join('');
  const folded = Object.keys(focused.folded).length;
  return `<h3 id="raiseTitle">1. Raise</h3>
    <p class="small">Your initial codes, most students first. Raise the ones that carry the most weight. Fold other codes into a raised one when they say the same thing at a lower level; the initial codes stay on the answers. Each choice is written in the audit trail.</p>
    <p class="small"><b>${plural(focused.raised.length, 'focused code')}</b>${folded ? ` · ${plural(folded, 'code')} folded in` : ''} · ${plural(counts.length, 'initial code')}</p>
    <ul class="raiseList">${rows}</ul>
    ${all ? '' : `<button class="btn small" id="raiseAll" data-focus="raiseAll">Show all ${counts.length} codes</button>`}`;
}

function rowHtml(focused, code, students, k) {
  const raised = focused.isRaised(code);
  const into = focused.foldedInto(code);
  const options = focused.raised.filter((r) => r.toLowerCase() !== code.toLowerCase());
  const fold = raised || !options.length ? '' : `<label class="small foldLabel"><span>Fold into</span>
    <select class="field small" data-fold="${esc(code)}" data-focus="fold-${k}"><option value="">(not folded)</option>${options.map((r) => `<option${into && into.toLowerCase() === r.toLowerCase() ? ' selected' : ''}>${esc(r)}</option>`).join('')}</select></label>`;
  return `<li class="raiseRow${raised ? ' raised' : ''}${into ? ' folded' : ''}"><span class="raiseName"><b>${esc(code)}</b> <span class="small">${plural(students, 'student')}${into ? ` · folded into ${esc(into)}` : ''}</span></span>
    <button class="btn small${raised ? ' decide' : ''}" data-raise="${esc(code)}" data-focus="raise-${k}" aria-pressed="${raised}">${raised ? 'Raised' : 'Raise'}</button>${fold}</li>`;
}

// The answer to sift now: the first in mixed order that still needs it and
// was not skipped in this visit.
function siftQueue(ws) {
  const { project } = ws;
  const ids = ws.order.map((i) => ws.answers[i].id);
  return project.focused.queue(ids, (id) => project.codes.codesOf(id));
}

function siftHtml(ws) {
  const { project } = ws;
  const { focused } = project;
  if (!focused.raised.length) return `<h3 id="siftTitle">2. Sift</h3><p class="small">Raise at least one code first. Then you go through the answers that carry no focused code, with only the raised codes.</p>`;
  const queue = siftQueue(ws);
  ws.siftSkipped ??= new Set();
  const next = queue.find((id) => !ws.siftSkipped.has(id));
  const none = focused.noneFits.size;
  const head = `<h3 id="siftTitle">2. Sift</h3>
    <p class="small" role="status"><b>${plural(queue.length, 'answer')} still to sift</b>${none ? ` · ${plural(none, 'answer')} no focused code fits` : ''}. Go through them with only the raised codes.</p>`;
  if (!queue.length) return `${head}<p>Every answer carries a focused code or is marked “None fits”.</p>`;
  if (next === undefined) return `${head}<p>You skipped the ${plural(queue.length, 'answer')} left.</p><button class="btn small" id="siftAgain" data-focus="siftAgain">Go through the skipped answers again</button>`;
  const i = ws.indexById.get(next);
  const answer = ws.answers[i];
  const initial = project.codes.codesOf(next);
  const numbered = focused.raised.slice(0, 9);
  return `${head}
    <div class="siftCard" data-answer="${esc(next)}">
      <p class="small">${esc(ws.studentName(i))} · ${initial.length ? `initial ${initial.length === 1 ? 'code' : 'codes'}: ${initial.map(esc).join(', ')}` : 'no initial codes'}</p>
      <p class="quote siftQuote" tabindex="-1" data-focus="siftQuote">${shownHtml(project, answer)}</p>
      <div class="nav siftButtons" role="group" aria-label="Focused codes">
        ${focused.raised.map((code, k) => `<button class="btn small make" data-sift="${esc(code)}" data-focus="sift-${k}"${k < 9 ? ` aria-keyshortcuts="${k + 1}"` : ''}>${esc(code)}${k < numbered.length ? ` ${key(k + 1)}` : ''}</button>`).join('')}
        <button class="btn small" id="siftNone" data-focus="siftNone" aria-keyshortcuts="N">None fits ${key('N')}</button>
        <button class="btn small go" id="siftSkip" data-focus="siftSkip" aria-keyshortcuts="J">Skip ${key('J')}</button>
      </div>
    </div>`;
}

function wire(body, ws) {
  const { project } = ws;
  for (const button of $$('[data-raise]', body)) button.onclick = () => {
    const code = button.dataset.raise;
    if (project.focused.isRaised(code)) project.lowerCode(code); else project.raiseCode(code);
    ws.focusNext(button.dataset.focus);
    ws.changed();
    ws.say(project.focused.isRaised(code) ? `“${code}” raised as a focused code.` : `“${code}” is no longer a focused code.`);
  };
  for (const select of $$('[data-fold]', body)) select.onchange = () => {
    const code = select.dataset.fold;
    project.foldCode(code, select.value);
    ws.focusNext(select.dataset.focus);
    ws.changed();
    ws.say(select.value ? `“${code}” folded into “${select.value}”.` : `“${code}” unfolded.`);
  };
  $('#raiseAll', body)?.addEventListener('click', () => { ws.focusedShowAll = true; ws.focusNext('raise-15'); ws.render(); });
  $('#siftAgain', body)?.addEventListener('click', () => { ws.siftSkipped = new Set(); ws.focusNext('siftQuote'); ws.render(); });

  const card = $('.siftCard', body);
  if (!card) return;
  const id = card.dataset.answer;
  const label = ws.studentName(ws.indexById.get(id));
  const give = (code) => {
    project.codeAnswer(id, code);
    ws.focusNext('siftQuote');
    ws.changed();
    ws.say(`Gave the answer from ${label} the focused code “${code}”.`);
  };
  const none = () => {
    project.siftNoneFits(id, label);
    ws.focusNext('siftQuote');
    ws.changed();
    ws.say('Marked: no focused code fits.');
  };
  const skip = () => { ws.siftSkipped.add(id); ws.focusNext('siftQuote'); ws.render(); };
  for (const button of $$('[data-sift]', body)) button.onclick = () => give(button.dataset.sift);
  $('#siftNone', body).onclick = none;
  $('#siftSkip', body).onclick = skip;
  document.onkeydown = (event) => {
    if (event.target.closest('input, select, textarea') || event.metaKey || event.ctrlKey || event.altKey) return;
    const k = event.key.toLowerCase();
    const n = Number(k);
    if (Number.isInteger(n) && n >= 1 && n <= Math.min(9, project.focused.raised.length)) { event.preventDefault(); give(project.focused.raised[n - 1]); }
    else if (k === 'n') { event.preventDefault(); none(); }
    else if (k === 'j') { event.preventDefault(); skip(); }
  };
}
