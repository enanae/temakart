// The part of the working screen's top bar that belongs to the project, in
// both ways of working: the method, which help was chosen (and switching
// it), memos, and the project history as a plain list.
import { $, $$, esc } from './dom.js';
import { memoBlockHtml, memoWhen, wireMemoBlocks } from './memoBlock.js';
import { HELP, HELP_NAMES } from '../core/project.js';

const lowerFirst = (text) => text.charAt(0).toLocaleLowerCase() + text.slice(1);
const when = (time) => new Date(time).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

const SWITCH_WORDS = {
  [HELP.WHILE]: 'Similar answers will sit beside every answer, and faculty and year will be shown on each answer.',
  [HELP.AFTER]: 'You will read and code on your own. Faculty and year are hidden and similar answers stay hidden until you show them, so you code blind.',
};

export function projectButtonsHtml(project) {
  return `<button class="btn ghost small" id="methodButton" data-focus="methodButton">Method</button>
    <button class="btn ghost small" id="helpSwitch" data-focus="helpSwitch" aria-expanded="false">Help: ${lowerFirst(HELP_NAMES[project.help])}</button>
    <button class="btn ghost small" id="memosToggle" data-focus="memosToggle" aria-expanded="false" aria-controls="projectMemos">Memos</button>
    <button class="btn ghost small" id="historyToggle" data-focus="historyToggle" aria-expanded="false" aria-controls="projectHistory">Audit trail</button>`;
}

// Goes right under the bar: the switch question, then the history list.
// On wide screens they lie over the content, one under the other.
export function projectPanelsHtml(project) {
  const note = project.offerMethod
    ? `<div class="notice" id="methodNote" role="status"><span>You can now choose the method you use, so the app shows its steps and names. Your work stays as it is.</span>
      <button class="btn small" id="methodNoteYes">Choose a method</button><button class="btn ghost small" id="methodNoteNo">Not now</button></div>`
    : '';
  return `<div class="panelStack">${note}<div class="notice switchAsk" id="switchAsk" hidden></div>
    <section class="projectHistory" id="projectMemos" hidden aria-label="Memos"></section>
    <section class="projectHistory" id="projectHistory" hidden aria-label="Audit trail"></section></div>`;
}

function historyHtml(project) {
  const entries = project.history.newestFirst();
  const items = entries.map((e) => `<li><span class="small">${when(e.at)}</span> ${esc(e.text)}${e.note ? `<span class="why">Why: ${esc(e.note)}</span>` : ''}</li>`).join('');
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
    const go = open ? `<button class="btn ghost small" data-memo-go="${k}">Go to ${esc(label)}</button>` : `<span class="small">On ${esc(label)}</span>`;
    return `<li><span class="small">${esc(memoWhen(m.at))}</span><p>${esc(m.text)}</p>${go}</li>`;
  }).join('');
  return `<h2>Memos</h2>
    <p class="small">Your memos on codes, categories, answers and the whole project, newest first. Kept in this browser with your codes; nothing in them is sent anywhere.</p>
    ${memoBlockHtml({ kind: 'project' }, [], writing, { heading: 'On the whole project' })}
    ${all.length ? `<ul class="allMemos">${items}</ul>` : '<p class="small">No memos yet. Write one here, or on a code card, a category or an answer.</p>'}`;
}

// onSwitch(): the person confirmed switching the help.
// memoTarget(about) -> { label, open }: optional, see plainTarget.
// onChange(): the project changed (a memo, the method note), so the
// workspace saves it.
// onChooseMethod(): opens the method screen.
export function wireProjectBar(container, { project, onSwitch, onChooseMethod, memoTarget = null, onChange = () => {} }) {
  const target = memoTarget ?? ((about) => plainTarget(project, about));
  const ask = $('#switchAsk', container);
  const historyBox = $('#projectHistory', container);
  const helpButton = $('#helpSwitch', container);
  const historyButton = $('#historyToggle', container);
  const memosBox = $('#projectMemos', container);
  const memosButton = $('#memosToggle', container);
  let writing = null;

  $('#methodButton', container).onclick = onChooseMethod;
  const note = $('#methodNote', container);
  if (note) {
    $('#methodNoteYes', note).onclick = onChooseMethod;
    $('#methodNoteNo', note).onclick = () => {
      project.notNowMethod();
      onChange();
      note.remove();
      $('#methodButton', container).focus();
    };
  }

  helpButton.onclick = () => {
    const other = project.help === HELP.AFTER ? HELP.WHILE : HELP.AFTER;
    ask.hidden = !ask.hidden;
    helpButton.setAttribute('aria-expanded', String(!ask.hidden));
    ask.innerHTML = `<span>Switch to “${HELP_NAMES[other]}”? ${SWITCH_WORDS[other]} The switch is written in the audit trail.</span>
      <button class="btn small" id="switchYes">Switch</button><button class="btn ghost small" id="switchNo">Keep “${HELP_NAMES[project.help]}”</button>`;
    if (ask.hidden) return;
    $('#switchYes', ask).onclick = onSwitch;
    $('#switchNo', ask).onclick = () => { ask.hidden = true; helpButton.setAttribute('aria-expanded', 'false'); helpButton.focus(); };
    $('#switchYes', ask).focus();
  };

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
    const opener = !memosBox.hidden ? memosButton : !historyBox.hidden ? historyButton : !ask.hidden ? helpButton : null;
    memosBox.hidden = true;
    memosButton.setAttribute('aria-expanded', 'false');
    historyBox.hidden = true;
    ask.hidden = true;
    historyButton.setAttribute('aria-expanded', 'false');
    helpButton.setAttribute('aria-expanded', 'false');
    if (focus) opener?.focus();
    return opener !== null;
  };
  container.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && close({ focus: true })) event.stopPropagation();
  }, true);
  // refresh: keeps an open history list up to date after a change.
  // close: for a change of tab, so a panel never covers the new tab.
  return {
    refresh: () => {
      if (!historyBox.hidden) showHistory();
      if (!memosBox.hidden && !memosBox.contains(document.activeElement)) showMemos();
    },
    close,
  };
}
