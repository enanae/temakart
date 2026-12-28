// Epic D4: a draft of the method choices, taken from the project and its
// audit trail, so the method section matches what was done. Plain
// sentences the person edits; each says which COREQ items it speaks to
// (Tong, Sainsbury and Craig 2007, the consolidated criteria for reporting
// qualitative research). It holds counts and settings, never interview
// text, code names or memos.
import { hasCentralIdea, isDescribed, writesDefinitions } from './themeTexts.js';
import { creditOf } from './firstSample.js';
import { shareWords } from './share.js';
import { count } from './counted.js';
import { resultLines } from './resultDraft.js';
import { quantReliability, settledWords, themeScoresWords } from './reliabilityDraft.js';
import { placesAccounts } from './accounts.js';
import { ownNameOf, propertySource, groupsInWords, accountsPlaced, afterSample, notOpenedLine, groupsHiddenLine, hasStep } from './draftWords.js';
import { isShortSurvey, draftClaim, acrossQuestionsSentence } from './surveyFit.js';
import { termCheckOf, termCheckSentence } from './termCheck.js';
import { methodById, kindOf, GROUPS, approachOf, groupWords, codebookName } from './methods.js';
import { HELP } from './project.js';
import { corpusLine } from './corpusTools.js';
import { COUNT_AS } from './wordList.js';
import { WAYS } from './readingWays.js';
import { scoresLine, barFirst, suggestedAfterTest, lookedAt, teamWork, testedWhen, draftedWords } from './coders.js';
import { themeReviewSentence } from './themeReviews.js';
import { agreementRule, AGREEMENT, rulesOf, rulesFor } from './kindRules.js';
import { valueVariables, isOrdinal } from './variables.js';
import { placedRight, checkFit, partnerNameCheck, keepsImportedApart } from './patterns.js';
import { answersLeftBehind } from './readForCoding.js';
import { routeOf } from './route.js';
import { sameName } from './names.js';
import { hypothesisText } from './hypotheses.js';
import { stalePlacements, recodedCells } from './lookAgain.js';
import { unitCounts, residueOf, STRATEGY, REASONS } from './meaningUnits.js';
import { ROLES } from './judgements.js';
import { chartedByQuestion } from './frameworkMatrix.js';
import { placementCounts } from './propertyAnswers.js';

export const COREQ = Object.freeze({
  1: 'Research team and reflexivity (domain 1, items 1 to 8)',
  9: 'Interviewer characteristics (bias, assumptions)',
  10: 'Methodological orientation and theory',
  24: 'Number of data coders',
  25: 'Description of the coding tree',
  26: 'Derivation of themes',
  27: 'Software',
  28: 'Participant checking',
  29: 'Quotations presented',
});
// Backlog 6.9 (9 Dec): the COREQ items a qualitative draft is expected to
// cover. Items only the researcher knows are asked for in [brackets].
const COREQ_EXPECTED = [1, 9, 10, 24, 25, 26, 27, 28, 29];

// Expert review Q9: quantitative content analysis reports intercoder
// reliability with Lombard, Snyder-Duch and Bracken's (2002) elements, not
// with COREQ, which is written for qualitative interviews.
export const LOMBARD = Object.freeze({
  1: 'Size of the reliability sample and how it was drawn',
  2: 'Its relation to the full sample',
  3: 'Number of coders, and whether they include the researcher',
  4: 'Amount coded by each coder',
  5: 'Index chosen, and why',
  6: 'Reliability for each variable',
  7: 'Training of the coders',
  8: 'Where the coding instrument can be found',
});

const date = (at) => new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
// As newCodeQuestion.js writes it; “while coding” in projects before 1.3.
const LATE_CODE = /^Added “.*” to the codebook (while coding all answers|after the coding of all answers had begun)/;
// The tools of steps where answers are read and coded (design round 51).
const READ = ['readCode', 'preliminaryCoding', 'similar', 'noCodeFits', 'codeUses'];
const GROUPING = ['categories', 'defineCategories', 'reviewThemes', 'outcomeSpace'];

// facts: what the screen knows beyond the project: { answers, students,
// modelId (null when the computer did not read), groupNames, toolOn(id),
// version }. Returns [{ text, coreq: [item numbers] }].
// How a method's kind reads after "following" in the methods section; kinds
// named after their authors read as they are.
const DRAFT_KIND = {
  constructivist: 'Charmaz’s constructivist variant',
  straussian: 'the Straussian variant',
  classic: 'Glaser’s classic variant',
  reflexive: 'Braun and Clarke’s reflexive variant',
  codebook: 'the codebook variant (template analysis)',
  reliability: 'the coding reliability variant',
  emergent: 'with emergent coding',
  mayringInductive: 'Mayring’s inductive variant',
  // Method review (8 Dec, CGT F1): Nelson's computational grounded theory
  // is computer-led, not a constant-comparison process theory.
  computational: 'Nelson’s computational grounded theory: computer-led pattern detection, guided reading, then a confirmation test',
};

// Method review (8 Dec 2026): a kind whose sources leave the starting
// point to the researcher, or define themselves against "combined" coding,
// names no approach term (Braun and Clarke 2021: reflexive thematic
// analysis can be inductive or deductive; Timmermans and Tavory 2012:
// abduction is not deduction plus induction).
// Glaser rejects abduction as well as deduction, and reviewers reject
// "inductive" for him, so classic grounded theory names no term either.
// Tjora names both directions: inductive steps, each tested deductively.
const NO_TERM = new Set(['reflexive', 'tjora', 'timmermans', 'computational', 'emergent', 'classic']);
// Method review (8 Dec, GT3): grounded theory's later stages are abductive
// (Bryant 2017 calls the inductive label erroneous).
const TERM_OF = { gt: 'inductive and abductive' };
// Kinds whose first sample tries out a codebook that already exists,
// rather than developing the codes on it.
const TRIES_CODEBOOK = new Set(['dca', 'hyb']);

