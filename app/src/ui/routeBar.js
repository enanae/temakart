// Epic H4: the row of steps that replaces the tabs, in both screens. Any
// step opens at any time; the current one is filled in. On a phone the row
// sits at the bottom of the screen, within reach of a thumb.
import { $, $$, esc, keepInRow } from './dom.js';
import { keepTyped, usesTyped } from './typedFields.js';
import { stepForTab, builtCount, nextBuilt, preconceptionsHelp } from '../core/route.js';
import { methodById } from '../core/methods.js';
import { renderTheoriesStep } from './theoriesStep.js';
import { helpButtonHtml, helpPanelHtml, fillHelp } from './help.js';
import { methodDraft, draftAbout } from '../core/methodDraft.js';
import { draftFacts } from './reportStep.js';
import { firstCodingField, isMousePress } from './coding/firstCodingField.js';
import { inOutSvg } from './coding/helpDrawings.js';
import { memoWhen } from './memoBlock.js';
import { byLine } from '../core/memos.js';
import { warnBeforeNext } from './nextWarn.js';
import { leaveStepOut } from './leaveOutStep.js';
import { addedMarkHtml, addedWords } from './railHead.js';
import { isLaterCoding } from '../core/codingPasses.js';
import { drawWayBack } from './writing/wayBack.js';

// A step not built yet keeps its place in the method's order, without a
// number, and says so (round 4, R17). The button's name is its visible
// text ("3 Codebook"), so speech input users can say what they see
// (WCAG 2.5.3); the numbered list tells a screen reader how many steps.
export function routeHtml(steps, current, head = '') {
  const total = builtCount(steps);
  const items = steps.map((step, i) => {
    const here = i === current;
    // The later of two coding steps has its own answers and its own count
    // (core/codingPasses.js), which the line under its title says.
    const same = step.sameAs && !isLaterCoding(steps, i) ? `Same screen as step ${step.sameAs.number}.` : '';
    return `<li data-arrow-item><button class="routeStep${step.home ? '' : ' later'}${step.inLoop ? ' inLoop' : ''}" data-step="${i}" data-number="${step.number ?? ''}" data-total="${total}" data-tool="${step.tool}" data-label="${esc(step.label)}" data-purpose="${esc(step.purpose ?? '')}" data-same="${esc(same)}" data-added="${esc(step.optional || addedWords(step))}" data-focus="step-${i}"${here ? ' aria-current="step"' : ''}>
      <span class="n"${step.home ? '' : ' aria-hidden="true"'}>${step.number ?? '–'}</span><span class="railTick" hidden><span aria-hidden="true">✓</span><span class="srOnly">been here,</span></span> <span class="railName">${esc(step.label)}${step.home ? '' : ' <span class="small">(not built yet)</span>'}${addedMarkHtml(step)}</span>${step.inLoop ? '<span class="loopMark" aria-hidden="true">↻</span><span class="srOnly">, repeats in the loop</span>' : ''}</button><span class="small stepMeasure" hidden></span></li>`;
  }).join('');
  return `${stepHeadHtml(steps, current)}<nav class="route" id="routeList" aria-label="Your steps">${head}<ol data-arrows>${items}</ol></nav>`;
}

// Epic K1 and K2: the step being worked on, as the heading of the page,
// with what it is for and the way to the next step. Design round 13 (5A):
// the steps are listed, with how far each is, on the Project overview,
// which the Overview button opens; on a phone the row of steps also stays
// at the bottom of the screen.
// Round 77 (Lane D with Lane A, 9 Dec; walk 11 of 18, both experts): back
// and forward as platform wizards and GOV.UK place them. The line above the
// title holds "← Back to step N: name" on the left, a plain link, and
// "Step N of M" with Help at a fixed place on the right; the title's line
// holds one forward move, the one the method expects next.
function stepHeadHtml(steps, current) {
  return `<header class="stepHead" id="stepHead">
      <div class="stepTop"><span class="small stepOf" id="stepOf"></span>${helpButtonHtml('stepHelp')}</div>
      <div class="stepTitle"><h1 class="stepName" id="stepName" tabindex="-1"></h1></div>
      <div class="stepMoves">
        <button class="btn small back" id="routeToggle" data-focus="routeToggle">Overview</button>
        <button class="btn small go" id="nextStep" data-focus="nextStep"></button>
      </div>
      ${helpPanelHtml('stepHelp')}
      <p class="small stepSame" id="stepSame" hidden></p>
    </header>`;
}

// The forward move's words: the label, then an arrow a screen reader
// does not read (round 77: forward arrows after the label).
const OUTPUTS = 'Draft and exports';

