// Answers no code fits (directed content analysis, Hsieh and Shannon
// 2005): text that the codebook from theory could not code is found and
// coded afterwards, with a new code or, on a second look, a codebook code.
// One answer at a time, like the second part of focused coding. Keys: a
// number gives that codebook code, J skips.
import { $, $$, esc } from '../dom.js';
import { plural } from '../plural.js';
import { shownHtml } from '../shownText.js';

const key = (letter) => `<kbd class="keyHint" aria-hidden="true">${letter}</kbd>`;

// The answers read and given no code, in the order they are read.
export const answersNoCodeFits = (ws) => ws.order.map((i) => ws.answers[i].id)
  .filter((id) => ws.project.readAnswers.has(id) && !ws.project.codes.codesOf(id).length);

export function renderNoCodeTab(body, ws) {
  body.innerHTML = `<div class="focusedStep">
    <h2 class="toolHead">Answers no code fits</h2>
    <section class="box" aria-labelledby="noCodeTitle">${queueHtml(ws)}</section>
  </div>`;
  wire(body, ws);
}

function queueHtml(ws) {
  const { project } = ws;
  const left = answersNoCodeFits(ws);
  ws.noCodeSkipped ??= new Set();
  const next = left.find((id) => !ws.noCodeSkipped.has(id));
  const head = `<h3 id="noCodeTitle">${plural(left.length, 'answer')} read with no code</h3>
    <p class="small">Answers your codebook could not code. Give each a new code from the data, or a codebook code if it fits on a second look.</p>`;
  if (!project.readAnswers.size) return `${head}<p>You have not read any answers yet. Code the answers first; the ones you leave without a code come here.</p>`;
  if (!left.length) return `${head}<p>Every answer you have read has a code.</p>`;
  if (next === undefined) return `${head}<p>You skipped the ${plural(left.length, 'answer')} left.</p><button class="btn small" id="noCodeAgain" data-focus="noCodeAgain">Go through the skipped answers again</button>`;
  const i = ws.indexById.get(next);
  const codes = project.codes.names();
  return `${head}
    <div class="recodeCard" data-answer="${esc(next)}">
      <p class="small">${esc(ws.studentName(i))}</p>
      <p class="quote recodeQuote" tabindex="-1" data-focus="noCodeQuote">${shownHtml(project, ws.answers[i])}</p>
      <form class="noCodeNew" id="noCodeForm">
        <label class="small" for="noCodeField">New code</label>
        <div class="nav"><input class="field" id="noCodeField" data-focus="noCodeField" autocomplete="off">
        <button class="btn small make" type="submit" data-focus="noCodeAdd">Add code</button></div>
      </form>
      ${codes.length ? `<p class="small">Or a code you already have:</p>
      <div class="nav recodeButtons" role="group" aria-label="Codes you already have">
        ${codes.map((code, k) => `<button class="btn small make" data-give="${esc(code)}" data-focus="give-${k}"${k < 9 ? ` aria-keyshortcuts="${k + 1}"` : ''}>${esc(code)}${k < 9 ? ` ${key(k + 1)}` : ''}</button>`).join('')}
      </div>` : ''}
      <div class="nav"><button class="btn small go" id="noCodeSkip" data-focus="noCodeSkip" aria-keyshortcuts="J">Skip ${key('J')}</button></div>
    </div>`;
}

function wire(body, ws) {
  const { project } = ws;
  $('#noCodeAgain', body)?.addEventListener('click', () => { ws.noCodeSkipped = new Set(); ws.focusNext('noCodeQuote'); ws.render(); });
  const card = $('.recodeCard', body);
  if (!card) return;
  const id = card.dataset.answer;
  const label = ws.studentName(ws.indexById.get(id));
  const give = (code, focus) => {
    const name = code.trim();
    if (!name) { ws.say('Write the new code first.'); return; }
    project.codeAnswer(id, name);
    ws.focusNext(focus);
    ws.changed();
    ws.say(`Gave the answer from ${label} the code “${name}”.`);
  };
  const skip = () => { ws.noCodeSkipped.add(id); ws.focusNext('noCodeQuote'); ws.render(); };
  $('#noCodeForm', body).onsubmit = (event) => { event.preventDefault(); give($('#noCodeField', body).value, 'noCodeField'); };
  for (const button of $$('[data-give]', body)) button.onclick = () => give(button.dataset.give, 'noCodeQuote');
  $('#noCodeSkip', body).onclick = skip;
  const codes = project.codes.names();
  document.onkeydown = (event) => {
    if (event.target.closest('input, select, textarea') || event.metaKey || event.ctrlKey || event.altKey) return;
    const k = event.key.toLowerCase();
    const n = Number(k);
    if (Number.isInteger(n) && n >= 1 && n <= Math.min(9, codes.length)) { event.preventDefault(); give(codes[n - 1], 'noCodeQuote'); }
    else if (k === 'j') { event.preventDefault(); skip(); }
  };
}
