// The part of the working screen that belongs to the project, in
// both screens: the Method panel, memos, and the project history as a
// plain list. How the computer helps is changed on the method screen.
import { holdBehind, releaseBehind, WIDE } from './modalSheet.js';
import { $, esc } from './dom.js';
import { methodPanelHtml, wireMethodPanel } from './methodPanel.js';
import { renderMemosStep } from './memosStep.js';
import { sheetOpened, sheetClosed, sheetsAtSide, sheetBar } from './sheets.js';

// Each panel starts with its own Close (look and feel review 2: on a
// laptop the Method panel is a side sheet several screens long, and its
// only way out was Esc or the button that opened it).
const CLOSE = '<button class="btn small sheetClose" type="button" data-close-panel>Close <kbd aria-hidden="true">Esc</kbd></button>';

const when = (time) => new Date(time).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

// The project buttons (Method, Memos, Audit trail, Draft and exports)
// are a group on the Project overview, at every size. Design round 24: a
// Project button beside Overview read as the same thing to readers new to
// the app, so there is one name in one place, Overview (the phone got
// this first, in the iPhone review).
export function projectButtonsHtml() {
  return `<span class="projectBox" id="projectBox">
    <span class="projectButtons" id="projectButtons" role="group" aria-label="Project" data-arrows>
    <button class="btn small show" id="methodButton" data-focus="methodButton" aria-expanded="false" aria-controls="projectMethod">Method</button>
    <button class="btn small show" id="memosToggle" data-focus="memosToggle" aria-expanded="false" aria-controls="projectMemos">Memos <span class="n" data-memo-count></span></button>
    <button class="btn small show" id="historyToggle" data-focus="historyToggle" aria-expanded="false" aria-controls="projectHistory">Audit trail</button>
    <button class="btn small show" id="outputsToggle" data-focus="outputsToggle" aria-expanded="false" aria-controls="projectOutputs">Draft and exports</button></span></span>`;
}

// Round 13 (7 Dec): the expert reader found that nothing showed whether
// memos were being written ("throughout" in name only; the report said 0
// at the end). The Memos button carries the count, as Your codes does.
export function showMemoCount(container, project) {
  const n = project.memos?.memos?.length ?? 0;
  for (const el of container.querySelectorAll('[data-memo-count]')) el.textContent = String(n);
}

// Puts the project buttons in the step header, which the Project overview
// shows with only them (styles.css: .work.atHome).
export function placeProjectBox(section) {
  const box = $('#projectBox', section);
  const home = $('#stepHead .stepMoves', section);
  if (box && home) home.append(box);
}

// Goes right under the bar: the one-time method note, then the panels.
// On wide screens they lie over the content, one under the other.
export function projectPanelsHtml(project) {
  const note = project.offerMethod
    ? `<div class="notice" id="methodNote" role="status"><span>You can now choose the method you use, so the app shows its steps and names. Your work stays as it is.</span>
      <button class="btn small go" id="methodNoteYes">Choose a method</button><button class="btn small" id="methodNoteNo">Not now</button></div>`
    : '';
  return `<div class="panelStack">${note}
    <section class="projectHistory" id="projectMethod" hidden aria-label="Method"></section>
    <section class="projectHistory" id="projectHistory" hidden aria-label="Audit trail"></section>
    <section class="projectHistory" id="projectMemos" hidden aria-label="Memos"></section>
    <section class="projectHistory" id="projectOutputs" hidden aria-label="Draft and exports"></section></div>`;
}

function historyHtml(project) {
  const entries = project.history.newestFirst();
  const items = entries.map((e) => `<li><span class="small">${when(e.at)}</span> ${esc(e.text)}${e.note ? `<span class="why">Why: ${esc(e.note)}</span>` : ''}${e.flag ? `<span class="why">Note: ${esc(e.flag)}</span>` : ''}</li>`).join('');
  return `<h2 tabindex="-1">Audit trail</h2>
    <p class="small">Newest first. Kept in this browser; nothing in it is sent anywhere.</p>
    ${entries.length ? `<ul>${items}</ul>` : '<p class="small">Nothing yet.</p>'}`;
}

