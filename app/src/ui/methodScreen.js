// Epic H1: which method are you using? Shown after the file check, in place
// of "When should the computer help?", and again from the Method button.
// The left side lists the method families (right-sizing, 6 Dec: 7, not
// 10 methods); the right side shows the picked one: its approaches, its
// steps, three settings and what it leaves out at the start. Nothing is
// picked in advance.
import { $, $$, esc } from './dom.js';
import { plural } from './plural.js';
import { BANDS, SHORT_WORDS } from '../core/dataShape.js';
import { renderNotSureScreen } from './notSureScreen.js';
import { HELP_NAMES } from '../core/project.js';
import {
  GROUPS, FAMILIES, familyOf, approachOf, OWN, TOOL_STATE, CALLED, CODING_UNIT, CODING_UNIT_NAME, partName, HELPS,
  methodById, kindOf, presetFor, toolById, helpBuilt, TOOLS,
} from '../core/methods.js';
import { routeOf, builtCount, homeOf } from '../core/route.js';

const lowerFirst = (text) => text.charAt(0).toLocaleLowerCase() + text.slice(1);
const UNIT_PLURALS = { paragraph: 'paragraphs', sentence: 'sentences' };

// picked: the family (or 'own') whose method is chosen.
const methodButton = ({ id, name, line }, picked) => `<button class="mth${picked === id ? ' on' : ''}" data-method="${id}" data-focus="method-${id}" aria-pressed="${picked === id}">
    <b>${esc(name)}</b><span class="small">${esc(line)}</span></button>`;

// The family a method belongs to, as the list names it.
const pickedOf = (methodId) => (methodId === OWN.id ? OWN.id : familyOf(methodId)?.id ?? null);

function listHtml(methodId) {
  const picked = pickedOf(methodId);
  // Design round 10: “I’m not sure” comes first, for people who do not
  // know their method’s name yet (choice overload is worst when
  // preferences are unclear, Chernev et al. 2015).
  return `<div class="mthOther mthUnsure">${methodButton({ id: 'unsure', name: 'I’m not sure', line: 'Answer three questions' }, picked)}</div>
    <div class="mthGroup">${FAMILIES.map((f) => methodButton(f, picked)).join('')}</div><div class="mthOther">
      ${methodButton({ id: OWN.id, name: 'I’ll choose the tools myself', line: 'For a method not listed here' }, picked)}
    </div>`;
}

// A family with several approaches (qualitative content analysis, thematic
// analysis) asks which one at once: they start from different places.
function approachesHtml(state) {
  const family = familyOf(state.method);
  if (!family || family.approaches.length < 2) return '';
  const here = approachOf(state.method, state.kind);
  const term = (a) => a.term || GROUPS.find((g) => g.id === methodById(a.method).group)?.term;
  const radios = family.approaches.map((a, k) => {
    const on = a === here;
    return `<button class="kind${on ? ' on' : ''}" role="radio" data-approach="${k}" data-focus="approach-${k}" aria-checked="${on}" tabindex="${on ? 0 : -1}">${esc(a.name)} <span class="small">· ${esc(term(a))}</span></button>`;
  }).join('');
  const method = methodById(state.method);
  const what = here?.kind ? kindOf(method, here.kind).note : method.about;
  return `<div class="mthPart"><h3 id="approachLabel">Which approach?</h3>
    <div class="kinds approaches" role="radiogroup" aria-labelledby="approachLabel">${radios}</div>
    <p class="small">${esc(what)}</p></div>`;
}