// Design round 64: what the record of meaning units shows. Condensing
// (Graneheim and Lundman 2004; "not all texts need to be condensed",
// Lindgren, Lundman and Graneheim 2020), Hsieh and Shannon's (2005)
// strategy, units judged not relevant by reason, and framework charting by
// question (rapid qualitative analysis, Hamilton 2013). Only what was done.
function unitLines(project, facts, say) {
  const rules = rulesFor(project);
  const own = rulesOf(project.method);
  if (rules.strategy === STRATEGY.MARK_FIRST) say('I followed Hsieh and Shannon’s (2005) first strategy: I first marked all text that on first reading related to the theory, then coded the marked text with the codebook; marked text that no code fitted got a new code, and text I did not mark was not analysed further.', [], ['readCode', 'noCodeFits']);
  else if (rules.strategy === STRATEGY.AT_ONCE) say('I followed Hsieh and Shannon’s (2005) second strategy: I coded at once with the codebook, and text that could not be coded was set apart.', [], ['readCode', 'noCodeFits']);
  if (!facts.texts || !project.judgements) return;
  const counts = unitCounts({ answers: facts.texts, codes: project.codes, judgements: project.judgements });
  if (rules.condense === 'on' && counts.units) {
    say(`I divided the answers into meaning units, a whole short answer or part of a longer one, and condensed ${count(counts.condensed, 'meaning unit')} of ${counts.units.toLocaleString('en-GB')} into a condensed meaning unit before coding (Graneheim and Lundman 2004)${counts.empty ? `; the other ${counts.empty.toLocaleString('en-GB')} were already as short as a condensed meaning unit and were coded as written, since not all texts need to be condensed (Lindgren, Lundman and Graneheim 2020)` : ''}.`, [], ['readCode']);
  } else if (own.condense === 'on' && rules.condense === 'off') {
    say('I coded the meaning units as written, without condensing them first.', [], ['readCode']);
  }
  const nonAnswers = counts.notRelevant[REASONS.NON_ANSWER] ?? 0;
  const offTopic = counts.notRelevant[REASONS.OFF_TOPIC] ?? 0;
  const outside = counts.notRelevant[REASONS.OUTSIDE] ?? 0;
  if (nonAnswers || offTopic || outside) {
    const judged = (n, how) => `${count(n, nonAnswers ? 'was' : 'answer or meaning unit was', nonAnswers ? 'were' : 'answers or meaning units were')} judged ${how}`;
    const parts = [nonAnswers ? `${count(nonAnswers, 'answer or meaning unit was judged a non-answer', 'answers or meaning units were judged non-answers')} (such as “I don’t know”)` : '', offTopic ? judged(offTopic, 'not about the question') : '', outside ? `${judged(outside, 'outside the selection criterion')} and passed over (Mayring 2014)` : ''].filter(Boolean);
    say(`${parts.join(', and ')}; they were left out of the analysis and are listed in the analysis table.`, [], ['readCode', 'noCodeFits']);
  }
  if (counts.restNotRelevant) say(`In ${count(counts.restNotRelevant, 'answer')} with a code, I judged the rest of the answer not relevant to the study.`, [], ['noCodeFits']);
  if (hasStep(project, 'frameworkMatrix') && chartedByQuestion(project)) {
    const coded = project.codes.byAnswer.size;
    say(`I charted a summary of each student’s answer to each question into the framework matrix${coded ? '' : ' without line-by-line coding'}, with the questions as the framework (rapid qualitative analysis; Hamilton 2013; Gale et al. 2019).`, [], ['frameworkMatrix']);
  }
  const summed = project.method?.id === 'hyb' ? project.judgements.where({ role: ROLES.SUMMARY }).filter((j) => j.unit.question !== undefined).length : 0;
  if (summed) say(`I wrote a summary of the answers to ${count(summed, 'question')} (Fereday and Muir-Cochrane 2006, stage 3).`, [], ['familiarisation']);
}

// Where the codes came from, read from each code's own record (made in the
// codebook, or imported), not guessed from the wording of the audit trail.
// 9 Dec: codes that came in with the data file (a codes column or a REFI-QDA
// project) are earlier coding, and the draft says so.
function codeOrigins(project) {
  const all = project.codeNames();
  const inBook = (c) => project.codeCards.of(c).fromCodebook;
  const fileCodes = all.filter((c) => (project.broughtIn ?? []).some((b) => b.codes.some((x) => sameName(x, c))));
  const fromBook = all.filter(inBook).length;
  return { all: all.length, fromBook, fileCodes, fromData: all.length - fromBook - fileCodes.filter((c) => !inBook(c)).length };
}

