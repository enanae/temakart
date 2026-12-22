// Epic H1: which method are you using? Shown after the file check, in place
// of "When should the computer help?", and again from the Method button.
// The left side lists the method families (right-sizing, 6 Dec: 7, not
// 10 methods); the right side shows the picked one: its approaches and
// kinds, its computational and corpus tools, its steps and what it leaves
// out at the start. Design round 21 (6 Dec): nothing sits behind a Change
// button; the method sets when the computer helps and what groups of codes
// are called, so neither is asked.
import { $, $$, esc } from './dom.js';
import { titleWithHelpHtml, fillHelp } from './help.js';
import { shapeHtml } from './dataShapeView.js';
import { isShortSurvey } from '../core/surveyFit.js';
import { methodDraft } from '../core/methodDraft.js';
import { productName } from '../core/report.js';
import { Project } from '../core/project.js';
import { theirData } from '../core/typicalData.js';
import { plural } from './plural.js';
import {
  GROUPS, FAMILIES, familyOf, approachOf, OWN, TOOL_STATE,
  methodById, kindOf, presetFor, toolById, helpBuilt, TOOLS,
} from '../core/methods.js';
import { routeOf, builtCount, homeOf } from '../core/route.js';
import { readOnlyLine, routeLineHtml, trayHtml, wireRouteLine, nameHtml } from './routeLine.js';
import { stopOfKind } from '../core/computerHelp.js';
import { stopWordsHtml } from './computerHelpView.js';


// The picked method as a project, for the route.
const projectOf = (state) => ({ method: { id: state.method, kind: state.kind, called: state.called, tools: state.tools ?? {}, added: [] }, help: state.help });

// picked: the family (or 'own') whose method is chosen. Design round 25:
// the button says what the method ends with; its name is under it.
// Design round 29 showed, on each family, when the computer suggests (as
// three dots with a key). Round 13 (7 Dec 2026): every fresh reader took the
// key for a slider and the dots for page dots, on the screen with the most
// at stake. The family list now names only what you end with; the choices
// inside a method say in words when the computer suggests, one press away.
const methodButton = ({ id, end, name }, picked) => `<button class="mth${picked === id ? ' on' : ''}" data-method="${id}" data-focus="method-${id}" aria-pressed="${picked === id}">
    <b>${esc(end)}</b><span class="small">${esc(name)}</span></button>`;

// A choice inside a method: what it is for, then its established name.
// data: the "Written for" line of design round A3, under the source.
const choiceHtml = (does, name, stops = [], data = '') => `<b>${esc(does)}</b><span class="small">${esc(name)}</span>${data ? `<span class="small theirData">${esc(data)}</span>` : ''}${stops.length ? stopWordsHtml(stops) : ''}`;

// Design round A3: an approach that is one procedure carries its line; one
// with several procedures leaves it to them.
const approachData = (a, name) => {
  const method = methodById(a.method);
  const kind = a.kind ?? (method.kinds.length === 1 ? method.kinds[0].id : null);
  return kind ? theirData(a.method, kind, name) : '';
};

// The family a method belongs to, as the list names it.
const pickedOf = (methodId) => (methodId === OWN.id ? OWN.id : familyOf(methodId)?.id ?? null);

function listHtml(methodId) {
  const picked = pickedOf(methodId);
  return `<h2 class="mthAsk" id="endLabel">What do you want to end with?</h2>
    <div class="mthGroup" data-arrows aria-labelledby="endLabel">${FAMILIES.map((f) => methodButton(f, picked)).join('')}</div><div class="mthOther">
      ${methodButton({ id: OWN.id, end: 'Something else: I’ll choose the tools myself', name: 'For a method not listed here' }, picked)}
    </div>`;
}

