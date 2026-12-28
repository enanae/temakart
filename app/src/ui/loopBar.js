// Epic H12: the method's loop, under the route. A defined loop names the
// steps that repeat, the round and the stopping rule, with the evidence
// beside it; the person ends the loop, never the app. A method whose
// authors describe moving back and forth gets a plain note instead.
import { agreementOf } from '../core/coders.js';
import { $, esc } from './dom.js';
import { keepTyped, restoreTyped, usesTyped } from './typedFields.js';
import { LOOP, EVIDENCE } from '../core/methods.js';
import { loopOf } from '../core/route.js';
import { changesSince, coverageOf } from '../core/rounds.js';
import { groupWords } from '../core/methodWords.js';
import { answersFromUnits } from '../core/answers.js';
import { newInLast } from '../core/saturation.js';

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const listed = (steps) => (steps.length === 1 ? `Step ${steps[0]} repeats` : `Steps ${steps.slice(0, -1).join(', ')} and ${steps.at(-1)} repeat`);

function changesLine(project, word = 'round') {
  const last = project.rounds.at(-1);
  if (!last) return word === 'round' ? 'What changed since the last round shows here from round 2 on.' : '';
  const c = changesSince(last.saved, project);
  const group = groupWords(project.method);
  const parts = [
    c.categoriesAdded && `${plural(c.categoriesAdded, group.one, group.many)} added`,
    c.categoriesRemoved && `${plural(c.categoriesRemoved, group.one, group.many)} removed`,
    c.codesMoved && project.words`${plural(c.codesMoved, ...project.codeNoun)} moved to another category`,
    c.codesAdded && plural(c.codesAdded, ...project.codeNoun.map((noun) => `new ${noun}`)),
    c.codesRemoved && `${plural(c.codesRemoved, ...project.codeNoun)} removed`,
    c.answersRecoded && `${plural(c.answersRecoded, 'answer', 'answers')} coded differently`,
    c.cardsChanged && `${plural(c.cardsChanged, 'codebook entry', 'codebook entries')} changed`,
    c.descriptionsChanged && `${plural(c.descriptionsChanged, `${group.one} description`)} rewritten`,
    c.orderChanged && `the order of the ${group.many} changed`,
    c.placementsChanged && `${plural(c.placementsChanged, 'placement', 'placements')} changed`,
  ].filter(Boolean);
  return parts.length ? `Since ${word} ${last.n}: ${parts.join(', ')}.` : `Nothing has changed since ${word} ${last.n}.`;
}

// The new codes in the last step of the curve, with the whole curve in
// the Saturation step (epic E1).
function curveLine(project) {
  const { answers, codes } = newInLast(project);
  if (!answers) return 'The saturation curve fills in as you code.';
  return project.words`New codes in the last ${plural(answers, 'answer', 'answers')} coded: ${codes}. The whole curve is in the Saturation step.`;
}

// Epic F4: alpha on the two independent codings (always shown since design round 50).
function agreementLine(project) {
  const agreement = agreementOf(project);
  if (!agreement) return 'Agreement shows here once the two codings of the sample are compared.';
  const alpha = agreement.overall === null ? 'cannot be computed yet' : agreement.overall.toFixed(3);
  return project.words`Krippendorff’s alpha, all codes: ${alpha}, from ${plural(agreement.answers, 'answer', 'answers')} coded ${project.coders.partner.self ? 'twice' : 'by both'}.`;
}

// The evidence for the stopping rule, as plain sentences.
export function evidenceLines(project, loop, answerIds) {
  const lines = [];
  if (loop.evidence === EVIDENCE.COVERAGE) {
    const { coded, of } = coverageOf(project, answerIds);
    lines.push(project.words`${coded} of ${of} answers have a code.`);
  }
  if (loop.evidence === EVIDENCE.AGREEMENT) lines.push(agreementLine(project)); // epic F4
  if (loop.evidence === EVIDENCE.CURVE) lines.push(curveLine(project));
  lines.push(changesLine(project));
  return lines;
}

