// Design round 29 (7 Dec 2026, round 11 problems 1 and 6; Ane's brief:
// trust the path without text in front of you, and respect people who
// know their method). On a laptop the row of steps becomes a lasting list
// at the left of every step: the method and its source at the top, a ring
// on each step that fills with its work (design round 33), how far the current step is, and the
// project's Memos, Method and Audit trail at its foot. Every row stays
// pressable, in any order. On the Project overview the list is not shown:
// the overview's own picture of the steps is the large version of it.
import { readsSample } from '../core/theoreticalSampling.js';
import { $, $$, esc } from './dom.js';
import { FINAL_TEST } from '../core/finalTest.js';
import { endRule } from '../core/enough.js';
import { bracketOf } from '../core/firstSample.js';
import { markBracket } from './railBracket.js';
import { guidelineRevisionDue } from '../core/revision.js';
import { groupWords } from '../core/methodWords.js';
import { analysisCount } from '../core/report.js';
import { plural } from './plural.js';
import { codingProgress } from '../core/readForCoding.js';
import { WIDE } from './wide.js';
import { stepStatus, codedWords, isAboutUncoded } from './stepStatus.js';
import { passedSteps, passedWithNothingDone, notStartedWords, optionalNotDone, isLeftOut, isWaitedFor, isEnough, stepState, OPTIONAL, LEFT_OUT } from './passedSteps.js';
import { markLeftOut } from './leaveOutStep.js';
import { markEnough, markReason, isWritingReason } from './enoughForYou.js';
import { stepProgress, ringSvg, progressWords, isFull, isView, isCoding, codingCount, sampleOf, stepCount, stepRule, openCodingRule, ruleAfterSample, unitOf, guidelineToRevise, EVERY_ANSWER, readsToLookAgain } from './stepProgress.js';
import { markThings, fitRailThings } from './stepThings.js';
import { mark } from './motion.js';
import { setForward, loopStartOf } from './routeBar.js';
import { leavingSays } from './leaveStep.js';
import { whatIsLeft, codesInNoGroup } from './whatIsLeft.js';
import { codesChangedHtml, wireCodesChanged } from './codesChangedToday.js';
import { canReadAgain, isReadingAgain, readAgainHtml, wireReadAgain } from './readAgainMarks.js';
import { markTimeToday, fitTimeToday } from './timeToday.js';

export { WIDE }; // where other screens read it

// Each draw: a ring on each step that fills with the work done there
// (design round 33; it replaced the "been here" tick of design round 29,
// which three fresh-eyes reviewers read as "done"), the current step's
// measure, and where the project's buttons sit.
const NEW_CODES = / · (\S+ new)$/; // "12 codes · 2 new"
export function markRail(container, ws) {
  const { steps, current } = ws.routeNav;
  for (const button of $$('.routeStep', container)) {
    const i = Number(button.dataset.step);
    const step = steps[i];
    const tick = $('.railTick', button);
    if (tick) tick.hidden = true;
    button.classList.toggle('visited', false);
    if (step.home && step.number) {
      let progress = { worked: false };
      try { progress = stepProgress(ws, step); } catch { /* counts not ready yet: an empty ring */ }
      let ring = $('.railRing', button);
      if (!ring) { ring = document.createElement('span'); ring.className = 'railRing'; button.prepend(ring); }
      ring.innerHTML = `${ringSvg(progress, step.number)}<span class="srOnly">${progressWords(progress)},</span>`;
    }
    const measure = button.parentElement.querySelector('.stepMeasure');
    if (!measure) continue;
    // The guidelines round (8 Dec): the step's own things replace its count line.
    const things = i === current && matchMedia(WIDE).matches && markThings(container, ws, button.parentElement);
    if (!things) button.parentElement.querySelector('.railThings')?.remove();
    const text = i === current && !things ? factsBesideHeader(ws, step) : '';
    // Each fact on a line of its own ("12 of 200 answers coded" / "5 codes"),
    // so the line count never changes as a number grows or shrinks and the
    // steps under it stay still (CI, 8 Dec: "0 codes" to "1 code" unwrapped).
    measure.innerHTML = text.split(', ').map((part) => `<span>${esc(part).replace(NEW_CODES, ' · <b>$1</b>')}</span>`).join('');
    measure.hidden = !text;
  }
  markLeft(container, ws);
  markLeftOut(container, ws, steps[current]);
  markCountLine(container, ws);
  markSampling(container, ws);
  markWayPending(container, ws);
  markBracket(container, ws); // before Next: the round's marks reach the bracket's foot
  placeLeftWords(container); // after the bracket, which makes its rows narrower
  markNext(container, ws);
  markEnough(container, ws, steps[current]); // before the time today, which fits the row
  markTimeToday(container, ws, steps[current]);
  placeProjectButtons(container);
  fitLeftWords(container);
  refitOnResize(container);
}