// A family with several approaches (qualitative content analysis, thematic
// analysis) asks which one at once: they start from different places.
// The stops of an approach: its kind's, or every kind of its method.
function approachStops(a) {
  const method = methodById(a.method);
  const kinds = a.kind ? [a.kind] : method.kinds.map((k) => k.id);
  const found = new Set(kinds.map((k) => stopOfKind(method.id, k)));
  return ['first', 'while', 'after'].filter((id) => found.has(id));
}

// Round 78 (first-hour re-measure, 9 Dec; fresh eyes 3 of 3): a kind the
// screen had picked for the person (the first in the list) was taken as
// "the right one", and Start reading took it unread. Inside a method nothing
// is picked until the person presses it; each question still open says so.
// Design round A6: Change method leaves the Method panel at the first code
// (another method is then a separate analysis), so the mark says until when.
const LATER_MARK = '<p class="laterLine"><span class="tag laterMark">You can change it later in Method, until your first code</span></p>';
const firstQuestion = (state) => (familyOf(state.method)?.approaches.length > 1 ? 'approach' : 'kind');
const markUnder = (state, question) => (firstQuestion(state) === question ? LATER_MARK : '');

function approachesHtml(state) {
  const family = familyOf(state.method);
  if (!family || family.approaches.length < 2) return '';
  const here = state.open?.has('approach') ? null : approachOf(state.method, state.kind);
  // shownAs: words in place of the starting point (summative, method review S12).
  const term = (a) => a.shownAs || a.term || GROUPS.find((g) => g.id === methodById(a.method).group)?.term;
  const cite = (a) => (a.kind ? `, ${kindOf(methodById(a.method), a.kind).cite}` : '');
  const radios = family.approaches.map((a, k) => {
    const on = a === here;
    return `<button class="kind${on ? ' on' : ''}" role="radio" data-approach="${k}" data-focus="approach-${k}" aria-checked="${on}" tabindex="${on || (!here && k === 0) ? 0 : -1}">${choiceHtml(a.from, `${a.name} (${term(a)}${cite(a)})`, approachStops(a), approachData(a, `${a.name} (${term(a)}${cite(a)})`))}</button>`;
  }).join('');
  return `<div class="mthPart"><h3 id="approachLabel">Where do your codes come from?</h3>${markUnder(state, 'approach')}
    <div class="kinds approaches" role="radiogroup" aria-labelledby="approachLabel">${radios}</div></div>`;
}

// A method with one procedure: its note, "Written for" line and computer
// line, unless its approach row above already names it and shows them (A3:
// each line once per procedure).
function singleKindHtml(method, kind) {
  const shownAbove = (familyOf(method.id)?.approaches.length ?? 0) > 1;
  const data = shownAbove ? '' : theirData(method.id, kind.id);
  const stop = shownAbove ? null : stopOfKind(method.id, kind.id);
  const note = shownAbove ? '' : kind.note;
  return `${note ? `<p class="small">${esc(note)}</p>` : ''}${data ? `<p class="small theirData">${esc(data)}</p>` : ''}${stop ? `<p>${stopWordsHtml([stop])}</p>` : ''}`;
}

function kindsHtml(method, kind, open = new Set()) {
  if (approachOf(method.id, kind.id)?.kind) return ''; // the approach is the kind
  if (open.has('approach')) return ''; // the kinds belong to the approach picked
  if (method.kinds.length === 1) return singleKindHtml(method, kind);
  const chosen = open.has('kind') ? null : kind.id;
  const radios = method.kinds.map((k, i) => `<button class="kind${k.id === chosen ? ' on' : ''}" role="radio" data-kind="${k.id}" data-focus="kind-${k.id}"
      aria-checked="${k.id === chosen}" tabindex="${k.id === chosen || (!chosen && i === 0) ? 0 : -1}">${choiceHtml(k.does, k.cite, [stopOfKind(method.id, k.id)], theirData(method.id, k.id, k.cite))}</button>`).join('');
  return `<div class="mthPart"><h3 id="kindsLabel">How do you get there?</h3>${firstQuestion({ method: method.id }) === 'kind' ? LATER_MARK : ''}
    <div class="kinds" role="radiogroup" aria-labelledby="kindsLabel">${radios}</div></div>`;
}

