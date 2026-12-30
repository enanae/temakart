// Everything a person decides in one project, beyond themes: when the
// computer helps, what they expected to find, their codes, and the history
// of decisions. Saved with the themes, in this browser only.
import { JudgementBook } from './judgements.js';
import { rulesFor, changesOf } from './kindRules.js';
import { sampleOf } from './theoreticalSampling.js';
import { ProjectHistory } from './history.js';
import { readAgainFrom } from './readAgain.js';
import { CodeBook } from './codes.js';
import { CategoryBook } from './categories.js';
import { splitOldTexts } from './themeTexts.js';
import { CodeCards } from './codeCards.js';
import { CodingTimes } from './codingTimes.js';
import { FirstWords } from './firstWords.js';
import { SuggestedCodings } from './suggestedCodings.js';
import { ReadingWays } from './readingWays.js';
import { MemoBook } from './memos.js';
import { TheoryBook } from './theories.js';
import { ExplanationBook } from './explanations.js';
import { HypothesisBook } from './hypotheses.js';
import { FocusedCodes } from './focusedCoding.js';
import { Familiarisation } from './familiarisation.js';
import { RelationBook } from './relations.js';
import { presetFor, toolById, methodById, kindOf, TOOL_STATE } from './methods.js';
import { Deidentification } from './deidentify.js';
import { CoderWork } from './coders.js';
import { QuoteBook } from './quotes.js';
import { FrameworkMatrix } from './frameworkMatrix.js';
import { FindingBook } from './findings.js';
import { ChangeBook } from './changes.js';
import { CodeSplits } from './codeSplits.js';
import { KeptBoth } from './keptBoth.js';
import { computerSettingsOf } from './computerTools.js';
import { corpusSettingsOf } from './corpusTools.js';
import { COUNT_AS } from './wordList.js';
import { keepsWithoutCode, moveCondensedIn } from './meaningUnits.js';
import { METHOD, leftOut, HELP, HELP_NAMES, ROUTES_VERSION, renamedStep } from './project/shared.js';
import { ProjectWords } from './project/words.js';
import { ProjectTheory } from './project/theory.js';
import { ProjectExplanations } from './project/explanations.js';
import { ProjectReview } from './project/review.js';
import { ProjectCodebook } from './project/codebook.js';
import { ProjectCoding } from './project/coding.js';
import { ProjectSplitting } from './project/splitting.js';
import { wordsFor, codeNoun } from './methodWords.js';
import { themeReviewsFrom } from './themeReviews.js';
export { HELP, HELP_NAMES, ROUTES_VERSION } from './project/shared.js';

// Projects saved before plan 6, week 4 hold the framework method's old word
// for a group of codes; Gale et al. (2013) call it a category. Before week 5
// Mayring's main categories were called categories, and his categories codes.
const OWN_WORD = { fw: ['themes', 'categories'], mayringInductive: ['categories', 'main categories'], mayringDeductive: ['categories', 'main categories'] };
const withOwnWord = (method) => {
  const [old, own] = OWN_WORD[method?.kind] ?? OWN_WORD[method?.id] ?? [];
  return old && method.called === old ? { ...method, called: own } : method;
};

