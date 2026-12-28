// Compare coders (epic F, option 2 of the E, F and computer tools sketch):
// the three parts of working with a second coder, in order. 1 share the
// codebook (saved on the Codebook step, one way per job), 2 code alone and
// save a coding file, 3 bring in the partner's coding file and compare.
import { $, esc } from '../dom.js';
import { keepTyped, usesTyped } from '../typedFields.js';
import { attachCodeSuggest } from '../codeSuggest.js';
import { plural } from '../plural.js';
import { reliabilitySampleSize } from '../../core/hypotheses.js';
import { smallSample } from '../../core/methodChecks.js';
import { bookChangesSinceTest, DEFAULT_BAR, lookedAt, agreementOf, themeAgreementOf, variableAgreementOf, lowestFirst, lowCodes, TENTATIVE, FEW_IN_SAMPLE, otherModel, segmentAgreementOf, partsOfAnswer, hasPartsKept, sampleProgress, defaultSampleSize } from '../../core/coders.js';
import { OVERLAPS } from '../../core/segmentAgreement.js';
import { usesVariables } from '../../core/variables.js';
import { agreementRule, AGREEMENT } from '../../core/kindRules.js';
import { onlyTheirs, relevanceWords } from '../../core/coders.js';
import { markedHtml, twoCodingsHtml, placeWords } from './parts.js';
import { BRING_IN, shareHtml, wireShare, wireBringIn, bookReportHtml } from './codebookTab.js';
import { drawPart, againstNewAnswers, bothTestsHtml, wireFinalTest } from './finalTestParts.js';
import { sampleStripSvg, dataFlowSvg, alphaScaleSvg, alphaRowsSvg } from './helpDrawings.js';

const coding = (ws) => ws.routeNav.nameOf(['readCode'], 'the coding step');

function reportHtml(ws) {
  const r = ws.codersReport;
  if (!r) return '';
  const close = '<button class="btn small" id="codersClose" data-focus="codersClose">Close</button>';
  if (r.error) return `<div class="notice" role="alert"><span>${esc(r.error)}</span>${close}</div>`;
  if (r.saved) return `<div class="notice" role="status"><span>Saved “${esc(r.saved)}” to your downloads. Send it to your partner.</span>${close}</div>`;
  const { fileName, answers, codes } = r.restored;
  return `<div class="notice" role="status"><span>Imported “${esc(fileName)}”: ${plural(answers, 'answer')} and ${plural(codes, ...ws.testProject.codeNoun)} applied. You can go on coding where you left off.</span>${close}</div>`;
}

// Removal and merge audit (9 Dec, 19-user walk): the codebook is shared
// here, where the step asks for it; it sent the person to the Codebook
// step and back. Your partner imports it here too.
function sharePart(ws) {
  return `<li class="coderPart"><h3>${ws.isFinalTest ? 'Share the codebook and the sample' : 'Share the codebook'}</h3>
    ${ws.isFinalTest ? '<p class="small">The codebook file names the sample’s answers by their ids. It never holds your codes.</p>' : ''}
    ${shareHtml(ws)}</li>`;
}

// Design round 43: the sample is the first answers of the coding step's
// random order, so both coders code the same answers.
const shareOf = (n, total) => { const p = (100 * n) / Math.max(1, total); return p < 1 ? 'under 1 %' : `${Math.round(p)} %`; };

// Plan 5, week 4 (quantitative teacher): the strip marked the least size, and
// said nothing when the sample was under it.
function smallSampleLine(ws, total) {
  const small = smallSample(ws.testProject, total);
  return small ? `<p class="small few" id="smallSample">${small.size} is under ${small.least}, the least for this file. With so few answers, agreement in the sample can differ a lot from agreement in all of them (Lacy and Riffe 1996).</p>` : '';
}

// Round 25 (panel, quantitative): the sample was the main button beside an
// empty codebook. It stays open to press; the line says what comes first.
const NO_CODES_YET = '<p class="small">Your codebook is empty. Write it before you compare.</p>';

// Plan 8, part 2: too few answers are left without the ones the codebook was
// drafted on, so the sample can hold them.
const draftedInSampleLine = ({ ids, leftOut }) => (ids.length && !leftOut ? `<p class="small few">The codebook was drafted on ${plural(ids.length, 'answer')}, and too few others are left for a sample. Agreement on answers you drafted it on can look better than it is; the methods section draft says so.</p>` : '');

function samplePart(ws) {
  const sample = ws.testProject.coders.sample;
  if (ws.isFinalTest) return codeSampleLine(ws);
  const total = ws.samplePool().length;
  const drafted = ws.draftedOn();
  const leavesOut = total < ws.answers.length;
  const size = sample ? sample.ids.length : defaultSampleSize(total);
  // Design round 53: Lacy and Riffe (1996), for this file.
  const least = reliabilitySampleSize(total);
  const progress = sampleProgress(ws.testProject);
  const recoding = ws.testProject.coders.recode;
  const done = progress && progress.done >= progress.size;
  const count = progress ? `<span class="small" id="sampleCount">${progress.done} of ${progress.size} opened for coding${recoding ? ' again' : ''}</span>` : '';
  const noCodes = ws.testProject.codes.names().length === 0;
  return `${noCodes ? NO_CODES_YET : ''}<div class="sampleLine">
      <label class="small" for="sampleSize">Sample</label>
      <input class="field sampleSize" type="number" min="1" max="${total}" id="sampleSize" data-focus="sampleSize" value="${size}">
      <span class="small">answers of ${total.toLocaleString('en-GB')}${leavesOut ? ' not used for the codebook' : ''} (${shareOf(size, total)})${alone(ws) ? '' : ', the same for your partner'}.</span></div>
    ${sampleStripSvg(size, total, least)}${smallSampleLine(ws, total)}${draftedInSampleLine(drafted)}
    <p data-help="Reliability sample">Answers come in a fixed random order made from each answer’s id, so your partner gets the same sample. ${leavesOut ? 'Answers used to write the codebook, or in an earlier test, are left out: agreement on them would look better than it is. ' : ''}The size is saved in your codebook file. The strip marks the least size for this file. <span class="small">O’Connor and Joffe 2020 (10 to 25 %); Neuendorf 2017 (at least 50); Lacy and Riffe 1996 (95 % confidence of at least 85 % agreement, if 90 % in the sample).</span></p>
    <div class="nav"><button class="btn small ${done || noCodes ? '' : 'go '}" id="codeSample" data-focus="codeSample">${recoding ? 'Code the sample again' : 'Code the sample'}</button>${count}</div>`;
}