// The route the method will get, as the route shows it (snag N6: the list
// named the method's own steps only, so qca showed 5 where the route has 7).
export function routeFor(state) {
  return routeOf(projectOf(state));
}

// True when the method's route has a step for writing preconceptions.
export const hasPreconceptionsStep = (state) => routeFor(state).some((s) => s.tool === 'preconceptions' && s.number);


// Design round 26: the steps in one line, in their order. Design round 27:
// that line is the route line drawn across, with the computational and
// corpus tools under the step they work in, as in the Method panel.
function stepsHtml(state) {
  if (state.method === OWN.id) return ownLineHtml(state);
  if (state.open?.size) return '';
  const line = readOnlyLine(projectOf(state));
  // Round 78: what this choice changes, shown on the line (show, don't
  // tell): the steps no other kind of the same method has.
  const own = ownSteps(state);
  const name = (stop, i) => (own.has(stop.tool) ? `<span class="ownStep">${nameHtml(stop, i)}</span>` : nameHtml(stop, i));
  const key = own.size ? ` <span class="ownStep ownKey">${esc(ringKey(state))}</span>` : '';
  return `<div class="mthStepsLine"><h3 class="small">${plural(line.stops.length, 'step')}${key}</h3>${routeLineHtml(line, { label: 'Steps of this method', name }).replace('class="routeLine"', 'class="routeLine across"')}</div>`;
}

// The words beside the ringed steps: the kind's source, or its name
// when it has no source of its own (summative has one kind, no cite).
export function ringKey(state) {
  const kind = kindOf(methodById(state.method), state.kind);
  return `only in ${kind.cite ?? kind.name}`;
}

// The steps (by tool) of the picked kind that no other kind of the same
// method or family has; none when there is nothing to choose between.
export function ownSteps(state) {
  // The choices beside it: the other kinds of the same method, or, where
  // each approach is a kind (thematic analysis), the other approaches.
  const method = methodById(state.method);
  const siblings = method.kinds.length > 1
    ? method.kinds.map((k) => ({ method: method.id, kind: k.id }))
    : (familyOf(state.method)?.approaches ?? []).map((a) => ({ method: a.method, kind: a.kind ?? methodById(a.method).kinds[0].id }));
  const others = siblings.filter((o) => !(o.method === state.method && o.kind === state.kind)).map((o) => routeFor(presetState(o.method, o.kind)));
  if (!others.length) return new Set();
  const elsewhere = new Set(others.flat().filter((s) => s.number).map((s) => s.tool));
  return new Set(routeFor(state).filter((s) => s.number && !elsewhere.has(s.tool)).map((s) => s.tool));
}

// "I'll choose the tools myself" (snag N7): the person ticks the tools
// that become steps, instead of getting every tool as a step. Only tools
// that open a screen can be a step; De-identify and the report always are.
const OWN_STEP_TOOLS = TOOLS.filter(({ id, unused, methodOnly }) => !unused && !methodOnly && homeOf(id)?.screen && !homeOf(id).within && !['similar', 'readParagraphs'].includes(id));
const OWN_TICKED = new Set(OWN.kinds[0].steps.map(([, tool]) => tool));
export const ownTools = () => Object.fromEntries([...OWN_STEP_TOOLS.map(({ id }) => [id, OWN_TICKED.has(id)]), ...TOOLS.filter((t) => t.unused).map(({ id }) => [id, false])]);