// A window that changes height is fitted at once. Left to the next draw, the
// list moved a row when the next code was added (full route check, 22 Dec).
const refitted = new WeakSet();
function refitOnResize(container) {
  if (refitted.has(container)) return;
  refitted.add(container);
  window.addEventListener('resize', () => { fitLeftWords(container); fitTimeToday(container); });
}

// Where the list with its words is taller than the window, the rows stand
// closer together; then the words of the first steps give way, first one
// first. The ring still shows how far a step is, and a screen reader still
// hears the words. The person's own list under the open step gives way before
// both (fitRailThings).
function fitLeftWords(container) {
  const route = $('.route', container);
  if (!route?.offsetParent) return;
  const tooTall = () => Math.max(...[...route.children].filter((el) => el.offsetParent).map((el) => el.getBoundingClientRect().bottom)) > window.innerHeight;
  // Once closer, or without its words, a row stays so until the next step, so
  // the list keeps still while the person works.
  const arrival = leftOn.get(container);
  const words = $$('.leftWords', container);
  const stepOf = (word) => word.closest('.routeStep').dataset.step;
  route.classList.toggle('tightRail', Boolean(arrival.tight));
  for (const word of words) word.classList.toggle('srOnly', arrival.gaveWay.has(stepOf(word)));
  fitRailThings(container);
  if (tooTall() || ownListCut(route)) { arrival.tight = true; route.classList.add('tightRail'); fitRailThings(container); }
  for (const word of words) {
    if (!tooTall()) break;
    word.classList.add('srOnly');
    arrival.gaveWay.add(stepOf(word));
    fitRailThings(container);
  }
}

// The person's own list under the open step (the report's themes) shows less
// than about three of its rows.
const OWN_ROWS = 100;
function ownListCut(route) {
  const list = $('.railThings', route);
  return Boolean(list) && list.clientHeight < Math.min(OWN_ROWS, list.scrollHeight);
}

// Round 79: while the way (kind) waits until step 2, the list shows only
// De-identify (the steps after it depend on the way), and Next says what
// comes next: the choice.
function markWayPending(container, ws) {
  const pending = Boolean(ws.project.method?.pending);
  container.classList.toggle('wayPending', pending);
  const next = $('#nextStep', container);
  if (pending && next) setForward(next, ws.project.method.pending === 'kind' ? 'Next: Choose how you get there' : 'Next: Choose where your codes come from');
}

// Plan 4 week 3 re-measure (teachers: a filled Next at 0 of 1,101 cells
// charted, and at 0 of 10 categories saturated): a step that only shows
// earlier work is ready when its own count, if it has one, is full, else
// once the step it is built on is at its end. Until plan 7 any work on that
// step was enough, so the report was the main button at 649 of 1,195 answers
// coded.
const answersLeft = (ws) => {
  const { steps, current } = ws.routeNav;
  const coding = steps.slice(0, current).filter((step) => isCoding(step.tool));
  if (!coding.length || coding.some((step) => isEnough(ws, step))) return false;
  const { decided, of } = codingCount(ws);
  return decided < of;
};

function viewReady(ws, step) {
  try {
    const own = stepCount(ws, step);
    if (own) return own.done >= own.of;
    return thinInput(ws) < 0 && !answersLeft(ws);
  } catch { return true; }
}

// Steps with no count whose work is one piece: once it is there, it is done.
const ONE_PIECE = new Set(['preconceptions', 'hypotheses', 'interpretMatrix', 'intercoder', FINAL_TEST]);

