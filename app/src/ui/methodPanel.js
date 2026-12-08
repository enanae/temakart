// Epic H5: the Method panel. It lies over the content like Memos and the
// audit trail. It names the method, offers Change method and Add steps
// from another method, and your steps as a line with the tools that are
// not in them in a tray below. A tool the method's authors leave out says
// why (in Help); adding it is allowed and written in the audit trail with
// that reason. Taking a tool out never deletes what was made with it.
import { modelPartHtml, wireModelPart } from './computerTools/modelPart.js';
import { $, esc } from './dom.js';
import { METHODS, groupWords } from '../core/methods.js';
import { rulesFor, JUDGES } from '../core/kindRules.js';
import { sampleSourceOf } from '../core/firstSample.js';
import { toolSwitches, routeOf, toolOn, corpusToolOn } from '../core/route.js';
import { stopFrom } from '../core/computerHelp.js';
import { computerHelpHtml } from './computerHelpView.js';
import { lineOf, routeLineHtml, trayHtml, wireRouteLine } from './routeLine.js';
import { methodLabel } from './methodScreen.js';
import { titleWithHelpHtml, fillHelp } from './help.js';

// Design round 23 (who decides what, 6 Dec 2026): the method decides what
// it can, so the panel holds only the tools a person may add or take away.
// Tools that are always there cannot be taken out (NO_SWITCH); "Show words
// to check while reading" lives in the De-identify step. What each tool
// does is in Help, as on every screen. Design round 27: the switches became
// the route line, with a tray of what is not in your steps (routeLine.js).
function addHtml() {
  const options = METHODS.map((m) => (m.kinds.length === 1
    ? `<option value="${m.id}|${m.kinds[0].id}">${esc(m.name)}</option>`
    : `<optgroup label="${esc(m.name)}">${m.kinds.map((k) => `<option value="${m.id}|${k.id}">${esc(m.name)}, ${esc(k.name)}</option>`).join('')}</optgroup>`)).join('');
  return `<div class="addSteps"><label for="addMethod" class="small">Add the steps of</label>
    <select id="addMethod" class="field" data-focus="addMethod">${options}</select>
    <button class="btn small make" id="addStepsYes" data-focus="addStepsYes">Add steps</button></div>`;
}

// Design round 51: a tool in your steps is explained in its own step's
// Help ("This step in …"), so this part lists only the tools you could add,
// with why the method leaves them out (the 260 to 415 words of every tool
// were the longest Help in the app, and repeated the steps' Help).
function aboutHtml(switches) {
  const line = ({ name, note, reason }) => `<li><b>${esc(name)}</b>: ${esc(note ?? '')}${reason ? ` <span class="small">Left out by this method: ${esc(reason)}</span>` : ''}</li>`;
  const out = switches.filter((t) => !t.on);
  return `<div data-help="Tools not in your steps">${out.length ? `<ul>${out.map(line).join('')}</ul>` : ''}
    <p>Press a tool to move it into or out of your steps. Taking one out never deletes what you made with it. Every change is in the audit trail.</p></div>`;
}

// Design round 29: what the computer does in this project's method, and
// where each tool in use can mislead (ui/computerHelpView.js). Word
// frequencies and keywords count as in use when Compare groups shows them.
function computerBlock(project, explain) {
  const isOn = (id) => (['wordCounts', 'keywords'].includes(id) ? corpusToolOn(project, id) : toolOn(project, id));
  return computerHelpHtml({ here: stopFrom({ help: project.help, isOn }), isOn, explain });
}

// explain: the folded explanation of how similar answers are found, when
// the workspace can draw it (it needs the answers and their embeddings).
export function methodPanelHtml(project, adding, explain = '') {
  if (!project.method) {
    return `<h2>Method</h2><p class="small">No method chosen yet. Your work keeps the tools it had.</p>
      <div class="nav"><button class="btn small go" id="changeMethod" data-focus="changeMethod">Choose a method</button></div>`;
  }
  const { id, kind } = project.method;
  const switches = toolSwitches(project);
  const steps = routeOf(project).filter((s) => s.number).length;
  const line = lineOf(project);
  return `${titleWithHelpHtml('<h2>Method</h2>', 'methodHelp')}
    <p><b>${esc(methodLabel(id, kind))}</b> · ${steps} steps</p>
    <div class="nav"><button class="btn small go" id="changeMethod" data-focus="changeMethod">Change method</button>
      <button class="btn small make" id="addSteps" data-focus="addSteps" aria-expanded="${adding}">Add steps from another method</button></div>
    ${adding ? addHtml() : ''}
    ${firstSampleHtml(project)}
    ${rulesHtml(project)}
    ${routeLineHtml(line)}
    ${trayHtml(line.tray)}
    ${computerBlock(project, explain)}
    ${aboutHtml(switches)}`;
}

