// Plan 7, part 1: what the Final reliability step has that the pilot test's
// step (codersTab.js) has not: a sample drawn from the main coding, both
// tests' agreement on one scale, and a new test on other answers.
// Design round "Agreement on the final coding" (23 Dec 2026): a step of its
// own was the first choice of 11 of 18 simulated users and two of three
// experts, against a part of the pilot step, the end of the coding step and a
// line in the report.
import { $, esc } from '../dom.js';
import { plural } from '../plural.js';
import { agreementOf, lowestFirst, variableAgreementOf } from '../../core/coders.js';
import { atFinalTest, finalSampleSize } from '../../core/finalTest.js';
import { rareVariables, TOO_FEW } from '../../core/reliabilityDraft.js';
import { reliabilitySampleSize } from '../../core/hypotheses.js';
import { sampleStripSvg, alphaTwiceSvg } from './helpDrawings.js';

const number = (n) => n.toLocaleString('en-GB');

const SAMPLE_HELP = `<p data-help="The final test’s sample">The sample is drawn at random from the answers coded in the main coding, so it holds early and late ones. Answers of the pilot test, and of the first sample the codebook was drafted on, are left out: the codebook was fitted to them. <span class="small">Lombard, Snyder-Duch and Bracken 2002: at least 50 answers or 10 % of all, and the levels of this test are the ones to report. Lacy and Riffe 1996: the least for a file of this size.</span></p>`;

const uncoded = (ws) => ws.answers.filter(({ id }) => !ws.project.codes.codesOf(id).length).length;

function uncodedLine(ws) {
  const left = uncoded(ws);
  return left ? `<p class="small few">${plural(left, 'answer')} ${left === 1 ? 'is' : 'are'} not coded yet and cannot be drawn. Code them first, so that the test covers the whole coding.</p>` : '';
}

const noneFromPilot = (ws) => (ws.project.coders.sample ? ' None from the pilot test.' : '');

function drawnLine(ws, sample) {
  return `<p>${plural(sample.ids.length, 'answer')} drawn at random from the ${number(sample.of ?? sample.ids.length)} coded in the main coding.${noneFromPilot(ws)}</p>`;
}

export function drawPart(ws) {
  const { sample } = ws.project.finalCoders;
  if (sample) return `<li class="coderPart"><h3>Draw the sample</h3>${drawnLine(ws, sample)}${SAMPLE_HELP}</li>`;
  const pool = ws.finalPool().length;
  if (!pool) return `<li class="coderPart"><h3>Draw the sample</h3><p class="small">No answers from the main coding to draw from yet.</p>${SAMPLE_HELP}</li>`;
  const size = finalSampleSize(pool, ws.answers.length);
  return `<li class="coderPart"><h3>Draw the sample</h3>${uncodedLine(ws)}
    <div class="sampleLine"><label class="small" for="finalSize">Sample</label>
      <input class="field sampleSize" type="number" min="1" max="${pool}" id="finalSize" data-focus="finalSize" value="${size}">
      <span class="small">of the ${number(pool)} answers coded in the main coding.${noneFromPilot(ws)}</span></div>
    ${sampleStripSvg(size, ws.answers.length, reliabilitySampleSize(ws.answers.length))}${SAMPLE_HELP}
    <div class="nav"><button class="btn small${uncoded(ws) ? '' : ' go'}" id="drawSample" data-focus="drawSample">Draw the sample</button></div></li>`;
}

export const againstNewAnswers = `<li class="coderPart"><h3>Test again</h3>
  <p class="small">After a change in the codebook, or if agreement is too low. These results are kept and reported too.</p>
  <div class="nav"><button class="btn small" id="testFinalAgain" data-focus="testFinalAgain">Test again on other answers</button></div></li>`;

const byWhom = (project) => (project.coders.partner.self ? 'coded twice by you' : 'two coders');
const legendOf = (project) => {
  const agreement = agreementOf(project);
  return agreement ? `${plural(agreement.answers, 'answer')}, ${byWhom(project)}` : '';
};

// Agreement in both tests, a variable a row, lowest in the final test first:
// what fell since the pilot test is seen as a dot to the left (Cleveland and
// McGill 1984: position on a common scale). '' before any comparison.
export function bothTestsHtml(ws) {
  const final = atFinalTest(ws.project);
  const alphas = (project) => new Map(variableAgreementOf(project).map((v) => [v.name, v.alpha]));
  const pilotAlphas = alphas(ws.project);
  // Round 26: a dot in the reliable zone over a note calling it not reliable
  // contradicted itself, so such a variable says "too few" and has no dot.
  const rare = { pilot: rareVariables(ws.project), final: rareVariables(final) };
  const rows = lowestFirst(variableAgreementOf(final.coders.partner ? final : ws.project))
    .map(({ name }) => ({ name, pilot: pilotAlphas.get(name) ?? null, final: alphas(final).get(name) ?? null, fewInPilot: rare.pilot.includes(name), fewInFinal: rare.final.includes(name) }));
  if (!rows.length) return '';
  const { partner: before } = ws.project.coders;
  const { partner: after } = final.coders;
  // A coder against themselves and two coders are not the same measure.
  const joined = Boolean(before && after) && Boolean(before.self) === Boolean(after.self);
  return `<section class="bothTests"><h3 class="unitHead">Krippendorff’s alpha${before && after ? ', pilot test and final test' : before ? ' in the pilot test' : ''}</h3>
    ${alphaTwiceSvg(rows, { joined, pilot: before ? legendOf(ws.project) : '', final: after ? legendOf(final) : '' })}
    ${after ? `<p class="small">Report the final test’s levels; the pilot test’s go beside them (Lombard, Snyder-Duch and Bracken 2002).</p>` : ''}${rows.some((row) => row.fewInPilot || row.fewInFinal) ? `<p class="small">${TOO_FEW}</p>` : ''}</section>`;
}

export function wireFinalTest(body, ws) {
  const size = $('#finalSize', body);
  $('#drawSample', body)?.addEventListener('click', () => ws.drawTheFinalSample(size.value));
  if (size) size.onkeydown = (event) => { if (event.key === 'Enter') { event.preventDefault(); ws.drawTheFinalSample(size.value); } };
  $('#testFinalAgain', body)?.addEventListener('click', () => ws.testTheFinalCodingAgain());
}