// Design round 33: Next is the filled (main) button only once this step's
// work is done. Until then it is plain like Overview, and still pressable, so
// the method's order guides without stopping anyone. Where nobody can count
// the work (reviewing themes, relating categories) it stays plain: filled
// after the first answer marked, it read as "you are done here" with 1 of 142
// answers looked at (whole-app walk, 29 Dec 2026).
function markNext(container, ws) {
  const next = $('#nextStep', container);
  const step = ws.routeNav.steps[ws.routeNav.current];
  if (!next || !step) return;
  let progress = { worked: false };
  try { progress = stepProgress(ws, step); } catch { /* counts not ready yet */ }
  // The person's own word that the step is enough ends it too, until more work is done.
  const enough = isEnough(ws, step) && !ws.project.enoughSteps[step.label].workedAt;
  const ready = !matchMedia(WIDE).matches || enough || (isView(step.tool) ? viewReady(ws, step) : progress.share !== undefined ? isFull(progress) : ONE_PIECE.has(step.tool) && progress.worked && !progress.open && !(step.tool === FINAL_TEST && answersLeft(ws))); // laptop first (Ane, 7 Dec): phones keep their look
  if (ready) delete next.dataset.notReady; else next.dataset.notReady = '';
  // Design round 42: a full count makes the next step the main move.
  if (matchMedia(WIDE).matches && (isFull(progress) || enough) && !readsToLookAgain(ws.project)) next.dataset.stepDone = ''; else delete next.dataset.stepDone;
  noteFinished(container, ws, isFull(progress));
  let input = matchMedia(WIDE).matches ? thinInput(ws) : -1;
  const round = roundDoor(ws);
  markAfterRound(next, ws, round);
  // Round 78, round 77: one door to a step. A round that goes back to the
  // step this one is built on takes the slot; no second "Back" to it.
  if (input >= 0 && input === round) input = -1;
  markRoundRow(container, ws, round);
  markStepRule(container, ws, step, input);
  markWarn(next, ws, step);
}

// Round 21, Ane's "Warn once, never block" (ui/nextWarn.js): what the first
// press of Next says, from the step's own count only. Laptop first.
function markWarn(next, ws, step) {
  let said = null;
  try { if (matchMedia(WIDE).matches) said = leavingSays(ws, step); } catch { /* counts not ready yet */ }
  const put = (name, value) => { if (value) next.dataset[name] = value; else delete next.dataset[name]; };
  put('warn', said?.words);
  put('says', said?.says);
  put('goOn', said?.go);
  put('leaveOut', said?.leaveOut);
  const at = said?.fix ? ws.routeNav.steps.findIndex(({ tool }) => tool === said.fix.tool) : -1;
  put('fix', at >= 0 ? JSON.stringify({ ...said.fix, at }) : '');
}

// Round 78 (first-hour re-measure, 9 Dec; fresh eyes 3 of 3): at the last
// step of the first sample's bracket, "Next: Second coder" at 0 of 119 read
// as a way past the sample and its revision. While the bracket's foot holds
// the move on to the remaining answers, the step after the round is not
// offered in the step head; the step list still opens every step.
export function afterRound(ws) {
  if (!matchMedia(WIDE).matches) return false;
  const { steps, current } = ws.routeNav;
  const sample = ws.project.activeSample;
  const bracket = sample ? bracketOf(steps, sample) : null;
  return Boolean(bracket?.foot && ws.codeRemaining && current === bracket.to);
}

// Round 77 (Lane D with Lane A, 9 Dec; walk 11 of 18, both experts): where
// the method revises what the first sample was coded with, that round is
// the move it expects next, so it takes the forward slot: Mayring's
// defined loop goes back to its first step (Mayring 2014: revise the
// categories after part of the material); Hsieh and Shannon's directed
// analysis goes back to the codebook the sample was coded with (2005:
// revise the coding scheme). The step index, or -1. Elsewhere (Elo and
// Kyngäs: familiarisation, then open coding) the bracket's foot holds the
// move on at the round's end, as in round 78.
export function roundDoor(ws) {
  if (!afterRound(ws)) return -1;
  const { steps } = ws.routeNav;
  const bracket = bracketOf(steps, ws.project.activeSample);
  return bracket.loop || steps[bracket.from].tool === 'codeCards' ? bracket.from : -1;
}