function definedHtml(project, loop, answerIds, starting) {
  const next = project.round + 1;
  const ended = loop.ended ? `<p class="small"><b>You ended the loop after round ${loop.ended.round}.</b> You can still start another round.</p>` : '';
  const start = starting
    ? `<div class="loopStart"><label class="small" for="roundNote">A note on round ${project.round} (optional)</label>
        <input class="field" id="roundNote" data-focus="roundNote" ${keepTyped()} value="${esc(starting.draft)}" autocomplete="off">
        <button class="btn small make" id="roundYes" ${usesTyped('roundNote')} data-focus="roundYes">Start round ${next}</button>
        <button class="btn small back" id="roundNo" ${usesTyped('roundNote')} data-focus="roundNo">Cancel</button></div>`
    : `<div class="nav"><button class="btn small make" id="startRound" data-focus="startRound"${project.activeSample ? ' data-sample-open' : ''}>Start round ${next}</button>
        ${loop.ended ? '' : `<button class="btn small" id="endLoop" data-focus="endLoop">${esc(loop.end)}</button>`}</div>`;
  return `<section class="loop" aria-label="Loop">
    <button class="btn small show showHide loopClose" id="loopClose" data-focus="loopClose" aria-expanded="true">Hide round details</button>
    <p><span class="loopMark" aria-hidden="true">↻</span> <b>${listed(loop.steps)}, round ${project.round}.</b> ${esc(loop.rule)} <span class="small loopSource">${esc(loop.source)}</span></p>
    ${loop.note ? `<p class="small">${esc(loop.note)}</p>` : ''}
    ${evidenceLines(project, loop, answerIds).map((line) => `<p class="small evidence">${esc(line)}</p>`).join('')}
    ${ended}${start}
    <p data-help="Rounds">Starting a round saves the codebook and categories as they stand, and writes it in the audit trail. The app shows the evidence; you decide when the loop is done.</p>
  </section>`;
}

// compact: one line, for a step outside the loop, so the loop does not
// take the screen from the step's own work.
// Epic K2: folded on every step, with the round's details on a press.
function compactHtml(project, loop) {
  return `<p class="small loopNote"><span class="loopMark" aria-hidden="true">↻</span> <b>${listed(loop.steps)}, round ${project.round}.</b>
    <button class="btn small show showHide" id="loopOpen" data-focus="loopOpen" aria-expanded="false">Round details</button></p>`;
}

// A free loop's note: in full the first time, then folded to ↻ with the
// text on demand, since it says the same on every step.
// Design round 58: a free loop saves versions too (reflexive TA's thematic
// maps 1, 2 and 3; Elo and Kyngäs's tree), with no rounds or stopping rule.
function freeHtml(project, loop, folded, saving) {
  const text = `In this method the steps are recursive: go back to any step whenever you need to. <span class="loopSource">${esc(loop.source)}</span>`;
  const saved = project.rounds.length ? `<p class="small evidence">${plural(project.rounds.length, 'version', 'versions')} saved. ${esc(changesLine(project, 'version'))}</p>` : '';
  const save = saving
    ? `<div class="loopStart"><label class="small" for="roundNote">A note on this version (optional)</label>
        <input class="field" id="roundNote" data-focus="roundNote" ${keepTyped()} value="${esc(saving.draft)}" autocomplete="off">
        <button class="btn small make" id="roundYes" ${usesTyped('roundNote')} data-focus="roundYes">Save version ${project.round}</button>
        <button class="btn small back" id="roundNo" ${usesTyped('roundNote')} data-focus="roundNo">Cancel</button></div>`
    : `<div class="nav"><button class="btn small" id="startRound" data-focus="startRound">Save this version</button></div>`;
  const body = project.words`${text}${saved}${save}<p data-help="Versions">Saving a version keeps the codes, categories, their descriptions and placements as they stand now, so you can show how your analysis changed. It goes in the audit trail and the methods section draft.</p>`;
  if (!folded || saving) return `<div class="small loopNote"><span aria-hidden="true">↻</span> ${body}</div>`;
  return `<details class="small loopNote loopFolded"><summary><span aria-hidden="true">↻</span> Steps can be revisited · ${project.rounds.length ? plural(project.rounds.length, 'version', 'versions') + ' saved' : 'save a version'}</summary>${body}</details>`;
}