export class Project {
  constructor({ help = null, expectation = null, history = [], codes = {}, similarOpen = false, readAnswers = [], currentAnswer = null, categories = {}, challenges = {}, broughtIn = [], codesLeftOut = [], codeCards = {}, codingTimes = {}, firstWords = {}, codingChanges = {}, suggested = {}, memos = {}, method = null, methodNoteSeen = false, step = null, rounds = [], loopEnded = null, deid = {}, readingWays = {}, coders = {}, finalCoders = null, wordForms = {}, quotes = {}, report = {}, stopWordChanges = {}, corpusTools = {}, computerTools = {}, matrix = {}, studiedWords = [], theories = {}, explanations = {}, hypotheses = {}, machine = {}, focused = {}, familiarisation = {}, relations = {}, saturated = {}, notSaturated = {}, themeReviews = {}, review = {}, judgements = [], segments = {}, codingQuestion = null, codingPattern = null, codingSample = null, firstSample = undefined, themesCarried = false, visitedSteps = [], workedSteps = [], workStep = null, plan = null, selection = {}, selectionAt = null, selectionBefore = {}, revisedAt = null, showCounts = null, findings = {}, ruleChanges = {}, termNames = {}, termChecks = {}, changes = {}, accountQuestions = null, countWordsAs = COUNT_AS.LEMMAS, separatedForms = [], pickedReadings = {}, judgedAnswers = null, laterAnswers = [], workedOn = {}, firstAnalysis = null, questionWordings = {}, leftAtStop = '', comparedCodes = false, splits = [], goneThrough = [], openedCodes = [], keptBoth = [], leftOutSteps = {}, enoughSteps = {}, allOpenedAt = null, goneBackTo = {}, readAgain = null } = {}) {
    this.help = help; // null until chosen
    this.method = withOwnWord(method); // { id, kind, called } from core/methods.js, or null for a project from before methods
    this.methodNoteSeen = methodNoteSeen; // the one-time note offering a method was answered
    this.step = step; // the route step last open, or null
    this.visitedSteps = new Set(visitedSteps.map((name) => renamedStep(name, method))); // names of the steps opened (design round 29)
    this.workedSteps = new Set(workedSteps.map((name) => renamedStep(name, method))); // names of the steps where work was saved (design round 33: marks show work, not visits)
    this.workedOn = Object.fromEntries(Object.entries(workedOn).map(([name, at]) => [renamedStep(name, method), at])); // { step: when work was last saved there }
    this.workStep = Number.isInteger(workStep) ? workStep : null; // the step of the last real work: where Continue goes (design round 29, part 4)
    // Design round 41 (round 14): the step a memo on the project said to start
    // at next time. Continue follows it until the next real work.
    // Design round 54 (Mayring, inductive, Q1): the selection criterion and
    // the level of abstraction, written before categories are formed.
    // Design round 55: student counts on interpretive screens; null keeps
    // the kind's default (countsByDefault).
    this.showCounts = typeof showCounts === 'boolean' ? showCounts : null;
    this.findings = FindingBook.fromJSON(findings); // design round 55: the kind's own result, written
    this.themeReviews = themeReviewsFrom(themeReviews); // plan 5, week 4: each theme against the whole dataset
    this.selection = { criterion: selection?.criterion ?? '', abstraction: selection?.abstraction ?? '', question: selection?.question ?? '' };
    this.selectionAt = Number.isFinite(selectionAt) ? selectionAt : null; // design round A4: when the criterion or level was last written
    this.selectionBefore = { ...selectionBefore }; // plan 6, week 4: their wording before the revision (core/revision.js)
    this.revisedAt = Number.isFinite(revisedAt) ? revisedAt : null; // when a revision was last settled
    this.plan = plan?.label ? { label: renamedStep(plan.label, method), at: plan.at ?? null } : null;
    this.rounds = rounds; // epic H12: [{ n, at, note, saved }] for each round finished
    // Design round A6: set on a separate analysis of a file that already had
    // one: { label: the first analysis's method, words: de-identified words copied }.
    this.firstAnalysis = firstAnalysis;
    this.deid = Deidentification.fromJSON(deid); // epic B: decisions on words that may identify a student
    this.wordForms = { ...wordForms }; // epic C1: { word: [forms the person added] }
    // Design round 63: count all forms of a word together, or as written;
    // forms the person separated again; readings they picked { form: lemma }.
    this.countWordsAs = Object.values(COUNT_AS).includes(countWordsAs) ? countWordsAs : COUNT_AS.LEMMAS;
    this.separatedForms = [...separatedForms];
    this.pickedReadings = { ...pickedReadings };
    this.stopWordChanges = { added: [...(stopWordChanges.added ?? [])], removed: [...(stopWordChanges.removed ?? [])] }; // epic C3
    this.corpusTools = corpusSettingsOf(corpusTools); // epic C4: settings of the corpus tools, and which were used
    this.computerTools = computerSettingsOf(computerTools); // epic H7: unit, random seed, model read with
    this.coders = CoderWork.fromJSON(coders); // epic F: two coders
    // Plan 7: the final test's own record (core/finalTest.js). Who codes is
    // first taken from the pilot test.
    this.finalCoders = CoderWork.fromJSON(finalCoders ?? { me: this.coders.me, alone: this.coders.alone || Boolean(this.coders.recode || this.coders.partner?.self) });
    this.quotes = QuoteBook.fromJSON(quotes); // epic D1: quotes chosen for the report
    this.studiedWords = [...studiedWords]; // epic D0: words studied in summative content analysis
    this.termNames = { ...termNames }; // design round 61: { word: the search term's own name }
    this.termChecks = { ...termChecks }; // design round 61: { word: { sample: [{ id, hit }], words, bar, drawnAt } }
    // epic D4: the method choices draft as the person edited it, or null;
    // B3: { group key: 'leave' | 'keep' } for groups of fewer than five students,
    // as decided until 29 Dec 2026; since then one decision for all of them:
    // shownTogether, { names, small }, or null (core/columnsTogether.js)
    this.report = { draft: report.draft ?? null, smallGroups: { ...report.smallGroups }, shownTogether: report.shownTogether ?? null, examples: [...(report.examples ?? [])] }; // design round 64: example rows of the analysis table
    this.loopEnded = loopEnded; // { at, round } once the person ended the loop
    this.expectation = expectation; // { text, at } or null
    this.familiarisation = Familiarisation.fromJSON(familiarisation); // whole interviews read before coding
    this.firstSample = firstSample; // design round 42: { students, seed, of, source, done } , null for the whole file, undefined until the file is known
    this.questionWordings = { ...questionWordings }; // { question: what was asked }, written in where the file holds a column name only
    this.codingQuestion = codingQuestion; // design round 9: code one question at a time, or null for all
    this.codingPattern = codingPattern; // design round 31: read one named pattern (its id), the unnamed clusters ('unnamed'), the theoretical sample ('sample'), or null
    this.codingSample = sampleOf(codingSample); // design round 39: the last theoretical sample, { categoryId, name, group, ids, at }
    // Theoretical saturation (design round 5): categories the person judged
    // saturated, { [categoryId]: { at, memo } }, the memo saying why.
    this.saturated = { ...saturated };
    // Judged not saturated yet: the same shape, the memo saying what is missing.
    this.notSaturated = { ...notSaturated };
    this.themesCarried = themesCarried; // one model for themes: old reading-screen themes became codes
    // Reviewing themes (Braun and Clarke's phase 4): per theme, the answers
    // the person checked and found to fit, { [categoryId]: [answerId] }.
    this.judgements = JudgementBook.fromJSON(judgements, { review }); // design round 57: one model; old review marks become judgements
    this.matrix = FrameworkMatrix.fromJSON(matrix, this.judgements); // epic D0: the framework matrix's summaries, kept as judgements since round 57
    this.relations = RelationBook.fromJSON(relations); // theoretical or axial coding: how categories and codes relate
    this.focused = FocusedCodes.fromJSON(focused); // grounded theory: focused codes over the initial ones
    this.hypotheses = HypothesisBook.fromJSON(hypotheses); // quantitative content analysis: hypotheses, or describe only (design round 53)
    // Design round 55: machine-assisted coding runs, { runs, next }; each run
    // { id, at, variable, threshold, codes: { answerId: value }, alpha,
    // groups: [{ group, n, alpha }], share, undone }. Codes and numbers only;
    // the model itself is never kept.
    this.machine = { runs: Array.isArray(machine?.runs) ? machine.runs.filter((r) => r && r.codes) : [], next: Number.isInteger(machine?.next) ? machine.next : 1 };
    this.theories = TheoryBook.fromJSON(theories); // abductive analysis: theories you bring, and the answers that surprise them
    this.explanations = ExplanationBook.fromJSON(explanations); // abductive analysis: what would explain the surprises
    this.history = ProjectHistory.fromJSON(history);
    this.codes = CodeBook.fromJSON(codes, segments); // whole answers, and coded segments (design round 6)
    // Design round 64: a meaning unit stays without a code when it was made
    // by hand, or holds a condensed meaning unit or a relevance mark; saved
    // condensed text moves from the segment into the judgement store.
    this.codes.keepUncoded = (segment) => keepsWithoutCode(segment, this.judgements);
    moveCondensedIn(this.codes, this.judgements);
    this.categories = CategoryBook.fromJSON(categories);
    splitOldTexts(this.method, this.categories);
    this.ruleChanges = changesOf(ruleChanges); // design round 57: the researcher's changes to the kind's rules
    this.changes = ChangeBook.fromJSON(changes); // design round 58: changes that reopen earlier work
    // Design round 59: the question of an answer, set by the workspace that
    // has the file (never saved; the file holds it).
    this.questionOfAnswer = null;
    // Story B1: the student who wrote an answer, set the same way.
    this.studentOfAnswer = null;
    // Design round 59 (Åkerlind 2005): the questions whose answers form one
    // student's account, or null for every question.
    this.accountQuestions = Array.isArray(accountQuestions) && accountQuestions.length ? accountQuestions.map(String) : null;
    this.categories.levelsOf = () => rulesFor(this).levels;
    this.codeCards = CodeCards.fromJSON(codeCards);
    this.codingTimes = CodingTimes.fromJSON(codingTimes);
    this.firstWords = FirstWords.fromJSON(firstWords);
    // Story B1: when each answer last got or lost each code, so a framework
    // cell charted before a recode can be looked at again.
    this.codingChanges = CodingTimes.fromJSON(codingChanges);
    this.suggested = SuggestedCodings.fromJSON(suggested); // design round 30: codings applied from a suggestion
    this.memos = MemoBook.fromJSON(memos);
    // Challenge decisions per code: { code: { notThis: [answerId], kept: [answerId] } }
    this.challenges = Object.fromEntries(Object.entries(challenges).map(([code, d]) => [code, { notThis: [...(d.notThis ?? [])], kept: [...(d.kept ?? [])] }]));
    // Codes brought in from a KODER column, which codes a whole student:
    // [{ answerIds, codes }], one entry per student. Challenge uses it to
    // count each such student once, by one answer.
    this.broughtIn = broughtIn.map(({ answerIds, codes: c }) => ({ answerIds: [...answerIds], codes: [...c] }));
    // Codes from the file the person chose to leave out, same shape, so a
    // later visit does not ask about them again.
    this.codesLeftOut = codesLeftOut.map(({ answerIds, codes: c }) => ({ answerIds: [...answerIds], codes: [...c] }));
    this.similarOpen = similarOpen; // similar answers opened for good
    // Reading in the code-first way goes by whole answers, not paragraphs.
    this.readAnswers = new Set(readAnswers);
    // Design round 64: answers the person moved on from, the residue's
    // "judged" (opened is not judged). Saves from before count every read answer.
    this.judgedAnswers = new Set(judgedAnswers ?? readAnswers);
    // Plan 6, week 3: answers first opened or coded on a method's later coding
    // step, such as Indexing (core/codingPasses.js).
    this.laterAnswers = new Set(laterAnswers);
    this.onLaterCoding = () => false; // set by the workspace, never saved
    this.allOpenedAt = Number.isFinite(allOpenedAt) ? allOpenedAt : null; // when every answer to code had been gone through: later changes are going back (core/changedToday.js)
    this.goneBackTo = { ...goneBackTo }; // { answerId: { from, at } }, the first and last change made there that day by going back
    this.readAgain = readAgainFrom(readAgain); // answers read again, picked at random (core/readAgain.js)
    this.comparedCodes = Boolean(comparedCodes); // the answers were read code by code, since the last coding round began
    this.splits = new CodeSplits(splits); // the codes split from another one
    this.openedCodes = new Set(openedCodes); // the codes whose answers were opened (project/coding.js)
    this.keptBoth = new KeptBoth(keptBoth); // the pairs of codes compared and both kept
    this.goneThrough = new Set(goneThrough); // the answers gone through after a split (changes.js, goneThroughKey)
    this.leftOutSteps = Object.fromEntries(Object.entries(leftOutSteps).map(([name, { at, reason = '' }]) => [renamedStep(name, method), { at, reason }])); // steps left out on purpose (ui/leaveOutStep.js)
    this.enoughSteps = Object.fromEntries(Object.entries(enoughSteps).map(([name, { at, reason = '', workedAt }]) => [renamedStep(name, method), { at, reason, ...(workedAt && { workedAt }) }])); // steps the person decided are enough (ui/enoughForYou.js)
    this.leftAtStop = leftAtStop; // what the last step with work still had left, for the project card
    this.currentAnswer = currentAnswer;
    this.readingWays = ReadingWays.fromJSON(readingWays); // epic E1: how each answer was first reached
  }

