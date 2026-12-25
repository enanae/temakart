// Epic H5: the Method panel. It lies over the content like Memos and the
// audit trail. It names the method, offers Change method and Add steps
// from another method, and your steps as a line with the tools that are
// not in them in a tray below. A tool the method's authors leave out says
// why (in Help); adding it is allowed and written in the audit trail with
// that reason. Taking a tool out never deletes what was made with it.
import { modelPartHtml, wireModelPart } from './computerTools/modelPart.js';
import { $, esc } from './dom.js';
import { METHODS, groupWords, methodById } from '../core/methods.js';

const kindCite = (method) => methodById(method?.id)?.kinds.find((k) => k.id === method.kind)?.cite ?? null;
import { rulesFor, rulesOf, JUDGES, CHANGEABLE, parentsFixed, levelsFixed } from '../core/kindRules.js';
import { creditOf, sampleSourceOf, sampleChoiceOf } from '../core/firstSample.js';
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
    <p>Press a tool to move it into or out of your steps. Removing one never deletes what you made with it. Every change is in the audit trail.</p></div>`;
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
// Design round A6 (9 Dec): Change method only until the first code. After
// it, another method is a separate analysis of the file, started from the
// file's card on the start page, so one method's codes never carry its
// moves into another (returning-user walk, cause 1). Then its place holds
// the way to that separate analysis (Ane, 9 Dec: "why can I no longer
// change my method?"): the start page opens on this file's card, with
// its "New analysis with another method" ready.
const changeHtml = (project) => (project.codes.names().length
  ? '<button class="btn small make" id="newAnalysis" data-focus="newAnalysis">New analysis with another method</button>'
  : '<button class="btn small go" id="changeMethod" data-focus="changeMethod">Change method</button>');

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
    <div class="nav">${changeHtml(project)}
      <button class="btn small make" id="addSteps" data-focus="addSteps" aria-expanded="${adding}">Add steps from another method</button></div>
    ${adding ? addHtml() : ''}
    ${firstSampleHtml(project)}
    ${rulesHtml(project)}
    ${routeLineHtml(line)}
    ${trayHtml(line.tray)}
    ${computerBlock(project, explain)}
    ${aboutHtml(switches)}`;
}

// Design round 62 (round 16 cause 5): each rule of the method is a choice
// between pictures (rule 0: show, don't tell; the container schema), the
// method's own choice tagged "your method" with its source. A choice the
// method rules out is not offered, with the reason. Design round 42's first
// sample is the same kind of choice: all answers, or a first sample first.
// Week 6 (inspection cause 7): the tag said "your method", which readers
// took for their own choice; it now says "recommended" (its source in the
// title, and under the method's name), and the chosen row carries a tick
// (.ruleSeg .on), so the two differ.
// Kinds whose own steps already code a sample (Boyatzis 1998): neither place
// to start is the one their source recommends.
const SAMPLE_IS_A_STEP = new Set(['reliability']);
const ownTag = (project) => {
  const cite = kindCite(project.method);
  return `<span class="tag"${cite ? ` title="${esc(`Recommended by ${cite}`)}"` : ''}>recommended</span>`;
};

// A code chip in one container, or in two (the second dashed).
function placesSvg(many) {
  const box = (x) => `<rect x="${x}" y="1" width="30" height="22" rx="4" class="rpBox"/>`;
  const chip = (x, dashed) => `<rect x="${x}" y="8" width="18" height="8" rx="3" class="rpChip${dashed ? ' dashed' : ''}"/>`;
  return `<svg class="rulePic" viewBox="0 0 66 24" width="66" height="24" aria-hidden="true">${box(1)}${box(35)}${chip(7)}${many ? chip(41, true) : ''}</svg>`;
}
// A tree n levels deep, one row per level, each further in.
function levelsSvg(n) {
  const rows = Array.from({ length: n }, (_, k) => `<rect x="${2 + k * 6}" y="${2 + k * 5}" width="${26 - k * 4}" height="3" rx="1.5" class="rpChip"/>`).join('');
  return `<svg class="rulePic" viewBox="0 0 32 28" width="32" height="28" aria-hidden="true">${rows}</svg>`;
}
// Answers in a row, a first part highlighted.
function sampleSvg(first) {
  const dots = Array.from({ length: 10 }, (_, k) => `<circle cx="${4 + k * 6}" cy="12" r="2.2" class="${first && k < 3 ? 'rpChip' : 'rpDot'}"/>`).join('');
  return `<svg class="rulePic" viewBox="0 0 64 24" width="64" height="24" aria-hidden="true">${first ? '<rect x="0.5" y="6" width="17" height="12" rx="4" class="rpBox"/>' : ''}${dots}</svg>`;
}

// Design round 64: a line of text, then a shorter line under it (the
// condensed meaning unit), or the text alone.
function condenseSvg(on) {
  return `<svg class="rulePic" viewBox="0 0 40 24" width="40" height="24" aria-hidden="true"><rect x="1" y="4" width="38" height="4" rx="2" class="rpDot"/>${on ? '<rect x="1" y="14" width="20" height="4" rx="2" class="rpChip"/>' : ''}</svg>`;
}
// Hsieh and Shannon's strategies: text marked first (a highlighted stretch,
// then a code under it), or a code straight on the text.
function strategySvg(markFirst) {
  return `<svg class="rulePic" viewBox="0 0 44 24" width="44" height="24" aria-hidden="true"><rect x="1" y="3" width="42" height="4" rx="2" class="rpDot"/>${markFirst ? '<rect x="8" y="1.5" width="20" height="7" rx="2" class="rpBox"/>' : ''}<rect x="8" y="15" width="16" height="6" rx="3" class="rpChip"/></svg>`;
}

