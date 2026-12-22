// Focused coding (Charmaz 2014), round 1 design, option A. Two parts, each
// with its own heading and count: 1. choose focused codes among the
// initial codes, and group other initial codes under them; 2. code the
// answers that have no focused code yet, with only the focused codes.
// Keys in part 2: a number gives that focused code, N says none fits,
// J skips.
import { $, $$, esc } from '../dom.js';
import { plural } from '../plural.js';
import { markedHtml } from './parts.js';
import { answerLine } from './codebookTab.js';
import { memoBlockHtml } from '../memoBlock.js';
import { ITEM, PART_SIZE, partWith, partProgress } from '../../core/parts.js';
import { partStripHtml, partFootHtml, wireParts, openPartOf, setOpenPart } from '../partStrip.js';
import { countsSwitchHtml, wireCountsSwitch } from '../countsSwitch.js';

const PART_KEY = 'focused';
const key = (letter) => `<kbd class="keyHint" aria-hidden="true">${letter}</kbd>`;

export function renderFocusedTab(body, ws) {
  // Design round 55 (method review GT15): with counts off, the initial
  // codes are in A to Z order, so frequency does not choose the focused
  // codes for the analyst.
  const byStudents = ws.project.codes.countsByStudent((id) => ws.studentOf(id));
  const counts = ws.project.countsShown() ? byStudents : [...byStudents].sort((a, b) => a.code.localeCompare(b.code, 'nb'));
  body.innerHTML = `<div class="focusedStep">
    <h2 class="toolHead">Focused coding</h2>
    <section class="box" aria-labelledby="chooseTitle">${chooseHtml(ws, counts)}</section>
    <section class="box" aria-labelledby="recodeTitle">${recodeHtml(ws)}</section>
  </div>`;
  wire(body, ws, counts);
}

function chooseHtml(ws, counts) {
  const { focused } = ws.project;
  const title = '<h3 id="chooseTitle">1. Choose focused codes</h3>';
  if (!counts.length) return `${title}<p>No initial codes yet. Code some answers in the coding step first; focused coding starts from those codes.</p>`;
  const shown = ws.project.countsShown();
  const view = codesView(ws, counts);
  const all = ws.focusedShowAll || view.states.length <= PART_SIZE;
  const { from, to } = all ? { from: 0, to: counts.length } : partProgress(view.states, view.at);
  const rows = counts.slice(from, to).map(({ code, students }, k) => rowHtml(focused, code, shown ? students : null, k, shownCode(ws, counts))).join('');
  const grouped = Object.keys(focused.groupedUnder).length;
  const chosenWords = `<span>${shown ? '' : 'A to Z · '}${plural(focused.chosen.length, 'focused code')}${grouped ? ` · ${plural(grouped, 'code')} grouped under them` : ''}</span>${countsSwitchHtml(ws)}`;
  return `${title}
    <p data-help="">Your initial codes, ${shown ? 'most students first' : 'A to Z'}. Press a code to read its answers and memos beside the list, then tick the most significant or frequent ones as focused codes (Charmaz 2014). Group an initial code under a focused code when it says the same thing. The initial codes stay on the answers. Each choice is written in the audit trail.</p>
    ${all ? `<p class="small partLine"><b>${plural(counts.length, 'initial code')}</b>${chosenWords}</p>` : partStripHtml(view, { beside: chosenWords })}
    <div class="focusSplit">
      <div><ul class="focusList" data-arrows aria-label="Initial codes">${rows}</ul>
      ${all ? '' : partFootHtml(view, { beside: `<button class="btn small show" id="focusAll" data-focus="focusAll">Show all ${counts.length} codes</button>` })}</div>
      ${codeView(ws, shownCode(ws, counts), counts)}
    </div>`;
}

// Plan 5, week 2: the initial codes ten at a time, in the list's own order.
// Looking at a code is not a decision, and Charmaz names no number to look
// at, so the boxes say which codes they hold and nothing about how far.
function codesView(ws, counts) {
  const states = counts.map(() => ITEM.LEFT);
  const at = counts.findIndex((c) => c.code === ws.focusedView);
  return { unit: 'code', states, at: openPartOf(ws, PART_KEY, states, () => partWith(at)) };
}

// Design round 44, F1: the code pressed in the list, with its answers
// (the coded parts marked) and its memos, beside the list: comparing data
// with codes while choosing (Charmaz 2014). The first code shows until
// another is pressed, so the space is never empty.
function shownCode(ws, counts) {
  const names = counts.map((c) => c.code);
  return names.find((c) => c === ws.focusedView) ?? names[0];
}

function codeView(ws, code, counts) {
  const answers = ws.project.codes.answersWith(code).map((id) => answerLine(ws, id, code)).filter(Boolean);
  const students = counts.find((c) => c.code === code)?.students ?? 0;
  return `<section class="focusView" aria-labelledby="focusViewTitle">
    <h4 id="focusViewTitle">${esc(code)}${ws.project.countsShown() ? ` <span class="small">· ${plural(answers.length, 'answer')}, ${plural(students, 'student')}</span>` : ''}</h4>
    <div class="focusAnswers" data-own>${answers.map(({ html, who }) => `<p class="focusAnswer"><span class="t">${html}</span> <small>${esc(who)}</small></p>`).join('')}</div>
    ${groupUnderHtml(ws.project.focused, code)}
    ${memoBlockHtml({ kind: 'code', ref: code }, ws.memosAbout({ kind: 'code', ref: code }), ws.memoWriting, { heading: 'Memos on this code' })}
  </section>`;
}