// The final test's sample is drawn already: only the way to it.
function codeSampleLine(ws) {
  const { done, size } = sampleProgress(ws.testProject);
  return `<div class="nav"><button class="btn small ${done < size ? 'go ' : ''}" id="codeSample" data-focus="codeSample">Code the sample</button><span class="small" id="sampleCount">${done} of ${size} opened for coding</span></div>`;
}

// Design round 60 (F8): while there is a reliability sample, the coding
// file holds the sample's answers only, unless the coder unticks it to
// send their share of a split (the partner adds it with Add).
function onlySampleBox(ws) {
  const sample = ws.testProject.coders.sample;
  if (!sample) return '';
  const on = ws.coderOnlySample ?? true;
  return `<label class="toggle small"><input type="checkbox" id="onlySample" data-focus="onlySample"${on ? ' checked' : ''}> Only the ${plural(sample.ids.length, 'answer')} of the sample</label>`;
}

// Round 18 walk: "fingerprints" was among the hardest words for new
// readers, and "800 answers" beside a sample of 108 left them unsure what
// is sent. Say what the file holds in the reader's own terms, and that a
// sample, once started, narrows it.
// Backlog 9.3 (route check word budget): one sentence; that a started
// sample narrows the file is said under Help.
// Round 19 walk, detail 5 (plan 2, C2): a count here ("2 answers you have
// looked at") sat beside the step list's "1 of 119" coded and the sample's
// "N of 108 opened for coding": three numbers in two units. The sentence names no
// number; the sample's count beside Code the sample is the one, in "opened for coding".
function fileHolds(ws, kept) {
  return ws.testProject.words`The coding file holds the id of each ${kept ? 'sample answer' : 'answer'} you have opened for coding (not its text), your codes and a check that your files match. Your codebook, judgements and memos go with it, and a memo can quote an answer.`;
}

function savePart(ws) {
  const sample = ws.testProject.coders.sample;
  const kept = sample && (ws.coderOnlySample ?? true) ? new Set(sample.ids) : null;
  const seen = lookedAt(ws.testProject).filter((id) => ws.indexById.has(id) && (!kept || kept.has(id))).length;
  // Backlog 5.6: a coder who only checked pattern names blind can send that.
  const checks = (ws.testProject.computerTools?.patterns ?? []).some((p) => p.sample?.length);
  return ws.testProject.words`<li class="coderPart"><h3>Code the sample alone, then export your coding file</h3>
    ${samplePart(ws)}
    <p class="small">${fileHolds(ws, kept)}</p>
    ${onlySampleBox(ws)}
    <p data-help="Coding file">Code in ${coding(ws)} without looking at your partner’s codes. When you are done, save your coding file and send it to your partner. It holds, for the answers you have opened for coding, the answer id, your codes and a check that you both have the same answer. Your codebook, your judgements and all your memos go with it, and a memo can quote an answer. Names show as placeholders, also the ones not checked yet; search terms go as you typed them. The answers themselves never go in it. Once you start the sample, it holds codes only for the sample’s answers.</p>
    <label class="cardField"><span>Your name or initials, so the two files can be told apart</span>
      <input class="field" id="coderName" data-focus="coderName" value="${esc(ws.testProject.coders.me)}" autocomplete="off" maxlength="40"></label>
    <div class="nav"><button class="btn small make" id="saveCoding" data-focus="saveCoding"${seen || checks ? '' : ' disabled'}>Export my coding file</button>
      <label class="btn small fileBtn">Import my own coding file
        <input type="file" id="ownCodingFile" data-focus="ownCodingFile" accept=".xlsx" class="srOnly"></label></div>
    <p data-help="Coding file">On a computer that does not keep your work, such as a shared lab PC, the coding file is the only thing you need to keep: import it here next time.</p></li>`;
}

const partnerName = (ws) => ws.testProject.coders.partner?.name || 'Your partner';
// Plan 2 B3: on my own once chosen, or while a recode is under way or compared.
const alone = (ws) => Boolean(ws.testProject.coders.alone || ws.testProject.coders.recode || ws.testProject.coders.partner?.self);
const self = (ws) => Boolean(ws.testProject.coders.partner?.self);
const partnerLower = (ws) => (self(ws) ? 'your first coding' : ws.testProject.coders.partner?.name || 'your partner');
const theirName = (ws) => (ws.testProject.coders.partner?.name ? `${ws.testProject.coders.partner.name}’s` : 'Your partner’s');
const fixed = (x) => (x === null ? '<span class="small">cannot be computed</span>' : x.toFixed(3));
const alphaText = (alpha) => (alpha === null ? '<span class="small">cannot be computed</span>' : alpha.toFixed(3));
const percent = (share) => (share === null ? '' : `${Math.round(share * 100)}%`);