function kindsHtml(method, kind) {
  if (approachOf(method.id, kind.id)?.kind) return ''; // the approach is the kind
  if (method.kinds.length === 1) return kind.note ? `<p class="small">${esc(kind.note)}</p>` : '';
  const radios = method.kinds.map((k) => `<button class="kind${k.id === kind.id ? ' on' : ''}" role="radio" data-kind="${k.id}" data-focus="kind-${k.id}"
      aria-checked="${k.id === kind.id}" tabindex="${k.id === kind.id ? 0 : -1}">${esc(k.name)}</button>`).join('');
  return `<div class="mthPart"><h3 id="kindsLabel">Which kind?</h3>
    <div class="kinds" role="radiogroup" aria-labelledby="kindsLabel">${radios}</div>
    <p class="small">${esc(kind.note)}</p></div>`;
}

// The route the method will get, as the route shows it (snag N6: the list
// named the method's own steps only, so qca showed 5 where the route has 7).
export function routeFor(state) {
  const method = { id: state.method, kind: state.kind, called: state.called, tools: state.tools ?? {}, added: [] };
  return routeOf({ method, help: state.help });
}

// True when the method's route has a step for writing preconceptions.
export const hasPreconceptionsStep = (state) => routeFor(state).some((s) => s.tool === 'preconceptions' && s.number);

// Why a step the method does not name is in its route.
const WHY = { deidentify: 'always first', similar: 'the computer helps while you read' };

function stepsHtml(state, kind) {
  const named = new Set(kind.steps.map(([, tool]) => tool));
  const own = state.method === OWN.id;
  const items = routeFor(state).map(({ label, tool, home, number }) => {
    const why = named.has(tool) || (own && tool !== 'deidentify') ? '' : WHY[tool] ?? 'a tool this method uses';
    const notes = [home ? '' : 'comes in a later update', why].filter(Boolean).map((n) => ` <span class="small">(${n})</span>`).join('');
    return `<li${number ? ` value="${number}"` : ' class="unnumbered"'}>${esc(label)}${notes}</li>`;
  }).join('');
  return `<div class="mthPart"><h3>Your steps</h3><ol class="mthSteps">${items}</ol></div>`;
}

// "I'll choose the tools myself" (snag N7): the person ticks the tools
// that become steps, instead of getting every tool as a step. Only tools
// that open a screen can be a step; De-identify and the report always are.
const OWN_STEP_TOOLS = TOOLS.filter(({ id, unused }) => !unused && homeOf(id)?.screen && !homeOf(id).within && !['similar', 'readParagraphs'].includes(id));
const OWN_TICKED = new Set(OWN.kinds[0].steps.map(([, tool]) => tool));
export const ownTools = () => Object.fromEntries([...OWN_STEP_TOOLS.map(({ id }) => [id, OWN_TICKED.has(id)]), ...TOOLS.filter((t) => t.unused).map(({ id }) => [id, false])]);

function ownToolsHtml(state) {
  if (state.method !== OWN.id) return '';
  const boxes = OWN_STEP_TOOLS.map(({ id, name, note }) => `<label class="toggle"><input type="checkbox" data-tool="${id}" data-focus="tool-${id}"${state.tools[id] ? ' checked' : ''}>
    <span><b>${esc(name)}</b> <span class="small">${esc(note)}</span></span></label>`).join('');
  return `<fieldset class="mthPart ownTools"><legend><h3>Which tools do you want as steps?</h3></legend>
    <p class="small">De-identify is always first and the report last. Word frequencies and the concordance stay inside Compare groups and the bar over a selected word. You can switch tools on or off later in the Method panel.</p>
    <div class="checks">${boxes}</div></fieldset>`;
}

// The bar's line: the method and how many steps it gives.
function summaryText(state) {
  if (!state.method) return 'Choose a method first.';
  return `<b>${esc(methodLabel(state.method, state.kind))}</b> <span class="nowrap">· ${plural(builtCount(routeFor(state)), 'step')}</span>`;
}

function choicesHtml(name, options, value) {
  return `<fieldset class="settingChoices"><legend class="srOnly">${esc(name)}</legend>
    ${options.map(([id, label]) => `<label class="toggle"><input type="radio" name="${name}" value="${esc(id)}" data-focus="${name}-${esc(id)}"${id === value ? ' checked' : ''}> ${esc(label)}</label>`).join('')}</fieldset>`;
}