function markAfterRound(next, ws, round) {
  delete next.dataset.to;
  if (round >= 0) {
    // "Revise" first (Mayring 2014: revision of the categories; Hsieh and
    // Shannon 2005: revise the coding scheme), so the move does not read as
    // going back (fresh eyes, 12 Dec: "Round 2: <step 2>" read as back);
    // "round", the step list's own word for the bracket. Codes stay as they are.
    // Mayring's deductive guideline is revised within round 1; round 2 begins after it.
    const words = guidelineRevisionDue(ws.project, ws.sampleAnswers()) ? 'Revise the coding guideline' : `Revise in round ${ws.project.round + 1}: ${ws.routeNav.steps[round].label}`;
    setForward(next, words, { description: 'Your codes are kept' });
    next.dataset.to = String(round);
    next.hidden = false;
    delete next.dataset.afterRound;
    return;
  }
  // The question below the guideline's table is the way on from its revision.
  const onRevision = matchMedia(WIDE).matches && guidelineToRevise(ws, ws.routeNav.steps[ws.routeNav.current]);
  if (afterRound(ws) || onRevision) next.dataset.afterRound = ''; else delete next.dataset.afterRound;
}

// Round 77: the step list agrees with the slot. The row the round goes
// back to is marked, and the bracket's foot is drawn as a plain row while
// the slot holds the round; at a loop's last step with no round due, the
// loop's first row is marked, so another round is one press (GT22).
function markRoundRow(container, ws, round) {
  const { steps, current } = ws.routeNav;
  const row = round >= 0 ? round : loopStartOf(steps, current);
  for (const button of $$('.routeStep', container)) button.classList.toggle('roundNext', Number(button.dataset.step) === row);
}

// Design round "Moving on early" (9 Dec, round 18 fresh eyes: all three
// readers moved on after 1 answer; the walk chose D, no gate). The step
// this one is built on, when it is not at its end yet: the nearest earlier
// step not at its end, looking back no further than the last step that is.
// Steps whose job is to look (views) are skipped. -1 when there is none.
// (It first preferred a step with a count; on Report that named coding
// while the page itself pointed at Categories, its real input.)
export function thinInput(ws) {
  const { steps, current } = ws.routeNav;
  for (let i = current - 1; i >= 0; i -= 1) {
    const step = steps[i];
    if (!step?.home || !step.number || isView(step.tool) || step.tool === steps[current]?.tool) continue;
    // De-identify has no end to reach: a file with no names in it is done
    // untouched. As the main move it read as "you skipped something" to all
    // three first-hour readers (9 Dec, third measure).
    if (step.tool === 'deidentify') continue;
    // The final test checks the coding; nothing after it is built on it.
    if (step.tool === FINAL_TEST) continue;
    if (isLeftOut(ws, step) || (step.optional && !isWaitedFor(ws, step))) continue;
    let progress;
    try { progress = stepProgress(ws, step); } catch { return -1; }
    const done = progress.enough || (progress.share !== undefined ? progress.share >= 1 : progress.worked);
    return done ? -1 : i;
  }
  return -1;
}


// Plan 5, week 2: coding goes through every answer, and not every answer
// gets a code, so the line says both and the bar has a shade for each.
// A later step built on coding says the same two numbers: with the coded
// answers alone, the ones no code fits looked like work left over (method
// experts, 22 Dec). With no code at all, coding has not begun.
const asInput = (count) => (count?.coded === 0 ? { ...count, done: 0, verb: 'coded' } : count);
const saysCoded = (count) => count.coded !== undefined && count.verb !== 'coded';