const choice = (rule, value, on, pic, label, tag) => `<button class="${on ? 'on' : ''}" aria-pressed="${on}" data-rule="${rule}" data-value="${value}" data-focus="rule-${rule}-${value}">${pic}<span>${label}</span>${tag || ''}</button>`;
const ruleRow = (title, body, note = '') => `<div class="ruleRow"><p class="small"><b>${title}</b></p>${body}${note}</div>`;

function firstSampleHtml(project) {
  const sample = project.firstSample;
  if (sample?.done) return '';
  const on = Boolean(sample);
  const source = sample ? creditOf(project.method, sample) : sampleSourceOf(project.method);
  const body = `<div class="seg ruleSeg" role="group" aria-label="Where coding starts" data-arrows>
    ${choice('sample', 'all', !on, sampleSvg(false), 'All answers', !source && !SAMPLE_IS_A_STEP.has(project.method?.kind) && ownTag(project))}${choice('sample', 'first', on, sampleSvg(true), 'First sample, then the rest', Boolean(source) && ownTag(project))}</div>`;
  const note = on ? `<p class="small">${sample.students.length} of ${sample.of} students. temakart drew them at random, so your first codes do not come only from the students at the top of the file. That is temakart’s choice, not a rule of the method.${source ? ` ${esc(source.charAt(0).toUpperCase() + source.slice(1))}.` : ''} ${esc(sampleChoiceOf(project.method))}</p>`
    : source ? `<p class="small">${esc(source.charAt(0).toUpperCase() + source.slice(1))}.</p>` : '';
  return ruleRow('Where coding starts', body, note);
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
  const own = rulesOf(project.method);
  const rules = rulesFor(project);
  const g = groupWords(project.method);
  const cite = kindCite(project.method);
  const source = cite ? ` (${esc(cite)})` : '';
  const tag = ownTag(project);
  const changed = (name) => (rules[name] !== own[name] ? '<p class="small ruleChanged">You changed this from your method’s choice; it is in the audit trail and the methods section draft.</p>' : '');
  const places = parentsFixed(own)
    ? ruleRow(project.words('Where a code can sit'), `<p class="ruleFixed">${placesSvg(false)}<span>In one ${esc(g.one)}: ${project.method.id === 'quant' ? `one value per answer${source}` : 'one value per answer'}.</span></p>`)
    : ruleRow(project.words('Where a code can sit'), `<div class="seg ruleSeg" role="group" aria-label="${project.words('Where a code can sit')}" data-arrows>
      ${choice('parents', 'one', rules.parents === 'one', placesSvg(false), `In one ${esc(g.one)}`, own.parents === 'one' && tag)}${choice('parents', 'many', rules.parents === 'many', placesSvg(true), `In several ${esc(g.many)}`, own.parents === 'many' && tag)}</div>`, changed('parents'));
  const depths = [...new Set([own.levels, ...CHANGEABLE.levels])].sort((a, b) => a - b);
  const levels = levelsFixed(own) ? ''
    : ruleRow(`How deep the ${esc(g.many)} go`, `<div class="seg ruleSeg" role="group" aria-label="How deep the ${esc(g.many)} go" data-arrows>
      ${depths.map((n) => choice('levels', n, rules.levels === n, levelsSvg(n), `${n} level${n === 1 ? '' : 's'}`, own.levels === n && tag)).join('')}</div>`, changed('levels'));
  const condense = own.condense == null ? ''
    : ruleRow('Condensed meaning units', `<div class="seg ruleSeg" role="group" aria-label="Condensed meaning units" data-arrows>
      ${choice('condense', 'on', rules.condense === 'on', condenseSvg(true), project.words('A field before each code'), own.condense === 'on' && tag)}${choice('condense', 'off', rules.condense === 'off', condenseSvg(false), 'Code the text as it is', own.condense === 'off' && tag)}</div>`, changed('condense'));
  const strategy = own.strategy == null ? ''
    : ruleRow('How you start (Hsieh and Shannon 2005)', `<div class="seg ruleSeg" role="group" aria-label="How you start" data-arrows>
      ${choice('strategy', 'mark first', rules.strategy === 'mark first', strategySvg(true), 'Mark relevant text first, then code')}${choice('strategy', 'code at once', rules.strategy === 'code at once', strategySvg(false), 'Code at once')}</div>`, `<p class="small">Marking first can make it easier to trust that nothing was missed. Code at once if you are confident that it will not steer what you notice.</p>${changed('strategy')}`);
  return `<div class="methodRules"><p class="small">You judge ${JUDGED[rules.judges]}.</p>${places}${levels}${condense}${strategy}</div>`;
}

// actions: { choose(), switchTool(id, on), addSteps(methodId, kindId),
// }.
// Both changes draw the workspace again, with this panel open.
export function wireMethodPanel(box, actions, { toggleAdding, wireExplain = () => {} }) {
  fillHelp($('#methodHelp', box), $('#methodHelpBtn', box), box);
  const change = $('#changeMethod', box);
  if (change) change.onclick = actions.choose;
  const again = $('#newAnalysis', box);
  if (again) again.onclick = actions.newAnalysis;
  for (const b of box.querySelectorAll('[data-rule]')) {
    b.onclick = () => {
      if (b.getAttribute('aria-pressed') === 'true') return;
      const { rule, value, focus } = b.dataset;
      if (rule === 'sample') actions.firstSample?.(value === 'first');
      else actions.setRule?.(rule, rule === 'levels' ? Number(value) : value, focus);
    };
  }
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