// The words change in place. The step head is filled on every redraw, and
// Safari drops a tap when what it landed on is replaced before the finger lifts.
function writeWords(button, label, arrow) {
  if (button.childNodes.length !== 2) {
    const mark = document.createElement('span');
    mark.setAttribute('aria-hidden', 'true');
    button.replaceChildren(document.createTextNode(label), mark);
  }
  const [words, after] = button.childNodes;
  if (words.data !== label) words.data = label;
  if (after.textContent !== arrow) after.textContent = arrow;
}

export function setForward(button, label, { description = '', arrow = true } = {}) {
  writeWords(button, label, arrow ? ' →' : '');
  button.dataset.label = label;
  if (description) button.setAttribute('aria-description', description);
  else button.removeAttribute('aria-description');
}

function fillStepHead(container, steps, current) {
  const step = steps[current];
  if (!step || !$('#stepHead', container)) return;
  $('#stepOf', container).textContent = step.number ? `Step ${step.number} of ${step.total}` : 'Not built yet';
  $('#stepName', container).textContent = step.label;
  $('#stepHelpBtn', container)?.setAttribute('aria-label', `Help on ${step.label}`);
  const same = $('#stepSame', container);
  same.textContent = [step.added, step.same].filter(Boolean).join(' ');
  same.hidden = !same.textContent;
  const next = $('#nextStep', container);
  const at = nextBuilt(steps, current);
  delete next.dataset.to;
  // Plan 5, week 5 (12 of 18 did not find the exports at the last step): the
  // place that has held the way on at every step holds it here too, and
  // opens the same sheet as the list of steps does.
  // No arrow: it opens beside the report, not a next step.
  setForward(next, at >= 0 ? `Next step: ${steps[at].label}` : OUTPUTS, { arrow: at >= 0 });
}

// Design round 58 follow-up (expert review GT22): at the last step of a
// loop, the loop's first step, so going round again is one press; -1
// elsewhere. Since round 77 that press is the loop's first row in the
// step list, which is marked (ui/frameRail.js), not a second move beside
// Next step.
export function loopStartOf(steps, current) {
  if (!steps[current]?.inLoop || steps[current + 1]?.inLoop) return -1;
  let first = current;
  while (first > 0 && steps[first - 1].inLoop) first -= 1;
  return first < current ? first : -1;
}

// Marks the current step without drawing the row again, so nothing moves.
export function markStep(container, current) {
  for (const button of $$('.routeStep', container)) {
    if (Number(button.dataset.step) === current) button.setAttribute('aria-current', 'step');
    else button.removeAttribute('aria-current');
  }
  fillStepHead(container, routeSteps(container), current);
  const keep = () => keepInRow($('.route', container), $('.routeStep[aria-current]', container));
  keep();
  requestAnimationFrame(keep); // again once the row is laid out, on first draw
}

// The steps as drawn, for the step header.
function routeSteps(container) {
  return $$('.routeStep', container).map((b) => ({
    label: b.dataset.label, purpose: b.dataset.purpose, same: b.dataset.same, added: b.dataset.added,
    number: Number(b.dataset.number) || null, total: Number(b.dataset.total), home: !b.classList.contains('later'),
    inLoop: b.classList.contains('inLoop'),
  }));
}

// Design round 70 (Lane D, arriving on a step): the step opens at once
// (round 63), the page starts at its top, focus stays on what was pressed
// (the step in the list, or Next, so Enter walks on), and the arrival is
// said: "Step 4 of 8, Generating initial themes." Where what was pressed
// is gone (Next at the last step), focus goes to the step's title.
//
// Plan 4 week 4 (19-user walk, option A): a mouse press that arrives on a
// coding step leaves the cursor in the field where coding starts, so the
// first code is typed at once. A keyboard press keeps the focus where it
// was, so Enter walks on.
export function arriveAt(container, open, at, { byMouse = false } = {}) {
  const announce = $('#announce', container) ?? document.getElementById('announce');
  const before = announce?.textContent ?? '';
  open(at);
  if (globalThis.scrollY > 0) globalThis.scrollTo(0, 0);
  const pressed = document.activeElement;
  if (!pressed || pressed === document.body || pressed.hidden || !container.contains(pressed)) $('#stepName', container)?.focus({ preventScroll: true });
  if (byMouse) firstCodingField(container)?.focus({ preventScroll: true });
  if (!announce) return;
  const of = $('#stepOf', container)?.textContent ?? '';
  const name = $('#stepName', container)?.textContent ?? '';
  const said = announce.textContent !== before ? ` ${announce.textContent}` : '';
  announce.textContent = `${of ? `${of}, ` : ''}${name}.${said}`;
}