// Design round "Show when a step is done enough" (14 Dec 2026; round 20
// fresh eyes, trust 3, 2, 3; walk of five prototypes: all three readers
// chose this one, trust 4, 4, 5). One line under the step's title says how
// far the step is and what the method expects before the next one, in the
// source's words: "3 of 119 · Mayring 2014: code the first sample, then
// revise the categories". It replaced the ruler beside Next (backlog 1.8),
// whose end words ("then revise") readers could not place, and the "Back
// to step N" link (moving on early), which could name a step that was not
// this one's input. On a step built on a thin one with a count, the line
// gives that step's count and rule ("3 of 119 coded in step 3"). Nothing
// is gated (Ane, 7 Dec). Laptop only.
// The first sample ends where the remaining answers begin, finished or not.
// Its count would otherwise be gone (plan 5, week 5: "2 of 119", then
// "2 of 1,195"), so the line keeps it while part of it is left.
function sampleLeft(ws) {
  const sample = ws.project.firstSample;
  if (!sample?.done || ws.routeNav.steps[ws.routeNav.current]?.tool === 'familiarisation') return '';
  const inSample = new Set(sample.students);
  const { done, of } = codingProgress(ws.project, ws.answers.filter((a) => inSample.has(a.personId)));
  return done < of ? `first sample: ${done} of ${of}` : '';
}

// The report's own count, instead of the count of the step before it (backlog
// 12.4). No tick at the end: having text does not make a report finished.
function writtenLine(method, { done, of }) {
  const g = groupWords(method);
  return `<span class="srBar" aria-hidden="true"><span style="width:${((done / of) * 100).toFixed(1)}%"></span></span><b>${done} of ${plural(of, g.one, g.many)} ${of === 1 ? 'has' : 'have'} analysis text</b>`;
}

function markStepRule(container, ws, step, input = -1) {
  const head = $('#stepHead', container);
  let line = $('#stepRule', container);
  let count = null;
  let from = null;
  const enough = isEnough(ws, step);
  if (enough && isWritingReason()) return;
  try {
    if (matchMedia(WIDE).matches) {
      count = stepCount(ws, step);
      // On a coding step an earlier step's count would read as its own
      // (plan 9 part 2).
      if (!count && !enough && input >= 0 && !isCoding(step.tool)) {
        from = ws.routeNav.steps[input];
        count = asInput(stepCount(ws, from));
      }
    }
  } catch { /* counts not ready yet */ }
  const firstFew = !count && ws.answers && matchMedia(WIDE).matches ? openCodingRule(ws, step) || endRule(step.tool, ws.project.method) : '';
  const today = matchMedia(WIDE).matches && isCoding(step.tool) ? codesChangedHtml(ws) : '';
  let rule = stepRule(ws.project.method, count) || firstFew || today;
  const written = step.tool === 'report' && matchMedia(WIDE).matches ? analysisCount(ws.project) : null;
  if (!(rule || written || enough) || !head) { line?.remove(); return; }
  // On a later step the line gives the earlier step's count only: its rule
  // is on that step, and the step list shows it left behind (plan 4 week 2
  // walk: a rule about step 6 on the Report read as the Report's own).
  if (from) rule = '';
  else if (sampleLeft(ws)) rule = sampleLeft(ws);
  else if (count?.coded && rule === EVERY_ANSWER) rule = ''; // "196 of 262 answers" says it from the first code on
  if (!line) {
    line = document.createElement('p');
    line.id = 'stepRule';
    line.className = 'stepRule small';
    $('.stepMoves', head).append(line);
  }
  if (written) { line.innerHTML = writtenLine(ws.project.method, written); line.classList.remove('full'); return; }
  if (!enough && !from && isCoding(step.tool) && isReadingAgain(ws.project)) { line.innerHTML = readAgainHtml(ws); wireReadAgain(line, ws); line.classList.remove('full'); return; }
  if (!count) { if (enough) { line.textContent = ''; markReason(line, ws, step); } else if (today) { line.innerHTML = today; wireCodesChanged(line, ws); } else line.textContent = firstFew[0].toUpperCase() + firstFew.slice(1); line.classList.remove('full'); return; }
  const share = Math.min(1, count.done / count.of);
  const full = (count.decided ?? count.done) >= count.of; // as the step's ring: an open answer without a code is not decided
  const again = full && !from && isCoding(step.tool) && !count.later?.left && canReadAgain(ws);
  // Under "First sample" the verb would repeat what the rule beside it says.
  const ofSample = !from && count.coded !== undefined && Boolean(sampleOf(ws));
  const unit = ` ${from ? unitOf(count).replace(' on this step', '') : unitOf(count)}${count.verb && !from && !(ofSample && saysCoded(count)) ? ` ${count.verb}` : ''}`;
  const withCode = saysCoded(count) && !enough ? `<span>, ${codedWords(from ? { coded: count.coded } : count)}</span>` : ''; // the whole account is on the step itself
  const sample = ofSample ? 'First sample: ' : '';
  // The first answers of a method that codes the others later have no total:
  // it grew with each answer opened ("897 of 897", "898 of 898").
  const total = count.later?.left ? '' : ` of ${count.of.toLocaleString('en-GB')}`;
  // Where the codes are compared here first, "now make the first template"
  // sent people past it (second comparison, 27 Dec 2026).
  if (full && ofSample && ruleAfterSample(rule) !== rule) rule = ws.keepsCodebook() ? ruleAfterSample(rule) : '';
  const where = from ? ` ${count.verb ?? (count.end.includes('read') ? 'read' : 'coded')} in step ${from.number}` : '';
  line.innerHTML = `<span class="srBar" aria-hidden="true"><span style="width:${(share * 100).toFixed(1)}%"></span>${saysCoded(count) ? `<span class="srCoded" style="width:${((count.coded / count.of) * 100).toFixed(1)}%"></span>` : ''}</span>`
    + `<b>${sample}${count.done.toLocaleString('en-GB')}${total}${esc((today ? unit.replace(' for coding', '') : unit) + where)}</b>${full && !ofSample && total ? '<span class="srTick" aria-hidden="true">✓</span>' : ''}${withCode}`
    + `${enough ? '' : again ? `${today ? ` ${today}` : ''} ${readAgainHtml(ws)}` : today ? ` ${today}` : rule ? `<span> · ${esc(rule[0].toUpperCase() + rule.slice(1))}</span>` : ''}`;
  if (enough) markReason(line, ws, step);
  wireCodesChanged(line, ws);
  if (again) wireReadAgain(line, ws);
  line.classList.toggle('full', full);
}