// Inside the opened details every choice shows at once (one Change for all).
function settingHtml({ id, label, value, note = '', options = null }) {
  const choices = options ? choicesHtml(id, options, options.find(([, l]) => l === value)?.[0]) : `<b>${esc(value)}</b>`;
  return `<div class="setting"><span class="small">${esc(label)}</span>${choices}${note ? `<span class="small">${esc(note)}</span>` : ''}</div>`;
}

function settingsHtml(state, method, codesBrought) {
  const helpNotes = [];
  if (codesBrought && state.help === HELPS.WHILE) helpNotes.push(`Your ${codesBrought === 1 ? 'code' : `${codesBrought} codes`} from the file are shown on each answer, but can only be changed with “${HELP_NAMES.after}”.`);
  const how = 'To code part of an answer, click a sentence or select words; the field under the answer codes the whole answer. Counts are per answer and per student.';
  const called = partName(method.id, state.kind) ?? (method.unit === CODING_UNIT ? null : UNIT_PLURALS[method.unit]);
  const unitNote = called ? `Your method often codes ${called}. ${how}` : `Your method usually codes whole answers. ${how}`;
  const settings = [
    { id: 'help', label: 'Computer helps', value: HELP_NAMES[state.help], note: helpNotes.join(' '), options: [[HELPS.WHILE, HELP_NAMES.while], [HELPS.AFTER, HELP_NAMES.after]] },
    { id: 'unit', label: 'Coding unit', value: CODING_UNIT_NAME, note: unitNote },
    { id: 'called', label: 'Groups of codes are called', value: state.called, options: CALLED.map((c) => [c, c]) },
  ];
  return `<div class="settings">${settings.map((s) => settingHtml(s)).join('')}</div>`;
}

function leftOutHtml(preset) {
  const off = Object.entries(preset.tools).filter(([, t]) => t.state === TOOL_STATE.OFF);
  if (!off.length) return '';
  return `<div class="mthPart"><h3>Left out at the start</h3><ul class="leftOut">
    ${off.map(([id, t]) => `<li><b>${esc(toolById(id).name)}.</b> ${esc(t.reason)}</li>`).join('')}</ul></div>`;
}

function detailHtml(state, codesBrought) {
  if (!state.method) return '<p class="small">Choose a method to see its steps.</p>';
  const method = methodById(state.method);
  const kind = kindOf(method, state.kind);
  const preset = presetFor(method.id, kind.id);
  const note = state.note ? `<p class="notice" role="status">${esc(state.note)}</p>` : '';
  const details = state.details
    ? `<div id="mthDetails">${kindsHtml(method, kind)}${settingsHtml(state, method, codesBrought)}${leftOutHtml(preset)}</div>`
    : '';
  const family = familyOf(method.id);
  const several = family?.approaches.length > 1;
  return `${note}<h2>${esc(several ? family.name : method.name)}</h2><p>${esc(several ? family.about : method.about)}</p>
    ${approachesHtml(state)}${setupLineHtml(state, method, kind)}${details}${ownToolsHtml(state)}${stepsHtml(state, kind)}`;
}

// Design round 10 (cause K1): picking a method already settles its kind,
// when the computer helps and what groups of codes are called. They show
// as one line, set by the method, with one Change that opens them all.
function setupLineHtml(state, method, kind) {
  const parts = [
    method.kinds.length > 1 && !approachOf(method.id, kind.id)?.kind ? kind.name : null,
    `computer helps ${lowerFirst(HELP_NAMES[state.help])}`,
    `groups of codes are called ${state.called}`,
  ].filter(Boolean);
  const line = parts.join(' · ');
  return `<div class="mthPart setupLine"><p><span class="small">Settings:</span> ${esc(line.charAt(0).toLocaleUpperCase() + line.slice(1))}</p>
    <button class="btn small" id="changeDetails" data-focus="changeDetails" aria-expanded="${Boolean(state.details)}">${state.details ? 'Done' : 'Change'}</button></div>`;
}