export function wireRoute(container, onStep, onOverview, onOutputs = () => {}, leaveOut = null) {
  const goBy = (event) => (at) => arriveAt(container, onStep, at, { byMouse: isMousePress(event) });
  // Re-read of round 21: a jump forward in the step list asks as Next does
  // (once per step, never blocks); going back never asks.
  for (const button of $$('.routeStep', container)) {
    button.onclick = (event) => {
      const go = goBy(event);
      const at = Number(button.dataset.step);
      const current = Number($('.routeStep[aria-current]', container)?.dataset.step ?? -1);
      const next = $('#nextStep', container);
      if (next && at > current && warnBeforeNext(container, next, current, (pressed, to = at) => goBy(pressed)(to), leaveOut)) return;
      go(at);
    };
  }
  const toggle = $('#routeToggle', container);
  if (!toggle) return;
  toggle.onclick = onOverview;
  const next = $('#nextStep', container);
  next.onclick = (event) => {
    const go = goBy(event);
    const current = Number($('.routeStep[aria-current]', container)?.dataset.step ?? -1);
    // A round that is due takes the slot (round 77): it names where it goes.
    const at = next.dataset.to ? Number(next.dataset.to) : nextBuilt(routeSteps(container), current);
    if (at < 0) { onOutputs(); return; }
    if (warnBeforeNext(container, next, current, (pressed, to = at) => goBy(pressed)(to), leaveOut)) return;
    go(at);
  };
}

// Expert review RTA-05: the reflexive journal goes on after the first note,
// written from Memos at any step, dated like every memo.
function journalHtml(project) {
  const entries = project.memos.journal;
  const list = entries.length ? `<ul class="memoList">${entries.map((m) => `<li><span class="small">${esc(memoWhen(m.at))}${esc(byLine(m))}</span><p data-own>${esc(m.text)}</p></li>`).join('')}</ul>` : '';
  return `<h3>Reflexive journal</h3>${list}<p class="small">${entries.length ? '' : 'No entries yet. '}Write an entry at any step: open Memos and tick “Reflexive journal entry”.</p>`;
}

// Your preconceptions as a step of its own (bracketing, for example): what
// was written on the method screen, and a way to add to it.
// Abductive analysis brings theories on purpose instead (round 1 design).
export function renderPreconceptionsStep(body, ws) {
  if (ws.project.method?.id === 'abd') { renderTheoriesStep(body, ws); return; }
  const written = ws.project.expectation?.text ?? '';
  body.innerHTML = `<div class="box preStep"><h2 class="toolHead">Your preconceptions</h2>
    <p class="small" id="preHelp">${preconceptionsHelp(ws.project.method?.id)}</p>
    <p data-help="">Only you see this. It is kept with the project and shown next to your results when you compare groups. A change is written in the audit trail.</p>
    <label class="srOnly" for="preText">Your preconceptions</label>
    <textarea id="preText" class="field" data-focus="preText" ${keepTyped()} aria-describedby="preHelp">${esc(written)}</textarea>
    <div class="nav"><button class="btn" id="preSave" ${usesTyped('preText')} data-focus="preSave">Save</button></div>
    ${journalHtml(ws.project)}</div>`;
  $('#preSave', body).onclick = () => {
    const text = $('#preText', body).value;
    if (!ws.project.notePreconceptions(text)) { ws.say('Nothing changed.'); return; }
    ws.say('Your preconceptions are saved.');
    ws.changed();
  };
}

// The page for a step whose tool is not built yet.
export function renderLaterStep(body, step) {
  body.innerHTML = `<div class="empty"><h2 class="toolHead">${esc(step.label)}</h2>
    <p>This step comes in a later update. Until then, the other steps work as usual, and your memos and the audit trail keep what you decide.</p></div>`;
}

// The route's state inside one screen. steps: from core/route.js; screen:
// which screen this is; onOpenStep(i): a step that lives on the other
// screen; onStepChange(i): the current step changed, to keep it.
export class RouteNav {
  constructor({ steps, step, screen, onOpenStep, onStepChange, onPlace = null, head = '' }) {
    this.head = head; // the list's heading on a laptop: the method and its source
    this.steps = steps;
    this.current = step;
    this.screen = screen;
    this.onOpenStep = onOpenStep;
    this.onStepChange = onStepChange;
    this.onPlace = onPlace; // the browser's Back and Forward (placeHistory.js)
  }

  html() { return routeHtml(this.steps, this.current, this.head); }

  get step() { return this.steps[this.current]; }

  // The route's own name for the step with one of these tools, in quotes,
  // so screens name the steps the person sees; else the fallback.
  nameOf(tools, fallback) {
    const step = this.steps.find((s) => tools.includes(s.tool));
    return step ? `“${step.label}”` : fallback;
  }