// The Memos step has its own screen (ui/memosStep.js, round 1 design).
// Design round 13 (4A): it is the one Memos page, opened from the
// Project menu on any step; memos written on an answer, a code or a
// category stay where they are written and are listed here too.
export { renderMemosStep, renderMemosPage } from './memosStep.js';

// onChange(): the project changed (a memo, the method note), so the
// workspace saves it. openMemos(): opens the Memos page (under 861 px;
// wider, Memos open in the side sheet, design round 29).
// method: { choose(), switchTool(id, on, focusKey), addSteps(methodId,
// kindId, focusKey) }. choose opens the method screen; the other two change
// the route, so the workspace is drawn again and opens this panel anew.
// explain: { html(), wire(box) } for the folded explanation of how similar
// answers are found, from a workspace that can draw it (design round 29).
// memoTarget(about): how the screen names and opens an answer a memo is about.
// returnToWork(): puts the cursor in the work; whether the screen could.
// outputs(box, draw): draws the Draft and exports sheet (design round 35).
export function wireProjectBar(container, { project, method, explain = null, memoTarget = null, onChange = () => {}, returnToWork = () => false, openMemos = () => {}, outputs = null, steps = () => [] }) {
  const find = (selector) => $(selector, container) ?? $(selector);
  const methodBox = $('#projectMethod', container);
  const historyBox = $('#projectHistory', container);
  const memosBox = $('#projectMemos', container);
  const outputsBox = $('#projectOutputs', container);
  let adding = false;

  const showMethod = (focusKey = null) => {
    methodBox.innerHTML = CLOSE + methodPanelHtml(project, adding, explain?.html() ?? '');
    sheetBar(methodBox);
    wireMethodPanel(methodBox, {
      choose: method.choose,
      newAnalysis: method.newAnalysis,
      modelChoice: method.modelChoice,
      switchTool: (id, on) => method.switchTool(id, on, `switch-${id}`),
      firstSample: (on) => method.firstSample?.(on),
      setRule: (name, value, focusKey) => method.setRule?.(name, value, focusKey),
      addSteps: (methodId, kindId) => { adding = false; method.addSteps(methodId, kindId, 'addSteps'); },
    }, {
      toggleAdding: () => { adding = !adding; showMethod(adding ? 'addMethod' : 'addSteps'); },
      wireExplain: (box) => explain?.wire(box),
    });
    // Change method leaves once coding starts (design round A6): then focus
    // starts on the next button in the panel.
    if (focusKey) (methodBox.querySelector(`[data-focus="${CSS.escape(focusKey)}"]`) ?? methodBox.querySelector(`[data-focus="addSteps"]`))?.focus();
  };
  const showHistory = () => { historyBox.innerHTML = CLOSE + historyHtml(project); sheetBar(historyBox); };
  const showMemos = () => {
    memosBox.innerHTML = `${CLOSE}<h2 tabindex="-1">Memos</h2><div class="sheetMemos"></div>`;
    sheetBar(memosBox);
    const body = $('.sheetMemos', memosBox);
    renderMemosStep(body, { project, memoTarget, onChange: () => { onChange('Memo saved'); showMemos(); toMemoField(); }, steps: steps() });
  };

  // The cursor is in the field, as on the Memos page. On the heading, the first
  // words of a memo pressed keys of the screen behind (28 Dec 2026).
  const toMemoField = () => $('#memoText', memosBox).focus();

  const showOutputs = () => {
    outputsBox.innerHTML = `${CLOSE}<div class="sheetOutputs"></div>`;
    const body = $('.sheetOutputs', outputsBox);
    // The analysis table opens the sheet wide (plan 6, week 2: in 440 px it
    // was cards, two quotes to a window), and holds the work it covers. So
    // does the check before saving a file with quotes (plan 7, part 2).
    const draw = () => {
      outputs?.(body, draw);
      sheetBar(outputsBox);
      const wide = Boolean($('.wideTable, .checkWide', body));
      if (wide === outputsBox.classList.contains(WIDE)) return;
      outputsBox.classList.toggle(WIDE, wide);
      if (wide) holdBehind(outputsBox, () => close({ focus: true })); else releaseBehind();
    };
    outputsBox.classList.remove(WIDE);
    draw();
  };

  // The side sheets, one open at a time. show(): fills the sheet as it opens.
  const panels = {
    method: { box: methodBox, button: find('#methodButton'), show: () => showMethod('changeMethod') },
    history: { box: historyBox, button: find('#historyToggle'), show: () => { showHistory(); $('h2', historyBox).focus(); } },
    memos: { box: memosBox, button: find('#memosToggle'), show: () => { showMemos(); toMemoField(); } },
    outputs: { box: outputsBox, button: find('#outputsToggle'), show: () => { showOutputs(); $('h2', outputsBox)?.focus(); } },
  };
  const openName = () => Object.keys(panels).find((name) => !panels[name].box.hidden) ?? null;
  let opener = null; // the button elsewhere that opened a sheet, such as the last step's way on
  // Closes the panels; focus goes back to the work where the screen has a
  // place for it, else to the button that opened one.
  const close = ({ focus = false } = {}) => {
    const name = openName();
    for (const { box, button } of Object.values(panels)) { box.hidden = true; button.setAttribute('aria-expanded', 'false'); }
    sheetClosed(close);
    releaseBehind();
    if (focus && name) {
      if (opener?.isConnected) opener.focus();
      else if (!returnToWork()) panels[name].button.focus();
    }
    opener = null;
    return name !== null;
  };
  const toggle = (name) => {
    const opening = panels[name].box.hidden;
    close();
    if (!opening) return;
    const { box, button, show } = panels[name];
    box.hidden = false;
    button.setAttribute('aria-expanded', 'true');
    sheetOpened(close, box);
    show();
    if (name === 'method') holdBehind(box, () => close({ focus: true }));
  };
  panels.method.button.onclick = () => toggle('method');
  panels.history.button.onclick = () => toggle('history');
  panels.outputs.button.onclick = () => toggle('outputs');
  // Under 861 px Memos is its own page, as the panels stay in the page there.
  panels.memos.button.onclick = () => { if (sheetsAtSide()) toggle('memos'); else { close(); openMemos(); } };

  const note = $('#methodNote', container);
  if (note) {
    $('#methodNoteYes', note).onclick = method.choose;
    $('#methodNoteNo', note).onclick = () => {
      project.notNowMethod();
      onChange();
      note.remove();
      find('#routeToggle')?.focus();
    };
  }

  const onEscape = (event) => {
    if (event.key !== 'Escape') return;
    if (close({ focus: true })) event.stopPropagation();
  };
  container.addEventListener('keydown', onEscape, true);
  for (const { box } of Object.values(panels)) box.addEventListener('click', (event) => { if (event.target.closest('[data-close-panel]')) close({ focus: true }); });
  find('#projectBox')?.addEventListener('keydown', (event) => { if (!container.contains(event.target)) onEscape(event); }, true);
  return {
    // open('history'): opens a panel if it is closed.
    // focusKey: where focus goes in the Method panel.
    open: (name, focusKey = null) => {
      if (panels[name].box.hidden) {
        const from = document.activeElement?.closest?.('#stepHead button') ?? null;
        toggle(name);
        opener = from;
      }
      if (name === 'method' && focusKey) showMethod(focusKey);
    },
    // refresh: keeps an open audit trail or memo list up to date after a change.
    refresh: () => {
      if (!historyBox.hidden) showHistory();
      if (!memosBox.hidden && !memosBox.contains(document.activeElement)) showMemos();
    },
    // close: for a change of tab, so a panel never covers the new tab.
    close,
  };
}