export function methodDraft(project, facts) {
  const out = [];
  // steps: the tools of the route steps the sentence is about, for the
  // step's Help (design round 51); none for a sentence about the whole.
  const say = (text, coreq = [], steps = [], lombard = []) => out.push({ text, coreq, steps, lombard });
  const quant = project.method?.id === 'quant';
  const method = project.method && methodById(project.method.id);
  const kind = method && kindOf(method, project.method.kind);
  const called = project.method?.called ?? 'themes';

  if (method && method.id !== 'own') {
    const group = GROUPS.find((g) => g.id === method.group);
    const usual = NO_TERM.has(kind.id) ? null : TERM_OF[`${method.id}/${kind.id}`] ?? TERM_OF[method.id] ?? approachOf(method.id, kind.id)?.term ?? group?.term;
    // Plan 7: not called deductive when every code came from the data.
    const origins = codeOrigins(project);
    const term = usual === 'deductive' && origins.all && origins.fromData === origins.all ? null : usual;
    // Design round 33 (round 12 walk): the draft names the method and its
    // source, but never describes the method's textbook steps: those
    // sentences claimed focused coding, theoretical coding and memos that
    // had not been done. What was done comes from the audit trail below.
    const source = sourceOf(kind);
    const variant = DRAFT_KIND[kind.id];
    const how = variant ? `, ${variant}${source ? ` (${source})` : ''}` : source ? ` as described by ${authorYear(source)}` : '';
    say(`The analysis follows ${ownNameOf(project.method) ?? `${method.name.toLowerCase()}${how}`}${term ? `, ${/^[aeiou]/.test(term) ? 'an' : 'a'} ${term} approach` : ''}.`, [10]);
    // Mayring 2014, step D1.
    const question = project.selection.question?.trim();
    if (question) say(`The research question was: ${question}${/[.?!]$/.test(question) ? '' : '.'}`, [], ['codeCards']);
    // Design round 59: what the kind can claim on these data, said once.
    const claim = isShortSurvey(facts.shape) ? draftClaim(project) : null;
    if (claim) say(`The data were short answers (median ${facts.shape.medianWords} words) to ${count(facts.shape.questions.length, 'fixed question')}, so ${claim}.`, [10]);
    // Method review (grounded theory, GT2): with a fixed file, theoretical
    // sampling can only choose what to read next.
    if (method.id === 'gt' && kind.id !== 'computational') {
      // Said of theoretical sampling only once its step holds work.
      const sampled = routeOf(project).some((step) => step.tool === 'newCodesCurve' && !facts.notDone?.includes(step.label));
      say(`The material was a fixed set of answers${sampled ? ', so theoretical sampling meant choosing which answers to read next, not collecting new data' : ''}${kind.id === 'tjora' ? '. [Say whether the concepts would hold beyond this material, and why.]' : '; the theory is grounded in this material only.'}`, [10], ['newCodesCurve']);
    }
  } else if (method) {
    say('The steps of the analysis were chosen one by one rather than taken from one published method.', [10]);
  }
  // Design round 57 (D): rules of the method the researcher changed, stated
  // as done, so a reader sees where the analysis departs from the kind.
  const changed = { ...(project.ruleChanges ?? {}) };
  if (rulesFor(project).parents !== changed.parents) delete changed.parents;
  const g = groupWords(project.method);
  if (changed.parents === 'many') say(project.words`A code could sit in more than one ${g.one}.`, [], ['categories']);
  if (changed.parents === 'one') say(project.words`Each code sat in one ${g.one} only.`, [], ['categories']);
  if (rulesFor(project).levels === changed.levels) say(`The ${g.many} could have up to ${changed.levels} levels.`, [], ['categories']);
  if (project.theories?.size) {
    const names = project.theories.theories.map((t) => t.name);
    const surprising = project.theories.surprisingAnswers;
    // Method review (abductive A8): "before reading" only for theories
    // named before the first code was applied; no claim of new theorising.
    const firstCode = project.history.entries.find((e) => /^(Applied|Made the)/.test(e.text))?.at ?? Infinity;
    const late = project.theories.theories.filter((t) => t.at && t.at > firstCode).length;
    const when = !late ? 'Before reading, I named' : late === names.length ? 'While reading, I named' : `Before and while reading (${names.length - late} before, ${late} during), I named`;
    say(`${when} the theories I brought to the material and what each would lead me to expect: ${names.join('; ')}. I marked ${count(surprising, 'answer')} as surprising for one or more of them.${project.explanations.size ? '' : ' [Say which surprises led to a new explanation, and what it was.]'}`, [9], ['preconceptions', ...READ]);
  }
  // Design round 54 (Mayring, inductive): the criterion and level set
  // before categories were formed, in the person's words.
  const { criterion, abstraction } = project.selection ?? {};
  // Week 5 (method teacher): the draft never implies a criterion that was not written.
  if (!criterion && project.method?.kind === 'mayringInductive') say('[No selection criterion was written before forming categories (Mayring 2014): write it on the first step, or say here why not.]', [], ['codeCards']);
  if (criterion || abstraction) say(`Before forming categories, I wrote ${[criterion && `the selection criterion (${criterion})`, abstraction && `the level of abstraction (${abstraction})`].filter(Boolean).join(' and ')} (Mayring 2014).`, [], ['codeCards']);
  if (project.expectation?.text) say(`Before reading the answers, I wrote down my preconceptions about what I expected to find (${date(project.expectation.at)}), to make my own assumptions visible.`, [9], ['preconceptions']);

  say(`The material was ${count(facts.answers, 'free-text answer')} from ${count(facts.students, 'student')}.`);
  // Epic "Read a survey export as it is": rows that said no to consent.
  if (facts.consent?.rows) say(`${count(facts.consent.rows, 'row')} where the consent question (${facts.consent.column}) was answered no ${facts.consent.rows === 1 ? 'was' : 'were'} left out before reading.`);
  // Design round 42: the first sample, with its size, how it was drawn and its source.
  const first = project.firstSample;
  const tries = TRIES_CODEBOOK.has(method?.id);
  if (first) say(`${tries ? `The ${codebookName(project.method)} was first tried out on` : project.words('The codes were first developed on')} a random sample of ${count(first.students.length, 'student')} of ${first.of} (random seed ${first.seed}; the random draw is temakart’s default), following ${creditOf(project.method, first)}${afterSample(project, first, tries, facts)}`, [25], READ);
  const codes = project.codes.names().length;
  const terms = project.studiedWords?.length ?? 0;
  if (codes && quant) {
    // Expert review Q9: variables and values, one value of each per answer.
    const variables = valueVariables(project);
    const loose = project.codeNames().filter((c) => !project.categories.categoryOf(c)).length;
    const sizes = variables.map((v) => v.codes.length);
    const ordinal = variables.filter((v) => isOrdinal(v)).length;
    const read = lookedAt(project).length;
    const of = facts.answers && read < facts.answers ? ` of the ${facts.answers.toLocaleString('en-GB')} (${shareWords(read, facts.answers)})` : '';
    const coded = project.codes.byAnswer.size;
    const work = coded < read
      ? `I went through ${count(read, 'answer')}${of} for coding, and ${coded.toLocaleString('en-GB')} got at least one ${loose ? 'value or code' : 'value'}.`
      : `I coded ${count(coded, 'answer')}${of}.`;
    const range = sizes.length ? ` with ${Math.min(...sizes) === Math.max(...sizes) ? sizes[0] : `${Math.min(...sizes)} to ${Math.max(...sizes)}`} values each${ordinal ? ` (${ordinal === variables.length ? 'all' : ordinal} ordinal, the rest nominal)` : ', all nominal'}` : '';
    say(`The unit of analysis was one answer: one student’s answer to one question. The codebook had ${count(variables.length, 'variable')}${range}${loose ? `, and ${count(loose, 'code')} coded as present or absent` : ''}; each answer got at most one value of each variable, and an answer with none counted as “no value” (Neuendorf 2017). ${work} [Say where the variables came from: theory, earlier studies or the research questions.]`, [], ['codeCards', ...READ], [8]);
  } else if (codes) {
    const coded = project.codes.byAnswer.size;
    const parts = project.codes.segments.length;
    const where = parts ? project.words`Codes were applied to whole answers and to parts of answers (${count(parts, 'coded segment')}, each ${terms ? 'the sentence a search term stands in' : 'a stretch of words chosen by me'})` : project.words('Codes were applied to whole answers');
    const of = facts.answers && coded < facts.answers ? ` of the ${facts.answers.toLocaleString('en-GB')} (${shareWords(coded, facts.answers)})` : '';
    say(`${where}: ${count(coded, 'answer')}${of} got at least one of ${count(codes, ...project.codeNoun)}, and an answer could have more than one.${notOpenedLine(project, facts)}`, [25], READ);
  }
  // Elo and Kyngäs (2008), preparation: two choices only the researcher can say.
  if (kind?.id === 'eloKyngas') say('[Say what your unit of analysis was, and whether you analysed the manifest content only or the latent content too (Elo and Kyngäs 2008).]', [], READ);
  if (kind?.id?.startsWith('mayring')) say('[Say what your coding unit, context unit and recording unit were (Mayring 2014).]', [], READ);
  const { focused } = project;
  if (focused?.chosen.length) {
    const grouped = Object.keys(focused.groupedUnder).length;
    say(`In focused coding, I chose ${count(focused.chosen.length, 'initial code')} as focused codes, the most significant or frequent ones${grouped ? `, grouped ${count(grouped, 'other initial code')} under them` : ''}, and coded the remaining answers, starting from those${focused.noneFits.size ? `; for ${count(focused.noneFits.size, 'answer')} none of them fit` : ''} (Charmaz 2014).`, [25], ['focusedCoding']);
  }
  // In quantitative content analysis these are the variables, said above.
  const categories = quant ? 0 : project.categories.categories.length;
  const withProperties = project.categories.categories.filter((c) => project.categories.propertiesOf(c).length).length;
  const source = propertySource(project.method);
  if (categories && withProperties) say(project.words`The codes were grouped into ${groupsInWords(project)}; ${withProperties === categories ? 'each' : `${withProperties} of them`} got a definition and properties, each property with the range along which it varies${source ? ` (${source})` : ''}.`, [25], GROUPING);
  // Design round 77: the answers placed along the properties' ranges.
  const placed = placementCounts(project.judgements, project.categories);
  const reviewed = themeReviewSentence(project);
  if (reviewed) say(reviewed, [26], GROUPING);
  const across = isShortSurvey(facts.shape) ? acrossQuestionsSentence(project) : '';
  if (across) say(across, [26], GROUPING);
  if (withProperties && placed.answers) say(`For ${count(placed.properties, 'property', 'properties')}, I located ${count(placed.answers, 'answer')} that show it along its range (dimensionalising; Strauss and Corbin 1990).`, [25], GROUPING);
  else if (categories) {
    // Method review (QCA): "each with a written description" only when each has one.
    const described = project.categories.categories.filter((c) => isDescribed(project.method, c)).length;
    const written = (them) => (writesDefinitions(project.method) ? 'a written definition' : hasCentralIdea(project.method) ? 'a written central idea' : `a written description of what sets ${them} apart`);
    const which = !described || kind?.id === 'tjora' ? '' : described === categories ? `, each with ${written('it')}` : `; ${described} of them have ${written('them')}`;
    const placedLine = accountsPlaced(project, facts.students);
    // Categories with properties were described in the sentence above.
    if (!withProperties) say(placedLine || project.words`The codes were grouped into ${groupsInWords(project)}${which}.`, [25], GROUPING);
  }
  // Method review (phenomenography, P11): the outcome space as it stands.
  const order = method?.id === 'phen' ? project.categories.outcomeOrder?.() ?? [] : [];
  if (order.length > 1) {
    const levels = order.filter((c, i) => i === 0 || !c.sameLevel).length;
    const adds = order.filter((c) => c.added?.trim()).length;
    say(`The categories of description were ordered into an outcome space of ${count(levels, 'level')}, from the least to the most inclusive way of seeing${adds ? `; for ${adds === order.length ? 'each' : `${adds} of them`} I wrote what it takes in that the ones below do not` : ''} (Marton and Booth 1997; Åkerlind 2005).`, [26], ['outcomeSpace']);
  }
  // Method review (summative, S2): the search terms behind the counts.
  if (terms) {
    const added = (project.studiedWords ?? []).reduce((n, w) => n + project.formsOf(w).length, 0);
    const joinedBy = project.countWordsAs === COUNT_AS.LEMMAS
      ? 'each counted every form of its word, as Norsk ordbank lists them (lemmatisation)'
      : 'each counted its word as written';
    const own = added ? `; I added ${count(added, 'word or form', 'words or forms')} of my own` : '';
    const apart = project.separatedForms?.length ? `, and counted ${count(project.separatedForms.length, 'form')} on ${project.separatedForms.length === 1 ? 'its' : 'their'} own that the dictionary joins` : '';
    say(`I followed ${count(terms, 'search term')}; they ${joinedBy}${own}${apart}. I read the uses in their concordance (keyword in context), to interpret them in context (Hsieh and Shannon 2005), and coded a use as the sentence it stands in. [Say where each search term came from.]`, [26], ['wordCounts', 'concordance', 'codeUses']);
  }
  // Design round 61: each search term checked on a blind sample, as checked.
  for (const key of project.studiedWords ?? []) {
    const check = termCheckOf(project, key);
    if (check?.done) say(`${termCheckSentence(project.termName(key), check.words, check)}${check.stale ? ' Its words changed after the check.' : ''} (Grimmer and Stewart 2013)`, [], ['concordance']);
  }

  // Method review (directed D1, hybrid H1): where the codes came from.
  const broughtIn = project.history.entries.some((e) => /^(Imported|Brought in) a codebook/.test(e.text));
  const { fromBook, fileCodes, fromData } = codeOrigins(project);
  const wereCodes = [`${project.codeNoun[0]} was`, `${project.codeNoun[1]} were`];
  if (fileCodes.length) say(`${count(fileCodes.length, ...wereCodes)} imported from the data file, from earlier coding${keepsImportedApart(project.method) ? '. They were not used to refine or confirm the patterns' : ''}.`, [26], READ);
  if (fromBook) {
    const start = broughtIn ? `Coding started from a codebook imported from a file (${count(fromBook, ...project.codeNoun)})` : `${count(fromBook, ...wereCodes)} written in the ${codebookName(project.method)} before ${fromBook === 1 ? 'it was' : 'they were'} applied`;
    say(`${start}; ${fromData ? `${count(fromData, ...wereCodes)} added from the data while coding` : project.words('no codes were added from the data')}. [Say where the ${codebookName(project.method)} came from: theory, earlier studies or the research questions.]`, [26], ['codeCards', ...READ]);
  } else if (codes > fileCodes.length) say(`${fileCodes.length ? project.words('The other codes') : project.words('The codes')} were derived from the data while reading, not fixed in advance.${kind?.id === 'krippendorff' ? ' [A priori coding sets the codebook before the coding (Neuendorf 2017): say how the codes came about.]' : ''}`, [26], READ);
  // Design round 58: what was looked at again after changes, from the audit
  // trail and the change lists, so the draft says what was done, not what
  // the method assumes (method review cause 7).
  const againOf = (pattern) => project.history.entries.filter((e) => pattern.test(e.text)).length;
  const againAccounts = againOf(/^Looked again at the account of /); // story B1
  const againSummaries = againOf(/^Looked again at the summary for /);
  const again = againOf(/^(Rechecked “|Looked again at |Read the answer from |Checked the codes of )/) - againAccounts - againSummaries
    + (project.changes?.made ?? []).reduce((n, c) => n + Object.values(c.decided).filter((d) => d === 'coded').length, 0);
  const leftLists = Object.values(project.changes?.left ?? {});
  // An answer on two lists is one answer to look at.
  const stillOpen = new Set(project.openChanges?.().flatMap((c) => c.ids)).size;
  // Story B1: accounts placed, and framework summaries charted, before a change.
  const accountsOpen = stalePlacements(project).reduce((n, x) => n + x.students.length, 0);
  const cellsOpen = recodedCells(project).length;
  if (again || againAccounts || againSummaries || leftLists.length || stillOpen || accountsOpen || cellsOpen) {
    const parts = [again ? `${count(again, 'earlier answer')} ${again === 1 ? 'was' : 'were'} looked at again after a code, category, theory or search term changed, and recoded where needed` : 'After codes, categories or theories changed, no earlier answer has been looked at again yet'];
    if (againAccounts) parts.push(`${count(againAccounts, 'account was', 'accounts were')} looked at again after ${againAccounts === 1 ? 'its' : 'their'} category’s description was rewritten`);
    if (againSummaries) parts.push(`${count(againSummaries, 'framework summary was', 'framework summaries were')} looked at again after the answers were recoded`);
    if (leftLists.length) parts.push(`${count(leftLists.length, 'list')} of answers to look at again ${leftLists.length === 1 ? 'was' : 'were'} left, with the reason written in the audit trail`);
    if (stillOpen) parts.push(`${count(stillOpen, 'answer')} ${stillOpen === 1 ? 'is' : 'are'} still to look at again`);
    if (accountsOpen) parts.push(`${count(accountsOpen, 'account')} placed before ${accountsOpen === 1 ? 'its' : 'their'} category’s description was rewritten ${accountsOpen === 1 ? 'is' : 'are'} still to look at again`);
    if (cellsOpen) parts.push(`${count(cellsOpen, 'framework summary', 'framework summaries')} charted before the answers were recoded ${cellsOpen === 1 ? 'is' : 'are'} still to look at again`);
    say(`${parts.join('; ')}.`, [25]);
  }
  if (project.rounds.length && project.rounds.every((r) => r.version)) say(`${count(project.rounds.length, 'version')} of the ${project.codeNoun[1]} and ${called} ${project.rounds.length === 1 ? 'was' : 'were'} saved along the way (${project.rounds.map((r) => date(r.at)).join(', ')}), so the changes between them can be shown.`, [25]);
  else if (project.rounds.length) say(`The analysis went through ${count(project.rounds.length + 1, 'round')}; the codebook and ${called} were saved at the end of each (${project.rounds.map((r) => date(r.at)).join(', ')}).`, [25]);

  if (project.help === HELP.WHILE && facts.modelId) say('The computer showed similar answers, found with the embedding model, beside each answer while I read and coded.', [27], READ);
  else if (project.help === HELP.AFTER) say(`I ${placesAccounts(project.method) ? 'read' : 'coded'} on my own first; the computer showed similar answers only ${project.similarOpen ? 'afterwards, when I chose to open them' : 'if I chose to open them, which I did not'}.`, [27], READ);
  if (facts.modelId) say(`Similarity was measured with the embedding model ${facts.modelId}, run inside the web browser; no answer text was sent to any other computer.`, [27], [...READ, 'growTheme', 'negativeCases', 'outliers', 'patterns']);
  if (corpusLine(project)) say(corpusLine(project), [27], ['wordCounts', 'concordance', 'keywords', 'compare', 'codeUses']);
  if (facts.toolOn('wholeMap')) say('A map of all answers, laid out with t-SNE, was available beside the list of answers.', [27], READ);
  computerHelpLines(project, facts, true).forEach(({ text, steps }) => say(text, [27], steps));

  const partner = project.coders.partner;
  const sample = project.coders.sample;
  const sampleWords = sample ? `a random sample of ${sample.ids.length} answers (the first in the app's fixed random order, made from each answer's id, so the same for every coder)` : 'the answers';
  // Design round 60: no agreement scores where the method's rule leaves them out.
  const rule = agreementRule(project.method);
  const scored = rule.use !== AGREEMENT.OFF;
  const line = scored ? scoresLine(project) : '';
  const scores = line && rule.why ? `${line}. ${rule.why.replace(/\.$/, '')}` : line;
  if (quant && (partner || sample || project.finalCoders.sample)) quantReliability(project, facts, say);
  else if (partner?.self) say(`To check intracoder agreement (Mayring 2014), I coded ${sampleWords} again some time later without seeing my first codes, and compared the two codings.${scores ? ` ${scores}.` : ''} ${[themeScoresWords(project), settledWords(project)].filter(Boolean).join(' ')}`, [24], ['intercoder']);
  else if (partner && !scored) say(`A second reader${partner.name ? ` (${partner.name})` : ''} coded ${sampleWords} on their own; we laid the two codings side by side and discussed each difference. No agreement score was computed: ${rule.why}`, [24], ['intercoder']);
  else if (partner) say(`Two coders coded ${sampleWords} independently.${scores ? ` ${scores}.` : ''} ${[themeScoresWords(project), settledWords(project)].filter(Boolean).join(' ')}`, [24], ['intercoder']);
  else if (codes) say(`One coder did all the coding.${quant ? ' [No intercoder reliability test was run, so the codebook’s agreement is untested (Krippendorff 2019): run the test, or say here why not.]' : ''}`, [24], ['intercoder'], quant ? [3, 4] : []);
  // Week 5 (quant teacher): codes added to a fixed codebook after the test.
  // A code the final test covered is no gap (plan 7).
  const finalTestedAt = project.finalCoders.tested?.at ?? 0;
  const lateCodes = quant ? project.history.entries.filter((e) => LATE_CODE.test(e.text) && !(e.at < finalTestedAt)).length : 0;
  if (lateCodes) say(`${count(lateCodes, 'code was', 'codes were')} added to the codebook while coding all answers, after ${finalTestedAt ? 'the final test' : 'the pilot test'}, so the test did not cover ${lateCodes === 1 ? 'it' : 'them'}.`, [24], ['intercoder']);
  // Design round 56: the draft says the procedure that was tested, from
  // what was kept: the bar and when it was set, whether the sample held
  // answers already used, and the codings the test did not include.
  if (partner && !quant) {
    const bar = project.coders.bar;
    const earlier = (project.coders.earlier ?? []).filter(({ round }) => round !== null);
    const parts = [draftedWords(project.coders), scored && testedWhen(project, facts.answers)].filter(Boolean).map((sentence) => sentence.replace(/\.$/, ''));
    if (bar) parts.push(`I set the smallest acceptable Krippendorff’s alpha at ${bar.alpha.toFixed(2)} ${barFirst(project) ? 'before' : 'after'} the scores were seen (Krippendorff 2019)`);
    if (earlier.length && sample) parts.push(`The sample held none of the answers in ${earlier.length === 1 ? 'the earlier round’s sample' : `the ${earlier.length} earlier rounds’ samples`}`);
    const after = suggestedAfterTest(project);
    if (after) parts.push(`After the test, ${count(after, 'coding was', 'codings were')} applied from the computer’s suggestions or similar answers; the test did not include coding with them`);
    if (parts.length) say(`${parts.join('. ')}.`, [24], ['intercoder']);
  }
  // Design round 60: how the differences were settled, and the shares added
  // from another coder, from the records kept.
  const team = teamWork(project);
  if (team.settled && !partner?.self) {
    const parts = [team.mine && `${team.mine} kept as I had coded`, team.theirs && `${team.theirs} changed to the other coder’s codes`, team.fresh && `${team.fresh} coded with a new code`, team.stands && `in ${team.stands} the disagreement stands`].filter(Boolean);
    say(`Of the ${count(team.settled, 'difference')} we discussed, ${parts.join(', ')}; each decision and its reason is in the audit trail.`, [24], ['intercoder']);
  }
  // Round 16, side by side: differences in how the codes were grouped.
  const grouping = team.grouping;
  if (grouping.settled && !partner?.self) {
    const words = groupWords(project.method);
    const parts = [grouping.kept && `${grouping.kept} kept as I had grouped them`, grouping.changed && `${grouping.changed} changed after discussion`, grouping.stands && `in ${grouping.stands} the disagreement stands`].filter(Boolean);
    say(`We laid our ${words.many} side by side, without an agreement score. Of the ${count(grouping.settled, 'difference')} in how we grouped the codes that we discussed, ${parts.join(', ')}; each decision and its reason is in the audit trail.`, [24], ['intercoder']);
  }
  // Expert review Q14, P7: discussion with a supervisor or co-author, kept
  // as memos, counted (agreement by discussion, not by a coefficient).
  const journal = project.memos?.journal ?? [];
  if (journal.length) say(`I kept a reflexive journal alongside the analysis: ${count(journal.length, 'dated entry', 'dated entries')}${project.expectation?.text ? ', after a first note on what I expected before reading' : ''} (Braun and Clarke 2021).`, [9], ['memos']);
  const discussed = (project.memos?.memos ?? []).filter((m) => m.discussed).length;
  if (discussed) say(`${count(discussed, 'memo records', 'memos record')} a discussion of the analysis with a colleague, such as a supervisor or co-author; the memos say what was discussed and what changed.`, [24], ['memos']);
  if (team.added) say(`We split the answers: ${count(team.added, 'answer was', 'answers were')} coded by ${team.by.join(' and ')} alone and added to this project with their codes.`, [24], ['intercoder']);
  unitLines(project, facts, say);
  resultLines(project, say);
  // Answers read and left without a code (Hsieh and Shannon 2005). Design
  // round 64: what is left is the residue as the strategy defines it, and
  // units judged not relevant are counted apart (unitLines).
  if (facts.toolOn('noCodeFits') && project.readAnswers?.size) {
    const all = project.history.entries.map((e) => e.text);
    const later = all.filter((t) => /^Applied “.+” to an answer no code fit/.test(t)).length;
    const left = facts.texts && project.judgements
      ? residueOf({ answers: facts.texts, codes: project.codes, judgements: project.judgements, judged: answersLeftBehind(project), strategy: rulesFor(project).strategy ?? STRATEGY.AT_ONCE }).length
      : [...project.readAnswers].filter((id) => !project.codes.codesOf(id).length).length;
    if (later || left) say(`The answers and meaning units I read and could not code were listed apart (Answers no code fits; Hsieh and Shannon 2005)${later ? `: I coded ${count(later, 'of them', 'of them')} afterwards` : ''}${left ? `${later ? ', and' : ':'} ${count(left, 'is', 'are')} still without a code` : ''}.`, [25], ['noCodeFits']);
  }
  // Method review (quant Q3, Q4): what was planned before the main coding,
  // and what was not, from the hypotheses kept with the project (design
  // round 53). Never more than the records show.
  const hyp = project.hypotheses;
  if (hyp?.size) {
    const late = hyp.hypotheses.filter((h) => h.afterCoding).map((h) => `H${h.number}`);
    const when = !late.length ? 'Before coding all answers, I wrote' : late.length === hyp.size ? 'After coding all answers had begun, I wrote' : `I wrote`;
    const lateNote = late.length && late.length < hyp.size ? `; ${late.join(' and ')} ${late.length === 1 ? 'was' : 'were'} written after coding all answers had begun` : '';
    say(`${when} ${count(hyp.size, 'hypothesis', 'hypotheses')}, each tested once (planned tests; p-values Holm-adjusted for the ${count(hyp.size, 'planned test')}, Holm 1979)${lateNote}: ${hyp.hypotheses.map((h) => `H${h.number}, ${hypothesisText(h)}`).join('; ')}.`, [], ['hypotheses', 'compare']);
  } else if (hyp?.describeOnly) {
    say(`I chose to describe the counts only (${date(hyp.describeOnly)}), with no hypotheses and no planned tests.`, [], ['hypotheses']);
  }
  if (hyp?.exploratory.length) say(`${count(hyp.exploratory.length, 'further test was', 'further tests were')} exploratory: chosen after seeing the tables, not planned, and reported as exploratory.`, [], ['compare']);
  // Expert review A13, F4: where the kind reads with the groups in view.
  // Charting shows no groups since version 1.4 (plan 7).
  const groupsInView = rulesOf(project.method).groupsIn.includes('code');
  if (facts.groupNames.length && groupsInView) say(`The students' ${facts.groupNames.join(' and ').toLowerCase()} ${facts.groupNames.length === 1 ? 'was' : 'were'} in view while coding.`, [], READ);
  // The coding screen hides the groups unless the kind reads with them in
  // view (rulesOf groupsIn, as CodingWorkspace.groupsShownHere), so the
  // draft says what the screen did.
  if (facts.groupNames.length && !groupsInView) say(groupsHiddenLine(project, facts.groupNames), [], [...READ, 'compare']);

  const replaced = facts.wordsReplaced ?? Object.keys(project.deid.replaced).length;
  if (replaced) say(`Before reporting, ${count(replaced, 'word or phrase', 'words or phrases')} that could identify a student ${replaced === 1 ? 'was' : 'were'} replaced with placeholders such as [person 1]. The data are pseudonymised, not anonymised: the original file still exists.`, [], ['deidentify']);
  if (project.quotes.size) say(`${count(project.quotes.size, 'quote')} ${project.quotes.size === 1 ? 'was' : 'were'} chosen for the report; the project keeps which student each quote is from.`, [29], ['report']);

  const trail = project.history.entries;
  if (trail.length) {
    const first = date(trail[0].at);
    const last = date(trail.at(-1).at);
    say(`The analysis ran ${first === last ? `on ${first}` : `from ${first} to ${last}`}; every decision is kept in the audit trail (${count(trail.length, 'entry', 'entries')}). It was done in temakart, version ${facts.version}.`, [27]);
  }
  // Design round 33: the method's steps with no work in the audit trail,
  // named once in brackets, so the draft never reads as finished before
  // the work is (fresh-eyes check: a supervisor writes this in the margin).
  // Backlog 6.9: what only the researcher can say, in brackets to write over
  // (COREQ, Tong et al. 2007; quantitative content analysis asks
  // for its own elements in quantReliability).
  if (!quant) {
    say('[Say who analysed the answers, their training and experience, and their relationship to the participants (COREQ domain 1, research team and reflexivity).]');
    say('[Say whether participants were asked to comment on the transcripts or the findings, and why or why not (COREQ items 23 and 28).]');
  }
  if (facts.notDone?.length) say(`[Not in the audit trail yet: ${facts.notDone.map((l) => l.toLowerCase()).join(', ')}. Describe each here once it is done, or say why it was left out.]`);
  return out;
}