// Beside the code's answers, where the person sees whether it says the same
// thing as a focused code; the rows of the list stay one line each.
function groupUnderHtml(focused, code) {
  const under = focused.groupOf(code);
  const options = focused.chosen.filter((c) => c.toLowerCase() !== code.toLowerCase());
  if (focused.isFocused(code) || !options.length) return '';
  return `<label class="small groupLabel"><span>Group under</span>
    <select class="field small" data-group="${esc(code)}" data-focus="groupUnder"><option value="">(not grouped)</option>${options.map((c) => `<option${under && under.toLowerCase() === c.toLowerCase() ? ' selected' : ''}>${esc(c)}</option>`).join('')}</select></label>`;
}

function rowHtml(focused, code, students, k, shown) {
  const isFocused = focused.isFocused(code);
  const under = focused.groupOf(code);
  const about = [students === null ? '' : plural(students, 'student'), under ? `grouped under ${esc(under)}` : ''].filter(Boolean).join(' · ');
  return `<li class="focusRow${isFocused ? ' chosen' : ''}${code === shown ? ' shown' : ''}"><span class="focusName"><button class="codeName" data-view-code="${esc(code)}" data-focus="view-${k}" aria-pressed="${code === shown}"><b>${esc(code)}</b></button>${about ? ` <span class="small">${about}</span>` : ''}</span>
    <label class="toggle"><input type="checkbox" data-choose="${esc(code)}" data-focus="choose-${k}"${isFocused ? ' checked' : ''}> Focused code</label></li>`;
}

const number = (n) => n.toLocaleString('en-GB');

// The answers with no focused code yet, in mixed order.
function remaining(ws) {
  const { project } = ws;
  return project.focused.remaining(ws.order.map((i) => ws.answers[i].id), (id) => project.codes.codesOf(id));
}

function recodeHtml(ws) {
  const { project } = ws;
  const { focused } = project;
  const title = '<h3 id="recodeTitle">2. Code the remaining answers</h3>';
  if (!focused.chosen.length) return `${title}<p class="small">Choose at least one focused code first. Then you go through the answers without one, starting from the focused codes; new initial codes are still allowed (Charmaz 2014).</p>`;
  const left = remaining(ws);
  ws.focusedSkipped ??= new Set();
  const next = left.find((id) => !ws.focusedSkipped.has(id));
  const none = focused.noneFits.size;
  // Plan 5, week 1: the step list counts coded answers only, so what is left
  // here says how much of it has initial codes and how much has no code.
  const uncoded = left.filter((id) => !project.codes.codesOf(id).length).length;
  const split = uncoded && uncoded < left.length ? `: ${number(left.length - uncoded)} coded, ${number(uncoded)} not coded` : '';
  const head = `${title}
    <p class="small" role="status"><b>${plural(left.length, 'answer')} with no focused code yet</b>${split}${none ? ` · ${plural(none, 'answer')} where none fits` : ''}. Start from the focused codes; new initial codes are still allowed.</p>`;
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

function wire(body, ws, counts) {
  wireCountsSwitch(body, ws);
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
  // Pressing a code shows it beside the list; arrow keys between the code
  // names show each in turn.
  const view = (button) => {
    if (ws.focusedView === button.dataset.viewCode) return;
    ws.focusedView = button.dataset.viewCode;
    ws.focusNext(button.dataset.focus);
    ws.render();
  };
  for (const button of $$('[data-view-code]', body)) {
    button.onclick = () => view(button);
    button.onfocus = () => { if (button.matches(':focus-visible')) view(button); };
  }
  $('#focusAll', body)?.addEventListener('click', () => { ws.focusedShowAll = true; ws.focusNext('view-0'); ws.render(); });
  wireParts(body, codesView(ws, counts), (at) => {
    setOpenPart(ws, PART_KEY, at);
    ws.focusedView = counts[at * PART_SIZE].code; // the code beside the list is one of the list
    ws.focusNext('view-0');
    ws.render();
  });
  $('#skippedAgain', body)?.addEventListener('click', () => { ws.focusedSkipped = new Set(); ws.focusNext('recodeQuote'); ws.render(); });

  const card = $('.recodeCard', body);
  if (!card) return;
  const id = card.dataset.answer;
  const label = ws.studentName(ws.indexById.get(id));
  // Design round 49: in grounded theory, focused coding of the rest is the
  // move on from the first sample (Charmaz 2014), so it ends the sample.
  const leaveSample = () => { if (project.activeSample) project.codeRemainingAnswers(); };
  const apply = (code) => {
    leaveSample();
    project.codeAnswer(id, code);
    ws.focusNext('recodeQuote');
    ws.changed();
    ws.say(`Applied the focused code “${code}” to the answer from ${label}.`);
  };
  const none = () => {
    leaveSample();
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