// Design round 72 (Lane D, finishing something): the press that fills a
// step's count is told so, once, where the eye is not: the step's ring and
// Next get the round 63 mark (the fill had moved to Next silently), and the
// press's own spoken line gains "That was the last of this step." Arriving on
// a step that is already full says nothing: it was finished before.
const finished = new WeakMap(); // container -> { step, full }
function noteFinished(container, ws, full) {
  const step = ws.routeNav.current;
  const was = finished.get(container);
  finished.set(container, { step, full });
  if (!full || !was || was.step !== step || was.full) return;
  setTimeout(() => {
    mark($('.routeStep[aria-current] .railRing', container));
    const compare = $('#compareCodes', container);
    mark(compare ?? $('#nextStep', container));
    const said = $('#announce', container);
    const next = compare?.textContent ?? $('#nextStep', container)?.dataset.label ?? '';
    if (said) said.textContent = `${said.textContent.trim()} That was the last of this step.${next ? ` ${next}.` : ''}`.trim();
  }, 0);
}

// Backlog 1.9 (round 17 walk cause 2): the count over the coding step's
// answer said "2 of 1,195 answers read" while the step list said "1 of 200
// students read" or "1 of 119 answers coded": the same work in three units.
// It now says what the step list says, in the step's own unit; on a laptop,
// where the step list and the ruler under Next show it, it is not shown.
function markCountLine(container, ws) {
  const line = $('#progress', container);
  if (!line || line.hidden || !ws.answers) return;
  line.textContent = measureOf(ws, ws.routeNav.steps[ws.routeNav.current]).split(', ')[0];
}

// Theoretical sampling is chosen on a later step and read on the first coding
// step: 3 of 4 simulated students thought they had been sent back. The title
// says what is being done there.
function markSampling(container, ws) {
  const step = ws.routeNav.steps[ws.routeNav.current];
  const title = $('#stepName', container);
  if (!title || !step) return;
  const words = ws.tab === 'code' && readsSample(ws.project) ? `${step.label}: theoretical sampling` : step.label;
  if (title.textContent !== words) title.textContent = words;
}

