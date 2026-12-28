// Nelson's Pattern confirmation (design rounds 42, 43, 56): a named
// pattern checked blind on a mixed sample, half from the pattern and half
// from outside it, then a second test by counting words. Split from
// flaggedTab.js on code-health day (plan 2, Lane B).
import { esc } from '../dom.js';
import { seedFor, PATTERN_HALF, patternSample, patternFit, patternFitReading } from '../../core/suggestionSources.js';
import { heldOutPool, placedRight, SAMPLE_HALVES, fitInterval, partnerNameCheck } from '../../core/patterns.js';
import { wordTest } from '../../core/clusterWords.js';
import { patternTestHtml } from './patternTestView.js';
import { patternDecisionHtml } from './patternDecisionView.js';
import { stopWordsOf } from '../../core/wordCounts.js';
import { wordHeadOf } from '../lexicon.js';
import { FLAG_KINDS, sampleMode, skippedSet, skippedLast, shownKey, shownHtml, side, decisionsHtml, PATTERN_DECISIONS, left } from './flagParts.js';

export const PATTERN_PREFIX = '\u0000pattern:';

// The patterns that can be checked: named, with answers in this file.
export function checkablePatterns(ws) {
  if (!sampleMode(ws)) return [];
  return (ws.project.computerTools?.patterns ?? []).filter((p) => p.answerIds.some((id) => ws.indexById.has(id)));
}

// The blind, mixed sample for a pattern, kept for the visit: half from the
// pattern, half from the other answers to the same question.
// Design round 56: the pattern's half comes from its answers not read in
// Pattern refinement (heldOutPool); sample.heldOut says whether it could.
export function patternItems(ws, pattern) {
  ws.patternSamples ??= new Map();
  const half = pattern.half ?? PATTERN_HALF;
  const key = `${pattern.id}\n${pattern.name}\n${half}\n${pattern.sample ? 'fixed' : ''}`;
  // Backlog 5.6: a sample fixed at the first decision (or brought in from
  // the coder who named the pattern) stays as it was.
  if (!ws.patternSamples.has(key) && pattern.sample) {
    const sample = pattern.sample.filter((x) => ws.indexById.has(x.id)).map((x) => ({ index: ws.indexById.get(x.id), inside: x.inside }));
    sample.heldOut = pattern.from ? null : pattern.heldOut ?? null;
    ws.patternSamples.set(key, sample);
  }
  if (!ws.patternSamples.has(key)) {
    const all = pattern.answerIds.filter((id) => ws.indexById.has(id));
    const { pool, heldOut } = heldOutPool(pattern, all, (id) => ws.project.readAnswers.has(id), half);
    const inside = pool.map((id) => ws.indexById.get(id));
    const mine = new Set(all.map((id) => ws.indexById.get(id)));
    const questions = new Set(inside.map((i) => ws.answers[i].question));
    const outside = ws.answers.map((_, i) => i).filter((i) => !mine.has(i) && questions.has(ws.answers[i].question));
    const sample = patternSample(inside, outside, seedFor(ws.project.computerTools.seed, pattern.name), half);
    sample.heldOut = heldOut;
    ws.patternSamples.set(key, sample);
  }
  return ws.patternSamples.get(key);
}

// Design round 56: an optional bar for the blind check, set before the
// first answer is decided: how many answers must be placed right (inside
// said to fit, outside said not to).
export function patternBarHtml(ws, pattern, sample, decided) {
  const bar = pattern.bar;
  if (decided) return bar ? `<p class="small">Holds if at least ${bar.placed} of ${bar.of} are placed right (set before the first answer).</p>` : '';
  const placed = bar?.placed ?? Math.ceil(sample.length * 0.7);
  return `<div class="sampleLine barLine"><label class="small" for="patternBar">Holds if at least</label>
      <input class="field sampleSize" type="number" min="1" max="${sample.length}" id="patternBar" data-focus="patternBar" value="${placed}">
      <span class="small">of ${sample.length} are placed right${bar ? ', set. It goes in your methods section draft.' : '.'}</span>
      ${bar ? '' : '<button class="btn small" id="setPatternBar" data-focus="setPatternBar">Set before the first answer</button><span class="small">Optional.</span>'}</div>`;
}

