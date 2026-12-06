// Epic H1: which method are you using? Shown after the file check, in place
// of "When should the computer help?", and again from the Method button.
// The left side lists the method families (right-sizing, 6 Dec: 7, not
// 10 methods); the right side shows the picked one: its approaches and
// kinds, its computational and corpus tools, its steps and what it leaves
// out at the start. Design round 21 (6 Dec): nothing sits behind a Change
// button; the method sets when the computer helps and what groups of codes
// are called, so neither is asked.
import { $, $$, esc } from './dom.js';
import { plural } from './plural.js';
import { titleWithHelpHtml, fillHelp } from './help.js';
import { BANDS, SHORT_WORDS } from '../core/dataShape.js';
import {
  GROUPS, FAMILIES, familyOf, approachOf, OWN, TOOL_STATE, HELPS,
  methodById, kindOf, presetFor, toolById, helpBuilt, TOOLS,
} from '../core/methods.js';
import { routeOf, builtCount, homeOf } from '../core/route.js';

const lowerFirst = (text) => text.charAt(0).toLocaleLowerCase() + text.slice(1);

// picked: the family (or 'own') whose method is chosen. Design round 25:
// the button says what the method ends with; its name is under it.
const methodButton = ({ id, end, name, hint }, picked) => `<button class="mth${picked === id ? ' on' : ''}" data-method="${id}" data-focus="method-${id}" aria-pressed="${picked === id}">
    <b>${esc(end)}</b><span class="small">${esc(name)}${hint ? ` · ${esc(hint)}` : ''}</span></button>`;

// A choice inside a method: what it is for, then its established name.
const choiceHtml = (does, name) => `<b>${esc(does)}</b><span class="small">${esc(name)}</span>`;

// The family a method belongs to, as the list names it.
const pickedOf = (methodId) => (methodId === OWN.id ? OWN.id : familyOf(methodId)?.id ?? null);

function listHtml(methodId) {
  const picked = pickedOf(methodId);
  return `<h2 class="mthAsk" id="endLabel">What do you want to end with?</h2>
    <div class="mthGroup">${FAMILIES.map((f) => methodButton(f, picked)).join('')}</div><div class="mthOther">
      ${methodButton({ id: OWN.id, end: 'Something else: I’ll choose the tools myself', name: 'For a method not listed here' }, picked)}
    </div>`;
}

// A family with several approaches (qualitative content analysis, thematic
// analysis) asks which one at once: they start from different places.
function approachesHtml(state) {
  const family = familyOf(state.method);
  if (!family || family.approaches.length < 2) return '';
  const here = approachOf(state.method, state.kind);
  const term = (a) => a.term || GROUPS.find((g) => g.id === methodById(a.method).group)?.term;
  const cite = (a) => (a.kind ? `, ${kindOf(methodById(a.method), a.kind).cite}` : '');
  const radios = family.approaches.map((a, k) => {
    const on = a === here;
    return `<button class="kind${on ? ' on' : ''}" role="radio" data-approach="${k}" data-focus="approach-${k}" aria-checked="${on}" tabindex="${on ? 0 : -1}">${choiceHtml(a.from, `${a.name} (${term(a)}${cite(a)})`)}</button>`;
  }).join('');
  return `<div class="mthPart"><h3 id="approachLabel">Where do your codes come from?</h3>
    <div class="kinds approaches" role="radiogroup" aria-labelledby="approachLabel">${radios}</div></div>`;
}

function kindsHtml(method, kind) {
  if (approachOf(method.id, kind.id)?.kind) return ''; // the approach is the kind
  if (method.kinds.length === 1) return kind.note ? `<p class="small">${esc(kind.note)}</p>` : '';
  const radios = method.kinds.map((k) => `<button class="kind${k.id === kind.id ? ' on' : ''}" role="radio" data-kind="${k.id}" data-focus="kind-${k.id}"
      aria-checked="${k.id === kind.id}" tabindex="${k.id === kind.id ? 0 : -1}">${choiceHtml(k.does, k.cite)}</button>`).join('');
  return `<div class="mthPart"><h3 id="kindsLabel">How do you get there?</h3>
    <div class="kinds" role="radiogroup" aria-labelledby="kindsLabel">${radios}</div></div>`;
}

// The route the method will get, as the route shows it (snag N6: the list
// named the method's own steps only, so qca showed 5 where the route has 7).
export function routeFor(state) {
  const method = { id: state.method, kind: state.kind, called: state.called, tools: state.tools ?? {}, added: [] };
  return routeOf({ method, help: state.help });
}

// True when the method's route has a step for writing preconceptions.
export const hasPreconceptionsStep = (state) => routeFor(state).some((s) => s.tool === 'preconceptions' && s.number);


// Design round 26: the steps in one line, in their order.
function stepsHtml(state) {
  const steps = routeFor(state).filter((s) => s.number && s.home).map((s) => esc(s.label));
  return `<p class="mthStepsLine"><b>${plural(steps.length, 'step')}:</b> ${steps.join(', ')}</p>`;
}

