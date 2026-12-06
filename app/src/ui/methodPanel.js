// Epic H5: the Method panel. It lies over the content like Memos and the
// audit trail. It names the method, offers Change method and Add steps
// from another method, and has one switch per tool. A tool the method's
// authors leave out says why; switching it on is allowed and written in the
// audit trail with that reason. Switching a tool off never deletes what was
// made with it.
import { $, $$, esc } from './dom.js';
import { METHODS } from '../core/methods.js';
import { toolSwitches, routeOf, SWITCH_GROUPS } from '../core/route.js';
import { methodLabel } from './methodScreen.js';
import { titleWithHelpHtml, fillHelp } from './help.js';

// Design round 23 (who decides what, 6 Dec 2026): the method decides what
// it can, so the panel holds only the tools a person may add or take away,
// in three groups, one line each. Tools that are always there have no
// switch (NO_SWITCH); "Show words to check while reading" lives in the
// De-identify step. What each tool does is in Help, as on every screen.
function whereShort(where) {
  if (!where) return '';
  const step = /^Step (\d+), /.exec(where);
  if (step) return `your step ${step[1]}`;
  const inside = /^Inside (.+)/.exec(where);
  if (inside) return `inside ${inside[1]}`;
  return where.charAt(0).toLowerCase() + where.slice(1);
}

function switchHtml({ id, name, on, where }) {
  const place = on && where ? ` <span class="small where">· ${esc(whereShort(where))}</span>` : '';
  return `<li><button class="toolSwitch" role="switch" aria-checked="${on}" data-tool-switch="${id}" data-focus="switch-${id}">
      <span class="track" aria-hidden="true"><span class="knob"></span></span><b>${esc(name)}</b></button>${place}</li>`;
}

function addHtml() {
  const options = METHODS.map((m) => (m.kinds.length === 1
    ? `<option value="${m.id}|${m.kinds[0].id}">${esc(m.name)}</option>`
    : `<optgroup label="${esc(m.name)}">${m.kinds.map((k) => `<option value="${m.id}|${k.id}">${esc(m.name)}, ${esc(k.name)}</option>`).join('')}</optgroup>`)).join('');
  return `<div class="addSteps"><label for="addMethod" class="small">Add the steps of</label>
    <select id="addMethod" class="field" data-focus="addMethod">${options}</select>
    <button class="btn small make" id="addStepsYes" data-focus="addStepsYes">Add steps</button></div>`;
}

function groupsHtml(switches) {
  const byId = new Map(switches.map((s) => [s.id, s]));
  return SWITCH_GROUPS.map(([title, ids]) => {
    const items = ids.map((id) => byId.get(id)).filter(Boolean);
    return items.length ? `<h3>${esc(title)}</h3><ul class="toolSwitches">${items.map(switchHtml).join('')}</ul>` : '';
  }).join('');
}

function aboutHtml(switches) {
  const line = ({ name, note, reason }) => `<li><b>${esc(name)}</b>: ${esc(note ?? '')}${reason ? ` <span class="small">Left out by this method: ${esc(reason)}</span>` : ''}</li>`;
  return `<div data-help="Tools"><ul>${switches.map(line).join('')}</ul>
    <p>Switching a tool off never deletes what you made with it. Every change is in the audit trail.</p></div>`;
}

export function methodPanelHtml(project, adding) {
  if (!project.method) {
    return `<h2>Method</h2><p class="small">No method chosen yet. Your work keeps the tools it had.</p>
      <div class="nav"><button class="btn small go" id="changeMethod" data-focus="changeMethod">Choose a method</button></div>`;
  }
  const { id, kind } = project.method;
  const switches = toolSwitches(project);
  const steps = routeOf(project).filter((s) => s.number).length;
  return `${titleWithHelpHtml('<h2>Method</h2>', 'methodHelp')}
    <p><b>${esc(methodLabel(id, kind))}</b> · ${steps} steps</p>
    <div class="nav"><button class="btn small go" id="changeMethod" data-focus="changeMethod">Change method</button>
      <button class="btn small make" id="addSteps" data-focus="addSteps" aria-expanded="${adding}">Add steps from another method</button></div>
    ${adding ? addHtml() : ''}
    ${groupsHtml(switches)}
    ${aboutHtml(switches)}
    <div class="nav"><button class="btn small show" id="openComputerTools" data-focus="openComputerTools">Embedding model and settings</button></div>`;
}

// actions: { choose(), switchTool(id, on), addSteps(methodId, kindId),
// computerTools() }.
// Both changes draw the workspace again, with this panel open.
export function wireMethodPanel(box, actions, { toggleAdding }) {
  fillHelp($('#methodHelp', box), $('#methodHelpBtn', box), box);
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
  for (const button of $$('[data-tool-switch]', box)) {
    button.onclick = () => {
      actions.switchTool(button.dataset.toolSwitch, button.getAttribute('aria-checked') !== 'true');
    };
  }
}