// Design round 27: the 16 tick boxes became the route line with a tray:
// press a tool in the tray to make it a step, press a step to take it out.
// De-identify and the report are always there, so they cannot be pressed.
function ownLineHtml(state) {
  const own = new Set(OWN_STEP_TOOLS.map(({ id }) => id));
  const steps = routeFor(state).filter((s) => s.number && s.home);
  const stops = steps.map((step) => ({ step, tool: step.tool, name: step.label, switchable: own.has(step.tool), chips: [] }));
  const tray = OWN_STEP_TOOLS.filter(({ id }) => !state.tools[id]).map(({ id, name }) => ({ id, name }));
  return `<div class="mthPart ownTools"><h3>Your steps</h3>
    ${routeLineHtml({ stops, before: [] })}${trayHtml(tray, { title: 'Press a tool to add it as a step' })}</div>`;
}

function ownToolsHtml(state) {
  if (state.method !== OWN.id) return '';
  // Design round 26: what each tool does is reference text, behind the
  // page's Help button.
  const notes = OWN_STEP_TOOLS.map(({ name, note }) => `<li><b>${esc(name)}.</b> ${esc(note)}</li>`).join('');
  return `<div data-help="The tools"><p>De-identify is always first and the report last. Word frequencies and the concordance stay inside Compare groups and the bar over a selected word. You can add or remove tools later in the Method panel.</p><ul>${notes}</ul></div>`;
}

// The bar's line: the method and how many steps it gives.
function summaryText(state, canWait = false) {
  if (!state.method) return 'Choose a method first.';
  // Round 78: a question still open is named, in its own words. Round 79
  // (walk 3 of 3, supervisor too): it can wait until step 2, because
  // De-identify is the same in every way there.
  // Fifth measure: "choose" next to an enabled Start read as a contradiction
  // (2 of 3), so the bar says both moments are fine.
  const later = canWait ? ' now, or before step 2. De-identify is the same in each.' : '.';
  if (state.open?.has('approach')) return `Choose where your codes come from${later}`;
  if (state.open?.has('kind')) return `Choose how you get there${later}`;
  // Design round A4 (Lane A, 9 Dec; walk: C 11 of 19): where the choice is
  // made, a mark says it is not final (Norman: knowledge in the world).
  // Round 78: nobody saw it down here, so it sits under the first question.
  return `<b>${esc(methodLabel(state.method, state.kind))}</b> <span class="nowrap">· ${plural(builtCount(routeFor(state)), 'step')}</span>`;
}

function leftOutHtml(preset) {
  const off = Object.entries(preset.tools).filter(([, t]) => t.state === TOOL_STATE.OFF);
  if (!off.length) return '';
  // Design round 26: reference text, behind the page's Help button.
  return `<div data-help="Left out at the start"><ul class="leftOut">
    ${off.map(([id, t]) => `<li><b>${esc(toolById(id).name)}.</b> ${esc(t.reason)}</li>`).join('')}</ul></div>`;
}

// Design round 59: the file's shape, which every kind's preview speaks of.
let fileShape = null;

// Design round A3 (part 2): what the picked procedure would make from this
// file, before it is chosen: the product its authors name, and the opening
// of the methods section the app would write, with this file's counts and
// what the kind can claim on such data (design round 59). The sentences
// about the method and the material only; what was done is written later
// from the audit trail.
export function previewOf(state, shape) {
  if (!state.method || state.method === OWN.id || !shape) return null;
  const project = new Project();
  project.chooseMethod({ id: state.method, kind: state.kind, called: state.called, help: state.help, tools: state.tools ?? {}, label: '' });
  const sentences = methodDraft(project, { answers: shape.answers, students: shape.students, shape, toolOn: () => false, notDone: [], groupNames: [] })
    .filter(({ text, coreq }) => coreq.includes(10) || /^The material was [\d,]+ /.test(text))
    .map(({ text }) => text);
  return { product: productName(project), sentences };
}