// The method's own settings, for a newly picked method or kind. note: a
// line shown above the method, such as why the questions chose it.
export function presetState(methodId, kindId, note = null) {
  const preset = presetFor(methodId, kindId);
  const tools = methodId === OWN.id ? ownTools() : {};
  return { method: methodId, kind: preset.kind, methodHelp: preset.help, help: helpBuilt(preset.help), called: preset.called, tools, note, details: false };
}

// Where the screen starts: the project's method when it is changed later,
// the questions' answer, or nothing picked.
function firstState(current, start) {
  if (current) {
    const state = presetState(current.id, current.kind);
    const tools = current.id === OWN.id ? { ...state.tools, ...current.tools } : state.tools;
    return { ...state, help: current.help, called: current.called, tools };
  }
  if (!start) return { method: null };
  const state = presetState(start.method, start.kind, start.note);
  return start.help ? { ...state, methodHelp: start.help, help: helpBuilt(start.help) } : state;
}

// A readable name for the audit trail: method, then kind when there are several.
export function methodLabel(methodId, kindId) {
  const method = methodById(methodId);
  const kind = kindOf(method, kindId);
  return method.kinds.length > 1 ? `${method.name}, ${kind.name}` : method.name;
}

// For the audit trail: the method, and for "own" the tools ticked, so the
// record says what the route was made of.
function chosenLabel({ method, kind, tools }) {
  const label = methodLabel(method, kind);
  if (method !== OWN.id) return label;
  const ticked = OWN_STEP_TOOLS.filter(({ id }) => tools[id]).map(({ name }) => name);
  return `${label} (${ticked.length ? ticked.join(', ') : 'no tools ticked'})`;
}

// current: the project's method ({ id, kind, called }) and help, to start
// from when the method is changed later; null the first time.
// start: { method, kind, help, note } picked by "I'm not sure".
// onChoose({ id, kind, called, help, label }, preconceptions)
// Shape check (6 Dec 2026): the data comes before the method. A short
// overview of the answers, counts only, on top of the first choice.
// shape: dataShape(answers); nameOf(question): the question as shown.
function shapeHtml(shape, nameOf) {
  if (!shape?.answers) return '';
  const most = Math.max(...shape.bands);
  const bars = BANDS.map(([label], k) => `<li><span class="small">${esc(label)}: ${shape.bands[k]}</span><span class="shapeBar" style="width:${Math.round((shape.bands[k] / most) * 100)}%"></span></li>`).join('');
  const per = shape.questions.length > 1 && shape.questions.length <= 8
    ? `<ul class="shapeQuestions small">${shape.questions.map((q) => `<li><b>${esc(nameOf(q.question))}</b>: ${plural(q.answers, 'answer')}, median ${plural(q.medianWords, 'word')}</li>`).join('')}</ul>`
    : '';
  const extra = [shape.short && `${shape.short} of ${SHORT_WORDS} words or fewer`, shape.lists && `${plural(shape.lists, 'list')}`].filter(Boolean).join(', ');
  // Design round 17 (round 8, problem 3): one sentence, the bars and the
  // questions folded, so the method list is in view on a phone too.
  return `<section class="dataShape" aria-labelledby="shapeTitle">
    <p><b id="shapeTitle">Your data:</b> ${plural(shape.answers, 'answer')} from ${plural(shape.students, 'student')}${shape.questions.length > 1 ? ` to ${plural(shape.questions.length, 'question')}` : ''}. Half the answers have ${plural(shape.medianWords, 'word')} or fewer${extra ? ` (${extra})` : ''}.</p>
    <details><summary>Answers by length${per ? ' and by question' : ''}</summary>
    <ul class="shapeBands" aria-label="Answers by length">${bars}</ul>
    ${per}</details>
  </section>`;
}