export function loopHtml(project, answerIds, starting = null, compact = false, folded = false) {
  const loop = loopOf(project);
  if (loop.type === LOOP.DEFINED && compact && !starting) return compactHtml(project, loop);
  if (loop.type === LOOP.FREE) return freeHtml(project, loop, folded, starting);
  if (loop.type === LOOP.DEFINED) return definedHtml(project, loop, answerIds, starting);
  return '';
}

// Shared by both screens, so the note is shown in full only once.

const OUTSIDE_LOOPS = ['deidentify', 'report'];

// The loop under the route, kept up to date on each draw of the screen.
export class LoopBar {
  constructor(ws) {
    this.ws = ws;
    this.starting = null; // { draft } while the note field is open
  }

  answerIds() {
    const answers = this.ws.answers ?? answersFromUnits(this.ws.corpus.units);
    return answers.map((a) => a.id);
  }

  // One line until the person opens the round's details (epic K2).
  compact() { return !this.open; }

  // A free loop's note shows in full on the first step it is seen on, in
  // either screen; after that it is folded (epic K2).
  // Round 5, S9: folded on every step, step 1 too. The full note pushed
  // De-identify's list down; it opens on a press.
  folded() { return true; }

  // Design round 10 (cause K4): the loop says which steps repeat, so it is
  // not shown on De-identify and the report, which are not part of any
  // round. The box stays, empty, so the loop can come back on other steps.
  // Design round 13 (4A): the loop is drawn on the Project overview, under
  // the steps, not above every step.
  shown() { return this.ws.tab === 'home' || !OUTSIDE_LOOPS.includes(this.ws.routeNav?.step?.tool); }

  boxHtml() { return this.shown() ? loopHtml(this.ws.project, this.answerIds(), this.starting, this.compact(), this.folded()) : ''; }

  html() { return `<div id="loopBox">${this.boxHtml()}</div>`; }

  // Draws the loop again, unless the person is typing in it.
  draw(focusKey = null) {
    const box = $('#loopBox', this.ws.container);
    if (!box || (!focusKey && box.contains(document.activeElement))) return; // keeps focus where it is
    box.innerHTML = this.boxHtml();
    this.wire(box);
    restoreTyped(this.ws, box);
    if (focusKey) box.querySelector(`[data-focus="${focusKey}"]`)?.focus();
  }

  wire(box) {
    const { project } = this.ws;
    const loop = loopOf(project);
    const on = (id, fn) => { const el = $(`#${id}`, box); if (el) el.onclick = fn; };
    on('loopOpen', () => { this.open = true; this.draw('loopClose'); });
    on('loopClose', () => { this.open = false; this.starting = null; this.draw('loopOpen'); });
    on('startRound', () => { this.starting = { draft: '' }; this.draw('roundNote'); });
    on('roundNo', () => { this.starting = null; this.draw('startRound'); });
    on('roundYes', () => {
      const free = loop.type === LOOP.FREE;
      if (free) project.saveVersion($('#roundNote', box).value); else project.startRound($('#roundNote', box).value);
      this.starting = null;
      this.ws.changed();
      this.ws.say?.(free ? `Version ${project.round - 1} is saved.` : `Round ${project.round} started. Round ${project.round - 1} is saved.`);
      this.draw('startRound');
    });
    on('endLoop', () => {
      project.endLoop(loop.end);
      this.ws.changed();
      this.draw('startRound');
    });
    const note = $('#roundNote', box);
    if (note) {
      note.oninput = () => { this.starting.draft = note.value; };
      note.onkeydown = (event) => {
        if (event.key === 'Enter') { event.preventDefault(); $('#roundYes', box).click(); }
        if (event.key === 'Escape') { event.stopPropagation(); $('#roundNo', box).click(); }
      };
    }
  }
}