  // The tab (and categories view) this screen starts on; null for the
  // screen's own first tab.
  firstTab() {
    const home = this.step?.home;
    if (!home) return { tab: 'later' };
    if (home.page) return { tab: home.page };
    return home.screen === this.screen ? { tab: home.tab, view: home.view } : null;
  }

  wire(container, ws) { wireRoute(container, (i) => this.open(i, ws), () => (ws.showOverview ? ws.showOverview() : ws.method?.overview?.()), () => ws.projectBar?.open('outputs'), (at, reason) => leaveStepOut(ws, at, reason)); }

  open(i, ws) {
    if (i !== this.current && ws.asksAboutTyped?.(() => this.open(i, ws))) return;
    ws.saveMemoDrafts?.();
    this.show(i, ws);
    // Design round 70: a step starts at its top, from wherever it is opened
    // (the step list, the Project overview, a step's own button). Week 3:
    // opened from the overview after a long short-answer list had scrolled
    // the window, Second coder opened 140 to 200 px down on a slow computer.
    if (globalThis.scrollY > 0) globalThis.scrollTo(0, 0);
  }

  show(i, ws) {
    const home = this.steps[i].home;
    ws.wayBack = null;
    this.current = i;
    // Expert review F15, journey walk cause 1: the method's own step for
    // the remaining answers ends the first sample (core/firstSample.js).
    const project = ws.project;
    if (project?.activeSample && this.steps[i].allAnswers) {
      project.codeRemainingAnswers();
      ws.save?.();
      ws.say?.(`${this.steps[i].label}: the first sample is done, and every step now counts the whole file.`);
    }
    if (!home) { ws.showTab('later'); return; }
    if (home.page) { ws.showTab(home.page); return; }
    if (home.screen !== this.screen) { this.onOpenStep(i); return; }
    if (home.view) ws.setView(home.tab, home.view);
    ws.showTab(home.tab);
  }

  // Called on each draw: the step follows the tab, then the row is marked.
  // view: the view shown on that tab, where the tab has views.
  follow(ws, tab, view = null) {
    const { container } = ws;
    if (tab !== 'later') this.current = stepForTab(this.steps, this.current, this.screen, tab, view);
    markStep(container, this.current);
    this.onStepChange(this.current);
    this.onPlace?.(tab, this.current);
    drawWayBack(ws);
  }
}

// Round 5, S7: the step's name is the page's heading. A tool's own heading
// (class toolHead) that says the same goes; one that names the tool in
// the field's term ("Concordance" under "Words in context") stays as a
// line under it, not as a second heading.
export function tidyToolHeading(body, step, ws = null) {
  if (!step) return;
  const head = body.querySelector('.toolHead');
  // Design round 23: what the step is for, and the screen's explanations,
  // are read under Help.
  const scope = body.closest('.work') ?? document;
  fillHelp(scope?.querySelector('#stepHelp'), scope?.querySelector('#stepHelpBtn'), body, step.purpose, ws && stepHelpOf(ws, step));
  if (head && head.textContent.trim().toLowerCase() === step.label.trim().toLowerCase()) head.remove();
  else if (head) {
    const line = document.createElement('p');
    line.className = 'toolName';
    line.append(...head.childNodes);
    head.replaceWith(line);
  }
  liftHeadings(body);
}

// Design round 51: the step's Help names the method ("This step in grounded
// theory") and ends with the methods section draft's sentences about it.
function stepHelpOf(ws, step) {
  const method = ws.project.method && methodById(ws.project.method.id);
  if (!method) return null;
  return {
    added: Boolean(step.added),
    method: method.id === 'own' ? 'your own route' : METHOD_IN[method.id] ?? method.name.charAt(0).toLowerCase() + method.name.slice(1),
    draft: () => draftAbout(methodDraft(ws.project, draftFacts(ws, { light: true })), step.tool),
    inOut: () => inOutSvg(ws, step.tool),
  };
}
const METHOD_IN = { fw: 'the framework method', hyb: 'hybrid inductive and deductive analysis' };

// Under the step's h1, a tool whose sections start at h3 would skip a
// level, and a screen reader user jumping by heading thinks one is missing
// (accessibility audit, 6 Dec). Each heading then moves up one level,
// unless the tool has headings of its own at level 2.
function liftHeadings(body) {
  if (body.querySelector('h2, [aria-level="2"]')) return;
  for (const h of body.querySelectorAll('h3, h4, h5, h6, [role="heading"]')) {
    const level = Number(h.getAttribute('aria-level') ?? h.tagName.slice(1));
    if (level > 2) h.setAttribute('aria-level', String(level - 1));
  }
}
