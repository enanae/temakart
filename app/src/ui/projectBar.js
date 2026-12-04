// The part of the working screen's top bar that belongs to the project, in
// both ways of working: which help was chosen (and switching it), and the
// project history as a plain list.
import { $, esc } from './dom.js';
import { HELP, HELP_NAMES } from '../core/project.js';

const lowerFirst = (text) => text.charAt(0).toLocaleLowerCase() + text.slice(1);
const when = (time) => new Date(time).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

const SWITCH_WORDS = {
  [HELP.WHILE]: 'Similar answers will sit beside every answer, and faculty and year will be shown on each answer.',
  [HELP.AFTER]: 'You will read and code on your own. Faculty and year are hidden and similar answers stay hidden until you show them, so you code blind.',
};

export function projectButtonsHtml(project) {
  return `<button class="btn ghost small" id="helpSwitch" data-focus="helpSwitch" aria-expanded="false">Help: ${lowerFirst(HELP_NAMES[project.help])}</button>
    <button class="btn ghost small" id="historyToggle" data-focus="historyToggle" aria-expanded="false" aria-controls="projectHistory">Audit trail</button>`;
}

// Goes right under the bar: the switch question, then the history list.
// On wide screens they lie over the content, one under the other.
export function projectPanelsHtml() {
  return `<div class="panelStack"><div class="notice switchAsk" id="switchAsk" hidden></div>
    <section class="projectHistory" id="projectHistory" hidden aria-label="Audit trail"></section></div>`;
}

function historyHtml(project) {
  const entries = project.history.newestFirst();
  const items = entries.map((e) => `<li><span class="small">${when(e.at)}</span> ${esc(e.text)}${e.note ? `<span class="why">Why: ${esc(e.note)}</span>` : ''}</li>`).join('');
  return `<h2>Audit trail</h2>
    <p class="small">Every decision in this project, newest first. Kept in this browser with your codes; nothing in it is sent anywhere.</p>
    ${entries.length ? `<ul>${items}</ul>` : '<p class="small">Nothing yet.</p>'}`;
}

// onSwitch(): the person confirmed switching the help.
export function wireProjectBar(container, { project, onSwitch }) {
  const ask = $('#switchAsk', container);
  const historyBox = $('#projectHistory', container);
  const helpButton = $('#helpSwitch', container);
  const historyButton = $('#historyToggle', container);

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
  // Closes both panels; focus goes back to the button that opened one.
  const close = ({ focus = false } = {}) => {
    const opener = !historyBox.hidden ? historyButton : !ask.hidden ? helpButton : null;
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
  return { refresh: () => { if (!historyBox.hidden) showHistory(); }, close };
}
