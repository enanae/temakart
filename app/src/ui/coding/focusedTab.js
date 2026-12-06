// Focused coding (Charmaz 2014), round 1 design, option A. Two parts, each
// with its own heading and count: 1. choose focused codes among the
// initial codes, and group other initial codes under them; 2. code the
// answers that have no focused code yet, with only the focused codes.
// Keys in part 2: a number gives that focused code, N says none fits,
// J skips.
import { $, $$, esc } from '../dom.js';
import { plural } from '../plural.js';
import { markedHtml } from './parts.js';

const SHOWN = 15;
const key = (letter) => `<kbd class="keyHint" aria-hidden="true">${letter}</kbd>`;

export function renderFocusedTab(body, ws) {
  const counts = ws.project.codes.countsByStudent((id) => ws.studentOf(id));
  body.innerHTML = `<div class="focusedStep">
    <h2 class="toolHead">Focused coding</h2>
    <section class="box" aria-labelledby="chooseTitle">${chooseHtml(ws, counts)}</section>
    <section class="box" aria-labelledby="recodeTitle">${recodeHtml(ws)}</section>
  </div>`;
  wire(body, ws);
}

function chooseHtml(ws, counts) {
  const { focused } = ws.project;
  const title = '<h3 id="chooseTitle">1. Choose focused codes</h3>';
  if (!counts.length) return `${title}<p>No initial codes yet. Code some answers in the coding step first; focused coding starts from those codes.</p>`;
  const all = ws.focusedShowAll || counts.length <= SHOWN + 3;
  const rows = (all ? counts : counts.slice(0, SHOWN)).map(({ code, students }, k) => rowHtml(focused, code, students, k)).join('');
  const grouped = Object.keys(focused.groupedUnder).length;
  return `${title}
    <p data-help="">Your initial codes, most students first. Tick the most significant or frequent ones as focused codes (Charmaz 2014). Group an initial code under a focused code when it says the same thing. The initial codes stay on the answers. Each choice is written in the audit trail.</p>
    <p class="small"><b>${plural(focused.chosen.length, 'focused code')}</b>${grouped ? ` · ${plural(grouped, 'code')} grouped under them` : ''} · ${plural(counts.length, 'initial code')}</p>
    <ul class="focusList">${rows}</ul>
    ${all ? '' : `<button class="btn small" id="focusAll" data-focus="focusAll">Show all ${counts.length} codes</button>`}`;
}

function rowHtml(focused, code, students, k) {
  const isFocused = focused.isFocused(code);
  const under = focused.groupOf(code);
  const options = focused.chosen.filter((c) => c.toLowerCase() !== code.toLowerCase());
  const group = isFocused || !options.length ? '' : `<label class="small groupLabel"><span>Group under</span>
    <select class="field small" data-group="${esc(code)}" data-focus="group-${k}"><option value="">(not grouped)</option>${options.map((c) => `<option${under && under.toLowerCase() === c.toLowerCase() ? ' selected' : ''}>${esc(c)}</option>`).join('')}</select></label>`;
  return `<li class="focusRow${isFocused ? ' chosen' : ''}"><span class="focusName"><b>${esc(code)}</b> <span class="small">${plural(students, 'student')}${under ? ` · grouped under ${esc(under)}` : ''}</span></span>
    ${group}<label class="toggle"><input type="checkbox" data-choose="${esc(code)}" data-focus="choose-${k}"${isFocused ? ' checked' : ''}> Focused code</label></li>`;
}

// The answers with no focused code yet, in mixed order.
function remaining(ws) {
  const { project } = ws;
  return project.focused.remaining(ws.order.map((i) => ws.answers[i].id), (id) => project.codes.codesOf(id));
}