// "I'll choose the tools myself" (snag N7): the person ticks the tools
// that become steps, instead of getting every tool as a step. Only tools
// that open a screen can be a step; De-identify and the report always are.
const OWN_STEP_TOOLS = TOOLS.filter(({ id, unused }) => !unused && homeOf(id)?.screen && !homeOf(id).within && !['similar', 'readParagraphs'].includes(id));
const OWN_TICKED = new Set(OWN.kinds[0].steps.map(([, tool]) => tool));
export const ownTools = () => Object.fromEntries([...OWN_STEP_TOOLS.map(({ id }) => [id, OWN_TICKED.has(id)]), ...TOOLS.filter((t) => t.unused).map(({ id }) => [id, false])]);

function ownToolsHtml(state) {
  if (state.method !== OWN.id) return '';
  // Design round 26: the tick list is names only; what each tool does is
  // reference text, behind the page's Help button.
  const boxes = OWN_STEP_TOOLS.map(({ id, name }) => `<label class="toggle"><input type="checkbox" data-tool="${id}" data-focus="tool-${id}"${state.tools[id] ? ' checked' : ''}>
    <span>${esc(name)}</span></label>`).join('');
  const notes = OWN_STEP_TOOLS.map(({ name, note }) => `<li><b>${esc(name)}.</b> ${esc(note)}</li>`).join('');
  return `<fieldset class="mthPart ownTools"><legend><h3>Which tools do you want as steps?</h3></legend>
    <p class="small">De-identify is always first and the report last.</p>
    <div class="checks">${boxes}</div></fieldset>
    <div data-help="The tools"><p>Word frequencies and the concordance stay inside Compare groups and the bar over a selected word. You can switch tools on or off later in the Method panel.</p><ul>${notes}</ul></div>`;
}

// The bar's line: the method and how many steps it gives.
function summaryText(state) {
  if (!state.method) return 'Choose a method first.';
  return `<b>${esc(methodLabel(state.method, state.kind))}</b> <span class="nowrap">· ${plural(builtCount(routeFor(state)), 'step')}</span>`;
}

function leftOutHtml(preset) {
  const off = Object.entries(preset.tools).filter(([, t]) => t.state === TOOL_STATE.OFF);
  if (!off.length) return '';
  // Design round 26: reference text, behind the page's Help button.
  return `<div data-help="Left out at the start"><ul class="leftOut">
    ${off.map(([id, t]) => `<li><b>${esc(toolById(id).name)}.</b> ${esc(t.reason)}</li>`).join('')}</ul></div>`;
}

function detailHtml(state) {
  if (!state.method) return '<p class="small">Choose a method to see its steps.</p>';
  const method = methodById(state.method);
  const kind = kindOf(method, state.kind);
  const preset = presetFor(method.id, kind.id);
  // The picked button names the method; its choices below say what they
  // are for, so only a method with no choices keeps its one-line about.
  const choices = familyOf(method.id)?.approaches.length > 1 || method.kinds.length > 1;
  return `${choices ? '' : `<p>${esc(method.about)}</p>`}
    ${approachesHtml(state)}${kindsHtml(method, kind)}${computerHelpHtml(state, preset)}${ownToolsHtml(state)}${stepsHtml(state)}${leftOutHtml(preset)}`;
}

// Design round 21 (6 Dec): what the computer does in this method, worked
// out from the method. It replaces the "Computer helps" setting, which was
// the same switch as "Similar answers while reading" in the Method panel
// (one job, two homes). It also answers "which methods use clustering or
// topic models?" without a section of its own.
export const COMPUTER_TOOLS = Object.freeze(['patterns', 'similar', 'growTheme', 'wholeMap', 'outliers', 'negativeCases', 'wordCounts', 'concordance', 'keywords']);
const toolWords = (id) => lowerFirst(toolById(id).name);

// { on: words for the tools on at the start, away: one switch away }.
export function computerHelp(state, preset = presetFor(state.method, state.kind)) {
  const similar = state.help === HELPS.WHILE ? 'similar answers while you read' : 'similar answers only when you open them';
  const stateOf = (id) => preset.tools[id].state;
  const on = COMPUTER_TOOLS.filter((id) => id === 'similar' || stateOf(id) === TOOL_STATE.ON).map((id) => (id === 'similar' ? similar : toolWords(id)));
  const away = COMPUTER_TOOLS.filter((id) => id !== 'similar' && stateOf(id) === TOOL_STATE.AWAY).map(toolWords);
  return { on, away };
}