// "Elo and Kyngäs 2008", "Charmaz 2014": the source at the end of the
// kind's note, for the draft's first sentence.
// "Elo and Kyngäs 2008" reads "Elo and Kyngäs (2008)" in a sentence.
function authorYear(source) {
  const m = /^(.*?\D)\s+(\d{4}.*)$/.exec(source);
  return m ? `${m[1]} (${m[2]})` : source;
}

function sourceOf(kind) {
  const m = /\(([^()]*\d{4}[^()]*)\)\.?\s*$/.exec(kind?.note ?? '');
  return m ? m[1] : '';
}

// Design round 29 (7 Dec 2026): the method section says which computer
// help was used and how, for every method, so a reader can judge where an
// algorithm may have shaped the analysis: the reading order, codes applied
// from similar answers and from computer suggestions, and the settings of
// each clustering and topic model run. All of it comes from the audit trail
// and the reading record; none of it is answer text.
const RUNS_SHOWN = 3;
const LEAST_SHARE_TOLD = 0.05;
export function computerHelpLines(project, facts, tagged = false) {
  const lines = [];
  const push = lines.push.bind(lines);
  let about = READ;
  const line = (text) => push({ text, steps: about });
  const entries = project.history.entries.map((e) => e.text);
  const read = project.readAnswers?.size ?? 0;
  if (read) {
    const ways = project.readingWays.countOf([...project.readAnswers]);
    const parts = [];
    // A way behind a handful of the answers did not shape the reading order.
    const told = (n) => n / read >= LEAST_SHARE_TOLD;
    if (told(ways[WAYS.VARIATION] ?? 0)) parts.push(`${count(ways[WAYS.VARIATION], 'answer')} by “Next most different” (maximum variation, Patton 2015)`);
    if (told(ways[WAYS.MIXED] ?? 0)) parts.push(`${count(ways[WAYS.MIXED], 'answer')} by “Next answer” (a random order)`);
    if (parts.length) line(`Of the ${count(read, 'answer')} I read, I first reached ${parts.join(' and ')}.`);
  }
  const fromSimilar = entries.filter((t) => /^Applied “.+” to (a similar answer|an answer found close to the code)/.test(t)).length;
  if (fromSimilar) line(`I applied a code to ${count(fromSimilar, 'answer')} from the similar answers or the answers close to a code.`);
  let accepted = 0;
  let rejected = 0;
  for (const t of entries) {
    const m = /from a computer suggestion: applied it to (\d+) answers?, said “not this” to (\d+)/.exec(t);
    if (m) { accepted += Number(m[1]); rejected += Number(m[2]); }
  }
  const started = entries.filter((t) => /^Started the code “.+” from a computer suggestion/.test(t)).length;
  about = ['growTheme', 'negativeCases', 'patterns'];
  if (started || accepted || rejected) line(`${started ? `${count(started, 'code')} started from a computer suggestion (a cluster or topic), which I named myself. ` : ''}${accepted || rejected ? `Of the answers the computer suggested for a code, I applied it to ${count(accepted, 'answer')} and turned down ${count(rejected, 'answer')}.` : ''}`.trim());
  const runs = entries.filter((t) => /^(Clustering|Topic model): /.test(t));
  if (runs.length) {
    const shown = runs.slice(-RUNS_SHOWN).map((t) => t.replace(/\.$/, ''));
    about = ['patterns'];
    line(`${runs.length === 1 ? 'One clustering or topic model run' : `${count(runs.length, 'clustering or topic model run')}`} ${runs.length === 1 ? 'was' : 'were'} made${runs.length > RUNS_SHOWN ? `; the last ${RUNS_SHOWN}` : ''}: ${shown.join('; ')}.`);
  }
  // Design round 31: patterns named in Pattern detection and read in
  // Pattern refinement (Nelson 2020).
  const patterns = project.computerTools?.patterns ?? [];
  if (patterns.length) {
    // Round 12: say how much of each pattern was read, never "read its answers" for a pattern barely opened.
    const readIn = (p) => p.answerIds.filter((id) => project.readAnswers?.has(id)).length;
    const named = patterns.map((p) => `“${p.name}” (${readIn(p).toLocaleString('en-GB')} of ${count(p.answerIds.length, 'answer')} read)`).join(', ');
    const anyRead = patterns.some((p) => readIn(p) > 0);
    about = ['patterns', 'readCode'];
    line(`I named ${patterns.length === 1 ? 'one cluster or topic' : `${count(patterns.length, 'cluster or topic', 'clusters or topics')}`} as ${patterns.length === 1 ? 'a pattern' : 'patterns'}: ${named}.${anyRead ? ' Each was read most typical answer first, as a pattern to read, not as a finding (Nelson 2020). The clusters chose what was read first; the categories come from the codes I applied.' : ''}`);
    // Design round 42: names checked blind in Pattern confirmation.
    const checked = patterns.filter((p) => Object.keys(p.checked ?? {}).length);
    if (checked.length) {
      const result = (p) => {
        const fit = checkFit(p);
        const part = (want) => { const h = want ? fit.inside : fit.outside; return `${h.fits} of ${h.of}`; };
        const bar = p.bar ? `, ${placedRight(fit)} of ${fit.inside.of + fit.outside.of} placed right against a threshold of ${p.bar.placed} set before the first answer` : '';
        const held = p.heldOut === true ? ', the cluster’s half drawn from answers not read in refinement' : p.heldOut === false ? ', the cluster’s half including answers read in refinement (too few unread were left)' : '';
        const second = partnerNameCheck(project, p);
        const coder = second?.of ? `; ${second.who} checked the same answers blind and we agreed on ${second.agreed} of ${second.of}${second.kappa === null ? '' : ` (Cohen’s kappa ${second.kappa.toFixed(2)})`}` : '';
        const named = p.from ? ` (named by ${p.from}; I checked the answers they checked)` : '';
        return `“${p.name}”${named} fit ${part(true)} answers in the cluster and ${part(false)} outside${bar}${held}${coder}`;
      };
      about = ['negativeCases'];
      line(`In Pattern confirmation I checked ${checked.length === 1 ? 'the name' : 'each name'} on a random sample of answers to the same question, half from the cluster and half from outside it, without seeing which was which until I had decided. This blind reading is temakart’s own check; Nelson (2020) confirms patterns with further computational techniques. ${checked.map(result).join('; ')}.`);
    }
  }
  // Coordinator 8 Dec: the computer finds least typical answers; negative
  // cases are the ones the researcher judged to contradict the code.
  const leastRead = entries.filter((t) => /^(Least typical for|Negative case for) “/.test(t)).length;
  if (leastRead) {
    const negative = entries.filter((t) => /^Negative case for “/.test(t)).length;
    about = ['negativeCases'];
    line(`I read ${count(leastRead, 'coded answer')} that the computer placed least like the rest of ${leastRead === 1 ? 'its' : 'their'} code, and judged ${leastRead === 1 ? `that it ${negative ? 'contradicts' : 'does not contradict'}` : `${negative ? count(negative, 'of them', 'of them') : 'none of them'} to contradict`} the code (negative case analysis; Lincoln and Guba 1985).`);
  }
  // Design round 55: machine-assisted coding, run by run, from the runs
  // kept (never more than the records show).
  const machine = (project.machine?.runs ?? []).filter((r) => !r.undone);
  if (machine.length) {
    about = ['machineCoding', 'readCode'];
    const n = (x) => (x === null || x === undefined ? 'could not be computed' : x.toFixed(2));
    // Part 7: the blind spot check of the run's own output, or that it was not finished.
    const spotOf = (r) => (!r.spot ? '' : r.spot.done
      ? `; in a blind spot check of ${count(r.spot.n, 'answer')} it coded, drawn at random and coded by me without seeing its codes, alpha was ${n(r.spot.alpha)}${r.spot.groups.length ? ` (by group and question: ${r.spot.groups.map((g) => `${g.group} ${g.alpha === null ? 'too few to judge' : n(g.alpha)}`).join(', ')})` : ''}`
      : `; a blind spot check of ${count(r.spot.ids.length, 'answer')} it coded was not finished`);
    const each = machine.map((r) => `for “${r.variable}”, the computer coded ${count(r.share?.coded ?? Object.keys(r.codes).length, 'answer')} of the ${(r.share?.left ?? 0).toLocaleString('en-GB')} left, where its confidence was at least ${Math.round(r.threshold * 100)} %; its agreement with my coding on answers it had not learned from was alpha ${n(r.alpha)} (by group and question: ${r.groups.map((g) => `${g.group} ${g.alpha === null ? 'too few to judge' : n(g.alpha)}`).join(', ')})${spotOf(r)}`).join('; ');
    line(`After the codebook was fixed and tested for agreement, I used machine-assisted coding (Nelson et al. 2021): a multinomial logistic regression on the answers’ embeddings learned from the answers I had coded, and was checked like a second coder with 5-fold cross-validation, per group and per question (TeBlunthuis, Hase and Chan 2024). It coded only where its confidence was high enough, only values with at least 20 coded examples, and the rest I coded myself (Schonlau and Couper 2016): ${each}. The model was not kept or shared.`);
  }
  if (facts.modelId && (fromSimilar || accepted || runs.length || project.help === HELP.WHILE)) {
    about = [...READ, 'growTheme', 'negativeCases', 'outliers'];
    line('The embedding model can miss irony, some negations and very short answers, and suggestions seen while coding can anchor the coder (Parasuraman and Manzey 2010).');
  }
  return tagged ? lines : lines.map((l) => l.text);
}

