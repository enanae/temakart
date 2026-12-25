// Design round 49 (8 Dec 2026, round 15 cause 1): whatever the method
// repeats is drawn in the list of steps as one bracket, a labelled group.
// A defined loop is bracketed over its steps and named "Round N"; while the
// first sample is open the label names it in students. A method that has a
// first sample but no defined loop (Elo and Kyngäs, Graneheim and Lundman:
// free loops) gets the bracket over the sample's steps up to the codebook.
// The bracket's foot holds the one move on to the remaining answers, unless
// the method has its own step for it (core/firstSample.js bracketOf).
import { $, $$, esc } from './dom.js';
import { WIDE } from './wide.js';
import { bracketOf } from '../core/firstSample.js';
import { REVISION } from '../core/changes.js';
import { guidelineRevisionDue, goingThroughAgain } from '../core/revision.js';

export { bracketOf };

// The sample's answers are counted by the coding step's own line ("First
// sample: 3 of 119 answers"), so the label names its students only. It says
// who drew them (plan 5, week 4): readers took "random" for the method's own
// rule, and method experts said it is not.
export function bracketLabel(bracket, project) {
  const sample = project.activeSample;
  const drawn = sample ? `temakart drew ${sample.students.length} of ${sample.of} students at random` : '';
  if (!bracket.loop) return `First sample · ${drawn}`;
  if (goingThroughAgain(project)?.label === REVISION) return `Round ${project.round} · the first answers again`;
  const after = !sample && project.firstSample?.done && project.round === 2 ? ' · the remaining answers' : '';
  return `Round ${project.round}${sample ? ` · ${drawn}` : after}`;
}

// While the sample is open the label is the way to where it is explained and
// changed: "Where coding starts" in the Method panel.
function labelRow(bracket, ws, sample) {
  const label = document.createElement('li');
  label.className = 'bracketLabel inBracket';
  label.id = 'bracketLabel';
  const words = bracketLabel(bracket, ws.project);
  if (!sample || !ws.projectBar) { label.textContent = words; return label; }
  label.setAttribute('data-arrow-item', '');
  label.innerHTML = `<button class="bracketWhy" id="sampleWhy" data-focus="sampleWhy">${esc(words)}</button>`;
  $('#sampleWhy', label).onclick = () => ws.projectBar.open('method', 'rule-sample-first');
  return label;
}

export function markBracket(container, ws) {
  for (const old of $$('.bracketLabel, .bracketFoot', container)) old.remove();
  for (const li of $$('#routeList li.inBracket', container)) li.classList.remove('inBracket', 'bracketLast');
  for (const button of $$('.routeStep[aria-describedby="bracketLabel"]', container)) button.removeAttribute('aria-describedby');
  if (!matchMedia(WIDE).matches) return;
  const sample = ws.project.activeSample;
  const bracket = bracketOf(ws.routeNav.steps, sample);
  if (!bracket) return;
  const rows = $$('.routeStep', container)
    .filter((button) => Number(button.dataset.step) >= bracket.from && Number(button.dataset.step) <= bracket.to)
    .map((button) => button.parentElement);
  if (!rows.length) return;
  // The screen reader user's condition in the walk: each step in the
  // bracket is described by the bracket's label, so the group is heard.
  for (const li of rows) {
    li.classList.add('inBracket');
    $('.routeStep', li).setAttribute('aria-describedby', 'bracketLabel');
  }
  rows[0].before(labelRow(bracket, ws, sample));
  // While Mayring's guideline is to be revised, the question below its table is the way on.
  if (!(bracket.foot && sample && ws.codeRemaining) || guidelineRevisionDue(ws.project, ws.sampleAnswers())) { rows.at(-1).classList.add('bracketLast'); return; }
  const left = ws.answers.length - ws.sampleAnswers().length;
  const foot = document.createElement('li');
  foot.className = 'bracketFoot inBracket bracketLast';
  foot.setAttribute('data-arrow-item', '');
  foot.innerHTML = `<button class="btn small" id="codeRemaining" data-focus="codeRemaining" title="${left.toLocaleString('en-GB')} answers from the other ${sample.of - sample.students.length} students">Code the remaining answers</button>`;
  rows.at(-1).after(foot);
  $('#codeRemaining', foot).onclick = () => {
    if (bracket.loop) ws.project.startRound('First sample');
    ws.codeRemaining();
  };
}