// The coding screen knows its counts; the other screen has none to give.
// Under a bracket that names the first sample, a step's count does not
// name it again (round 20: words in view).
function measureOf(ws, step) {
  if (!ws.answers) return '';
  const bracket = matchMedia(WIDE).matches && bracketOf(ws.routeNav.steps, ws.project.activeSample);
  const at = ws.routeNav.steps.indexOf(step);
  const under = Boolean(bracket) && at >= bracket.from && at <= bracket.to;
  try { return stepStatus(ws, step, { underBracket: under, newToday: true }); } catch { return ''; }
}

// The line under the step's title (markStepRule) gives the step's count with
// its rule. The list does not say the same count a second time, only what
// else the step knows ("5 codes"). (Frame word limit, laptopSurvey
// hyb/fereday: "1 of 62 answers" stood twice on one screen.)
export function factsBesideHeader(ws, step) {
  const measure = measureOf(ws, step);
  if (!matchMedia(WIDE).matches) return measure;
  const facts = measure.split(', ').filter((fact) => !isAboutUncoded(fact)).join(', ');
  let count = null;
  try { count = stepCount(ws, step); } catch { /* counts not ready yet */ }
  if (!count || !stepRule(ws.project.method, count)) return facts;
  const done = count.done.toLocaleString('en-GB');
  const said = [`${done} of ${count.of.toLocaleString('en-GB')} `, `${done} answer`];
  const [coded] = codedWords(count).split(', ');
  return facts.split(', ').filter((fact) => !said.some((start) => fact.startsWith(start)) && fact !== coded).join(', ');
}

// Memos, Method and Audit trail: at the foot of the list on a laptop,
// in the overview's group of buttons everywhere else.
function placeProjectButtons(container) {
  const box = $('#projectBox', container);
  const work = $('.work', container);
  if (!box || !work) return;
  const inRail = matchMedia(WIDE).matches && !work.classList.contains('atHome');
  const target = inRail ? $('#routeList', container) : $('#stepHead .stepMoves', container);
  if (target && box.parentElement !== target) target.append(box);
  // Design round 42: on a laptop Overview is the first of the project's
  // buttons in the list, so the step's header holds only Help and Next.
  const overview = $('#routeToggle', container);
  const buttons = $('#projectButtons', container);
  const moves = $('#stepHead .stepMoves', container);
  if (!overview || !buttons || !moves) return;
  if (inRail && overview.parentElement !== buttons) buttons.prepend(overview);
  if (!inRail && overview.parentElement !== moves) moves.prepend(overview);
}

// The list follows the window when it is made narrower or wider.
let watching = null;
export function watchWidth(redraw) {
  if (watching) watching.onchange = null;
  watching = matchMedia(WIDE);
  watching.onchange = redraw;
}

// After a step draws itself, its own things (ui/stepThings.js) follow what
// it opened, such as the code it chose when none was chosen yet.
export function markRailThings(container, ws) {
  const row = $(`.routeStep[data-step="${ws.routeNav.current}"]`, container)?.parentElement;
  if (row?.querySelector('.railThings')) markThings(container, ws, row);
  if (ws.routeNav.step?.tool === 'report') markStepRule(container, ws, ws.routeNav.step); // its count follows the writing
}

// After writing in a step: its count, and what Next says about it, follow at
// once ("0 of 10 themes defined" stood there after the first was defined).
export function markWritten(container, ws) {
  if (!container) return;
  markRailThings(container, ws);
  markNext(container, ws);
}

