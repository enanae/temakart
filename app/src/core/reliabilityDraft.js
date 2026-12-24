// Expert review Q9: the reliability tests in quantitative content analysis,
// sentence by sentence along Lombard et al.' (2002) elements: the sample and
// how it was drawn, its share of the full file, the coders and how much each
// coded, the index and why, alpha per variable (lowest first), the bar,
// training, and where the codebook is. Plan 7: both tests, the pilot test
// before the main coding and the final test on it.
import { shareWords } from './share.js';
import { agreementOf, themeAgreementOf, variableAgreementOf, scoresLine, barFirst, suggestedAfterTest, disagreements, draftedWords } from './coders.js';
import { atFinalTest } from './finalTest.js';
import { count } from './counted.js';

const ofTheFile = (n, facts) => (facts.answers ? ` of the ${facts.answers.toLocaleString('en-GB')} answers (${shareWords(n, facts.answers)})` : '');

// project, facts and say as in methodDraft.js.
// Alpha rests on the answers that have a value at all. With under this many,
// one answer coded otherwise can take it from 1 to 0.
const FEWEST_WITH_VALUE = 5;

// The names of the variables with too few answers with a value, in either
// coding, for their alpha to be reliable.
export function rareVariables(project) {
  return variableAgreementOf(project).filter(({ withValue }) => withValue < FEWEST_WITH_VALUE).map(({ name }) => name);
}

// What "too few" stands for beside such a variable, in the chart and the report.
export const TOO_FEW = `Too few: under ${FEWEST_WITH_VALUE} answers with a value, so alpha is not reliable.`;

// The same as a sentence that names them, for the draft, or ''.
export function rareWords(project) {
  const names = rareVariables(project);
  return names.length ? `Alpha is not reliable with under ${FEWEST_WITH_VALUE} answers with a value: ${names.join(', ')}.` : '';
}

// In the draft a long list of names says little: the count does, and the
// report's agreement table names each variable under itself.
const MOST_NAMED = 5;
function rareInDraft(project) {
  const names = rareVariables(project);
  if (names.length <= MOST_NAMED) return rareWords(project);
  return `Alpha is not reliable for ${names.length} of the ${variableAgreementOf(project).length} variables and codes outside them, which have under ${FEWEST_WITH_VALUE} answers with a value.`;
}

export function quantReliability(project, facts, say) {
  const { sample, partner } = project.coders;
  const final = atFinalTest(project);
  if (sample || partner) pilotTest(project, facts, say);
  else say('No pilot test of agreement was made before the main coding.', [], ['intercoder']);
  if (partner || final.coders.partner) indexUsed(project, say);
  if (partner) scoresOf(project, 'The pilot test', say, ['intercoder']);
  finalTest(final, facts, say);
  if (partner || final.coders.partner) instrument(say);
}

function pilotTest(project, facts, say) {
  const { partner, sample } = project.coders;
  const earlier = (project.coders.earlier ?? []).filter(({ round }) => round !== null);
  const drafted = draftedWords(project.coders);
  const steps = ['intercoder'];
  if (sample) {
    const apart = earlier.length ? `. It held none of the answers in ${earlier.length === 1 ? 'the earlier round’s sample' : `the ${earlier.length} earlier rounds’ samples`}` : '';
    say(`The reliability sample for the pilot test, before the main coding, was ${count(sample.ids.length, 'answer')}${ofTheFile(sample.ids.length, facts)}, drawn at random from the whole file: the first answers in the app’s fixed random order, made from each answer’s id, so the same for every coder (at least 50 answers or a tenth; Neuendorf 2017)${apart}.${drafted ? ` ${drafted}` : ''}`, [], steps, [1, 2]);
  }
  earlierTests(earlier, 'pilot', say, steps);
  if (partner?.self) say('One coder (me, the researcher) coded the answers, and coded the reliability sample again some time later without seeing the first codes, for intracoder agreement (Mayring 2014; no second coder).', [24], steps, [3, 4]);
  else if (partner) say('Two coders coded the sample independently from the written codebook: I, the researcher, and a second coder. I coded the answers; the second coder coded the reliability sample only.', [24], steps, [3, 4]);
  else say('[The reliability sample is drawn, but the two codings are not compared yet: report the agreement once they are.]', [], steps, []);
}

function earlierTests(earlier, name, say, steps) {
  const scored = earlier.filter(({ scores }) => scores);
  if (scored.length) say(`Earlier ${name} ${scored.length === 1 ? 'test' : 'tests'}, on other answers: ${scored.map(({ scores }) => scores).join('. ')}.`, [], steps, [6]);
}

