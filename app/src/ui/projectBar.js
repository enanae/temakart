// The part of the working screen that belongs to the project, in
// both screens: the Method panel, memos, and the project history as a
// plain list. How the computer helps is changed on the method screen.
import { $, esc } from './dom.js';
import { methodPanelHtml, wireMethodPanel } from './methodPanel.js';

// Each panel starts with its own Close (look and feel review 2: on a
// laptop the Method panel is a side sheet several screens long, and its
// only way out was Esc or the button that opened it).
const CLOSE = '<button class="btn small sheetClose" type="button" data-close-panel>Close <kbd aria-hidden="true">Esc</kbd></button>';

const when = (time) => new Date(time).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

// The four project buttons (Method, Memos, Audit trail, Load another file)
// are a group on the Project overview, at every size. Design round 24: a
// Project button beside Overview read as the same thing to readers new to
// the app, so there is one name in one place, Overview (the phone got
// this first, in the iPhone review).
export function projectButtonsHtml() {
  return `<span class="projectBox" id="projectBox">
    <span class="projectButtons" id="projectButtons" role="group" aria-label="Project" data-arrows>
    <button class="btn small show" id="methodButton" data-focus="methodButton" aria-expanded="false" aria-controls="projectMethod">Method</button>
    <button class="btn small show" id="memosToggle" data-focus="memosToggle">Memos</button>
    <button class="btn small show" id="historyToggle" data-focus="historyToggle" aria-expanded="false" aria-controls="projectHistory">Audit trail</button>
    <button class="btn small back" id="newFile" data-focus="newFile">Load another file</button></span></span>`;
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
    <section class="projectHistory" id="projectHistory" hidden aria-label="Audit trail"></section></div>`;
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

// onChange(): the project changed (the method note), so the workspace
// saves it. openMemos(): opens the Memos page.
// method: { choose(), switchTool(id, on, focusKey), addSteps(methodId,
// kindId, focusKey) }. choose opens the method screen; the other two change
// the route, so the workspace is drawn again and opens this panel anew.
// explain: { html(), wire(box) } for the folded explanation of how similar
// answers are found, from a workspace that can draw it (design round 29).
export function wireProjectBar(container, { project, method, explain = null, onChange = () => {}, openMemos = () => {} }) {
  const find = (selector) => $(selector, container) ?? $(selector);
  const historyBox = $('#projectHistory', container);
  const historyButton = find('#historyToggle');
  const memosButton = find('#memosToggle');
  const methodBox = $('#projectMethod', container);
  const methodButton = find('#methodButton');
  let adding = false;

  const showMethod = (focusKey = null) => {
    methodBox.innerHTML = CLOSE + methodPanelHtml(project, adding, explain?.html() ?? '');
    wireMethodPanel(methodBox, {
      choose: method.choose,
      computerTools: method.computerTools,
      switchTool: (id, on) => method.switchTool(id, on, `switch-${id}`),
      addSteps: (methodId, kindId) => { adding = false; method.addSteps(methodId, kindId, 'addSteps'); },
    }, {
      toggleAdding: () => { adding = !adding; showMethod(adding ? 'addMethod' : 'addSteps'); },
      wireExplain: (box) => explain?.wire(box),
    });
    if (focusKey) methodBox.querySelector(`[data-focus="${CSS.escape(focusKey)}"]`)?.focus();
  };
  methodButton.onclick = () => {
    if (methodBox.hidden) closeHistory(); // one side sheet at a time
    methodBox.hidden = !methodBox.hidden;
    methodButton.setAttribute('aria-expanded', String(!methodBox.hidden));
    if (!methodBox.hidden) showMethod('changeMethod');
  };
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

  const showHistory = () => { historyBox.innerHTML = CLOSE + historyHtml(project); };
  const closeHistory = () => { historyBox.hidden = true; historyButton.setAttribute('aria-expanded', 'false'); };
  historyButton.onclick = () => {
    if (historyBox.hidden && !methodBox.hidden) { methodBox.hidden = true; methodButton.setAttribute('aria-expanded', 'false'); }
    historyBox.hidden = !historyBox.hidden;
    historyButton.setAttribute('aria-expanded', String(!historyBox.hidden));
    if (!historyBox.hidden) {
      showHistory();
      $('h2', historyBox).focus(); // the button is folded away, so focus goes to the panel
    }
  };
  memosButton.onclick = () => { close(); openMemos(); };

  // Closes the panels; focus goes back to the button that opened one.
  const close = ({ focus = false } = {}) => {
    const opener = !methodBox.hidden ? methodButton : !historyBox.hidden ? historyButton : null;
    methodBox.hidden = true;
    methodButton.setAttribute('aria-expanded', 'false');
    historyBox.hidden = true;
    historyButton.setAttribute('aria-expanded', 'false');
    if (focus && opener) opener.focus();
    return opener !== null;
  };
  const onEscape = (event) => {
    if (event.key !== 'Escape') return;
    if (close({ focus: true })) event.stopPropagation();
  };
  container.addEventListener('keydown', onEscape, true);
  for (const box of [methodBox, historyBox]) box.addEventListener('click', (event) => { if (event.target.closest('[data-close-panel]')) close({ focus: true }); });
  find('#projectBox')?.addEventListener('keydown', (event) => { if (!container.contains(event.target)) onEscape(event); }, true);
  // refresh: keeps an open history list up to date after a change.
  // close: for a change of tab, so a panel never covers the new tab.
  const buttons = { method: methodButton, history: historyButton };
  const boxes = { method: methodBox, history: historyBox };
  return {
    // open('history'): opens a panel if it is closed.
    // focusKey: where focus goes in the Method panel.
    open: (panel, focusKey = null) => {
      if (boxes[panel].hidden) buttons[panel].click();
      if (panel === 'method' && focusKey) showMethod(focusKey);
    },
    refresh: () => {
      if (!historyBox.hidden) showHistory();
    },
    close,
  };
}