// The product in one line; the methods section's opening one press away,
// so the page stays within its words in view (route check, 260 on a laptop).
let handInOpen = false;
function previewHtml(state) {
  const preview = previewOf(state, fileShape);
  if (!preview) return '';
  return `<details class="handIn"${handInOpen ? ' open' : ''}><summary>You would hand in: <b>${esc(preview.product)}</b></summary>
    <p class="small">A methods section that begins:</p>
    <blockquote class="draftPreview">${preview.sentences.map(esc).join(' ')}</blockquote></details>`;
}
const wireHandIn = (box) => { const d = $('details.handIn', box); if (d) d.ontoggle = () => { handInOpen = d.open; }; };

// Design round A3: the person's file, said once, right above the
// procedures, so each "Written for" line is read beside it. Counts only.
export function yourFileLine(shape) {
  if (!shape) return '';
  const who = isShortSurvey(shape) ? 'student' : 'interview';
  return `Your file: ${plural(shape.answers, 'answer')} from ${plural(shape.students, who)} to ${plural(shape.questions.length, 'question')}, median ${plural(shape.medianWords, 'word')}.`;
}

function detailHtml(state) {
  if (!state.method) return '<p class="small">Choose a method to see its steps.</p>';
  const method = methodById(state.method);
  const kind = kindOf(method, state.kind);
  const preset = presetFor(method.id, kind.id);
  // The picked button names the method; its choices below say what they
  // are for, so only a method with no choices keeps its one-line about.
  const choices = familyOf(method.id)?.approaches.length > 1 || method.kinds.length > 1;
  const file = method.id === OWN.id ? '' : yourFileLine(fileShape);
  return `${choices ? '' : `<p>${esc(method.about)}</p>`}${file ? `<p class="small yourFile">${esc(file)}</p>` : ''}
    ${approachesHtml(state)}${kindsHtml(method, kind, state.open)}${ownToolsHtml(state)}${stepsHtml(state)}${leftOutHtml(preset)}`;
}