  // A project saved before design round 63 counted words as written, and
  // keeps doing so until the person changes the setting.
  static fromJSON(json) { return new Project({ countWordsAs: COUNT_AS.FORMS, ...(json ?? {}) }); }

  // The method's own nouns for a code and a group of codes (methodWords.js).
  get words() { return wordsFor(this.method); }
  get codeNoun() { return codeNoun(this.method); }

  get chosen() { return this.help !== null; }

  // Epic H1: the method and kind, how the computer helps (help), and what
  // groups of codes are called. Also sets the help.
  // tools: switches set on the method screen ("I'll choose the tools
  // myself"); other methods start with none.
  // pending: 'kind' or 'approach' while that question waits until step 2
  // (round 79); the route meanwhile is the method's first kind's.
  chooseMethod({ id, kind, called, help, label, tools = {}, pending = null }, expectationText = '') {
    const wasPending = Boolean(this.method?.pending);
    const first = this.method === null || wasPending;
    const otherLoop = !first && (id !== this.method.id || kind !== this.method.kind);
    const resets = this.methodResets;
    this.method = { id, kind, called, tools: { ...tools }, added: [], ...(pending ? { pending } : {}) };
    if (wasPending) this.firstSample = undefined; // drawn for the way now chosen
    this.methodNoteSeen = true;
    this.step = null; // the new route starts at its first step
    this.visitedSteps = new Set();
    this.workStep = null;
    this.plan = null; // a plan names a step of the old route
    this.leftOutSteps = {};
    this.enoughSteps = {};
    if (otherLoop) { this.rounds = []; this.loopEnded = null; }
    if (!first && !this.readAnswers.size && !this.codes.byAnswer.size) this.firstSample = undefined; // design round 42: drawn again for the new method // another method's loop starts at round 1
    this.history.add(`${first ? 'Chose' : 'Changed'} the method: ${label}`, { ...METHOD, flag: resets.length ? `Back to this method’s defaults: ${resets.join('; ')}. The codes stay.` : '' });
    if (this.help === null) this.history.add(`Chose when the computer helps: ${HELP_NAMES[help]}`, METHOD);
    else if (help !== this.help) this.history.add(`Switched when the computer helps to: ${HELP_NAMES[help]}`, METHOD);
    this.help = help;
    this.notePreconceptions(expectationText);
  }