// Plan 4, week 2 (19 users, week 1: a skipped step showed only as a missing
// tick, 11 of 19; teachers asked for skipped steps flagged). A step before
// the open one or the last with work, whose own measure is not at its end,
// is "left behind" (ui/passedSteps.js): its ring is drawn heavier and its count
// stays under it on every step, so coming back shows what was left
// without a word of warning (ecological interface design, Vicente and
// Rasmussen 1992: show the state against the method's own end). Nothing
// is gated. Laptop only (the list is laptop only).
//
// Two states, so recursive methods are not told off for going back and
// forth (Braun and Clarke 2021; Charmaz 2014): a step with nothing done is
// said as "Not started" with a heavier ring; a step with some work says what
// it has left (ui/whatIsLeft.js), in the list's own grey. Until plan 6, week 3
// a partly done step had two counts under it, which the list had no room for
// on the later steps, so it said nothing there.
// Round 23 (4 of 6 panel readers): "Go on, come back later" and then
// "Skipped" read as a telling-off. De-identify says what is left instead, in
// the Overview's words, so both places say the same.
// While the first sample is open, two coding steps count the same answers, so
// only the open one says what is left (its own line, under the title).
const sameWork = (ws, a, b) => Boolean(sampleOf(ws)) && a.sameAs?.label === b.label;
const leftOn = new WeakMap(); // container -> { current, steps, left, untouched, gaveWay, tight }
const NOT_STARTED_MEANS = 'No work here yet, and you have gone on to a later step';
const NOT_STARTED_HTML = (words) => `<span class="leftWords notStartedWord" title="${NOT_STARTED_MEANS}"><span class="srOnly">, </span>${words}</span>`;
const LEFT_HTML = (words) => `<span class="leftWords"><span class="srOnly">, </span>${esc(words)}</span>`;

// A later step with work in it says what is left too: while coding, one new
// code took the tick off the grouping step, and nothing said why (backlog
// 35.6). It gets no heavier ring: nobody has gone past it.
function begunLater(ws) {
  const { steps, current } = ws.routeNav;
  return steps.map((step, i) => i).filter((i) => i > current && stepState(ws, steps[i])?.started);
}

function markLeft(container, ws) {
  const { steps, current } = ws.routeNav;
  const wide = matchMedia(WIDE).matches;
  // Worked out on arrival at a step, not on every press, so a row's words
  // never appear under the pointer while coding (stillness, round 72). The
  // first answer opened while coding counts as read in Familiarisation too.
  const was = leftOn.get(container);
  const now = was && was.current === current && was.steps === steps ? was
    : { current, steps, left: new Set(wide ? passedSteps(ws) : []), untouched: new Set(wide ? passedWithNothingDone(ws) : []), begun: new Set(wide ? begunLater(ws) : []), gaveWay: new Set(), tight: false };
  const { left, untouched, begun } = now;
  const leftLater = (step) => whatIsLeft(ws, step) || (step.tool === 'categories' ? codesInNoGroup(ws) : '');
  leftOn.set(container, now);
  for (const button of $$('.routeStep', container)) {
    const i = Number(button.dataset.step);
    button.classList.toggle('left', left.has(i));
    button.classList.toggle('notStarted', untouched.has(i));
    $('.leftWords', button)?.remove();
    // The words sit on the step's own row, after its name, so the list grows
    // no taller (a 10-step route ran past a laptop window).
    button.classList.remove('wordBelow');
    const untold = untouched.has(i) && i !== current; // the open step is being worked on, and its own line says how far it is
    const words = i !== current && isEnough(ws, steps[i]) ? '' : untold ? notStartedWords(ws, steps[i]) : left.has(i) && i !== current && !sameWork(ws, steps[current], steps[i]) ? whatIsLeft(ws, steps[i]) : begun.has(i) && !sameWork(ws, steps[current], steps[i]) ? leftLater(steps[i]) : i !== current && isLeftOut(ws, steps[i]) ? LEFT_OUT : i !== current && optionalNotDone(ws, steps[i]) ? OPTIONAL : '';
    if (!words) continue;
    button.insertAdjacentHTML('beforeend', untold ? NOT_STARTED_HTML(words) : LEFT_HTML(words));
    $('.railRing .srOnly', button)?.remove(); // a screen reader hears what is left, not a share as well
  }
}

// Beside a long step name the words would squeeze it into more lines than it
// has alone, or run over it; then they go under it.
function placeLeftWords(container) {
  for (const word of $$('.leftWords', container)) {
    const button = word.closest('.routeStep');
    const name = $('.railName', button);
    const beside = linesOf(name);
    const cut = name.scrollWidth > name.clientWidth + 1; // one long word cannot wrap: it would run under the words
    button.classList.add('wordBelow');
    if (!cut && beside <= linesOf(name)) button.classList.remove('wordBelow');
  }
}
const linesOf = (el) => Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight));