export function setPatternBar(ws, pattern, sample, value) {
  const placed = Math.round(Number(value));
  if (!Number.isInteger(placed) || placed < 1 || placed > sample.length) { ws.say(`Type a number from 1 to ${sample.length}.`); return; }
  if (pattern.bar?.placed === placed) return;
  pattern.bar = { placed, of: sample.length, at: Date.now() };
  ws.project.history.add(`Pattern confirmation, “${pattern.name}”: set before the first answer that the name holds if at least ${placed} of ${sample.length} answers are placed right`);
  ws.focusNext('patternBar');
  ws.changed();
}

// What was decided in this pattern's sample: [{ inside, fits }].
export function patternDecided(ws, pattern, sample) {
  const checked = pattern.checked ?? {};
  return sample.filter((x) => ws.answers[x.index].id in checked).map((x) => ({ inside: x.inside, fits: checked[ws.answers[x.index].id] }));
}

export function patternResultLine(pattern, fit) {
  const bar = pattern.bar ? `; placed right ${placedRight(fit)} of ${fit.inside.of + fit.outside.of}, ${placedRight(fit) >= pattern.bar.placed ? 'at or above' : 'below'} the ${pattern.bar.placed} set before the first answer` : '';
  return `Fits “${pattern.name}”: ${fit.inside.fits} of ${fit.inside.of} in the cluster, ${fit.outside.fits} of ${fit.outside.of} outside${bar}`;
}

// Where the pattern's half came from, in words.
export const insideWords = (sample) => (sample.heldOut === null ? 'the pattern, the same answers the coder who named it checked' : sample.heldOut ? 'answers of the pattern you did not read in refinement' : 'the pattern (too few answers you did not read were left, so some you read are in)');

// The first of the step's two checks. The reading is temakart's own; the
// second, by computer, is what Nelson (2020) asks for.
const NAME_HEAD = '<h3 class="small">1. Does the name fit?</h3>';

// What stands over the blind sample; the decided answer's frame repeats it
// as it was when the decision was pressed, so nothing above it moves.
export function patternLead(ws, pattern, sample, decided) {
  const inside = sample.filter((x) => x.inside).length;
  const from = sample.heldOut ? `answers of the pattern “${esc(pattern.name)}” you did not read in refinement` : `the pattern “${esc(pattern.name)}” (too few answers you did not read were left, so some you read are in)`;
  const lead = pattern.from
    ? `The ${sample.length} answers ${esc(pattern.from)} checked for the pattern “${esc(pattern.name)}”, which ${esc(pattern.from)} named: ${inside} from the pattern, ${sample.length - inside} from outside it, mixed.`
    : `${sample.length} answers to the same question: ${inside} from ${from}, ${sample.length - inside} from outside it, mixed.`;
  return `${NAME_HEAD}<p class="small">${lead} Whether an answer is in the cluster shows after you decide.</p>
    ${sizeHtml(pattern, Boolean(decided || pattern.sample))}
    ${patternBarHtml(ws, pattern, sample, decided)}`;
}

// Backlog 5.6: how many answers from each side, chosen before the first
// decision (more answers, a narrower margin on the result). Once the
// first answer is decided it stays, fixed, so nothing below it moves.
export function sizeHtml(pattern, fixed) {
  const half = pattern.sample ? pattern.sample.filter((x) => x.inside).length : pattern.half ?? PATTERN_HALF;
  return `<div class="sampleLine"><span class="small" id="halfLabel">From each side</span>
    <span class="seg" role="group" aria-labelledby="halfLabel" data-arrows>${SAMPLE_HALVES.map((n) => `<button class="${n === half ? 'on' : ''}" aria-pressed="${n === half}" data-half="${n}" data-focus="half-${n}"${fixed ? ' disabled' : ''}>${n}</button>`).join('')}</span></div>`;
}

// The result's margin (Wilson 1927).
export function marginLine(fit) {
  const range = fitInterval(fit.inside.fits, fit.inside.of);
  if (!range) return '';
  const pct = (x) => `${Math.round(x * 100)} %`;
  return `<p class="small">With ${fit.inside.of} answers from the cluster, the share of the cluster that fits the name could be from ${pct(range[0])} to ${pct(range[1])} (95 % interval).</p>`;
}