  // What choosing a method again puts back to its defaults: tools switched
  // in the Method panel and steps added from other methods, in words.
  get methodResets() {
    if (!this.method) return [];
    const tools = Object.entries(this.method.tools ?? {}).map(([id, on]) => `${toolById(id)?.name ?? id} switched ${on ? 'on' : 'off'}`);
    const added = (this.method.added ?? []).map(([id, kind]) => {
      const method = methodById(id);
      return `the steps of ${method ? `${method.name}, ${kindOf(method, kind).name}` : id} added`;
    });
    return [...tools, ...added];
  }

  // Epic H5: a tool switched on or off in the Method panel. reason: why the
  // method's authors leave it out, when they do; the audit trail keeps it
  // as a note, and nothing is blocked. "Similar answers while reading" is
  // how the computer helps.
  switchTool(tool, on, { name, reason = null }) {
    const flag = reason && on ? leftOut(reason) : '';
    if (tool === 'similar') {
      this.help = on ? HELP.WHILE : HELP.AFTER;
      this.history.add(`Switched when the computer helps to: ${HELP_NAMES[this.help]}`, { ...METHOD, flag });
      return;
    }
    this.method.tools = { ...this.method.tools, [tool]: on };
    this.history.add(`Switched ${on ? 'on' : 'off'} ${name}${on ? '' : '; what was made with it is kept'}`, { ...METHOD, flag });
  }