// Design round 51: the draft's sentences about one route step's tool, for
// that step's Help ("In your methods section draft").
export function draftAbout(sentences, tool) {
  return sentences.filter((s) => s.steps?.includes(tool)).map((s) => s.text);
}

// The COREQ items the draft covers, in number order.
// The reporting checklist the draft follows, with the items it covers and
// those it does not: COREQ for qualitative methods (Tong et al.
// 2007), Lombard et al. (2002) for quantitative content analysis.
export function checklistOf(project, sentences) {
  if (project.method?.id === 'quant') {
    const had = new Set(sentences.flatMap((s) => s.lombard ?? []));
    const all = Object.keys(LOMBARD).map(Number);
    return { name: 'the reporting elements for intercoder reliability (Lombard, Snyder-Duch and Bracken 2002)', covered: all.filter((n) => had.has(n)).map((n) => ({ n, name: LOMBARD[n] })), missing: all.filter((n) => !had.has(n)).map((n) => ({ n, name: LOMBARD[n] })) };
  }
  const covered = coreqCovered(sentences);
  const had = new Set(covered.map((c) => c.n));
  return { name: 'these COREQ items (Tong et al. 2007)', covered, missing: COREQ_EXPECTED.filter((n) => !had.has(n)).map((n) => ({ n, name: COREQ[n] })) };
}

// Backlog 6.9: the parts of a draft in [brackets], left for the person to
// write. text: the draft as it stands. Returns [{ from, to }].
export function placesToWrite(text) {
  // [person 1] is a placeholder from De-identify, not a part to write.
  return [...String(text ?? '').matchAll(/\[[^\]\n]+\]/g)].filter((m) => !/^\[[a-z]+ \d+\]$/.test(m[0])).map((m) => ({ from: m.index, to: m.index + m[0].length }));
}

export function coreqCovered(sentences) {
  const items = [...new Set(sentences.flatMap((s) => s.coreq))].sort((a, b) => a - b);
  return items.map((n) => ({ n, name: COREQ[n] }));
}

export const draftText = (sentences) => sentences.map((s) => s.text).join('\n\n');
