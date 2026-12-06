// Epic H5: the Method panel. It lies over the content like Memos and the
// audit trail. It names the method, offers Change method and Add steps
// from another method, and has one switch per tool. A tool the method's
// authors leave out says why; switching it on is allowed and written in the
// audit trail with that reason. Switching a tool off never deletes what was
// made with it.
import { $, $$, esc } from './dom.js';
import { HELP_NAMES } from '../core/project.js';
import { METHODS } from '../core/methods.js';
import { toolSwitches } from '../core/route.js';
import { methodLabel } from './methodScreen.js';

// Tools that keep students from being identified, in their own section
// of the panel (epic B4).
const DATA_PROTECTION = ['deidentify'];

function switchHtml({ id, name, note, on, where, reason }) {
  const place = where ? `<span class="small where">${esc(where)}</span>` : '';
  const why = reason ? `<span class="small why">${on ? 'The method’s authors leave this out' : 'Left out at the start'}: ${esc(reason)}</span>` : '';
  return `<li><button class="toolSwitch" role="switch" aria-checked="${on}" data-tool-switch="${id}" data-focus="switch-${id}" aria-describedby="note-${id}">
      <span class="track" aria-hidden="true"><span class="knob"></span></span><b>${esc(name)}</b></button>
    <span class="small" id="note-${id}">${esc(note ?? '')}</span>${place}${why}</li>`;
}

// Epic B2: marks on words not yet decided, while reading. Off by default,
// so reading is not cluttered with marks.
function marksSwitchHtml(on) {
  return `<li><button class="toolSwitch" role="switch" aria-checked="${on}" id="deidMarks" data-focus="switch-deidMarks" aria-describedby="note-deidMarks">
      <span class="track" aria-hidden="true"><span class="knob"></span></span><b>Show words to check while reading</b></button>
    <span class="small" id="note-deidMarks">A dotted line under words found in De-identify that you have not decided on yet. Select any words in an answer to replace them with a placeholder.</span></li>`;
}

function addHtml() {
  const options = METHODS.map((m) => (m.kinds.length === 1
    ? `<option value="${m.id}|${m.kinds[0].id}">${esc(m.name)}</option>`
    : `<optgroup label="${esc(m.name)}">${m.kinds.map((k) => `<option value="${m.id}|${k.id}">${esc(m.name)}, ${esc(k.name)}</option>`).join('')}</optgroup>`)).join('');
  return `<div class="addSteps"><label for="addMethod" class="small">Add the steps of</label>
    <select id="addMethod" class="field" data-focus="addMethod">${options}</select>
    <button class="btn small make" id="addStepsYes" data-focus="addStepsYes">Add steps</button></div>`;
}

export function methodPanelHtml(project, adding) {
  if (!project.method) {
    return `<h2>Method</h2><p class="small">No method chosen yet. Your work keeps the tools it had.</p>
      <div class="nav"><button class="btn small go" id="changeMethod" data-focus="changeMethod">Choose a method</button></div>`;
  }
  const { id, kind, called } = project.method;
  const switches = toolSwitches(project);
  return `<h2>Method</h2>
    <p><b>${esc(methodLabel(id, kind))}</b>. Groups of codes are called ${esc(called)}. The computer helps: ${esc(HELP_NAMES[project.help])}.</p>
    <div class="nav"><button class="btn small go" id="changeMethod" data-focus="changeMethod">Change method</button>
      <button class="btn small make" id="addSteps" data-focus="addSteps" aria-expanded="${adding}">Add steps from another method</button></div>
    ${adding ? addHtml() : ''}
    <h3>Data protection</h3>
    <ul class="toolSwitches">${switches.filter(({ id }) => DATA_PROTECTION.includes(id)).map(switchHtml).join('')}</ul>
    <ul class="toolSwitches">${marksSwitchHtml(project.deid.showToCheck)}</ul>
    <p class="small">Switching De-identify off only hides the step. Your decisions on words stay.</p>
    <h3>Tools <span class="small">· each switched-on tool says where it is</span></h3>
    <ul class="toolSwitches">${switches.filter(({ id }) => !DATA_PROTECTION.includes(id)).map(switchHtml).join('')}</ul>
    <p class="small">Switching a tool off never deletes what you made with it. Every change is written in the audit trail.</p>
    ${computerToolsHtml()}`;
}

// Epic H7: the way to the embedding model and its settings, closed until
// asked for. Clustering and topic models are a tool in the list above
// (design round 15).
function computerToolsHtml() {
  return `<h3>Embedding model and settings</h3>
    <p class="small">Which embedding model reads the answers, the unit of analysis and the random seed, for technical work.</p>
    <div class="nav"><button class="btn small show" id="openComputerTools" data-focus="openComputerTools">Embedding model and settings</button></div>`;
}

// actions: { choose(), switchTool(id, on), addSteps(methodId, kindId),
// showWordsToCheck(on), computerTools() }.
// Both changes draw the workspace again, with this panel open.
export function wireMethodPanel(box, actions, { toggleAdding }) {
  $('#changeMethod', box).onclick = actions.choose;
  const tools = $('#openComputerTools', box);
  if (tools) tools.onclick = actions.computerTools;
  const add = $('#addSteps', box);
  if (add) add.onclick = toggleAdding;
  const yes = $('#addStepsYes', box);
  if (yes) {
    yes.onclick = () => {
      const [methodId, kindId] = $('#addMethod', box).value.split('|');
      actions.addSteps(methodId, kindId);
    };
  }
  const marks = $('#deidMarks', box);
  if (marks) marks.onclick = () => actions.showWordsToCheck(marks.getAttribute('aria-checked') !== 'true');
  for (const button of $$('[data-tool-switch]', box)) {
    button.onclick = () => {
      actions.switchTool(button.dataset.toolSwitch, button.getAttribute('aria-checked') !== 'true');
    };
  }
}