  // A step the person decides not to do, with their reason or none.
  leaveOutStep(label, reason = '') {
    this.leftOutSteps = { ...this.leftOutSteps, [label]: { at: Date.now(), reason: reason.trim() } };
    this.history.add(`Left out the step “${label}”`, { ...METHOD, note: reason });
  }

  includeStep(label) {
    const { [label]: _, ...others } = this.leftOutSteps;
    this.leftOutSteps = others;
    this.history.add(`Included the step “${label}” again`, METHOD);
  }

  // Session 1C (30 Dec 2026): the person's own judgement that a step is enough
  // though work is left, or nobody can count it. left: what was left then, in
  // words. It stands until they continue the step; work done there since is
  // noted beside it, so the date never covers later work.
  // evidence: what the person had to go by, such as answers read again.
  decideEnough(label, { reason = '', left = '', evidence = '' } = {}) {
    this.enoughSteps = { ...this.enoughSteps, [label]: { at: Date.now(), reason: reason.trim() } };
    this.history.add(`Decided that the step “${label}” is enough${left ? `, with ${left}` : ''}${evidence ? `, ${evidence}` : ''}`, { ...METHOD, note: reason });
  }

  // The reason, written after the decision and kept with it in the audit trail.
  explainEnough(label, reason) {
    const decided = `Decided that the step “${label}” is enough`;
    this.enoughSteps = { ...this.enoughSteps, [label]: { ...this.enoughSteps[label], reason: reason.trim() } };
    const last = this.history.entries.at(-1);
    if (last?.text.startsWith(decided) && !last.note) last.note = reason.trim();
    else this.history.add(decided, { ...METHOD, note: reason });
  }