// Round 78: the questions a newly picked family leaves open.
const kindQuestion = (methodId) => new Set(methodById(methodId).kinds.length > 1 ? ['kind'] : []);
function questionsOf(familyId, first) {
  const family = FAMILIES.find((f) => f.id === familyId);
  if (family?.approaches.length > 1) return new Set(['approach']);
  return first.kind ? new Set() : kindQuestion(first.method);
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
  const state = { ...presetState(current.id, current.kind), open: new Set(current.pending ? [current.pending] : []) };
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
export function renderMethodScreen(container, options) {
  // shapeShown: the column check showed the shape, so it is not drawn again.
  const { current = null, preconceptions = '', onChoose, onCancel = null, resets = [], shape = null, shapeShown = false, nameOf = (q) => q } = options;
  fileShape = shape;
  let state = firstState(current);
  const picked = state.method;
  // Round 79: on the first visit an open question may wait until step 2.
  const canWait = !current;
  // Fifth measure (3 of 3 readers lost here): the second visit, before
  // step 2, is not the method screen again. It asks only the open
  // question, as a step of its own (no method list, no "Keep my method").
  const asking = Boolean(current?.pending);
  const title = asking ? `${esc(methodById(current.id)?.name ?? '')}: before step 2` : 'Which method are you using?';
  const cancelLabel = asking ? 'Back to step 1' : (current ? 'Keep my method' : 'Not now');
  const startLabel = asking ? 'Go to step 2' : (current ? 'Use this method' : 'Start reading');

  container.innerHTML = `<section class="methodChoice${asking ? ' asking' : ''}">
    ${current || shapeShown ? '' : shapeHtml(shape, nameOf)}
    ${titleWithHelpHtml(`<h1 tabindex="-1">${title}</h1>`, 'methodPageHelp')}
    ${asking ? '' : '<p class="lede">It sets your steps.</p>'}
    <div class="mthCols">
      <div class="mthLeft">
        <nav class="mthList" id="methodList" aria-label="Methods">${listHtml(picked)}</nav>
        <aside class="handInSide" id="handIn" aria-live="polite"></aside>
      </div>
      <section class="mthDetail" id="methodDetail" aria-label="The method you picked"></section>
    </div>
    <div class="expect" id="expectBox"></div>
    ${resets.length ? `<p class="small resetNote" role="note">Steps you added and tools you switched go back to this method’s defaults: ${esc(resets.join('; '))}. Your codes stay.</p>` : ''}
    <div class="nav startNav setupBar">
      <p class="barSummary" id="startHelp">${summaryText(state)}</p>
      ${onCancel ? `<button class="btn" id="cancel">${cancelLabel}</button>` : ''}
      <button class="btn go" id="start" data-focus="start"${picked && !state.open?.size ? '' : ' disabled'}>${startLabel}</button>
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
    // Design round A3, part 2: what the picked procedure makes sits beside
    // the procedures (left, under the methods), so arrow keys redraw it in
    // view; on a phone page it follows the procedures.
    const handIn = state.open?.size ? '' : previewHtml(state);
    $('#handIn', container).innerHTML = onPage ? '' : handIn;
    wireHandIn($('#handIn', container));
    detail.innerHTML = `${onPage ? pageHead() : ''}${detailHtml(state)}${onPage ? handIn : ''}`;
    if (onPage) wireHandIn(detail);
    $('#mthBack', detail)?.addEventListener('click', leavePage);
    fillHelp($('#methodPageHelp', container), $('#methodPageHelpBtn', container), container);
    $('#startHelp', container).innerHTML = summaryText(state, canWait);
    setStart();
    if (focused) detail.querySelector(`[data-focus="${CSS.escape(focused)}"]`)?.focus();
    wireDetail();
  };

  const pick = (id) => {
    const first = FAMILIES.find((f) => f.id === id)?.approaches[0] ?? { method: id };
    state = { ...presetState(first.method, first.kind ?? null), open: questionsOf(id, first) };
    for (const button of $$('.mth', list)) {
      const on = button.dataset.method === id;
      button.classList.toggle('on', on);
      button.setAttribute('aria-pressed', String(on));
    }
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
    else $('.mthLeft', container).after(detail);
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
      state = { ...presetState(state.method, kindId), open: new Set() };
      showDetail();
      detail.querySelector(`[data-kind="${CSS.escape(kindId)}"]`)?.focus();
    };
    for (const radio of kinds) radio.onclick = () => pickKind(radio.dataset.kind);
    // An approach is a method, or one kind of it.
    const family = familyOf(state.method);
    const approaches = $$('[data-approach]', detail);
    const pickApproach = (k) => {
      const a = family.approaches[k];
      state = { ...presetState(a.method, a.kind ?? null), open: a.kind ? new Set() : kindQuestion(a.method) };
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
      const at = state.open?.has('kind') ? -1 : kinds.findIndex((k) => k.dataset.kind === state.kind);
      pickKind(kinds[(at + step + kinds.length) % kinds.length].dataset.kind);
    });
    wireRouteLine(detail, (id, on) => { state.tools = { ...state.tools, [id]: on }; showDetail(); });
  }

  // Round 79: Start, or Start with De-identify while a question waits.
  function setStart() {
    const waiting = Boolean(state.open?.size);
    start.disabled = !state.method || (waiting && !canWait);
    start.lastChild.textContent = waiting && canWait ? 'Start with De-identify' : startLabel;
  }

  start.onclick = () => {
    const { method, kind, called, help, tools } = state;
    keepNote();
    const pending = state.open?.size ? [...state.open][0] : null;
    const label = pending ? `${methodById(method).name} (${pending === 'kind' ? 'how you get there' : 'where the codes come from'}: before step 2)` : chosenLabel(state);
    onChoose({ id: method, kind, called, help, tools, label, pending }, note);
  };
  if (onCancel) $('#cancel', container).onclick = onCancel;
  if (picked) placeDetail(picked);
  showDetail();
}