function recodeHtml(ws) {
  const { project } = ws;
  const { focused } = project;
  const title = '<h3 id="recodeTitle">2. Code the remaining answers</h3>';
  if (!focused.chosen.length) return `${title}<p class="small">Choose at least one focused code first. Then you go through the answers that have no focused code, with only the focused codes.</p>`;
  const left = remaining(ws);
  ws.focusedSkipped ??= new Set();
  const next = left.find((id) => !ws.focusedSkipped.has(id));
  const none = focused.noneFits.size;
  const head = `${title}
    <p class="small" role="status"><b>${plural(left.length, 'answer')} with no focused code yet</b>${none ? ` · ${plural(none, 'answer')} where none fits` : ''}. Code them with only the focused codes.</p>`;
  if (!left.length) return `${head}<p>Every answer has a focused code or is marked “None fits”.</p>`;
  if (next === undefined) return `${head}<p>You skipped the ${plural(left.length, 'answer')} left.</p><button class="btn small" id="skippedAgain" data-focus="skippedAgain">Go through the skipped answers again</button>`;
  const i = ws.indexById.get(next);
  const initial = project.codes.codesOf(next);
  return `${head}
    <div class="recodeCard" data-answer="${esc(next)}">
      <p class="small">${esc(ws.studentName(i))} · ${initial.length ? `initial ${initial.length === 1 ? 'code' : 'codes'}: ${initial.map(esc).join(', ')}` : 'no initial codes'}</p>
      <p class="quote recodeQuote" tabindex="-1" data-focus="recodeQuote">${markedHtml(ws, ws.answers[i])}</p>
      <div class="nav recodeButtons" role="group" aria-label="Focused codes">
        ${focused.chosen.map((code, k) => `<button class="btn small make" data-apply="${esc(code)}" data-focus="apply-${k}"${k < 9 ? ` aria-keyshortcuts="${k + 1}"` : ''}>${esc(code)}${k < 9 ? ` ${key(k + 1)}` : ''}</button>`).join('')}
        <button class="btn small" id="noneFits" data-focus="noneFits" aria-keyshortcuts="N">None fits ${key('N')}</button>
        <button class="btn small go" id="recodeSkip" data-focus="recodeSkip" aria-keyshortcuts="J">Skip ${key('J')}</button>
      </div>
    </div>`;
}

function wire(body, ws) {
  const { project } = ws;
  for (const box of $$('[data-choose]', body)) box.onchange = () => {
    const code = box.dataset.choose;
    if (box.checked) project.chooseFocusedCode(code); else project.unchooseFocusedCode(code);
    ws.focusNext(box.dataset.focus);
    ws.changed();
    ws.say(box.checked ? `“${code}” is a focused code.` : `“${code}” is no longer a focused code.`);
  };
  for (const select of $$('[data-group]', body)) select.onchange = () => {
    const code = select.dataset.group;
    project.groupUnderFocusedCode(code, select.value);
    ws.focusNext(select.dataset.focus);
    ws.changed();
    ws.say(select.value ? `“${code}” grouped under “${select.value}”.` : `“${code}” is no longer grouped.`);
  };
  $('#focusAll', body)?.addEventListener('click', () => { ws.focusedShowAll = true; ws.focusNext(`choose-${SHOWN}`); ws.render(); });
  $('#skippedAgain', body)?.addEventListener('click', () => { ws.focusedSkipped = new Set(); ws.focusNext('recodeQuote'); ws.render(); });

  const card = $('.recodeCard', body);
  if (!card) return;
  const id = card.dataset.answer;
  const label = ws.studentName(ws.indexById.get(id));
  const apply = (code) => {
    project.codeAnswer(id, code);
    ws.focusNext('recodeQuote');
    ws.changed();
    ws.say(`Applied the focused code “${code}” to the answer from ${label}.`);
  };
  const none = () => {
    project.noFocusedCodeFits(id, label);
    ws.focusNext('recodeQuote');
    ws.changed();
    ws.say('Marked: no focused code fits.');
  };
  const skip = () => { ws.focusedSkipped.add(id); ws.focusNext('recodeQuote'); ws.render(); };
  for (const button of $$('[data-apply]', body)) button.onclick = () => apply(button.dataset.apply);
  $('#noneFits', body).onclick = none;
  $('#recodeSkip', body).onclick = skip;
  document.onkeydown = (event) => {
    if (event.target.closest('input, select, textarea') || event.metaKey || event.ctrlKey || event.altKey) return;
    const k = event.key.toLowerCase();
    const n = Number(k);
    if (Number.isInteger(n) && n >= 1 && n <= Math.min(9, project.focused.chosen.length)) { event.preventDefault(); apply(project.focused.chosen[n - 1]); }
    else if (k === 'n') { event.preventDefault(); none(); }
    else if (k === 'j') { event.preventDefault(); skip(); }
  };
}