  continueStep(label) {
    const { [label]: _, ...others } = this.enoughSteps;
    this.enoughSteps = others;
    this.history.add(`Continued the step “${label}”`, METHOD);
  }

  // Work was saved on the step with this name.
  noteWorkOn(label) {
    this.workedSteps.add(label);
    this.workedOn = { ...this.workedOn, [label]: Date.now() };
    const enough = this.enoughSteps[label];
    if (enough && !enough.workedAt) this.enoughSteps = { ...this.enoughSteps, [label]: { ...enough, workedAt: Date.now() } };
  }

  // Epic H5: the steps of another method join the route; names follow the
  // first method. A step that brings a tool the first method's authors
  // leave out is kept, and the audit trail says so (epic H6).
  addSteps(methodId, kindId, label) {
    this.method.added = [...(this.method.added ?? []), [methodId, kindId]];
    const base = presetFor(this.method.id, this.method.kind);
    const against = [...new Set(presetFor(methodId, kindId).steps.map(([, tool]) => tool))]
      .filter((tool) => base.tools[tool]?.state === TOOL_STATE.OFF && this.method.tools[tool] === undefined)
      .map((tool) => `${toolById(tool).name}: ${base.tools[tool].reason}`);
    this.history.add(`Added the steps of ${label}`, { ...METHOD, flag: against.length ? leftOut(against.join(' ')) : '' });
  }


  // A project from before methods keeps its tools; the note is shown once.
  get offerMethod() { return this.method === null && !this.methodNoteSeen; }

  notNowMethod() { this.methodNoteSeen = true; }


  // Round 18 walk cause 3 (Lane B): the overview said "You have read 800",
  // the step list "0 of 200 students read", the data panel "68% read". Every
  // count of what was read uses this one set: answers opened while coding and
  // answers read in Familiarisation. (Group tables still count students read
  // while coding: reading without coding says nothing about a code's absence.)
  readIds() { return new Set([...this.readAnswers, ...this.familiarisation.seen]); }