const listWords = (words) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`);

// "I'll choose the tools myself" ticks its own tools, so it has no line.
function computerHelpHtml(state, preset) {
  if (state.method === OWN.id) return '';
  const { on, away } = computerHelp(state, preset);
  const more = away.length ? ` <span class="small">${away.length} more in the Method panel.</span>` : '';
  return `<div class="mthPart computerHelp"><p><b>Computational and corpus tools:</b> ${esc(listWords(on))}.${more}</p></div>`;
}

// The method's own settings, for a newly picked method or kind.
export function presetState(methodId, kindId) {
  const preset = presetFor(methodId, kindId);
  const tools = methodId === OWN.id ? ownTools() : {};
  return { method: methodId, kind: preset.kind, methodHelp: preset.help, help: helpBuilt(preset.help), called: preset.called, tools };
}

// Where the screen starts: the project's method when it is changed later,
// else nothing picked.
function firstState(current) {
  if (!current) return { method: null };
  const state = presetState(current.id, current.kind);
  const tools = current.id === OWN.id ? { ...state.tools, ...current.tools } : state.tools;
  // The method sets the word for groups of codes (design round 21); the
  // help is kept, as it may have been switched in the Method panel.
  return { ...state, help: current.help, tools };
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
  const { current = null, preconceptions = '', onChoose, onCancel = null, resets = [], shape = null, nameOf = (q) => q } = options;
  let state = firstState(current);
  const picked = state.method;

  container.innerHTML = `<section class="methodChoice">
    ${current ? '' : shapeHtml(shape, nameOf)}
    ${titleWithHelpHtml('<h1 tabindex="-1">Which method are you using?</h1>', 'methodPageHelp')}
    <p class="lede">It sets your steps. You can change it later; nothing you code is lost.</p>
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

  // Design round 26 (phone first): on a phone the picked method opens as
  // its own page, with a way back to the list; wider screens keep the list
  // and the method side by side.
  const phone = () => window.matchMedia('(max-width: 600px)').matches;
  let onPage = false;
  const pageHead = () => {
    const button = list.querySelector('.mth.on');
    const end = button?.querySelector('b')?.textContent ?? '';
    const name = button?.querySelector('.small')?.textContent ?? '';
    return `<div class="mthPageHead"><button class="btn back" id="mthBack" data-focus="mthBack"><span aria-hidden="true">‹</span> Methods</button>
      <h2 id="mthPageTitle" tabindex="-1">${esc(end)}</h2><p class="small">${esc(name)}</p></div>`;
  };
  const showDetail = () => {
    const focused = document.activeElement?.closest?.('#methodDetail [data-focus]')?.dataset.focus;
    showExpect();
    detail.innerHTML = `${onPage ? pageHead() : ''}${detailHtml(state)}`;
    $('#mthBack', detail)?.addEventListener('click', leavePage);
    fillHelp($('#methodPageHelp', container), $('#methodPageHelpBtn', container), container);
    $('#startHelp', container).innerHTML = summaryText(state);
    if (focused) detail.querySelector(`[data-focus="${CSS.escape(focused)}"]`)?.focus();
    wireDetail();
  };

  const pick = (id) => {
    const first = FAMILIES.find((f) => f.id === id)?.approaches[0] ?? { method: id };
    state = presetState(first.method, first.kind ?? null);
    for (const button of $$('.mth', list)) {
      const on = button.dataset.method === id;
      button.classList.toggle('on', on);
      button.setAttribute('aria-pressed', String(on));
    }
    start.disabled = false;
    const narrow = placeDetail(id);
    onPage = phone();
    container.querySelector('.methodChoice').classList.toggle('mthOnPage', onPage);
    showDetail();
    if (onPage) { window.scrollTo(0, 0); $('#mthPageTitle', detail).focus(); return; }
    $('#methodSay', container).textContent = `${FAMILIES.find((f) => f.id === id)?.name ?? methodById(state.method).name}. Its steps are shown ${narrow ? 'right below it' : 'next to the list'}.`;
  };

  // Back to the list, on the picked method.
  const leavePage = () => {
    onPage = false;
    container.querySelector('.methodChoice').classList.remove('mthOnPage');
    showDetail();
    list.querySelector('.mth.on')?.focus();
  };

  // On a narrow screen the method's details open right under its button,
  // so nobody has to scroll past the whole list; the button stays put.
  const placeDetail = (id) => {
    const narrow = window.matchMedia('(max-width: 900px)').matches && !phone();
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
      state = presetState(state.method, kindId);
      showDetail();
      detail.querySelector(`[data-kind="${CSS.escape(kindId)}"]`)?.focus();
    };
    for (const radio of kinds) radio.onclick = () => pickKind(radio.dataset.kind);
    // An approach is a method, or one kind of it.
    const family = familyOf(state.method);
    const approaches = $$('[data-approach]', detail);
    const pickApproach = (k) => {
      const a = family.approaches[k];
      state = presetState(a.method, a.kind ?? null);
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
    for (const box of $$('[data-tool]', detail)) {
      box.onchange = () => { state.tools = { ...state.tools, [box.dataset.tool]: box.checked }; showDetail(); };
    }
  }

  start.onclick = () => {
    const { method, kind, called, help, tools } = state;
    keepNote();
    onChoose({ id: method, kind, called, help, tools, label: chosenLabel(state) }, note);
  };
  if (onCancel) $('#cancel', container).onclick = onCancel;
  if (picked) placeDetail(picked);
  showDetail();
}