// Design round 7, option B: agreement by coded segment, under the table by
// whole answer, only when either coder coded part of an answer.
function segmentTable(ws) {
  const r = segmentAgreementOf(ws.testProject, ws.answerLength);
  if (!r) return '';
  if (r.again) return `<h3 class="unitHead">By coded segment</h3><p class="small">Your partner’s coding file was imported before the app kept where each ${ws.testProject.codeNoun[0]} sits. Import your partner’s coding file again to compare coded segments.</p>`;
  const rule = ws.testProject.words`<label class="small overlapRule">Two segments with the same code match when they share at least
      <select class="field small" id="overlapRule" data-focus="overlapRule">${OVERLAPS.map((o) => `<option value="${o}"${o === r.overlap ? ' selected' : ''}>${Math.round(o * 100)}%</option>`).join('')}</select>
      of their text, counted from the outer edges of the two (MAXQDA’s rule; 90% is its default).</label>`;
  const rows = r.codes.map((c) => `<tr><th scope="row">${esc(c.code)}</th><td>${c.matched}</td><td>${c.onlyMine}</td><td>${c.onlyTheirs}</td><td>${percent(c.agreement)}</td><td>${alphaText(c.alpha)}</td></tr>`).join('');
  const o = r.overall;
  return `<h3 class="unitHead" id="segmentTitle">By coded segment</h3>${rule}
    <div class="satTable alphaTable"><table aria-labelledby="segmentTitle">
    <thead><tr><th scope="col">${ws.testProject.words('Code')}</th><th scope="col">Matched</th><th scope="col">Only you</th><th scope="col">Only ${esc(partnerLower(ws))}</th><th scope="col">Agreement</th><th scope="col">Alpha</th></tr></thead>
    <tbody data-own>${rows}</tbody>
    <tfoot><tr><th scope="row">${ws.testProject.words('All codes')}</th><td>${o.matched}</td><td>${o.onlyMine}</td><td>${o.onlyTheirs}</td><td>${percent(o.agreement)}</td><td>${alphaText(o.alpha)}</td></tr></tfoot></table>
    <p class="small">From the ${plural(r.answers, 'answer')} you both coded.</p>
    <p data-help="By coded segment">${ws.testProject.words('A code on a whole answer counts as a segment over the whole answer.')} Agreement: matched pairs out of all segments, a pair counted once. Alpha: Krippendorff’s alpha on the text (unitized alpha; ATLAS.ti calls it alpha binary), character by character, with text neither of you coded counted too; it needs no match rule.</p></div>`;
}

// F4, design round 43: off by default; one switch shows one table with the
// share of agreement, Cohen's kappa and Krippendorff's alpha.
// Design round 48: in quantitative content analysis, by variable first,
// the scores the method reports (Krippendorff 2019, ch. 12).
// Design round 54 (expert review Q1, Q6, Q7): lowest alpha first; a column
// for answers where only one coding has a value (a disagreement, counted in
// alpha); the rarest value in the sample beside the scores, marked when so
// few answers have it that alpha is unsure.
function rarestCell(v) {
  if (!v.rarest) return '<td></td>';
  const few = v.rarest.n < FEW_IN_SAMPLE;
  return `<td${few ? ' class="few"' : ''}>“${esc(v.rarest.value)}” ${v.rarest.n}${few ? ' <span class="small warn">too few: alpha not reliable</span>' : ''}</td>`;
}

function variableTable(ws) {
  const rows = lowestFirst(variableAgreementOf(ws.testProject));
  if (!rows.length) return '';
  const body = rows.map((v) => `<tr><th scope="row">${esc(v.name)}${v.ordinal ? ' <span class="small">(ordinal: weighted kappa, ordinal alpha)</span>' : v.yesNo ? ' <span class="small">(code outside the variables)</span>' : ''}</th><td>${v.oneEmpty}</td><td>${percent(v.agreement)}</td><td>${fixed(v.kappa)}</td><td>${alphaText(v.alpha)}</td>${rarestCell(v)}</tr>`).join('');
  return `<h3 class="unitHead" id="variableTitle">By variable, lowest alpha first</h3><div class="satTable alphaTable"><table aria-labelledby="variableTitle">
    <thead><tr><th scope="col">Variable</th><th scope="col">One coding has no value</th><th scope="col">Same value</th><th scope="col">Cohen’s kappa</th><th scope="col">Krippendorff’s alpha</th><th scope="col">Rarest value in the sample</th></tr></thead>
    <tbody data-own>${body}</tbody></table>
    <p data-help="By variable">Each answer has one value of each variable, or no value. A code outside the variables is present or absent on each answer. No value counts as a value of its own, so an answer where one coding has a value and the other none is a disagreement: does the variable apply at all? Report the lowest alpha, not a mean over the variables (Krippendorff 2019). A value few answers in the sample have leaves alpha unreliable: add answers to the sample, or merge the value with another. For a variable whose values are in order (ordinal), a near miss counts as less wrong than a far one: kappa is weighted with quadratic weights (Cohen 1968) and alpha uses the ordinal metric (Krippendorff 2019, ch. 12) on the answers where both codings have a value.</p></div>`;
}

// Design round 50 (round 15: kappa not found): the scores are always
// shown on this step, with no switch, and their table is drawn before the
// partner's file is in, so the person sees where they will land. The step
// is only in routes whose sources report these scores.
const SCORES_HELP = `<span data-help="Agreement scores">Measured on the two codings before you settled anything. Kappa and alpha correct for the agreement expected by chance: 1 is full agreement, 0 is chance; the scale shows where each lands. <span class="small">Cohen 1960; Krippendorff 2004 (0.667 tentative, 0.800 reliable); Landis and Koch 1977 (bands they called arbitrary); kappa pooled over codes, De Vries et al. 2008.</span></span>`;

const SCORE_HEADS = '<th scope="col">Agreement</th><th scope="col">Cohen’s kappa</th><th scope="col">Krippendorff’s alpha</th>';

// Before the import: the codebook's codes as rows, every score a dash.
function scoresToCome(ws) {
  const dash = '<td><span aria-hidden="true">–</span><span class="srOnly">not yet</span></td>';
  const row = (name, foot = false) => `<tr><th scope="row">${foot ? `<b>${ws.testProject.words('All codes')}</b>` : esc(name)}</th>${dash.repeat(3)}</tr>`;
  const codes = ws.testProject.codes.names();
  return `<h3 class="unitHead" id="answerTitle">Agreement scores</h3>${SCORES_HELP}<div class="satTable alphaTable"><table aria-labelledby="answerTitle">
    <thead><tr><th scope="col">${ws.testProject.words('Code')}</th>${SCORE_HEADS}</tr></thead>
    <tbody data-own>${codes.map((c) => row(c)).join('')}</tbody>${usesVariables(ws.testProject.method) ? '' : `<tfoot>${row('', true)}</tfoot>`}</table></div>`;
}