  toJSON() {
    return {
      routes: ROUTES_VERSION,
      help: this.help,
      method: this.method,
      methodNoteSeen: this.methodNoteSeen,
      step: this.step,
      visitedSteps: [...this.visitedSteps],
      workedSteps: [...this.workedSteps],
      workedOn: this.workedOn,
      workStep: this.workStep,
      plan: this.plan ? { label: this.plan.label, at: this.plan.at } : null,
      selection: this.selection,
      selectionAt: this.selectionAt,
      selectionBefore: this.selectionBefore,
      revisedAt: this.revisedAt,
      showCounts: this.showCounts,
      findings: this.findings.toJSON(),
      ruleChanges: this.ruleChanges,
      changes: this.changes.toJSON(),
      accountQuestions: this.accountQuestions,
      themeReviews: this.themeReviews,
      rounds: this.rounds,
      loopEnded: this.loopEnded,
      deid: this.deid,
      firstAnalysis: this.firstAnalysis,
      wordForms: this.wordForms,
      countWordsAs: this.countWordsAs,
      separatedForms: this.separatedForms,
      pickedReadings: this.pickedReadings,
      stopWordChanges: this.stopWordChanges,
      corpusTools: this.corpusTools,
      computerTools: this.computerTools,
      coders: this.coders,
      finalCoders: this.finalCoders,
      quotes: this.quotes.toJSON(),
      studiedWords: this.studiedWords,
      termNames: this.termNames,
      termChecks: this.termChecks,
      report: this.report,
      expectation: this.expectation,
      theories: this.theories.toJSON(),
      explanations: this.explanations.toJSON(),
      hypotheses: this.hypotheses.toJSON(),
      machine: this.machine,
      focused: this.focused.toJSON(),
      familiarisation: this.familiarisation.toJSON(),
      relations: this.relations.toJSON(),
      saturated: this.saturated,
      notSaturated: this.notSaturated,
      themesCarried: this.themesCarried,
      judgements: this.judgements.toJSON(),
      history: this.history.toJSON(),
      codes: this.codes.toJSON(),
      segments: this.codes.segmentsJSON(),
      categories: this.categories.toJSON(),
      challenges: this.challenges,
      broughtIn: this.broughtIn,
      codesLeftOut: this.codesLeftOut,
      codeCards: this.codeCards.toJSON(),
      codingTimes: this.codingTimes.toJSON(),
      firstWords: this.firstWords.toJSON(),
      codingChanges: this.codingChanges.toJSON(),
      suggested: this.suggested.toJSON(),
      memos: this.memos.toJSON(),
      similarOpen: this.similarOpen,
      readAnswers: [...this.readAnswers],
      judgedAnswers: [...this.judgedAnswers],
      laterAnswers: [...this.laterAnswers],
      leftOutSteps: this.leftOutSteps,
      enoughSteps: this.enoughSteps,
      leftAtStop: this.leftAtStop,
      allOpenedAt: this.allOpenedAt,
      goneBackTo: this.goneBackTo,
      readAgain: this.readAgain,
      comparedCodes: this.comparedCodes,
      splits: this.splits.toJSON(),
      goneThrough: [...this.goneThrough],
      openedCodes: [...this.openedCodes],
      keptBoth: this.keptBoth.toJSON(),
      currentAnswer: this.currentAnswer,
      readingWays: this.readingWays.toJSON(),
      questionWordings: this.questionWordings,
      codingQuestion: this.codingQuestion,
      codingPattern: this.codingPattern,
      codingSample: this.codingSample,
      firstSample: this.firstSample,
    };
  }
}

// The methods kept in core/project/, one file per area of work.
for (const part of [ProjectWords, ProjectTheory, ProjectExplanations, ProjectReview, ProjectCodebook, ProjectCoding, ProjectSplitting]) {
  const { constructor, ...methods } = Object.getOwnPropertyDescriptors(part.prototype);
  Object.defineProperties(Project.prototype, methods);
}