// Design round 42: whether the codes are developed on a first sample of
// the students, with the method's source; gone once the remaining answers
// are being coded.
function firstSampleHtml(project) {
  const sample = project.firstSample;
  if (sample?.done) return '';
  const on = Boolean(sample);
  const source = sample?.source ?? sampleSourceOf(project.method);
  return `<label class="toggle firstSampleChoice"><input type="checkbox" id="firstSample" data-focus="firstSample"${on ? ' checked' : ''}> First sample of the students before the remaining answers${on ? ` (${sample.students.length} of ${sample.of}, drawn at random)` : ''}</label>
    ${source ? `<p class="small">${esc(source.charAt(0).toUpperCase() + source.slice(1))}.</p>` : ''}`;
}

// Design round 57: what this kind judges, and the two rules an experienced
// researcher may change (each change in the audit trail and methods draft).
const JUDGED = {
  [JUDGES.PART]: 'parts of answers, or whole answers',
  [JUDGES.ANSWER]: 'whole answers',
  [JUDGES.STUDENT]: 'each student’s answers read together',
  [JUDGES.USE]: 'each use of a search term',
};

function rulesHtml(project) {
  const rules = rulesFor(project);
  const g = groupWords(project.method);
  return `<div class="methodRules"><p class="small">You judge ${JUDGED[rules.judges]}.</p>
    <label class="toggle"><input type="checkbox" id="ruleParents" data-focus="ruleParents"${rules.parents === 'many' ? ' checked' : ''}> A code can sit in more than one ${esc(g.one)}</label>
    <label class="toggle"><input type="checkbox" id="ruleLevels" data-focus="ruleLevels"${rules.levels > 3 ? ' checked' : ''}> Up to 5 levels of ${esc(g.many)}</label></div>`;
}

// actions: { choose(), switchTool(id, on), addSteps(methodId, kindId),
// }.
// Both changes draw the workspace again, with this panel open.
export function wireMethodPanel(box, actions, { toggleAdding, wireExplain = () => {} }) {
  fillHelp($('#methodHelp', box), $('#methodHelpBtn', box), box);
  $('#changeMethod', box).onclick = actions.choose;
  const sample = $('#firstSample', box);
  if (sample) sample.onchange = () => actions.firstSample?.(sample.checked);
  const parents = $('#ruleParents', box);
  if (parents) parents.onchange = () => actions.setRule?.('parents', parents.checked ? 'many' : 'one', 'ruleParents');
  const levels = $('#ruleLevels', box);
  if (levels) levels.onchange = () => actions.setRule?.('levels', levels.checked ? 5 : 3, 'ruleLevels');
  const add = $('#addSteps', box);
  if (add) add.onclick = toggleAdding;
  const yes = $('#addStepsYes', box);
  if (yes) {
    yes.onclick = () => {
      const [methodId, kindId] = $('#addMethod', box).value.split('|');
      actions.addSteps(methodId, kindId);
    };
  }
  wireRouteLine(box, (id, on) => actions.switchTool(id, on, `switch-${id}`));
  // Design round 23: the model is chosen where it is explained (one home).
  // Design round 30: the model is chosen in place, under its button.
  const model = $('#howModel', box);
  if (model) {
    model.setAttribute('aria-expanded', 'false');
    model.onclick = () => {
      const open = model.getAttribute('aria-expanded') !== 'true';
      model.setAttribute('aria-expanded', String(open));
      model.closest('p').nextElementSibling?.classList.contains('ctModelBox') && model.closest('p').nextElementSibling.remove();
      if (!open) return;
      const choice = actions.modelChoice?.();
      if (!choice) return;
      const holder = document.createElement('div');
      holder.className = 'ctModelBox';
      holder.innerHTML = modelPartHtml(choice);
      model.closest('p').after(holder);
      fillHelp($('#methodHelp', box), $('#methodHelpBtn', box), box);
      wireModelPart(holder, choice);
    };
  }
  wireExplain(box);
}