export function partnerLine(ws, pattern) {
  const both = partnerNameCheck(ws.project, pattern);
  if (!both && !pattern.from) {
    const step = ws.routeNav.steps.some((st) => st.tool === 'intercoder') ? ws.routeNav.nameOf(['intercoder'], '') : '“Coding consistency” (add it in Method)';
    return `<p class="small">A second coder can check the same answers blind: export your coding file in ${esc(step)}; they import it on theirs.</p>`;
  }
  if (!both) return '';
  both.who = both.who.charAt(0).toUpperCase() + both.who.slice(1);
  if (!both.of) return `<p class="small">${esc(both.who)} has not decided any of these answers yet.</p>`;
  return `<p>${esc(both.who)} checked the same answers blind: you agree on ${both.agreed} of ${both.of}${both.kappa === null ? '' : ` (Cohen’s kappa ${both.kappa.toFixed(2)})`}.</p>`;
}

export function patternHtml(ws, pattern, sample) {
  const skipped = skippedSet(ws, FLAG_KINDS.SUGGESTIONS, PATTERN_PREFIX + pattern.id);
  const open = skippedLast(sample.filter((x) => !(ws.answers[x.index].id in (pattern.checked ?? {}))), skipped, (x) => x.index);
  const shown = shownHtml(ws, shownKey(ws, FLAG_KINDS.SUGGESTIONS, PATTERN_PREFIX + pattern.id));
  if (shown) return shown;
  if (!open.length) {
    const fit = patternFit(patternDecided(ws, pattern, sample));
    const detection = ws.routeNav.steps.findIndex((st) => st.tool === 'patterns');
    return `<div class="patternChecks">
      <section class="patternName">${NAME_HEAD}<p tabindex="-1" data-focus="closeEnd"><b>${esc(patternResultLine(pattern, fit))}.</b></p>
        <p>${esc(patternFitReading(fit))}</p>
        ${marginLine(fit)}
        ${partnerLine(ws, pattern)}</section>
      <div class="patternByComputer">${patternTestHtml(ws, pattern)}${wordTestHtml(ws, pattern)}</div>
      ${patternDecisionHtml(pattern)}</div>
      ${detection >= 0 ? `<div class="nav"><button class="btn small" id="toDetection" data-step="${detection}" data-focus="toDetection">Go to ${esc(ws.routeNav.nameOf(['patterns'], ''))}</button></div>` : ''}`;
  }
  const [first] = open;
  const decided = sample.length - open.length;
  return `${patternLead(ws, pattern, sample, decided)}
    <div class="flagPair">
      ${side('Answer', ws, first.index, null, esc(ws.answerSource(first.index)))}
      <div class="flagSide hiddenSide">
        <h3 class="small">In the cluster or not: shown after you decide</h3>
        <p class="small">So your reading of the name comes first.</p>
      </div>
    </div>
    ${decisionsHtml(PATTERN_DECISIONS(pattern.name))}
    ${left(open.length, ws)}`;
}

// Expert review F3: after the blind check, a second test by counting
// (Nelson 2020): the pattern's typical words on every answer to the same
// questions, inside the pattern and outside it. Shown only once the check
// is done, so the words do not steer the reading. A word opens its
// concordance.
export function wordTestHtml(ws, pattern) {
  const mine = new Set(pattern.answerIds.map((id) => ws.indexById.get(id)).filter((i) => i !== undefined));
  const questions = new Set([...mine].map((i) => ws.answers[i].question));
  const all = ws.answers.map((_, i) => i).filter((i) => questions.has(ws.answers[i].question));
  const items = ws.answers.map((a) => ({ text: ws.project.deid.shown(a.text, a.personId), personId: a.personId }));
  const rows = wordTest(items, all.filter((i) => mine.has(i)), all.filter((i) => !mine.has(i)), { stopWords: stopWordsOf(ws.project.stopWordChanges), head: wordHeadOf(ws) });
  if (!rows.length) return '';
  const share = ({ uses, of }) => `${uses} of ${of}`;
  const body = rows.map((r) => `<tr><th scope="row"><button class="btn small" data-uses="${esc(r.word)}" data-focus="uses-${esc(r.word)}">${esc(r.word)}</button></th><td>${share(r.inside)}</td><td>${share(r.outside)}</td></tr>`).join('');
  return `<section class="wordTest" aria-labelledby="wordTestHead"><h3 class="small" id="wordTestHead">Words typical of this pattern’s answers</h3>
    <table class="small"><thead><tr><th scope="col">Word</th><th scope="col">Answers in the pattern</th><th scope="col">Answers outside</th></tr></thead><tbody>${body}</tbody></table></section>`;
}