function indexUsed(project, say) {
  const { bar } = project.coders;
  say(`Agreement is reported as Krippendorff’s alpha, which corrects for agreement by chance and works for any number of coders and values, nominal or ordinal (Krippendorff 2019); Cohen’s kappa is reported beside it for comparison${bar ? `. I set the smallest acceptable alpha at ${bar.alpha.toFixed(2)} ${barFirst(project) ? 'before' : 'after'} the scores were seen` : ''}.`, [], ['intercoder', 'finalReliability'], [5]);
}

function scoresOf(project, test, say, steps) {
  const scores = scoresLine(project);
  if (scores) say([`${test}: ${scores}.`, rareInDraft(project), notCompared(project), settledWords(project)].filter(Boolean).join(' '), [], steps, [6]);
  const after = suggestedAfterTest(project);
  if (after) say(`After ${test[0].toLowerCase()}${test.slice(1)}, ${count(after, 'coding was', 'codings were')} applied from the computer’s suggestions or similar answers; the test did not include coding with them.`, [], steps, []);
}

function notCompared(project) {
  const left = (project.coders.sample?.ids.length ?? 0) - agreementOf(project).answers;
  return left > 0 ? `${count(left, 'answer')} of the sample ${left === 1 ? 'was' : 'were'} not coded a second time and ${left === 1 ? 'is' : 'are'} left out.` : '';
}

// Coding reliability settles its themes before the test, so the agreement on
// the themes can be said too: every code of a theme counts as that theme.
export function themeScoresWords(project) {
  const rows = themeAgreementOf(project);
  if (!rows.length) return '';
  const said = ({ code, alpha }) => `“${code}” ${alpha === null ? 'too few to judge' : alpha.toFixed(2)}`;
  return `Agreement per theme, where any of a theme’s codes counts as the theme, before the differences were discussed (Krippendorff’s alpha): ${rows.map(said).join(', ')}.`;
}

// What became of the answers coded differently, never more than the records show.
export function settledWords(project) {
  const differ = disagreements(project).length;
  const settled = Object.keys(project.coders.decisions).length;
  if (!differ) return 'No answer was coded differently.';
  if (settled >= differ) return 'Each disagreement was then settled one at a time and written in the audit trail.';
  return `${count(differ, 'answer was', 'answers were')} coded differently; ${settled ? `${settled} of them ${settled === 1 ? 'was' : 'were'} settled and written in the audit trail` : 'the differences were left as they are'}. [Say which coding the results use where the two differ, and what you did about the codes with the lowest agreement.]`;
}

function finalTest(project, facts, say) {
  const { sample, partner, earlier } = project.coders;
  const steps = ['finalReliability'];
  earlierTests(earlier, 'final', say, steps);
  if (!sample) {
    say('[Agreement was not tested on the final coding. Lombard, Snyder-Duch and Bracken (2002) ask for that test after the pilot test, and for its levels in the report: test it in “Reliability after coding (final)”, or say here why it was left out.]', [], steps, []);
    return;
  }
  const drawn = `, drawn at random${sample.of ? ` from the ${sample.of.toLocaleString('en-GB')} answers coded in the main coding` : ' from the main coding'}`;
  const coded = project.codes.byAnswer.size;
  const when = coded < facts.answers ? `With ${coded.toLocaleString('en-GB')} of the ${facts.answers.toLocaleString('en-GB')} answers coded` : 'After the main coding';
  say(`${when}, I tested agreement on the final coding (Lombard, Snyder-Duch and Bracken 2002), on a sample of ${count(sample.ids.length, 'answer')}${ofTheFile(sample.ids.length, facts)}${drawn}. None of them was in the pilot test or among the answers the codebook was drafted on.`, [], steps, [1, 2]);
  if (!partner) {
    say('[The sample for the final test is drawn, but the two codings are not compared yet: report the agreement once they are.]', [], steps, []);
    return;
  }
  if (partner.self) say('For the final test I coded the sample again some time later without seeing my first codes. This shows that my coding was stable over time, not that another coder would agree (Krippendorff 2019).', [24], steps, [3, 4]);
  else say('For the final test the second coder coded the sample independently, from the same codebook and without seeing my codes.', [24], steps, [3, 4]);
  scoresOf(project, 'The final test', say, steps);
}

function instrument(say) {
  say('[Say how the coders were trained before the test: on which answers, for about how many hours, and in how many pilot rounds (Lombard, Snyder-Duch and Bracken 2002).] [Say where readers can find the codebook with its definitions and value numbers, for example as an appendix; Draft and exports saves it as a file.]', [], ['intercoder', 'finalReliability'], [7, 8]);
}