// Design round 56 (method review F5): in coding reliability thematic
// analysis the loop ends on "the coders agree", so the level that counts as
// agreeing is set, and logged, before the scores show (Krippendorff 2019).
// Optional; drawn as a mark on the alpha scale.
const BAR_KINDS = new Set(['ta/reliability']);
const hasBar = (ws) => BAR_KINDS.has(`${ws.testProject.method?.id}/${ws.testProject.method?.kind}`);
const when = (at) => new Date(at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

function barLine(ws) {
  if (!hasBar(ws)) return '';
  const bar = ws.testProject.coders.bar;
  return `<div class="sampleLine barLine">
      <label class="small" for="barAlpha">Smallest acceptable alpha</label>
      <input class="field sampleSize" type="number" min="0.5" max="1" step="0.01" id="barAlpha" data-focus="barAlpha" value="${(bar?.alpha ?? DEFAULT_BAR).toFixed(2)}">
      ${bar ? `<span class="small">Set ${esc(when(bar.at))}, before the scores. It goes in your methods section draft.</span>` : '<button class="btn small" id="setBar" data-focus="setBar">Set before the scores</button><span class="small">Optional. Krippendorff (2019): decide it before the test.</span>'}</div>
    ${bar ? alphaScaleSvg(null, bar.alpha, null, { noun: ws.testProject.codeNoun }) : ''}`;
}

function barResult(ws, alpha, variable = null) {
  const bar = ws.testProject.coders.bar;
  if (!hasBar(ws) || !bar || alpha === null || alpha === undefined) return '';
  const first = bar.at <= ws.testProject.coders.partner.at;
  return `<p class="small">Your smallest acceptable alpha, ${bar.alpha.toFixed(2)}, was set ${first ? 'before' : 'after'} the scores were seen. Alpha for ${variable ? `the lowest variable, “${esc(variable)}”,` : `all ${ws.testProject.codeNoun[1]}`} is ${alpha.toFixed(3)}: ${alpha >= bar.alpha ? 'at or above it' : 'below it'}.</p>`;
}

// Plan 8, part 2 (O'Connor and Joffe 2020): a good figure over all codes can
// hide codes that were not applied alike, so they are named beside it.
function lowCodesLine(ws, rows) {
  const low = lowCodes(rows);
  if (!low.length) return '';
  const named = low.slice(0, 3).map((c) => `“${esc(c.code)}”`).join(', ');
  return `<p class="small few">${low.length} of ${plural(rows.filter(({ alpha }) => alpha !== null).length, ...ws.testProject.codeNoun)} ${low.length === 1 ? 'is' : 'are'} under ${TENTATIVE}: ${named}${low.length > 3 ? ' and more' : ''}. Revise, merge or remove ${low.length === 1 ? 'it' : 'them'}, then test on new answers and code again the answers the change affects.</p>`;
}

// Coding reliability settles its themes before the test (Boyatzis 1998).
function themeScores(ws) {
  const rows = alphaRowsSvg(themeAgreementOf(ws.testProject).map((t) => ({ name: t.code, alpha: t.alpha })), ['theme', 'themes']);
  if (!rows) return '';
  return `<h3 class="unitHead">By theme</h3><p data-help="By theme">An answer has a theme when it has any of the theme’s codes, so two coders can agree on the theme and still differ on the code. A theme on fewer than 5 answers has no score.</p>${rows}`;
}

function alphaBlock(ws) {
  const head = `<h3 class="unitHead" tabindex="-1" data-focus="scores">Agreement scores</h3>${SCORES_HELP}`;
  const a = agreementOf(ws.testProject);
  const codes = lowestFirst(a.codes);
  const rows = codes.map((c) => `<tr><th scope="row">${esc(c.code)}</th><td>${c.both}</td><td>${c.onlyMine}</td><td>${c.onlyTheirs}</td><td>${percent(c.agreement)}</td><td>${fixed(c.kappa)}</td><td>${alphaText(c.alpha)}</td></tr>`).join('');
  const sampled = ws.testProject.coders.sample ? ` in the ${ws.isFinalTest ? 'final test’s' : 'reliability'} sample` : '';
  const lowest = lowestFirst(variableAgreementOf(ws.testProject))[0];
  // Design round 54 (Q6): with variables, the scale and the bar judge the
  // lowest variable's alpha, not one over all codes.
  const judged = lowest ? lowest.alpha : a.overall;
  const foot = lowest ? '' : `<tfoot><tr><th scope="row">${ws.testProject.words('All codes')}</th><td></td><td></td><td></td><td>${percent(a.agreement)}</td><td>${fixed(a.kappa)}</td><td>${alphaText(a.overall)}</td></tr></tfoot>`;
  // With variables the scores to report are above; the codes one by one can be
  // over a hundred rows, before the answers to settle.
  const byAnswer = `<h3 class="unitHead" id="answerTitle">By whole answer</h3><div class="satTable alphaTable"><table aria-labelledby="answerTitle">
    <thead><tr><th scope="col">${ws.testProject.words('Code')}</th><th scope="col">Both applied it</th><th scope="col">${self(ws) ? 'Only the second time' : 'Only you'}</th><th scope="col">Only ${esc(partnerLower(ws))}</th><th scope="col">Agreement</th><th scope="col">Cohen’s kappa</th><th scope="col">Krippendorff’s alpha</th></tr></thead>
    <tbody data-own>${rows}</tbody>${foot}</table>
    <p class="small">From the ${plural(a.answers, 'answer')}${sampled} ${self(ws) ? 'you coded both times' : 'you both coded'}.</p>
    <p data-help="By answer">${ws.testProject.words('An answer has a code when the whole answer or any part of it has it. All codes counts every answer and code once. A score cannot be computed for a code')} neither coding used on these answers, or one both applied to every answer.</p></div>`;
  return `${head}${themeScores(ws)}${ws.isFinalTest ? '' : alphaScaleSvg(judged, ws.testProject.coders.bar?.alpha, lowest?.name, { noun: ws.testProject.codeNoun })}${lowest ? '' : lowCodesLine(ws, a.codes) + alphaRowsSvg(codes.map((c) => ({ name: c.code, alpha: c.alpha })), ws.testProject.codeNoun)}${barResult(ws, judged, lowest?.name)}${variableTable(ws)}${lowest ? `<details class="scoresMore"><summary class="btn small show" data-focus="byCode">Agreement for each code</summary>${byAnswer}</details>` : byAnswer}
    ${segmentTable(ws)}`;
}

// where(code): where this coder put the code ("sentence 2", "whole
// answer"), or '' when not known (design round 7).
function chips(ws, codes, shared, cardOf, where = () => '', mark = null) {
  // Backlog 3.2: an answer set aside as not relevant says so, with the reason.
  const relevance = relevanceWords(mark);
  if (!codes.length) return `<p class="small">${relevance ? esc(relevance) : ws.testProject.words('No code')}</p>`;
  return `<ul class="walkCodes">${codes.map((code) => {
    const both = shared.some((c) => c === code);
    const definition = cardOf(code)?.definition;
    const place = where(code);
    return `<li><span class="codeChip${both ? ' both' : ''}">${esc(code)}</span>${both || place ? ` <span class="small">${[both ? 'you both applied it' : '', place ? `here: ${place}` : ''].filter(Boolean).join('; ')}</span>` : ''}${definition ? `<span class="small def" data-own>${esc(definition)}</span>` : ''}</li>`;
  }).join('')}</ul>`;
}

const DONE_WORDS = { mine: 'kept your codes', theirs: 'took their codes', new: 'applied a new code', stands: 'the disagreement stands' };

function walker(ws, rows) {
  const at = Math.min(ws.coderAt ?? 0, rows.length - 1);
  const row = rows[at];
  const i = ws.indexById.get(row.id);
  const answer = i === undefined ? null : ws.answer(i);
  const decided = ws.testProject.coders.decisions[row.id];
  const settled = rows.filter((r) => ws.testProject.coders.decisions[r.id]).length;
  const partnerCards = ws.testProject.coders.partner.cards;
  const theirCard = (code) => partnerCards[Object.keys(partnerCards).find((k) => k.toLocaleLowerCase() === code.toLocaleLowerCase())];
  const places = answer ? partsOfAnswer(ws.testProject, row.id, answer.text.length) : null;
  const whereIn = (segments) => (code) => placeWords(answer, segments.filter((s) => s.code.toLocaleLowerCase() === code.toLocaleLowerCase()));
  const anyParts = places && [...places.mine, ...places.theirs].some((s) => s.from > 0 || s.to < answer.text.length);
  const newField = ws.coderNew ? `<div class="walkNew"><label class="small label" for="settleCode">${ws.testProject.words('The new code')}</label>
      <input class="field" id="settleCode" data-focus="settleCode" ${keepTyped(row.id)} autocomplete="off" value="${esc(ws.coderNewDraft ?? '')}">
      <button class="btn small make" id="settleNewGo" ${usesTyped('settleReason', 'settleCode')} data-focus="settleNewGo">${ws.testProject.words('Use this code')}</button><p class="formError" id="settleError" role="alert"></p></div>` : '';
  return ws.testProject.words`<div class="coderWalk">
    <p class="walkTop"><b>Answer ${at + 1} of ${rows.length} coded differently</b> · ${settled} settled${decided ? ` · <span class="done">This one: ${esc(decided.choice === 'new' ? `${DONE_WORDS.new} “${decided.codes.at(-1)}”` : DONE_WORDS[decided.choice])}</span>` : ''}</p>
    <label class="cardField"><span>Why (optional, goes in the audit trail)</span>
      <input class="field" id="settleReason" data-focus="settleReason" ${keepTyped(row.id)} value="${esc(ws.coderReason ?? '')}" autocomplete="off"></label>
    <div class="nav walkActs">
      <button class="btn small decide" id="settleMine" ${usesTyped('settleReason', 'settleCode')} data-focus="settleMine"><kbd>1</kbd> ${self(ws) ? 'Keep the second coding' : 'Keep mine'}</button>
      <button class="btn small decide" id="settleTheirs" ${usesTyped('settleReason', 'settleCode')} data-focus="settleTheirs"><kbd>2</kbd> ${self(ws) ? 'Take the first coding' : 'Take theirs'}</button>
      <button class="btn small show${ws.coderNew ? ' on' : ''}" id="settleNew" data-focus="settleNew" aria-expanded="${Boolean(ws.coderNew)}"><kbd>3</kbd> A new code</button>
      <button class="btn small decide" id="settleStands" ${usesTyped('settleReason', 'settleCode')} data-focus="settleStands"><kbd>4</kbd> Disagreement stands</button>
      <span class="walkMove"><button class="btn small back" id="walkPrev" data-focus="walkPrev"${at === 0 ? ' disabled' : ''}>Previous <kbd>K</kbd></button>
      <button class="btn small go" id="walkNext" data-focus="walkNext"${at === rows.length - 1 ? ' disabled' : ''}>Next <kbd>J</kbd></button></span>
    </div>
    ${newField}
    <div class="walkAnswer"><p class="small">${answer ? `${esc(ws.studentName(i))}${answer.question ? ` · ${esc(ws.corpus.questionName(answer.question))}` : ''}` : esc(row.id)}</p>
      ${anyParts ? `<p class="small walkKey"><mark class="coded">Your coded segments</mark> · <span class="theirs">${esc(ws.testProject.coders.partner?.name ? `${ws.testProject.coders.partner.name}’s` : 'your partner’s')} coded segments</span></p>` : ''}
      <p class="t" data-own>${answer ? (places ? twoCodingsHtml(ws, answer, places) : markedHtml(ws, answer)) : 'This answer is not in the file you have open.'}</p></div>
    ${decided ? `<p class="walkNow"><b>Now in your project:</b> ${decided.codes.length ? decided.codes.map((c) => `<span class="codeChip both">${esc(c)}</span>`).join(' ') : ws.testProject.words('no code')}</p>` : ''}
    <div class="walkCols">
      <div><h4>${self(ws) ? 'Your second coding' : 'You, as first coded'}</h4>${chips(ws, [...row.shared, ...row.onlyMine], row.shared, (c) => ws.testProject.codeCards.of(c), places ? whereIn(places.mine) : undefined, row.relevance?.mine)}</div>
      <div><h4>${self(ws) ? esc(partnerName(ws)) : `${esc(partnerName(ws))}, as first coded`}</h4>${chips(ws, [...row.shared, ...row.onlyTheirs], row.shared, theirCard, places ? whereIn(places.theirs) : undefined, row.relevance?.theirs)}</div>
    </div>
    ${settled === rows.length ? `<p class="notice" role="status">${rows.length === 1 ? 'The answer you coded differently is' : `All ${plural(rows.length, 'answer')} you coded differently are`} settled, and each decision is in the audit trail. You can still change one here.</p>` : ''}
  </div>`;
}

// Design round 43: recode the sample yourself (intracoder agreement,
// Mayring 2014). Offered once the sample is coded; while recoding, the
// part says how far, and compares or puts the first coding back.
function recodeLine(ws) {
  const progress = sampleProgress(ws.testProject);
  if (ws.testProject.coders.recode) {
    return `<p>You are coding the sample again: ${progress.done} of ${progress.size} opened for coding. Your first coding is kept.</p>
      <div class="nav"><button class="btn small go" id="compareFirst" data-focus="compareFirst"${progress.done ? '' : ' disabled'}>Compare with my first coding</button>
      <button class="btn small" id="undoRecode" data-focus="undoRecode">Restore my first coding</button></div>`;
  }
  if (!progress || !progress.done || alone(ws)) return '';
  const replaces = ws.testProject.coders.partner ? ` It replaces the comparison shown here; its scores stay in the audit trail.` : '';
  return `<div class="nav"><span class="small">Or, after a few days:</span> <button class="btn small" id="recodeSample" data-focus="recodeSample">Recode the sample yourself</button></div>
    <p data-help="Recode the sample yourself">Intracoder agreement (Mayring 2014): code the sample again without seeing your first ${ws.testProject.codeNoun[1]}, then compare the two codings as you would with a partner. Your first coding is kept, and you can restore it.${replaces}</p>`;
}

// Plan 2 B3 (method experts, 12 Dec): a student who codes alone checks
// their own coding: code the sample, code it again after some days without
// seeing the first codes, and compare (intracoder agreement, Mayring 2014;
// Schreier 2012). Where agreement between coders is what the method reports,
// recoding shows stability only (Krippendorff 2019).
const STABILITY_ONLY = new Set(['ta/reliability', 'quant/krippendorff', 'quant/emergent']);

function aloneSamplePart(ws) {
  return `<li class="coderPart"><h3>Code the sample</h3>${samplePart(ws)}</li>`;
}

function againPart(ws) {
  const progress = sampleProgress(ws.testProject);
  const first = ws.testProject.coders.recode?.at;
  const kind = `${ws.testProject.method?.id}/${ws.testProject.method?.kind}`;
  const stability = STABILITY_ONLY.has(kind) ? '<p class="small">Recoding yourself shows stability, not agreement between coders (Krippendorff 2019).</p>' : '';
  if (ws.testProject.coders.recode) return `<li class="coderPart"><h3>Recode the sample yourself, after a few days</h3>
    <p class="small">Recoding begun ${esc(when(first))}.</p>${stability}${recodeLine(ws)}</li>`;
  const ready = progress && progress.done >= progress.size;
  if (ws.isFinalTest && self(ws)) return `<li class="coderPart"><h3>Recode the sample yourself, after a few days</h3>${stability}<p class="small">Done. The two codings are compared below.</p></li>`;
  return `<li class="coderPart"><h3>Recode the sample yourself, after a few days</h3>${stability}
    <div class="nav"><button class="btn small" id="recodeSample" data-focus="recodeSample"${ready ? '' : ' disabled'}>Recode the sample yourself</button></div>
    <p data-help="Recode the sample yourself">Intracoder agreement (Mayring 2014): code the sample again without seeing your first ${ws.testProject.codeNoun[1]}, then compare the two codings. Leave some days between the two (Schreier 2012), so you code from the codebook, not from memory. Your first coding is kept, and you can restore it.</p></li>`;
}

function whoHtml(ws) {
  const on = alone(ws);
  const locked = Boolean(ws.testProject.coders.recode || ws.testProject.coders.partner);
  return `<div class="seg coderWho" role="group" data-arrows aria-label="Who codes the sample"><button class="${on ? '' : 'on'}" id="codingPartner" data-focus="codingPartner" aria-pressed="${!on}"${locked && on ? ' disabled' : ''}>With a second coder</button><button class="${on ? 'on' : ''}" id="codingAlone" data-focus="codingAlone" aria-pressed="${on}"${locked && !on ? ' disabled' : ''}>On my own</button></div>`;
}

// Design round 60: whether the two codings are scored is the kind's rule
// (kindRules.js agreementRule): shown, one press away, or left out with
// the method's reason. The differences are laid side by side in every kind.
function scoresBefore(ws) {
  const rule = agreementRule(ws.testProject.method);
  if (rule.use === AGREEMENT.OFF) return `<p class="small noScores">${esc(rule.why)}</p>`;
  // The pilot test's chart already shows what the scores will look like.
  return ws.isFinalTest ? '' : `${barLine(ws)}${scoresToCome(ws)}`;
}

function scoresAfter(ws) {
  const rule = agreementRule(ws.testProject.method);
  if (rule.use === AGREEMENT.OFF) return `<p class="small noScores">No agreement scores in this method. ${esc(rule.why)}</p>`;
  if (rule.use === AGREEMENT.OFFERED) return `<details class="scoresMore"${ws.scoresOpen ? ' open' : ''}><summary class="btn small show" data-focus="scoresMore">Agreement scores</summary>${rule.why ? `<p class="small">${esc(rule.why)}</p>` : ''}${alphaBlock(ws)}</details>`;
  return alphaBlock(ws);
}

// Design round 60: a team that split the answers puts the shares together.
function addLine(ws) {
  const ids = onlyTheirs(ws.testProject);
  if (!ids.length) return '';
  return ws.testProject.words`<div class="nav addTheirs"><button class="btn small make" id="addTheirs" data-focus="addTheirs">Add ${esc(theirName(ws).replace(/^Your partner’s$/, 'your partner’s'))} codes on the ${plural(ids.length, 'answer')} only they coded</button></div>
    <p data-help="Add their codes">When the two of you split the answers, each codes a share and sends a coding file with “Only the sample” unticked. Adding puts their codes on the answers only they coded; answers you both coded stay as you settled them. The audit trail and the methods section draft say whose codes were added.</p>`;
}

function comparePart(ws) {
  const partner = ws.testProject.coders.partner;
  const bringIn = (label) => `<label class="btn small ${partner ? '' : 'make '}fileBtn">${label}
      <input type="file" id="partnerFile" data-focus="partnerFile" accept=".xlsx" class="srOnly"></label>`;
  if (!partner || ws.testProject.coders.recode) {
    return `<li class="coderPart"><h3>Compare your coding</h3>
      <p class="small">Do this when you have both finished.</p>
      <p data-help="Compare your coding">Import your partner’s coding file when you have both finished. Until then their ${ws.testProject.codeNoun[1]} stay out of this browser, so your judgements stay independent.</p>
      ${ws.testProject.coders.recode ? '' : `<div class="nav">${bringIn('Import my partner’s coding file')}</div>`}
      ${ws.testProject.coders.recode ? '' : scoresBefore(ws)}
      ${recodeLine(ws)}</li>`;
  }
  const rows = ws.shownDisagreements();
  const both = Object.keys(partner.mine).filter((id) => id in partner.coding).length;
  const onlyWhere = rows.filter((r) => !r.onlyMine.length && !r.onlyTheirs.length).length;
  const summary = self(ws) ? `${esc(partnerName(ws))} and your second coding: you coded ${plural(both, 'answer')} both times, and ${rows.length ? `coded ${plural(rows.length, 'answer')} differently` : 'agree on every one'}.` : `${theirName(ws)} coding file “${esc(partner.fileName)}”: you both coded ${plural(both, 'answer')}, and ${rows.length ? `coded ${plural(rows.length, 'answer')} differently${onlyWhere ? ` (in ${onlyWhere} of them you applied the same ${ws.testProject.codeNoun[1]} to different words)` : ''}` : 'agree on every one'}.`;
  const models = otherModel(ws.testProject);
  const modelNote = models ? `<p class="small">Your similar answers and computer suggestions came from another embedding model than your partner’s: yours ${esc(models.mine)}, theirs ${esc(models.theirs)}. The ${ws.testProject.codeNoun[1]} compare as usual; say so in your methods section if either of you used the suggestions.</p>` : '';
  return `<li class="coderPart"><h3>Compare your coding</h3>
    <p>${summary}</p>${ws.isFinalTest && self(ws) ? '<p class="small">This shows that you coded the same way over time, not that another coder would agree (Krippendorff 2019). Your first coding stays the one your results are counted from, unless you settle a difference below.</p>' : ''}
    ${hasPartsKept(partner) ? '' : `<p class="notice">This file was imported before the app kept where each ${ws.testProject.codeNoun[0]} sits, so ${ws.testProject.codeNoun[1]} on different words of the same answer are not compared. Import your partner’s coding file again to compare coded segments.</p>`}
    ${modelNote}
    ${scoresAfter(ws)}
    ${rows.length ? walker(ws, rows) : ''}
    ${addLine(ws)}
    <div class="nav">${bringIn(self(ws) ? 'Import my partner’s coding file' : 'Import a newer file from your partner')}</div>
    ${recodeLine(ws)}</li>`;
}

// Round 18 and 19 walks (fresh eyes, quantitative): no alpha and no target
// in sight while choosing the sample; the reader looked for "good enough"
// there. Until the partner's file comes, the empty scale sits at the top,
// beside how the files travel: where alpha will land and what counts
// (Krippendorff 2004). With a set bar, the bar's own scale shows it; after
// the import, the scores' scale does.
function targetScale(ws) {
  const { partner, recode, bar } = ws.testProject.coders;
  if ((partner && !recode) || agreementRule(ws.testProject.method).use === AGREEMENT.OFF) return '';
  if (hasBar(ws) && bar) return '';
  return alphaScaleSvg(null, null, null, { named: true, W: 380, noun: ws.testProject.codeNoun });
}

// Plan 4, week 3 (design walk Q2, quant teacher): codes added to the
// codebook after the test are named on the test's own step, so the step
// says what its scores no longer cover (Krippendorff 2019).
function notCoveredHtml(ws) {
  const c = bookChangesSinceTest(ws.testProject);
  if (!c?.added) return '';
  const all = ws.testProject.codeNames().length;
  const named = c.addedNames.slice(0, 3).map((n) => `“${esc(n)}”`).join(', ');
  return `<p class="small changedBook" role="status">The test covers ${all - c.added} of ${plural(all, ...ws.testProject.codeNoun)}: ${named}${c.added > 3 ? ' and more' : ''} came after it.</p>`;
}

const LATER = '<li class="coderPart coderLater"><h3>Compare your coding</h3></li>';

const partnerImport = `<li class="coderPart"><h3>Share the codebook and the sample</h3>
  <p class="small">When the sample is drawn. If you are the second coder, import the codebook file here.</p><div class="nav">${BRING_IN}</div></li>`;

// Plan 7: the final test. The coder who drew the sample has coded its
// answers already; a partner, whose sample came in the codebook file, codes
// them now.
function finalParts(ws) {
  const { sample, partner, recode } = ws.testProject.coders;
  if (sample?.received) return `${savePart(ws)}${comparePart(ws)}`;
  if (!sample) return `${drawPart(ws)}${alone(ws) ? '' : partnerImport}${LATER}`;
  const compare = partner || !alone(ws) ? comparePart(ws) : recode ? '' : LATER;
  return `${drawPart(ws)}${alone(ws) ? againPart(ws) : sharePart(ws)}${compare}${partner ? againstNewAnswers : ''}`;
}

export function renderCodersTab(body, ws) {
  const step = ['intercoder', 'finalReliability'].includes(ws.routeNav.step?.tool) ? ws.routeNav.step.label : 'Coding consistency';
  const parts = ws.isFinalTest ? finalParts(ws) : alone(ws) ? `${aloneSamplePart(ws)}${againPart(ws)}${ws.testProject.coders.partner?.self ? comparePart(ws) : ws.testProject.coders.recode ? '' : LATER}` : `${sharePart(ws)}${savePart(ws)}${comparePart(ws)}`;
  body.innerHTML = `${bookReportHtml(ws)}${reportHtml(ws)}<div class="cmpTop"><div><h2 class="toolHead">${esc(step)}</h2>
    ${notCoveredHtml(ws)}${whoHtml(ws)}
    ${ws.isFinalTest ? bothTestsHtml(ws) : `<div class="coderTop">${alone(ws) ? '' : ws.testProject.words(dataFlowSvg())}${targetScale(ws)}</div>`}</div></div>
    <ol class="coderParts">${parts}</ol>`;
  $('#codingPartner', body)?.addEventListener('click', () => ws.setCodingAlone(false));
  $('#codingAlone', body)?.addEventListener('click', () => ws.setCodingAlone(true));
  wireCompare(body, ws);
  $('#codersClose', body)?.addEventListener('click', () => ws.closeCodersReport());
  wireShare(body, ws);
  wireBringIn(body, ws);
  const name = $('#coderName', body);
  if (name) {
    name.onchange = () => ws.setCoderName(name.value);
    name.onkeydown = (event) => { if (event.key === 'Enter') { event.preventDefault(); name.blur(); } };
    $('#saveCoding', body).onclick = () => { ws.setCoderName(name.value); ws.saveCodingFile(); };
  }
  wireFinalTest(body, ws);
  const size = $('#sampleSize', body);
  if (size) size.onchange = () => ws.setSampleSize(size.value);
  if (size) size.onkeydown = (event) => { if (event.key === 'Enter') { event.preventDefault(); size.blur(); } };
  $('#codeSample', body)?.addEventListener('click', () => {
    if (size && (!ws.testProject.coders.sample || Number(size.value) !== ws.testProject.coders.sample.ids.length)) { if (ws.setSampleSize(size.value)) return; }
    ws.codeTheSample();
  });
  const bar = $('#barAlpha', body);
  $('#setBar', body)?.addEventListener('click', () => ws.setBarAlpha(bar.value));
  if (bar && ws.testProject.coders.bar) bar.onchange = () => ws.setBarAlpha(bar.value);
  $('#recodeSample', body)?.addEventListener('click', () => ws.recodeTheSample());
  $('#compareFirst', body)?.addEventListener('click', () => ws.compareWithFirst());
  $('#undoRecode', body)?.addEventListener('click', () => ws.putFirstCodingBack());
  const own = $('#ownCodingFile', body);
  if (own) own.onchange = async () => {
    const [file] = own.files;
    if (file) ws.bringBackOwnCoding(file.name, await file.arrayBuffer());
  };
}

// J and K move between disagreements; 1, 2 and 3 pick mine, theirs or a
// new code (the keyboard-first user in the walk).
const KEYS = { j: 'walkNext', k: 'walkPrev', 1: 'settleMine', 2: 'settleTheirs', 3: 'settleNew', 4: 'settleStands' };

function wireCompare(body, ws) {
  const partnerFile = $('#partnerFile', body);
  if (partnerFile) partnerFile.onchange = async () => {
    const [file] = partnerFile.files;
    if (file) ws.bringInPartnerFile(file.name, await file.arrayBuffer());
  };
  $('#addTheirs', body)?.addEventListener('click', () => ws.addTheirCodes());
  const more = $('.scoresMore', body);
  if (more) more.ontoggle = () => { ws.scoresOpen = more.open; };
  const only = $('#onlySample', body);
  if (only) only.onchange = () => { ws.coderOnlySample = only.checked; ws.focusNext('onlySample'); ws.render(); };
  const rule = $('#overlapRule', body);
  if (rule) rule.onchange = () => ws.setOverlapShown(Number(rule.value));
  if (!$('.coderWalk', body)) { document.onkeydown = null; return; }
  const reason = $('#settleReason', body);
  reason.oninput = () => { ws.coderReason = reason.value; };
  const actions = {
    settleMine: () => ws.settleShown('mine'),
    settleTheirs: () => ws.settleShown('theirs'),
    settleNew: () => ws.openNewCode(),
    settleStands: () => ws.settleShown('stands'),
    walkNext: () => ws.moveDisagreement(1),
    walkPrev: () => ws.moveDisagreement(-1),
  };
  for (const [id, act] of Object.entries(actions)) $(`#${id}`, body).onclick = act;
  const code = $('#settleCode', body);
  attachCodeSuggest(code, () => ws.testProject.codeNames());
  if (code) {
    code.oninput = () => { ws.coderNewDraft = code.value; $('#settleError', body).textContent = ''; };
    const go = () => { const error = ws.settleShown('new', code.value); if (error) $('#settleError', body).textContent = error; };
    code.onkeydown = (event) => { if (event.key === 'Enter') { event.preventDefault(); go(); } if (event.key === 'Escape') ws.openNewCode(); };
    $('#settleNewGo', body).onclick = go;
  }
  document.onkeydown = (event) => {
    if (event.target.closest('input, select, textarea') || event.metaKey || event.ctrlKey || event.altKey) return;
    const id = KEYS[event.key.toLowerCase()];
    const button = id && $(`#${id}`, body);
    if (!button || button.disabled) return;
    event.preventDefault();
    button.focus({ preventScroll: true });
    actions[id]();
  };
}
