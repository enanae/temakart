// The part of the working screen's top bar that belongs to the project, in
// both screens: the Method panel, memos, and the project history as a
// plain list. How the computer helps is changed on the method screen.
import { $, $$, esc } from './dom.js';
import { memoBlockHtml, memoWhen, wireMemoBlocks } from './memoBlock.js';
import { methodPanelHtml, wireMethodPanel } from './methodPanel.js';

const when = (time) => new Date(time).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

// On a phone the four project buttons fold behind one Project button, so
// the answer starts higher (round 4, Q20 and Q21). On wider screens the
// Project button is not shown and the four sit in the row as before.
export function projectButtonsHtml() {
  return `<button class="btn small show projectMenu" id="projectMenu" data-focus="projectMenu" aria-expanded="false" aria-controls="projectButtons">Project</button>
    <span class="projectButtons" id="projectButtons">
    <button class="btn small go" id="methodButton" data-focus="methodButton" aria-expanded="false" aria-controls="projectMethod">Method</button>
    <button class="btn small show" id="memosToggle" data-focus="memosToggle" aria-expanded="false" aria-controls="projectMemos">Memos</button>
    <button class="btn small show" id="historyToggle" data-focus="historyToggle" aria-expanded="false" aria-controls="projectHistory">Audit trail</button>
    <button class="btn small back" id="newFile" data-focus="newFile">Load another file</button></span>`;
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
    <section class="projectHistory" id="projectMemos" hidden aria-label="Memos"></section>
    <section class="projectHistory" id="projectHistory" hidden aria-label="Audit trail"></section></div>`;
}

function historyHtml(project) {
  const entries = project.history.newestFirst();
  const items = entries.map((e) => `<li><span class="small">${when(e.at)}</span> ${esc(e.text)}${e.note ? `<span class="why">Why: ${esc(e.note)}</span>` : ''}${e.flag ? `<span class="why">Note: ${esc(e.flag)}</span>` : ''}</li>`).join('');
  return `<h2>Audit trail</h2>
    <p class="small">Every decision in this project, newest first. Kept in this browser with your codes; nothing in it is sent anywhere.</p>
    ${entries.length ? `<ul>${items}</ul>` : '<p class="small">Nothing yet.</p>'}`;
}

// What a memo is about, for the Memos panel: a label, and open() when the
// screen can go there. Workspaces can pass their own, with student names.
function plainTarget(project, { kind, ref }) {
  if (kind === 'code') return { label: `the code “${ref}”` };
  if (kind === 'category') return { label: `the category “${project.categories.byId(ref)?.name ?? 'removed'}”` };
  if (kind === 'answer') return { label: 'an answer' };
  return { label: 'the project' };
}

function memosHtml(project, writing, target) {
  const all = project.memos.newestFirst();
  const items = all.map((m, k) => {
    const { label, open } = target(m.about);
    const go = open ? `<button class="btn small go" data-memo-go="${k}">Go to ${esc(label)}</button>` : `<span class="small">On ${esc(label)}</span>`;
    return `<li><span class="small">${esc(memoWhen(m.at))}</span><p>${esc(m.text)}</p>${go}</li>`;
  }).join('');
  return `<h2>Memos</h2>
    <p class="small">Your memos on codes, categories, answers and the whole project, newest first. Kept in this browser with your codes; nothing in them is sent anywhere.</p>
    ${memoBlockHtml({ kind: 'project' }, [], writing, { heading: 'On the whole project' })}
    ${all.length ? `<ul class="allMemos">${items}</ul>` : '<p class="small">No memos yet. Write one here, or on a code card, a category or an answer.</p>'}`;
}

// memoTarget(about) -> { label, open }: optional, see plainTarget.
// onChange(): the project changed (a memo, the method note), so the
// workspace saves it.
// method: { choose(), switchTool(id, on, focusKey), addSteps(methodId,
// kindId, focusKey) }. choose opens the method screen; the other two change
// the route, so the workspace is drawn again and opens this panel anew.
export function wireProjectBar(container, { project, method, memoTarget = null, onChange = () => {} }) {
  const target = memoTarget ?? ((about) => plainTarget(project, about));
  const historyBox = $('#projectHistory', container);
  const historyButton = $('#historyToggle', container);
  const memosBox = $('#projectMemos', container);
  const memosButton = $('#memosToggle', container);
  const methodBox = $('#projectMethod', container);
  const methodButton = $('#methodButton', container);
  let writing = null;
  let adding = false;

  const showMethod = (focusKey = null) => {
    methodBox.innerHTML = methodPanelHtml(project, adding);
    wireMethodPanel(methodBox, {
      choose: method.choose,
      switchTool: (id, on) => method.switchTool(id, on, `switch-${id}`),
      showWordsToCheck: (on) => method.showWordsToCheck(on, 'switch-deidMarks'),
      addSteps: (methodId, kindId) => { adding = false; method.addSteps(methodId, kindId, 'addSteps'); },
      // The panel closes first, so its Escape does not wait behind the
      // Computer tools screen (walk of 5 Dec, T2).
      computerTools: () => { close(); method.computerTools(); },
    }, {
      toggleAdding: () => { adding = !adding; showMethod(adding ? 'addMethod' : 'addSteps'); },
    });
    if (focusKey) methodBox.querySelector(`[data-focus="${CSS.escape(focusKey)}"]`)?.focus();
  };
  methodButton.onclick = () => {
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
      methodButton.focus();
    };
  }

  const menu = $('#projectMenu', container);
  const menuButtons = $('#projectButtons', container);
  if (menu && menuButtons) {
    menu.onclick = () => {
      const open = !menuButtons.classList.contains('open');
      menuButtons.classList.toggle('open', open);
      menu.setAttribute('aria-expanded', String(open));
      if (open) methodButton.focus();
    };
  }

  const showHistory = () => { historyBox.innerHTML = historyHtml(project); };
  historyButton.onclick = () => {
    historyBox.hidden = !historyBox.hidden;
    historyButton.setAttribute('aria-expanded', String(!historyBox.hidden));
    if (!historyBox.hidden) showHistory();
  };
  const showMemos = (focusKey = null) => {
    memosBox.innerHTML = memosHtml(project, writing, target);
    const all = project.memos.newestFirst();
    for (const button of $$('[data-memo-go]', memosBox)) {
      button.onclick = () => { close(); target(all[Number(button.dataset.memoGo)].about).open(); };
    }
    wireMemoBlocks(memosBox, {
      open: () => { writing = writing ? null : { key: 'project|', draft: '' }; showMemos(writing ? 'memoText' : 'memo-project|'); },
      cancel: () => { writing = null; showMemos('memo-project|'); },
      draft: (key, text) => { writing = { key, draft: text }; },
      save: (key, text) => {
        try { project.writeMemo({ kind: 'project' }, text); } catch (error) { return error.message; }
        writing = null;
        onChange();
        showMemos('memo-project|');
        return null;
      },
    });
    if (focusKey) memosBox.querySelector(`[data-focus="${CSS.escape(focusKey)}"]`)?.focus();
  };
  memosButton.onclick = () => {
    memosBox.hidden = !memosBox.hidden;
    memosButton.setAttribute('aria-expanded', String(!memosBox.hidden));
    if (!memosBox.hidden) showMemos('memo-project|');
  };

  // Closes the panels; focus goes back to the button that opened one.
  const close = ({ focus = false } = {}) => {
    const opener = !methodBox.hidden ? methodButton : !memosBox.hidden ? memosButton : !historyBox.hidden ? historyButton : null;
    methodBox.hidden = true;
    methodButton.setAttribute('aria-expanded', 'false');
    memosBox.hidden = true;
    memosButton.setAttribute('aria-expanded', 'false');
    historyBox.hidden = true;
    historyButton.setAttribute('aria-expanded', 'false');
    if (focus) opener?.focus();
    return opener !== null;
  };
  container.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && close({ focus: true })) event.stopPropagation();
  }, true);
  // refresh: keeps an open history list up to date after a change.
  // close: for a change of tab, so a panel never covers the new tab.
  const buttons = { method: methodButton, memos: memosButton, history: historyButton };
  const boxes = { method: methodBox, memos: memosBox, history: historyBox };
  return {
    // open('memos'): opens a panel if it is closed, for a step of the route.
    // focusKey: where focus goes in the Method panel.
    open: (panel, focusKey = null) => {
      if (boxes[panel].hidden) buttons[panel].click();
      if (panel === 'method' && focusKey) showMethod(focusKey);
    },
    refresh: () => {
      if (!historyBox.hidden) showHistory();
      if (!memosBox.hidden && !memosBox.contains(document.activeElement)) showMemos();
    },
    close,
  };
}