export function renderMethodScreen(container, options) {
  const { codesBrought = 0, current = null, start: startAt = null, preconceptions = '', onChoose, onCancel = null, resets = [], shape = null, nameOf = (q) => q } = options;
  let state = firstState(current, startAt);
  const picked = state.method;

  container.innerHTML = `<section class="methodChoice">
    ${current ? '' : shapeHtml(shape, nameOf)}
    <h1 tabindex="-1">Which method are you using?</h1>
    <p class="lede">This decides which steps you see and what they are called. You can change it later from the Method button, and nothing you have coded is lost.</p>
    <div class="mthCols">
      <nav class="mthList" id="methodList" aria-label="Methods">${listHtml(picked)}</nav>
      <section class="mthDetail" id="methodDetail" aria-label="The method you picked"></section>
    </div>
    <div class="expect" id="expectBox"></div>
    ${resets.length ? `<p class="small resetNote" role="note">Steps you added and tools you switched go back to this method’s defaults: ${esc(resets.join('; '))}. Your codes stay.</p>` : ''}
    <div class="nav startNav setupBar">
      <p class="barSummary" id="startHelp">${summaryText(state)}</p>
      ${onCancel ? `<button class="btn" id="cancel">${current ? 'Keep my method' : 'Not now'}</button>` : ''}
      <button class="btn go" id="start" data-focus="start"${picked ? '' : ' disabled'}>${current ? 'Use this method' : 'Start reading'}</button>
    </div>
    <p class="srOnly" id="methodSay" aria-live="polite"></p>
  </section>`;

  const list = $('#methodList', container);
  const detail = $('#methodDetail', container);
  const start = $('#start', container);

  // Design round 10 (cause K2): the preconceptions note is written in the
  // method's own step where it has one (phenomenography's bracketing, the
  // theories an abductive study brings), so it is not asked twice.
  // Elsewhere it is one press away, and open when there is a note already.
  let note = preconceptions;
  let noteOpen = Boolean(preconceptions);
  const expectBox = $('#expectBox', container);
  const keepNote = () => { const box = $('#expectation', container); if (box) note = box.value; };
  const showExpect = () => {
    keepNote();
    if (state.method && hasPreconceptionsStep(state)) { expectBox.innerHTML = ''; return; }
    if (noteOpen && $('#expectation', container)) return;
    expectBox.innerHTML = noteOpen
      ? `<label for="expectation"><b>Your preconceptions <span class="small">(optional)</span></b></label>
      <span class="small" id="expectationHelp">A reflexive note: what do you expect to find? Only you see this. It is kept with the project and shown next to your results when you compare groups.</span>
      <textarea id="expectation" aria-describedby="expectationHelp">${esc(note)}</textarea>`
      : '<button class="btn" id="addExpectation">Write your preconceptions (optional)</button>';
    const add = $('#addExpectation', container);
    if (add) add.onclick = () => { noteOpen = true; showExpect(); $('#expectation', container).focus(); };
  };

  const showDetail = () => {
    const focused = document.activeElement?.closest?.('#methodDetail [data-focus]')?.dataset.focus;
    showExpect();
    detail.innerHTML = detailHtml(state, codesBrought);
    $('#startHelp', container).innerHTML = summaryText(state);
    if (focused) detail.querySelector(`[data-focus="${CSS.escape(focused)}"]`)?.focus();
    wireDetail();
  };

  const askQuestions = () => {
    keepNote();
    const kept = { ...options, start: null, preconceptions: note };
    renderNotSureScreen(container, {
      onPick: (start) => renderMethodScreen(container, { ...kept, start }),
      onBack: () => renderMethodScreen(container, kept),
    });
  };

  const pick = (id) => {
    if (id === 'unsure') { askQuestions(); return; }
    const first = FAMILIES.find((f) => f.id === id)?.approaches[0] ?? { method: id };
    state = presetState(first.method, first.kind ?? null);
    for (const button of $$('.mth', list)) {
      const on = button.dataset.method === id;
      button.classList.toggle('on', on);
      button.setAttribute('aria-pressed', String(on));
    }
    start.disabled = false;
    const narrow = placeDetail(id);
    showDetail();
    $('#methodSay', container).textContent = `${FAMILIES.find((f) => f.id === id)?.name ?? methodById(state.method).name}. Its steps are shown ${narrow ? 'right below it' : 'next to the list'}.`;
  };

  // On a narrow screen the method's details open right under its button,
  // so nobody has to scroll past the whole list; the button stays put.
  const placeDetail = (id) => {
    const narrow = window.matchMedia('(max-width: 900px)').matches;
    if (narrow) list.querySelector(`[data-method="${CSS.escape(id)}"]`).after(detail);
    else list.after(detail);
    return narrow;
  };

  for (const button of $$('.mth', list)) button.onclick = () => pick(button.dataset.method);
  // Arrow keys move through the list; Enter and Space pick (buttons do that).
  list.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    const buttons = $$('.mth', list);
    const at = buttons.indexOf(document.activeElement);
    if (at < 0) return;
    event.preventDefault();
    buttons[(at + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length].focus();
  });

  function wireDetail() {
    const kinds = $$('.kind[data-kind]', detail);
    const pickKind = (kindId) => {
      state = { ...presetState(state.method, kindId, state.note), details: true };
      showDetail();
      detail.querySelector(`[data-kind="${CSS.escape(kindId)}"]`)?.focus();
    };
    for (const radio of kinds) radio.onclick = () => pickKind(radio.dataset.kind);
    // An approach is a method, or one kind of it.
    const family = familyOf(state.method);
    const approaches = $$('[data-approach]', detail);
    const pickApproach = (k) => {
      const a = family.approaches[k];
      state = { ...presetState(a.method, a.kind ?? null, state.note), details: state.details };
      showDetail();
      $$('[data-approach]', detail)[k]?.focus();
    };
    for (const radio of approaches) radio.onclick = () => pickApproach(Number(radio.dataset.approach));
    detail.querySelector('.approaches')?.addEventListener('keydown', (event) => {
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
      if (!step) return;
      event.preventDefault();
      const at = approaches.findIndex((r) => r.getAttribute('aria-checked') === 'true');
      pickApproach((at + step + approaches.length) % approaches.length);
    });
    detail.querySelector('.kinds:not(.approaches)')?.addEventListener('keydown', (event) => {
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
      if (!step) return;
      event.preventDefault();
      const at = kinds.findIndex((k) => k.dataset.kind === state.kind);
      pickKind(kinds[(at + step + kinds.length) % kinds.length].dataset.kind);
    });
    const change = $('#changeDetails', detail);
    if (change) change.onclick = () => { state.details = !state.details; showDetail(); $('#changeDetails', detail).focus(); };
    for (const radio of $$('.settingChoices input', detail)) {
      radio.onchange = () => { state[radio.name] = radio.value; showDetail(); };
    }
    for (const box of $$('[data-tool]', detail)) {
      box.onchange = () => { state.tools = { ...state.tools, [box.dataset.tool]: box.checked }; showDetail(); };
    }
  }

  detail.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !state.details) return;
    state.details = false;
    showDetail();
    $('#changeDetails', detail).focus();
  });

  start.onclick = () => {
    const { method, kind, called, help, tools } = state;
    keepNote();
    onChoose({ id: method, kind, called, help, tools, label: chosenLabel(state) }, note);
  };
  if (onCancel) $('#cancel', container).onclick = onCancel;
  if (picked) placeDetail(picked);
  showDetail();
  if (startAt) list.querySelector(`[data-method="${CSS.escape(picked)}"]`).focus();
}
