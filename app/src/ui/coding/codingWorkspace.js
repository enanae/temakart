// The coding screen: the researcher reads whole answers and codes them.
// Faculty and year stay hidden. When the computer helps after coding,
// similar answers are sealed until she opens them; when it helps while she
// reads, they are open. Every decision goes to the project history. Saves
// after every change, like the themes do. The route (epic H4) moves
// between this screen and the reading screen.
//
// Every change re-draws the tab, so the workspace puts focus back on the
// control that had it and tells screen readers what happened.
import { rulesFor } from '../../core/kindRules.js';
import { isShortSurvey, questionsOf, questionsLine } from '../../core/surveyFit.js';
import { dataShape } from '../../core/dataShape.js';
import { renderHypothesesTab } from './hypothesesTab.js';
import { otherValues, variableOf } from '../../core/variables.js';
import { howItReadsHtml, wireHowItReads } from './howItReads.js';
import { markRail, markRailThings, watchWidth } from '../frameRail.js';
import { $, esc } from '../dom.js';
import { cueMotion, playCue } from '../motion.js';
import { waitingWords } from '../computerWait.js';
import { plural } from '../plural.js';
import { HELP } from '../../core/project.js';
import { SCREENS } from '../../core/route.js';
import { RouteNav, renderLaterStep, renderPreconceptionsStep, tidyToolHeading } from '../routeBar.js';
import { saveSession } from '../../core/session.js';
import { answersFromUnits, answerVectors, blindNumbers, mixedOrder } from '../../core/answers.js';
import { searchVector, closestAnswers, searchedWith } from '../../core/closeToCode.js';
import { carryThemesIntoCodes } from '../../core/themes.js';
import { renderPatternsTab } from './patternsTab.js';
import { quoteText, wordsIn } from '../../core/quotes.js';
import { VarietyTracker } from '../../core/variety.js';
import { dot } from '../../core/neighbours.js';
import { MeaningStatus } from '../meaningStatus.js';
import { renderDeidentifyStep } from '../deidentifyStep.js';
import { renderReportStep, renderOutputs } from '../reportStep.js';
import { refreshWordsToCheck } from '../shownText.js';
import { wireSelectionBar } from '../selectionBar.js';
import { LoopBar } from '../loopBar.js';
import { WAYS } from '../../core/readingWays.js';
import { SAMPLE, sampleIds, sampleWhere, sampleWhich, TOWARD } from '../../core/theoreticalSampling.js';
import { CHANGE_SCOPE, readingChange } from './changeBar.js';
import { SURPRISE_SCOPE } from '../../core/theories.js';
import { changeName } from '../../core/changes.js';
import { RELIABILITY, addTheirs, sideBySide, groupingKey, recordGrouping } from '../../core/coders.js';
import { groupStudents, groupsByStudent } from '../../core/groups.js';
import { isOrdinal } from '../../core/categories.js';
import { spotCheck } from '../../core/machineCoding.js';
import { machineQuestions } from './machineView.js';
import { UNNAMED, patternById, patternsOfRun, scopeAnswerIds } from '../../core/patterns.js';
import { renderSaturationTab } from './saturationTab.js';
import { placeProjectBox, showMemoCount, projectButtonsHtml, projectPanelsHtml, renderMemosPage, wireProjectBar } from '../projectBar.js';
import { renderReadCodeTab } from './readCodeTab.js';
import { snapToWords } from './parts.js';
import { renderCodebookTab } from './codebookTab.js';
import { renderRelateTab } from './relateTab.js';
import { renderNoCodeTab } from './noCodeTab.js';
import { renderSelectiveTab } from './selectiveTab.js';
import { renderReviewTab } from './reviewTab.js';
import { renderFocusedTab } from './focusedTab.js';
import { renderFamiliariseTab } from './familiariseTab.js';
import { renderCategoriesTab } from './categoriesTab.js';
import { renderFlaggedTab } from './flaggedTab.js';
import { renderCompareTab } from './compareTab.js';
import { renderWordsTab } from './wordsTab.js';
import { renderHomeTab } from './homeTab.js';
import { renderMatrixTab } from './matrixTab.js';
import { renderCodersTab } from './codersTab.js';
import { codingFileSheets, readCodingFile, sameInterviewFile, restoreOwnCoding, bringInPartner, disagreements, settle, setOverlap, setSample, recodeSample, undoRecode, compareWithFirstCoding, defaultSampleSize, sampleProgress, usedInEarlierRounds, setBar } from '../../core/coders.js';
import { closeButNotCoded, codedButUnlike, closenessWithin, closestOtherCode, pickAnswers, groupSameText } from '../../core/challenge.js';
import { SharedWords } from '../../core/sharedWords.js';
import { aboutOf, wireMemoBlocks } from '../memoBlock.js';
import { readSheets } from '../../file/workbook.js';
import { readCodebook, readSearchTerms, findExampleAnswer, codebookFileSheets, codeMemos } from '../../core/codebookFile.js';
import { readQdc } from '../../core/refiQda.js';
import { writeSheets } from '../../file/workbook.js';
import { answerFingerprints } from '../../core/fingerprint.js';
import { methodById, kindOf, groupWords, propertiesLabel } from '../../core/methods.js';
import { saveFile, datedName } from '../saveFile.js';
import { fitBench, watchBench, keepInView, watchLists } from '../bench.js';
import { deidSheet, readDeidSheet, applySharedDeid } from '../../core/sharedDeid.js';
import { projectTexts } from '../../core/deidentify.js';

const CLOSE_PAGE = 10; // answers close to a code shown at a time

const TABS = [
  ['home', 'Project overview', renderHomeTab],
  ['code', 'Read and code', renderReadCodeTab],
  ['codebook', 'Codebook', renderCodebookTab],
  ['focused', 'Focused coding', renderFocusedTab],
  ['familiarise', 'Familiarisation', renderFamiliariseTab],
  ['categories', 'Group codes into categories', renderCategoriesTab],
  ['challenge', 'Negative cases', renderFlaggedTab],
  ['compare', 'Compare groups', renderCompareTab],
  ['words', 'Word frequencies', renderWordsTab],
  ['saturation', 'Saturation', renderSaturationTab],
  ['coders', 'Second coder', renderCodersTab],
  ['hypotheses', 'Hypotheses', renderHypothesesTab],
  ['matrix', 'Framework matrix', renderMatrixTab],
  ['relate', 'Relate categories and codes', renderRelateTab],
  ['nocode', 'Answers no code fits', renderNoCodeTab],
  ['selective', 'Selective coding', renderSelectiveTab],
  ['review', 'Reviewing themes', renderReviewTab],
  ['outliers', 'Outliers', renderFlaggedTab],
  ['patterns', 'Clusters and topic models', renderPatternsTab],
];
const SIMILAR_SHOWN = 5;

export class CodingWorkspace {
  // session: from loadSession; its project holds codes and history.
  // shown: the group columns (hidden here, named in the meta line).
  // route: { steps, step, onOpenStep, onStepChange }, see ui/routeBar.js.
  // opening: a kept project opens on its overview (design round 9);
  // 'memos' opens the Memos page instead (design round 13).
  constructor(container, { corpus, session, key, fileName, shown, onNewFile, method, route, consent = null, opening = false, readOne = null, watch = null, modelInUse = () => null, modelChoice = () => ({}) }) {
    this.container = container;
    this.watch = watch; // the page's NetworkWatch, for clustering jobs (design round 15)
    this.modelInUse = modelInUse; // the id of the model that read the file, or null
    this.modelChoice = modelChoice; // { models, inUse, onSwitchModel }: choosing the model in place (design round 30)
    this.readOne = readOne; // reads one text with the embedding model (design round 14)
    this.corpus = corpus;
    this.session = session;
    this.project = session.project;
    this.key = key;
    this.fileName = fileName;
    this.consent = consent; // { column, rows } left out for saying no to consent
    this.hidden = shown;
    this.onNewFile = onNewFile;
    this.method = method; // see wireProjectBar
    this.routeNav = new RouteNav({ ...route, screen: SCREENS.CODING });
    this.loopBar = new LoopBar(this);
    this.answers = answersFromUnits(corpus.units);
    this.indexById = new Map(this.answers.map((a, i) => [a.id, i]));
    this.project.familiarisation.carryOver(this.answers); // round 16 cause A: one reading record
    this.project.questionOfAnswer = (id) => this.answers[this.indexById.get(id)]?.question;
    this.project.studentOfAnswer = (id) => { const a = this.answers[this.indexById.get(id)]; return a ? String(a.personId) : null; }; // story B1
    this.sampleDrawn = this.project.ensureFirstSample(this.answers.map((a) => a.personId)); // design round 42, saved on mount
    carryThemesIntoCodes(this.project, session.themes, (unitId) => corpus.unit(corpus.indexOf(unitId))?.answerId);
    this.numbers = blindNumbers(this.answers.map((a) => a.personId));
    this.sharedWords = new SharedWords(this.answers.map((a) => a.text));
    this.challengeCode = null;
    this.compareBy = shown.slice(0, 1); // the first group, such as Faculty
    this.compareChoice = null; // { category, group } or { category, student }
    this.meaningStatus = new MeaningStatus(container);
    // Clusters waiting in Familiarisation turn into the list in file order.
    this.meaningStatus.onFailed = () => { if (this.container.querySelector('.famWaiting')) this.render(); };
    this.variety = null;
    this.vectors = null;
    if (corpus.hasMeaning) this.useMeaning();
    this.order = mixedOrder(this.answers.map((a) => a.id));
    this.placeInOrder = new Map(this.order.map((i, place) => [i, place]));
    this.current = this.indexById.get(this.project.currentAnswer) ?? this.nextInMixedOrder(null) ?? 0;
    this.trail = []; // answers visited, for Back
    const first = this.routeNav.firstTab() ?? { tab: 'code' };
    this.tab = opening ? (opening === 'memos' ? 'memos' : 'home') : first.tab;
    this.openedHere = null; // the answer whose similar answers are open just now
    this.categoryView = 'board';
    this.wordsView = 'counts'; // epic C5: the Words step shows counts or the concordance
    if (first.view) this.setView(first.tab, first.view);
    this.chosenCode = null; // the code in a category whose "Move to" line is showing
    this.picked = []; // loose codes pressed together (design round 28)
    this.peekCode = null; // the code whose small card is open on the answer
    this.part = null; // { anchor, end }: the sentences chosen in the answer (design round 6)
    this.bookCode = null; // the code shown in the Codebook tab
    this.bookPanel = null; // null, 'answers', 'example', 'merge' or 'split'
    this.memoWriting = null; // { key, draft }: the memo being written
    this.lastMove = 'mixed'; // 'mixed' or 'different': the filled move button
    this.bookReport = null; // what the last codebook file brought in
    if (!opening) this.markRead(this.current);
    this.workStep = this.project.workStep ?? this.routeNav.current; // the step of the last real work, kept with the project (re-entry walk; design round 29)
    this.mount();
    this.announce();
  }

  // ---- the model's part ----
  useMeaning() {
    this.vectors = answerVectors(this.answers, this.corpus.vectors);
    const read = [...this.project.readAnswers].map((id) => this.indexById.get(id)).filter((i) => i !== undefined);
    this.variety = new VarietyTracker(this.vectors, read);
  }

  get hasMeaning() { return this.variety !== null; }

  // Called by main.js when the model has read every paragraph.
  meaningReady() {
    const waiting = this.tab === 'familiarise' && Boolean(this.container.querySelector('.famWaiting'));
    this.useMeaning();
    this.render();
    this.say(waiting ? 'The answers are now shown in clusters.' : 'Next most different is ready.');
  }

  // The closest answers from other students, best first: [[index, similarity]].
  similarTo(i) {
    if (!this.hasMeaning) return [];
    const own = this.answers[i].personId;
    return this.answers
      .map((a, j) => [j, a.personId === own ? -Infinity : dot(this.vectors[i], this.vectors[j])])
      .filter(([, s]) => s > -Infinity)
      .sort((a, b) => b[1] - a[1])
      .slice(0, SIMILAR_SHOWN);
  }

  // ---- screen ----
  mount() {
    this.container.innerHTML = `<section class="work coding">
      ${this.routeNav.html()}
      <div class="workInfo">
        <span class="viewSlot" id="viewSlot"></span>
        <span class="progress" id="progress"></span>
        ${projectButtonsHtml()}
      </div>
      <div class="projectPanels">${projectPanelsHtml(this.project)}</div>
      <div id="tabBody"></div>
      <p class="srOnly" id="announce" aria-live="polite"></p>
    </section>`;
    this.routeNav.wire(this.container, this);
    placeProjectBox($('.work', this.container));
    showMemoCount(this.container, this.project);
    watchWidth(() => markRail(this.container, this));
    watchBench(this.container);
    watchLists(this.container);
    $('#newFile').onclick = this.onNewFile;
    wireSelectionBar(this);
    this.projectBar = wireProjectBar(this.container, {
      steps: () => this.routeNav?.steps ?? [],
      project: this.project,
      method: this.method,
      explain: { html: () => howItReadsHtml(this), wire: (box) => wireHowItReads(box, this) },
      memoTarget: (about) => this.memoTarget(about),
      onChange: () => this.changed(),
      openMemos: () => this.showTab('memos', 'memoText'),
      outputs: (box, draw) => renderOutputs(box, this, draw), // design round 35
    });
    if (this.sampleDrawn) { this.sampleDrawn = false; this.save(); }
    this.render();
  }

  // Design round 13 (5A): the Overview button in the step header opens
  // the Project overview, which lists the steps with how far each is.
  showOverview() { this.showTab('home', 'homeTitle'); }

  showTab(tab, focusKey = null) {
    this.tab = tab;
    this.closeFor = null; // a search asked for from a code lasts until another step or tab opens
    this.projectBar?.close();
    if (focusKey) this.focusNext(focusKey);
    this.render();
  }

  render() {
    const focusKey = this.takeFocusRequest() ?? document.activeElement?.closest?.('#tabBody [data-focus]')?.dataset.focus;
    refreshWordsToCheck(this);
    this.routeNav.follow(this.container, this.tab);
    const progress = $('#progress', this.container);
    progress.hidden = this.tab !== 'code'; // one count, on the coding step only
    progress.textContent = `${this.project.readAnswers.size.toLocaleString('en-GB')} of ${this.answers.length.toLocaleString('en-GB')} answers read`;
    document.onkeydown = null; // each tab sets its own keys
    this.partTools = null; // set by the coding step, for the selection bar's Code
    $('#viewSlot', this.container).innerHTML = ''; // reading steps put the List or Map switch here (epic G2)
    $('#viewSlot', this.container).classList.remove('withScope'); // and, on a phone, the choice of answers (design round 21)
    const body = $('#tabBody', this.container);
    $('.work', this.container).classList.toggle('atHome', this.tab === 'home');
    // Design round 13 (4A): Memos is a page of its own, reached from the
    // Project menu on any step; it has its own heading unless the method
    // still lists it as a step.
    const memosPage = this.tab === 'memos' && !this.routeNav.steps.some((s) => s.tool === 'memos');
    $('.work', this.container).classList.toggle('offRoute', memosPage);
    if (this.tab === 'later') renderLaterStep(body, this.routeNav.step);
    else if (this.tab === 'preconceptions') renderPreconceptionsStep(body, this);
    else if (this.tab === 'memos') renderMemosPage(body, this, memosPage);
    else if (this.tab === 'deidentify') renderDeidentifyStep(body, this);
    else if (this.tab === 'report') renderReportStep(body, this);
    else TABS.find(([id]) => id === this.tab)[2](body, this);
    tidyToolHeading(body, this.routeNav.step, this);
    markRail(this.container, this); // after the step draws: what it records on arrival shows at once (round 16 cause A)
    markRailThings(this.container, this);
    this.loopBar.draw(); // on the overview, under the steps
    // Round 6 (T6): one filled main button. Where the step has its own main
    // move (Next answer), or can't work yet and offers the step that makes
    // what it needs (design round 25), Next step is drawn in outline.
    $('#nextStep', this.container)?.classList.toggle('second', Boolean($('#nextInOrder, .readyLine.withMove', body)));
    this.wireMemos($('#tabBody', this.container));
    this.projectBar.refresh();
    fitBench(this.container, `${this.routeNav.current}|${this.tab}`); // design round 32: a workbench fits the window, its panes scroll
    if (focusKey) this.refocus(focusKey);
    playCue(this.container); // Lane D: what the person just did is shown where it went
  }

  // Opens the route's step for a tab, so the route row shows it; a tab
  // that is no step of the route opens on its own.
  openStepWithTab(tab) {
    const at = this.stepIndexWithTab(tab);
    if (at >= 0) this.routeNav.open(at, this);
    else this.showTab(tab);
  }

  stepIndexWithTab(tab) {
    return this.routeNav.steps.findIndex((s) => s.home?.screen === SCREENS.CODING && s.home.tab === tab);
  }

  // Lane A, A2 (9 Dec): a door that leaves the step says where it goes
  // (Norman: knowledge in the world). The step that holds the tab, when it
  // is not the step the person is on; else null (the tab opens in place).
  stepAwayWithTab(tab) {
    const at = this.stepIndexWithTab(tab);
    const step = this.routeNav.steps[at];
    return at >= 0 && step !== this.routeNav.step ? step.label : null;
  }

  // The words of "Find answers close to this code": the same everywhere,
  // naming the step it opens when that step is another one.
  closeSearchLabel() {
    const away = this.stepAwayWithTab('challenge');
    return away ? `Find answers close to this code in “${esc(away)}”` : 'Find answers close to this code';
  }

  focusNext(key) { this.focusRequest = key; }

  takeFocusRequest() {
    const key = this.focusRequest;
    this.focusRequest = null;
    return key;
  }

  refocus(key) {
    let target = $(`#tabBody [data-focus="${CSS.escape(key)}"]`, this.container);
    // After the last decision in a challenge list, focus lands on its end note.
    if (!target && /^(addCode|notThis)$/.test(key)) target = $('#tabBody [data-focus="closeEnd"]', this.container);
    if (!target && /^(keepCode|removeCode)$/.test(key)) target = $('#tabBody [data-focus="unlikeEnd"]', this.container) ?? $('#challengeCode', this.container);
    if (!target || target.disabled) target = $('#nextInOrder', this.container);
    target?.focus({ preventScroll: true });
    // A text box drawn again (for example when the computer finishes
    // reading) keeps the caret at the end of what was typed.
    if (target?.matches('textarea, input[type=text], input:not([type])')) target.setSelectionRange(target.value.length, target.value.length);
  }

  say(text) { $('#announce', this.container).textContent = text; }

  changed() {
    this.changedInPlace();
    this.render();
  }

  // Work saved by a part that draws itself (Pattern detection's clusters):
  // the same as changed(), without drawing the tab again, but the list of
  // steps and Next follow the work (Ane, 8 Dec: all clusters read and
  // named, yet Next stayed plain until the screen was opened again).
  changedInPlace() {
    this.workStep = this.routeNav.current; // re-entry walk: Continue goes back to real work, not a look
    this.project.workStep = this.workStep;
    const label = this.routeNav.steps[this.workStep]?.label;
    if (label) this.project.workedSteps.add(label); // design round 33: the step's mark shows work, not a visit
    this.project.noteWork(); // design round 41: work after a plan ends it
    this.save();
    markRail(this.container, this);
  }

  // Saves without re-drawing, for text typed into a field.
  save() {
    showMemoCount(this.container, this.project);
    this.project.currentAnswer = this.answers[this.current].id;
    saveSession(this.key, {
      themes: this.session.themes,
      read: this.session.read,
      current: this.session.current,
      project: this.project,
      about: { fileName: this.fileName, savedAt: Date.now() },
    });
  }

  // ---- answers and students ----
  answer(i) { return this.answers[i]; }

  studentName(i) { return this.personName(this.answers[i].personId); }

  // One name per student in Read and code, the history and Compare.
  personName(personId) { return `Student ${this.numbers.get(personId)}`; }

  // In Compare, where groups are shown, the name also says where the
  // student is in the file, so answers can be found again in the sheet.
  // How the audit trail names an answer a quote is from (epic D1).
  quoteWho(answerId) {
    const i = this.indexById.get(answerId);
    return i === undefined ? `answer ${answerId}` : `${this.studentName(i).toLowerCase()}'s answer`;
  }

  personInFile(personId) { return `${this.personName(personId)} · ${personId} in the file`; }

  // The same student's other answers, in file order.
  otherAnswers(i) {
    const { personId, id } = this.answers[i];
    return this.answers.map((a, j) => j).filter((j) => this.answers[j].personId === personId && this.answers[j].id !== id);
  }

  studentOf(answerId) { return this.answers[this.indexById.get(answerId)]?.personId ?? answerId; }

  announce() {
    const answer = this.answers[this.current];
    const prompt = answer.question ? `, ${this.corpus.questionName(answer.question).toLowerCase()}` : '';
    this.say(`Answer from ${this.studentName(this.current).toLowerCase()}${prompt}.`);
  }

  // ---- moving ----
  isRead(i) { return this.project.readAnswers.has(this.answers[i].id); }

  markRead(i) {
    this.project.readAnswers.add(this.answers[i].id);
    this.variety?.markRead(i);
  }

  // way: how the answer was reached (core/readingWays.js), for the
  // new-codes curve.
  // Opens the whole answer a paragraph belongs to (from the uses of a
  // word).
  openParagraph(id) { this.go(this.indexById.get(this.corpus.unit(this.corpus.indexOf(id)).answerId)); }

  go(i, { remember = true, way = WAYS.OTHER } = {}) {
    const fresh = i !== this.current;
    this.project.readingWays.note(this.answers[i].id, way);
    if (remember && i !== this.current) this.trail.push(this.current);
    // Design round 30: leaving an answer keeps the codes applied to it from
    // suggestions; their chips are drawn as the person's own from now on.
    if (i !== this.current && this.answers[this.current]) this.project.suggested.see(this.answers[this.current].id);
    this.current = i;
    this.openedHere = null; // similar answers seal again for the next answer
    this.peekCode = null;
    this.part = null;
    if (this.memoWriting?.key.startsWith('answer|')) this.memoWriting = null;
    this.markRead(i);
    this.finishSpotCheck();
    this.tab = 'code';
    if (fresh) cueMotion('#tabBody .answer .meta'); // design round 64: a new student, marked where the eye starts
    this.changed();
    this.announce();
    // In the short-answer list the row being coded is kept in view (design round 13).
    const row = $('.answerList .here', this.container);
    if (row) { keepInView(row); return; }
    const answerBox = $('.answer', this.container);
    if (answerBox?.closest('.work.fit')) answerBox.scrollTop = 0; // a new answer starts at its top
    else if (answerBox && answerBox.getBoundingClientRect().top < 0) answerBox.scrollIntoView({ block: 'start' });
  }

  // Design round 42: whether a student is in the first sample, while there
  // is one (every student otherwise).
  inSample(personId) {
    const sample = this.project.activeSample;
    if (!sample) return true;
    if (this.sampleSet?.from !== sample) this.sampleSet = { from: sample, set: new Set(sample.students) };
    return this.sampleSet.set.has(personId);
  }

  // The answers of the first sample, or all answers when there is none.
  sampleAnswers() {
    return this.project.activeSample ? this.answers.filter((a) => this.inSample(a.personId)) : this.answers;
  }

  // Design round 42: from the first sample to the remaining answers, on
  // the coding step.
  codeRemaining() {
    this.project.codeRemainingAnswers();
    this.save();
    this.focusNext('codeField'); // round 15 per-action check: the move ends in the code field, not on a button that is gone
    this.openStepWithTab('code');
    const i = this.nextInMixedOrder();
    if (i !== null) this.go(i);
    this.say('Coding the remaining answers. Every step now counts the whole file.');
  }

  // Design round 9: whether an answer is in the question being coded.
  inScope(i) {
    const pattern = this.patternScope();
    if (pattern) return pattern.set.has(this.answers[i].id);
    if (!this.inSample(this.answers[i].personId)) return false;
    const question = this.project.codingQuestion;
    return question === null || this.answers[i].question === question;
  }

  // Design round 31: the pattern being read in Pattern refinement, as
  // { pattern (null for the unnamed clusters), ids in reading order, set },
  // or null when no pattern is chosen (or it was unnamed since).
  patternScope() {
    const scope = this.project.codingPattern;
    if (scope === null) return null;
    if (scope.startsWith?.(CHANGE_SCOPE)) {
      // Design round 58: the answers a change reopened, still to look at.
      const change = readingChange(this);
      if (!change) return null;
      const known = change.ids.filter((id) => this.indexById.has(id));
      return { pattern: null, change, ids: known, set: new Set(known) };
    }
    if (scope.startsWith?.(SURPRISE_SCOPE)) {
      // Expert review A6: the answers marked surprising for one theory.
      const theory = this.project.theories.byId(scope.slice(SURPRISE_SCOPE.length));
      if (!theory) return null;
      const known = this.project.theories.surprisesFor(theory.id).filter((id) => this.indexById.has(id));
      return { pattern: null, surprise: theory, ids: known, set: new Set(known) };
    }
    if (scope === RELIABILITY) {
      // Design round 43: the reliability sample, in the random order.
      const sample = this.project.coders.sample;
      if (!sample) return null;
      const known = sample.ids.filter((id) => this.indexById.has(id));
      return { pattern: null, sample, reliability: true, ids: known, set: new Set(known) };
    }
    if (scope === SAMPLE) {
      // Design round 39: a theoretical sample, read closest first.
      const sample = this.project.codingSample;
      if (!sample) return null;
      const known = sample.ids.filter((id) => this.indexById.has(id));
      return { pattern: null, sample, ids: known, set: new Set(known) };
    }
    const { patterns, groups: run } = this.project.computerTools;
    const runIds = run ? this.answers.filter((a) => run.question === null || a.question === run.question).map((a) => a.id) : [];
    const ids = scopeAnswerIds(scope === UNNAMED ? patternsOfRun(patterns, run) : patterns, scope, runIds);
    if (!ids) return null;
    const known = ids.filter((id) => this.indexById.has(id));
    return { pattern: scope === UNNAMED ? null : patternById(patterns, scope), ids: known, set: new Set(known) };
  }

  // Reads one pattern (its id, or UNNAMED). label: it in words.
  readPattern(scope, label) {
    this.project.readPattern(scope, label);
    if (!this.inScope(this.current) || this.project.readAnswers.has(this.answers[this.current].id)) {
      const i = this.nextInMixedOrder();
      if (i !== null) { this.go(i, { way: WAYS.MIXED }); return; }
    }
    this.changed();
  }

  // Design round 58: reads the answers a change reopened.
  readChange(change) {
    this.project.readPattern(`${CHANGE_SCOPE}${change.id}`, `the answers to look at again ${changeName(change).replace(/^Since/, 'since')}`);
    this.leavingChange = null;
    const first = this.patternScope()?.ids.map((id) => this.indexById.get(id))[0];
    if (this.tab !== 'code') this.tab = 'code';
    if (first !== undefined) { this.focusNext('quote'); this.go(first, { way: WAYS.OTHER }); return; }
    this.changed();
  }

  // After a decision: the next answer the change reopened, or back to all
  // answers when none is left.
  nextInChange(change) {
    const i = this.nextInMixedOrder();
    if (i !== null && this.patternScope()?.change) { this.go(i, { way: WAYS.OTHER }); return; }
    this.project.codingPattern = null;
    this.say(`Every answer ${changeName(change).replace(/^Since/, 'since')} has been looked at.`);
    this.changed();
  }

  // Design round 39: theoretical sampling for a category. The answers
  // closest to the ones coded with it that are not read yet, from every
  // group or one (group: { by, value } or null). Opens the coding step
  // on the first of them. Returns the number of answers, 0 when none.
  sampleFor(category, { group = null, memo = '', toward = TOWARD.CLOSE } = {}) {
    if (!this.hasMeaning) return 0;
    const codes = new Set(this.project.categories.allCodes(category).map((c) => c.toLocaleLowerCase()));
    const coded = this.answers.map((a, i) => i).filter((i) => this.project.codes.codesOf(this.answers[i].id).some((c) => codes.has(c.toLocaleLowerCase())));
    const ids = sampleIds({ vectors: this.vectors, answers: this.answers, coded, read: this.project.readAnswers, group, toward });
    if (!ids.length) return 0;
    this.project.sampleFor(category, { group, ids, memo, toward });
    this.save();
    this.openStepWithTab('code');
    this.go(this.indexById.get(ids[0]));
    window.scrollTo(0, 0); // the coding step starts at its top, not where the form was
    this.say(`Theoretical sampling for “${category.name}”: ${ids.length} ${sampleWhich(toward)}, from ${sampleWhere(group)}.`);
    return ids.length;
  }

  // Codes one question at a time (question: its value in the file), or
  // all with null. Opens an answer to it when the one showing is not.
  codeQuestion(question) {
    this.project.codeOneQuestion(question, question === null ? '' : this.corpus.questionName(question) || String(question));
    if (!this.inScope(this.current)) {
      const i = this.nextInMixedOrder();
      if (i !== null) { this.go(i, { way: WAYS.MIXED }); return; }
    }
    this.changed();
  }

  back() {
    if (this.trail.length) this.go(this.trail.pop(), { remember: false });
  }

  // The next answer after `from` in the mixed order, unread ones first.
  // from: an answer index, or null to start at the beginning.
  nextInMixedOrder(from = this.current) {
    // Design round 31: a named pattern is read most typical answer first.
    const pattern = this.patternScope();
    if (pattern?.change) {
      // Every one was read before; the ones not yet decided come next.
      const list = pattern.ids.map((id) => this.indexById.get(id));
      return list.find((i) => i !== from) ?? null;
    }
    if (pattern?.pattern || pattern?.sample || pattern?.surprise) {
      const list = pattern.ids.map((id) => this.indexById.get(id));
      const unread = list.find((i) => i !== from && !this.project.readAnswers.has(this.answers[i].id));
      if (unread !== undefined) return unread;
      const at = list.indexOf(from);
      return list.length ? list[(at + 1) % list.length] : null;
    }
    const n = this.order.length;
    const start = from === null ? -1 : this.placeInOrder.get(from);
    const at = (k) => this.order[(start + k + n) % n];
    // Design round 55, part 7: the answers held back for a spot check come
    // first, in their random order.
    const spot = this.project.openSpotCheck();
    if (spot) {
      const next = spot.spot.ids.map((id) => this.indexById.get(id)).find((i) => i !== undefined && i !== from && this.inScope(i) && !this.project.readAnswers.has(this.answers[i].id));
      if (next !== undefined) return next;
    }
    // Design round 55: answers the computer coded are skipped like read ones.
    const machine = this.project.machineCoded();
    for (let k = 1; k <= n; k++) {
      const i = at(k);
      if (this.inScope(i) && !this.project.readAnswers.has(this.answers[i].id) && !machine.has(this.answers[i].id)) return i;
    }
    for (let k = 1; k < n; k++) if (this.inScope(at(k))) return at(k);
    return null;
  }

  // The move used last is the filled button (coding screen walk, 2026-12-06).
  goNextInMixedOrder() {
    this.lastMove = 'mixed';
    const i = this.nextInMixedOrder();
    if (i !== null) this.go(i, { way: WAYS.MIXED });
  }

  goMostDifferent() {
    if (!this.hasMeaning) {
      this.say(`Next most different: ${waitingWords()}`);
      return;
    }
    this.lastMove = 'different';
    const i = this.variety.mostDifferent(this.project.codingQuestion === null && this.project.codingPattern === null ? null : (j) => this.inScope(j));
    if (i === null) this.say(this.project.codingPattern === SAMPLE || this.project.codingPattern === RELIABILITY ? 'Every answer in this sample has been read.' : this.project.codingPattern !== null ? 'Every answer in this pattern has been read.' : this.project.codingQuestion === null ? 'Every answer has been read.' : 'Every answer to this question has been read.');
    else this.go(i, { way: WAYS.VARIATION });
  }

  // ---- codes ----
  // draw: false when the next answer opens at once (Shift+Enter), so the
  // screen is drawn once, not twice (performance on slow phones).
  addCode(name, { draw = true } = {}) {
    const isNew = !this.project.findCode(name);
    const answerId = this.answers[this.current].id;
    const replaced = otherValues(this.project, answerId, this.project.findCode(name) ?? name.trim());
    const code = this.project.codeAnswer(answerId, name);
    if (code === null) return { code: name.trim(), added: false };
    if (isNew) this.project.history.add(`Made the code “${code}”`);
    cueMotion(`#answerCodes [data-peek="${CSS.escape(code)}"]`);
    // Design round 48: one value per variable, and the audit trail says which one went.
    if (replaced.length) this.project.history.add(`Applied “${code}” in place of “${replaced.join('”, “')}” to ${this.studentName(this.current).toLowerCase()} (one value of “${variableOf(this.project, code).name}” per answer)`);
    // Design round 65: the cursor stays in the code field for the next
    // code. (Round 3 sent it to the answer so J, K and D worked at once;
    // then a second code starting with one of them moved to another
    // answer.) Esc leaves the field; Shift+Enter adds and moves on.
    this.focusNext('codeField');
    if (draw) this.changed();
    else this.save();
    return { code, added: true };
  }

  // Shape check (6 Dec 2026): applies the code to a similar answer (index j),
  // from the similar answers beside the answer being read. The audit trail
  // says so, and focus stays on the button.
  applyCode(j, code, focus, foundAs = 'a similar answer') {
    if (!code) return;
    const added = this.project.codeAnswer(this.answers[j].id, code, Date.now(), { suggested: true });
    if (added === null) return;
    this.project.history.add(`Applied “${added}” to ${foundAs} (${this.studentName(j).toLowerCase()})`);
    this.focusNext(focus);
    this.changed();
  }

  // Design round 30: takes a code off every answer it was applied to from
  // a suggestion, in one step that the audit trail records.
  removeSuggested(code) {
    const ids = this.project.suggested.answersFrom(code, this.project.codes.answersWith(code));
    for (const id of ids) this.project.uncodeAnswer(id, code);
    this.project.history.add(`Removed “${code}” from the ${ids.length === 1 ? 'answer' : `${ids.length} answers`} it was applied to from suggestions`);
    this.bookPanel = null;
    this.focusNext('panel-answers');
    this.changed();
    this.say(`Removed “${code}” from ${ids.length === 1 ? '1 answer' : `${ids.length} answers`}.`);
  }

  // Design round 48: a value pressed on the answer's row for its
  // variable. Pressing the value it has takes it off.
  pressValue(code, focus) {
    const answerId = this.answers[this.current].id;
    this.focusNext(focus);
    if (this.project.codes.wholeCodesOf(answerId).some((c) => c.toLocaleLowerCase() === code.toLocaleLowerCase())) {
      this.project.uncodeAnswer(answerId, code);
      this.changed();
      this.say(`Removed “${code}” from this answer.`);
      return;
    }
    const replaced = otherValues(this.project, answerId, code);
    this.addCode(code, { draw: false });
    this.focusNext(focus);
    this.changed();
    this.say(replaced.length ? `“${code}” in place of “${replaced.join('”, “')}”.` : `Code “${code}” added.`);
  }

  removeCode(code) {
    this.peekCode = null;
    this.project.uncodeAnswer(this.answers[this.current].id, code);
    const stillUsed = this.project.codes.names().some((n) => n.toLocaleLowerCase() === code.toLocaleLowerCase());
    if (!stillUsed) this.project.history.add(`Removed the code “${code}”`);
    this.focusNext('quote');
    this.changed();
    this.say(`Removed “${code}” from this answer.`);
  }

  // ---- coded segments (design round 6): part of the current answer ----
  // place: { answerId, from, to } in the answer's text (selectionBar.js).
  // inVivo: the name is the participant's own words (Code in vivo).
  codePart(place, name, { inVivo = false } = {}) {
    const isNew = !this.project.findCode(name);
    const answer = this.answers[this.indexById.get(place.answerId)];
    const { from, to } = snapToWords(answer.text, place.from, place.to);
    const { code } = this.project.codeSegment(place.answerId, from, to, name);
    if (code === null) return { code: name.trim(), added: false };
    if (isNew) this.project.history.add(inVivo ? `Made the in vivo code “${code}”, from the words of answer ${place.answerId}` : `Made the code “${code}”`);
    this.focusNext('quote');
    this.changed();
    return { code, added: true };
  }

  uncodePart(segmentId, code) {
    this.project.uncodeSegment(segmentId, code);
    if (!this.project.codes.find(code)) this.project.history.add(`Removed the code “${code}”`);
    if (!this.project.codes.hasCode(this.answers[this.current].id, code)) this.peekCode = null;
    this.focusNext(this.peekCode ? 'peekOpen' : 'quote');
    this.changed();
    this.say(`Removed “${code}” from these words.`);
  }

  // A coded segment kept as a quote for the report, as Use as quote does
  // for selected words.
  quotePart(segmentId) {
    const segment = this.project.codes.segmentById(segmentId);
    if (!segment) return;
    const answer = this.answers[this.indexById.get(segment.answerId)];
    const words = wordsIn(quoteText(this.project.deid, { ...segment, personId: answer.personId }, answer.text));
    this.project.chooseQuote({ answerId: answer.id, personId: answer.personId, from: segment.from, to: segment.to }, { who: this.quoteWho(answer.id), words });
    this.focusNext(`quote-${segmentId}`);
    this.changed();
    this.say(`Kept as a quote for the report (${this.project.quotes.size} so far).`);
  }

  // Returns whether the text changed (and the screen was drawn again).
  condensePart(segmentId, text) {
    if (!this.project.condenseSegment(segmentId, text)) return false;
    this.changed();
    return true;
  }

  // ---- code cards (epic A1): a small card at the code, the full card in
  // the Codebook tab ----
  // Pressing a code on the answer opens or closes its small card.
  peek(code) {
    this.peekCode = this.peekCode === code ? null : code;
    this.focusNext(this.peekCode ? 'peekOpen' : `chip-${code}`);
    this.render();
  }

  closePeek() {
    const code = this.peekCode;
    this.peekCode = null;
    this.focusNext(`chip-${code}`);
    this.render();
  }

  // panel: a panel of the entry to open with it.
  openCard(code, panel = null) {
    this.peekCode = null;
    this.bookCode = this.project.findCode(code) ?? code;
    this.bookPanel = panel;
    this.showTab('codebook', 'cardCodeField');
  }

  // Design round 30: "Find answers close to this code" opens the Suggestions
  // tab for that code, where the search from its definition runs (one door).
  // In Pattern confirmation it shows the search, not the random sample.
  openSuggestions(code) {
    this.peekCode = null;
    this.challengeCode = this.project.findCode(code) ?? code;
    this.openStepWithTab('challenge');
    const tool = this.routeNav.step?.tool;
    this.flagChoice = { tab: this.tab, tool, kind: 'suggestions' };
    this.closeFor = { tab: this.tab, tool };
    this.focusNext('flag-suggestions');
    this.render();
  }

  // A method with a Codebook step keeps a codebook; grounded theory,
  // reflexive thematic analysis and others keep codes with what they mean,
  // without coding rules or a codebook file (semantic search in every
  // method, 6 Dec 2026).
  keepsCodebook() {
    return !this.project.method || this.routeNav.steps.some((s) => s.tool === 'codeCards');
  }

  // The code shown in the Codebook tab: the one chosen, else the first.
  shownCode() {
    const names = this.project.codeNames();
    const chosen = this.bookCode && this.project.findCode(this.bookCode);
    return chosen ?? names[0] ?? null;
  }

  chooseBookCode(code) {
    this.bookCode = code;
    this.bookPanel = null;
    this.focusNext(`book-${code}`);
    this.render();
  }

  // Design round 14: the answers closest in meaning to a code, from its
  // definition and the answers that have it. The definition is read by the
  // embedding model in this browser. A search runs when the person asks
  // for it; answers given the code from the list leave the list, and the
  // search itself stays until it is asked for again.
  async findCloseToCode(code) {
    const definition = this.project.codeCards.of(code).definition.trim();
    const coded = this.project.codes.answersWith(code).map((id) => this.indexById.get(id)).filter((i) => i !== undefined);
    const key = JSON.stringify([code, definition, coded]);
    if (this.closeSearch?.key === key && this.closeSearch.state === 'ready') return;
    const search = { key, code, definition, state: 'reading', shown: CLOSE_PAGE, coded: coded.length };
    this.closeSearch = search;
    if (!this.hasMeaning) { search.state = 'waiting'; return; }
    if (!definition && !coded.length) { search.state = 'empty'; return; }
    try {
      // A definition is read once; adding answers to the code searches again without reading it again.
      this.definitionVectors ??= new Map();
      if (definition && !this.definitionVectors.has(definition)) this.definitionVectors.set(definition, await this.readOne(definition, () => this.say('Starting the embedding model to read the definition.')));
      const said = definition ? this.definitionVectors.get(definition) : null;
      search.hits = closestAnswers(this.vectors, searchVector(said, coded.map((i) => this.vectors[i])), new Set(coded));
      search.state = 'ready';
      if (this.closeSearch !== search) return;
      // One audit-trail line per code and definition, not one per decision.
      this.searchesNoted ??= new Set();
      if (!this.searchesNoted.has(`${code}\n${definition}`)) {
        this.searchesNoted.add(`${code}\n${definition}`);
        this.project.history.add(`Searched for answers close in meaning to the code “${code}”, from ${searchedWith(Boolean(definition), coded.length)}`);
        this.save();
      }
    } catch (error) {
      search.state = 'failed';
      search.error = error?.message ?? String(error);
    }
    // Later, not inside the render that asked for the search.
    if (this.closeSearch === search && ['challenge', 'outliers'].includes(this.tab)) queueMicrotask(() => this.render());
  }

  showBookPanel(panel, focusKey) {
    this.bookPanel = this.bookPanel === panel ? null : panel;
    this.focusNext(this.bookPanel ? focusKey : `panel-${panel}`);
    this.render();
  }

  // Typed text is kept at once; the audit trail gets one entry when the
  // person leaves the field.
  draftCard(code, field, value) {
    this.project.draftCard(code, field, value);
    this.save();
  }

  noteCard(code, field) {
    this.project.noteCard(code, field);
    this.save();
  }

  chooseExample(code, answerId) {
    this.project.writeCard(code, 'example', answerId);
    this.bookPanel = null;
    this.focusNext('panel-example');
    this.changed();
    this.say(`The example for “${code}” is now ${this.studentName(this.indexById.get(answerId)).toLowerCase()}'s answer.`);
  }

  // Epic F: the fingerprint of the interview file, made once.
  fingerprints() {
    this.fingerprintsMade ??= answerFingerprints(this.answers);
    return this.fingerprintsMade;
  }

  // An example named by answer id counts only when this file has it.
  exampleOf(row) {
    if (row.exampleId) return this.indexById.has(row.exampleId) ? row.exampleId : null;
    return findExampleAnswer(row.example, this.answers);
  }

  // A4: a codebook file fills the code cards. F1: a temakart codebook
  // file also says whether it was made with this interview file and for
  // which method.
  async bringInCodebook(fileName, buffer) {
    try {
      if (/\.qdc$/i.test(fileName)) {
        const { rows, groups } = readQdc(new TextDecoder('utf-8').decode(buffer));
        this.bookReport = { ...this.project.bringInCodebook({ rows, fileName }, () => null), fileName, groups };
        this.bookCode = null;
        this.focusNext('reportClose');
        this.changed();
        return;
      }
      const sheets = readSheets(buffer);
      // Round 16: search terms come with the codebook (summative content
      // analysis), also in a file that holds no codes yet.
      const terms = readSearchTerms(sheets);
      let book;
      try { book = readCodebook(sheets); } catch (error) { if (!terms.length) throw error; book = null; }
      const report = book ? this.project.bringInCodebook({ ...book, fileName }, (row) => this.exampleOf(row)) : { codes: 0, added: 0, kept: [] };
      this.bookReport = { ...report, fileName, terms: this.project.bringInSearchTerms(terms, fileName) };
      const shared = readDeidSheet(sheets);
      if (shared) this.bookReport.deid = await this.bringInDeid(shared, fileName);
      if (book?.about) {
        const { file } = await this.fingerprints();
        this.bookReport.otherFile = Boolean(book.about.fingerprint) && book.about.fingerprint !== file;
        const [id, kind] = book.about.method.split('/');
        const method = methodById(id);
        const mine = this.project.method;
        if (method && (!mine || mine.id !== id || mine.kind !== kind)) this.bookReport.otherMethod = method.kinds.length > 1 ? `${method.name}, ${kindOf(method, kind).name}` : method.name;
        // Design round 43: the partner's reliability sample comes with the
        // codebook, so both code the same answers.
        // Design round 56: answers of earlier rounds' samples are left out
        // of the next, on both computers.
        if (book.about.sampleEarlier?.length && !this.bookReport.otherFile) this.leaveOutEarlier(book.about.sampleEarlier);
        if (book.about.sampleSize && !this.project.coders.sample && !this.bookReport.otherFile) this.bookReport.sample = setSample(this.project, this.reliabilityPool(book.about.sampleSkip), book.about.sampleSize, { skip: this.reliabilitySkip(book.about.sampleSkip) }).ids.length;
      }
      this.bookCode = null;
    } catch (error) {
      this.bookReport = { error: error.message };
    }
    this.focusNext('reportClose');
    this.changed();
  }

  // B2 decisions from a codebook file, matched by fingerprint.
  async bringInDeid(shared, fileName) {
    const { secret } = await this.fingerprints();
    const result = await applySharedDeid(this.project.deid, shared, projectTexts(this.project, this.corpus.units), secret);
    if (result.applied || result.kept) this.project.history.add(`De-identification: imported ${result.applied} ${result.applied === 1 ? 'decision' : 'decisions'} from “${fileName}”${result.kept ? `; kept your own for ${result.kept}` : ''}`, { about: 'deidentify' });
    return result;
  }

  // F1: what the codebook file would hold, for the Share panel.
  shareSummary() {
    const { plain, quoting } = codeMemos(this.project, this.answers);
    const { deid } = this.project;
    const own = new Set(deid.own.map((w) => w.trim().toLocaleLowerCase('nb')));
    const ownDecided = [...Object.keys(deid.replaced), ...Object.keys(deid.notIdentifying)].filter((key) => own.has(key)).length;
    return { codes: this.project.codeNames().length, memos: plain.length + (this.shareQuoting ? quoting.length : 0), quoting: quoting.length, ownDecided };
  }

  async shareCodebook() {
    const { file, secret } = await this.fingerprints();
    const withQuoting = Boolean(this.shareQuoting);
    const deid = await deidSheet(this.project.deid, secret);
    const sheets = codebookFileSheets(this.project, { fingerprint: file, answers: this.answers, withQuoting, deid });
    const name = datedName('codebook');
    saveFile(name, writeSheets(sheets));
    const { codes, memos } = this.shareSummary();
    this.project.history.add(`Exported a codebook file for a second coder: ${codes} ${codes === 1 ? 'code' : 'codes'}, ${memos} ${memos === 1 ? 'memo' : 'memos'} on codes${withQuoting ? ', including memos that quote an answer' : ''}`);
    this.bookPanel = null;
    this.bookReport = { saved: name };
    this.focusNext('reportClose');
    this.changed();
    this.say(`Saved ${name} to your downloads.`);
  }

  // ---- epic F: two coders ----

  setCoderName(name) {
    this.project.coders.me = name.trim();
    this.save();
  }

  async saveCodingFile() {
    const fingerprints = await this.fingerprints();
    const sample = this.project.coders.sample;
    const only = sample && (this.coderOnlySample ?? true) ? new Set(sample.ids) : null;
    const sheets = codingFileSheets(this.project, { fingerprints, coder: this.project.coders.me, only });
    const answers = sheets[0].rows.length > 1 ? new Set(sheets[0].rows.slice(1).map(([id]) => id)).size : 0;
    const name = datedName(`coding-${this.project.coders.me || 'mine'}`.replace(/[^\p{L}\p{N}-]+/gu, '-'));
    saveFile(name, writeSheets(sheets));
    this.project.history.add(`Exported my coding file for the second coder: ${answers} ${answers === 1 ? 'answer' : 'answers'} looked at`);
    this.codersReport = { saved: name };
    this.focusNext('codersClose');
    this.changed();
    this.say(`Saved ${name} to your downloads.`);
  }

  // Reads a coding file; returns it, or null after showing what went wrong.
  async readCodingFileFrom(fileName, buffer) {
    try {
      const file = readCodingFile(readSheets(buffer));
      const check = sameInterviewFile(await this.fingerprints(), file);
      if (!check.same) {
        const differ = check.onlyTheirs + check.changed;
        this.codersReport = { error: `“${fileName}” was made with a different data file, or another version of it: ${plural(differ, 'answer')} ${differ === 1 ? 'differs' : 'differ'}. Open the same interview file as the coder who made it, then try again.` };
        return null;
      }
      return file;
    } catch (error) {
      this.codersReport = { error: error.message };
      return null;
    }
  }

  // F2: on a computer that did not keep the work.
  async bringBackOwnCoding(fileName, buffer) {
    const file = await this.readCodingFileFrom(fileName, buffer);
    if (file) {
      const { answers, codes } = restoreOwnCoding(this.project, file, fileName, (row) => this.exampleOf(row));
      if (file.coder && !this.project.coders.me) this.project.coders.me = file.coder;
      this.codersReport = { restored: { fileName, answers, codes } };
    }
    this.focusNext('codersClose');
    this.changed();
  }

  // F3: the partner's coding file.
  async bringInPartnerFile(fileName, buffer) {
    const file = await this.readCodingFileFrom(fileName, buffer);
    if (file) {
      const { both, differ } = bringInPartner(this.project, file, fileName, Date.now(), this.answerLength);
      this.coderAt = 0;
      this.coderReason = '';
      this.coderNew = false;
      this.codersReport = null;
      this.say(`Imported ${fileName}: ${plural(both, 'answer')} coded by both, ${differ} coded differently.`);
      this.focusNext(differ ? 'settleMine' : 'scores');
    } else this.focusNext('codersClose');
    this.changed();
  }

  // The length of an answer's text, or undefined when it is not in the
  // open file (design round 7: agreement on coded segments).
  answerLength = (id) => {
    const i = this.indexById.get(id);
    return i === undefined ? undefined : this.answer(i).text.length;
  };

  shownDisagreements() { return disagreements(this.project, this.indexById, this.answerLength); }

  // Design round 7: the share of text two coded segments must share to match.
  setOverlapShown(overlap) {
    setOverlap(this.project, overlap);
    this.focusNext('overlapRule');
    this.changed();
  }

  moveDisagreement(step) {
    const rows = this.shownDisagreements();
    this.coderAt = Math.max(0, Math.min(rows.length - 1, (this.coderAt ?? 0) + step));
    this.coderReason = '';
    this.coderNew = false;
    this.render();
    this.say(`Answer ${this.coderAt + 1} of ${rows.length} coded differently.`);
  }

  openNewCode() {
    this.coderNew = !this.coderNew;
    this.focusNext(this.coderNew ? 'settleCode' : 'settleNew');
    this.render();
  }

  // Design round 60: the partner's codes on the answers only they coded.
  addTheirCodes() {
    const n = addTheirs(this.project);
    this.focusNext('partnerFile');
    this.changed();
    this.say(n ? `Added their codes on ${plural(n, 'answer')}.` : 'No answers only they coded.');
  }

  // Returns an error message for the person, or null when settled. Moves
  // on to the next disagreement not settled yet, if there is one.
  settleShown(choice, code = '') {
    const rows = this.shownDisagreements();
    const at = Math.min(this.coderAt ?? 0, rows.length - 1);
    const row = rows[at];
    const i = this.indexById.get(row.id);
    try {
      settle(this.project, row, { choice, code, reason: this.coderReason ?? '', who: i === undefined ? row.id : `${this.studentName(i).toLowerCase()}'s answer` });
    } catch (error) {
      return error.message;
    }
    const next = rows.findIndex((r, k) => k > at && !this.project.coders.decisions[r.id]);
    const left = rows.filter((r) => !this.project.coders.decisions[r.id]).length;
    if (next >= 0) this.coderAt = next;
    this.coderReason = '';
    this.coderNew = false;
    this.coderNewDraft = '';
    this.focusNext({ new: 'settleNew', mine: 'settleMine', theirs: 'settleTheirs', stands: 'settleStands' }[choice]);
    this.changed();
    this.say(left ? `Settled. ${left} left to settle${next >= 0 ? `; now answer ${next + 1}` : ''}.` : 'Settled. Every answer you coded differently is settled.');
    return null;
  }

  // ---- design round 43: the reliability sample ----

  // Design round 53: the students the codes were drafted on (the first
  // sample, while open or after), or the ones a partner's codebook file
  // names, are left out of the reliability sample.
  reliabilitySkip(fromFile = null) {
    if (fromFile?.length) return [...fromFile];
    return this.project.firstSample?.students ? [...this.project.firstSample.students].map(String) : [];
  }

  reliabilityPool(fromFile = null) {
    const skip = new Set(this.reliabilitySkip(fromFile));
    const used = usedInEarlierRounds(this.project);
    return this.answers.filter((a) => !skip.has(String(a.personId)) && !used.has(a.id)).map((a) => a.id);
  }

  // The partner's codebook file names answers used in earlier rounds'
  // samples: they are kept aside here too, and a sample that holds any of
  // them is drawn again.
  leaveOutEarlier(ids) {
    const coders = this.project.coders;
    const used = usedInEarlierRounds(this.project);
    const fresh = ids.filter((id) => !used.has(id));
    if (!fresh.length) return;
    coders.earlier = [...coders.earlier, { round: null, at: Date.now(), ids: fresh }];
    if (coders.sample?.ids.some((id) => fresh.includes(id))) coders.sample = null;
  }

  // Design round 56: the smallest acceptable alpha, set before the scores.
  setBarAlpha(value) {
    try {
      if (!setBar(this.project, value)) return;
    } catch (error) {
      this.say(error.message);
      return;
    }
    this.focusNext('barAlpha');
    this.changed();
  }

  setSampleSize(size) {
    try {
      const skip = this.project.coders.sample?.skip ?? this.reliabilitySkip();
      setSample(this.project, this.reliabilityPool(skip), size, { skip });
    } catch (error) {
      this.say(error.message);
      return error.message;
    }
    this.focusNext('sampleSize');
    this.changed();
    return null;
  }

  // Opens the coding step on the sample's next unread answer.
  codeTheSample() {
    if (!this.project.coders.sample) this.setSampleSize(defaultSampleSize(this.answers.length));
    this.project.readPattern(RELIABILITY, 'the reliability sample');
    this.save();
    this.openStepWithTab('code');
    // Stay on the answer showing when it is in the sample and not coded
    // yet; it may already count as read, since it was opened.
    const here = this.current !== null && this.inScope(this.current) && !this.project.codes.codesOf(this.answers[this.current].id).length;
    const i = here ? this.current : this.nextInMixedOrder(null);
    if (i !== null) this.go(i, { way: WAYS.MIXED });
    window.scrollTo(0, 0);
    const p = sampleProgress(this.project);
    this.say(`Reliability sample: ${p.done} of ${p.size} read.`);
  }

  recodeTheSample() {
    recodeSample(this.project);
    this.coderAt = 0;
    this.codeTheSample();
  }

  putFirstCodingBack() {
    undoRecode(this.project);
    this.focusNext('recodeSample');
    this.changed();
    this.say('Your first coding of the sample is back.');
  }

  compareWithFirst() {
    const { both, differ } = compareWithFirstCoding(this.project, this.answerLength);
    this.coderAt = 0;
    this.coderReason = '';
    this.coderNew = false;
    this.codersReport = null;
    this.say(`Compared: ${plural(both, 'answer')} coded both times, ${differ} coded differently.`);
    this.focusNext(differ ? 'settleMine' : 'scores');
    this.changed();
  }

  closeCodersReport() {
    this.codersReport = null;
    this.focusNext('saveCoding');
    this.render();
  }

  closeBookReport() {
    this.bookReport = null;
    this.focusNext('bringInBook');
    this.render();
  }


  // Returns an error message for the person, or null when renamed.
  renameCodeTo(code, name) {
    try {
      const renamed = this.project.renameCode(code, name);
      this.renameInView(code, renamed);
      this.focusNext('cardCodeField');
      this.changed();
      this.say(`Renamed to “${renamed}”.`);
      return null;
    } catch (error) {
      return error.message;
    }
  }

  renameInView(code, name) {
    const same = (a) => a && a.toLocaleLowerCase() === code.toLocaleLowerCase();
    if (same(this.bookCode)) this.bookCode = name;
    if (same(this.challengeCode)) this.challengeCode = name;
    if (same(this.chosenCode)) this.chosenCode = name;
    this.picked = this.picked.map((c) => (same(c) ? name : c));
  }

  mergeCode(from, into) {
    const result = this.project.mergeCodes(from, into);
    this.renameInView(from, result.into);
    this.bookCode = result.into;
    this.bookPanel = null;
    this.focusNext(`book-${result.into}`);
    this.changed();
    const lost = result.lost.length ? ` “${result.into}” kept its own ${result.lost.map((f) => (f === 'rule' ? 'coding rule' : f)).join(' and ')}.` : '';
    this.say(`Merged “${from}” into “${result.into}”.${lost}`);
  }

  // Returns an error message for the person, or null when moved.
  splitCode(code, answerIds, name) {
    try {
      const to = this.project.splitCode(code, answerIds, name);
      this.bookPanel = null;
      this.focusNext('panel-split');
      this.changed();
      this.say(`Moved ${answerIds.length === 1 ? '1 answer' : `${answerIds.length} answers`} to “${to}”.`);
      return null;
    } catch (error) {
      return error.message;
    }
  }

  // ---- memos (epic A3) ----
  memosAbout(about) { return this.project.memos.about(about.kind, about.ref); }

  wireMemos(root) {
    wireMemoBlocks(root, {
      open: (key) => {
        this.memoWriting = this.memoWriting?.key === key ? null : { key, draft: '' };
        this.focusNext(this.memoWriting ? 'memoText' : `memo-${key}`);
        this.render();
      },
      cancel: (key) => { this.memoWriting = null; this.focusNext(`memo-${key}`); this.render(); },
      draft: (key, text, discussed = this.memoWriting?.discussed ?? false) => { this.memoWriting = { key, draft: text, discussed }; },
      save: (key, text, { discussed = false } = {}) => {
        const about = aboutOf(key);
        try {
          this.project.writeMemo(about, text, this.memoTarget(about).label, [], { discussed });
        } catch (error) {
          return error.message;
        }
        this.memoWriting = null;
        this.focusNext(`memo-${key}`);
        this.changed();
        this.say('Memo saved.');
        return null;
      },
    });
  }

  // What a memo is about: a label for the audit trail and the Memos panel,
  // and how to go there.
  memoTarget({ kind, ref }) {
    if (kind === 'code') return { label: `the code “${ref}”`, open: () => this.openCard(ref) };
    if (kind === 'category') {
      const category = this.project.categories.byId(ref);
      if (!category) return { label: 'a removed category' };
      return { label: `the ${groupWords(this.project.method).one} “${category.name}”`, open: () => this.showTab('categories', `memo-category|${ref}`) };
    }
    if (kind === 'answer') {
      const i = this.indexById.get(ref);
      if (i === undefined) return { label: 'an answer' };
      return { label: `${this.studentName(i).toLowerCase()}'s answer`, open: () => this.go(i) };
    }
    if (kind === 'interview') {
      return { label: `${this.personName(ref).toLowerCase()}'s answers`, open: () => { this.project.familiarisation.open(ref, this.answers.filter((a) => a.personId === ref).map((a) => a.id)); this.showTab('familiarise', 'interviewMemo'); } };
    }
    return { label: 'the project' };
  }

  // ---- similar answers, sealed until opened ----
  get similarVisible() { return !this.sampleBlind && (this.project.help === HELP.WHILE || this.project.similarOpen || this.openedHere === this.current); }

  // Design round 54 (expert review Q5): while the reliability sample is
  // coded (before the codings are compared), its answers are coded from the
  // codebook alone: no similar answers beside them, whatever the setting,
  // so both coders work under the same conditions.
  get sampleBlind() {
    if (this.current === null) return false;
    const id = this.answers[this.current]?.id;
    // Part 7: answers held back for a spot check are coded blind too.
    if (this.project.openSpotCheck()?.spot.ids.includes(id)) return true;
    const { sample, partner } = this.project.coders;
    if (!sample || partner) return false;
    return sample.ids.includes(id);
  }

  // Design round 55, part 7: once every answer held back for the spot check
  // has been read and the person has moved on from the last, its alpha is
  // recorded (group names in the audit trail, Group 1 … on screen).
  finishSpotCheck() {
    const run = this.project.openSpotCheck();
    if (!run) return;
    const ids = run.spot.ids.filter((id) => this.indexById.has(id));
    if (ids.includes(this.answers[this.current]?.id) || ids.some((id) => !this.project.readAnswers.has(id))) return;
    const variable = this.project.categories.ordered().find((c) => c.name === run.variable);
    if (!variable) return;
    const groupsOf = groupsByStudent(groupStudents(this.students(), this.compareBy ?? []));
    const personOf = new Map(this.answers.map((a) => [a.id, a.personId]));
    const person = Object.fromEntries(ids.map((id) => [id, [...this.project.codes.codesOf(id)]]));
    const computer = Object.fromEntries(ids.map((id) => [id, run.codes[id]]));
    // Round 16: per question too, named like the groups (by the question's name).
    const { labelOf, names } = machineQuestions(this, variable);
    const questionOf = new Map(this.answers.map((a) => [a.id, a.question]));
    const strata = (id) => [...(groupsOf.get(personOf.get(id)) ?? []), names[labelOf(questionOf.get(id))] ?? null];
    const result = spotCheck({ computer, person, values: variable.codes, ordinal: isOrdinal(variable), groupOf: strata });
    this.project.finishSpotCheck(run.id, result);
    this.say?.(`Spot check of “${run.variable}” finished: alpha ${result.alpha === null ? 'cannot be judged' : result.alpha.toFixed(2)} between you and the computer.`);
  }

  openSimilarHere() {
    this.openedHere = this.current;
    this.project.history.add(`Showed similar answers for ${this.studentName(this.current).toLowerCase()}`);
    this.focusNext('similar-0');
    this.changed();
  }

  openSimilarForGood() {
    this.project.similarOpen = true;
    this.project.history.add('Showed similar answers from now on');
    this.focusNext('similar-0');
    this.changed();
  }

  sealSimilar() {
    this.project.similarOpen = false;
    this.openedHere = null;
    this.project.history.add('Hid similar answers again');
    this.focusNext('openHere');
    this.changed();
  }

  // ---- categories ----
  categoryStudents(category) {
    // Design round 57: where the kind judges whole students, by where accounts are placed.
    if (this.project.countsByPlacement()) return this.project.placedIn(category);
    return this.project.categories.students(category, (code) => this.project.codes.answersWith(code), (id) => this.studentOf(id));
  }

  // Design round 59: the questions a theme or category draws on, as one
  // line ("2 of 6 questions: Q1, Q3"); empty with one question.
  categoryQuestions(category) {
    const all = this.allQuestions ??= [...new Set(this.answers.map((a) => a.question))].filter((q) => q !== undefined && q !== null && q !== '');
    const used = questionsOf(this.project, category, (id) => this.answers[this.indexById.get(id)]?.question);
    return questionsLine(used, all, (q) => this.corpus.questionShort(q));
  }

  // Expert review A13, F4: the student's groups as one line (" · Humanities
  // · Year 2"), on the screens where the kind reads with them; '' elsewhere.
  groupsLine(answer) {
    if (!rulesFor(this.project).groupsIn.includes(this.tab)) return '';
    const values = this.hidden.map((name) => answer?.background?.[name]).filter(Boolean);
    return values.length ? ` · ${values.join(' · ')}` : '';
  }

  groupsShownHere() { return rulesFor(this.project).groupsIn.includes(this.tab); }

  // Design round 59: a variable applies to the questions chosen for it.
  setVariableQuestion(code, question, on, focus) {
    const variable = this.project.categories.categoryOf(code);
    if (!variable) return;
    const all = [...new Set(this.answers.map((a) => a.question))].map(String);
    const now = new Set(variable.questions?.length ? variable.questions.map(String) : all);
    if (on) now.add(String(question)); else now.delete(String(question));
    if (!now.size) { this.say('A variable applies to one question at least.'); this.render(); return; }
    this.project.setVariableQuestions(variable, [...now], all);
    this.focusNext(focus);
    this.changed();
  }

  // Design round 59: every count says its base, "139 of 200 students".
  ofStudents(count) {
    const total = this.studentTotal ??= new Set(this.answers.map((a) => a.personId)).size;
    return `${count} of ${total} ${total === 1 ? 'student' : 'students'}`;
  }

  // Design round 59: short answers to two or more fixed questions.
  isSurveyFile() { return isShortSurvey(this.fileShape ??= dataShape(this.answers)); }

  // A route step opens its tab on one view.
  setView(tab, view) {
    if (tab === 'categories') this.categoryView = view;
    if (tab === 'words') this.wordsView = view;
    if (tab === 'compare') this.compareView = view;
    if (tab === 'matrix') this.matrixView = view;
  }

  showCategoryView(view) {
    this.categoryView = view;
    this.focusNext(`view-${view}`);
    this.render();
  }

  // parentId: the category to group it under, or null for the top level.
  // Design round 28: the loose codes pressed before go into it.
  createCategory(name, parentId = null) {
    const codes = this.pickedCodes();
    const category = this.project.categories.create(name, parentId);
    this.cueCodes(codes);
    for (const code of codes) this.project.categories.move(code, category.id);
    this.picked = [];
    const parent = this.project.categories.parentOf(category);
    const what = codes.length ? ` with the ${codes.length === 1 ? 'code' : 'codes'} ${codes.map((c) => `“${c}”`).join(', ')}` : '';
    this.project.history.add(`Made the ${groupWords(this.project.method).one} “${category.name}”${parent ? ` under “${parent.name}”` : ''}${what}`);
    this.focusNext('categoryField');
    this.changed();
    this.say(`${groupWords(this.project.method).One} “${category.name}” made${codes.length ? ` with ${codes.length === 1 ? 'one code' : `${codes.length} codes`}` : ''}.`);
  }

  // The loose codes pressed together, as they still are: a code renamed,
  // merged or moved since drops out.
  pickedCodes() {
    const names = new Set(this.project.codes.names());
    this.picked = this.picked.filter((code) => names.has(code) && !this.project.categories.categoryOf(code));
    return this.picked;
  }

  moveCodes(codes, toId) {
    if (codes.length === 1) { this.picked = []; this.moveCode(codes[0], toId); return; }
    this.cueCodes(codes);
    for (const code of codes) this.project.categories.move(code, toId);
    const to = toId ? `“${this.project.categories.byId(toId).name}”` : 'loose codes';
    this.project.history.add(`Moved the codes ${codes.map((c) => `“${c}”`).join(', ')} to ${to}`);
    this.picked = [];
    this.focusNext('categoryField');
    this.changed();
    this.say(`Moved ${codes.length} codes to ${to}.`);
  }

  // Design round 5: categories at several levels.
  groupCategoryUnder(category, parentId, field) {
    const book = this.project.categories;
    try {
      book.setParent(category, parentId);
    } catch (error) {
      field.value = category.parent ?? '';
      this.say(error.message);
      return;
    }
    const parent = book.parentOf(category);
    this.project.history.add(parent ? `Grouped the ${groupWords(this.project.method).one} “${category.name}” under “${parent.name}”` : `Moved the ${groupWords(this.project.method).one} “${category.name}” to the top level`);
    this.focusNext(`parent-${category.id}`);
    this.changed();
    this.say(parent ? `“${category.name}” is now under “${parent.name}”.` : `“${category.name}” is now at the top level.`);
  }

  renameCategory(category, name, field) {
    const old = category.name;
    try {
      this.project.categories.rename(category, name);
    } catch (error) {
      field.value = old;
      this.say(error.message);
      return;
    }
    if (old !== category.name) this.project.history.add(`Renamed the ${groupWords(this.project.method).one} “${old}” to “${category.name}”`);
    this.changed();
  }

  chooseCode(code) {
    if (!this.project.categories.categoryOf(code)) {
      // A loose code: pressing picks it or lets it go, several at a time.
      this.chosenCode = null;
      const picked = this.pickedCodes();
      this.picked = picked.includes(code) ? picked.filter((c) => c !== code) : [...picked, code];
      this.focusNext(`code-${code}`);
      this.render();
      return;
    }
    this.picked = [];
    this.chosenCode = this.chosenCode === code ? null : code;
    // With no category to move it into there is no "Move to" list, so
    // focus stays on the code instead of falling off the page.
    const canMove = this.project.categories.categoryOf(code) || this.project.categories.ordered().length;
    this.focusNext(this.chosenCode && canMove ? 'moveTo' : `code-${code}`);
    this.render();
  }

  // Design round 48: in quantitative content analysis a code becomes a
  // value of the variable named here (made if new); an empty name makes it
  // a yes-or-no code again. Answers with two values of the variable keep
  // both until recoded; the codebook says how many.
  setVariable(code, name) {
    const book = this.project.categories;
    const typed = name.trim();
    const was = book.categoryOf(code);
    if (!typed) {
      if (!was) return;
      book.move(code, null);
      this.project.history.add(`Made “${code}” a yes-or-no code again, out of the variable “${was.name}”`);
    } else {
      const found = book.categories.find((c) => c.name.toLocaleLowerCase() === typed.toLocaleLowerCase());
      if (found === was && found) return;
      const variable = found ?? book.create(typed);
      book.move(code, variable.id);
      this.project.history.add(`${found ? '' : `Made the variable “${variable.name}”; `}“${code}” is value ${book.numberOf(variable, code)} of “${variable.name}”`);
    }
    this.focusNext('variableField');
    this.changed();
    this.say(typed ? `“${code}” is a value of “${typed}”.` : `“${code}” is a yes-or-no code.`);
  }

  // Design round 51: whether the variable's values are in order.
  setLevel(code, ordinal, focus) {
    const book = this.project.categories;
    const variable = book.categoryOf(code);
    if (!variable || book.isOrdinal(variable) === ordinal) return;
    book.setOrdinal(variable, ordinal);
    this.project.history.add(`Set the level of measurement of the variable “${variable.name}” to ${ordinal ? 'ordinal (values in order)' : 'nominal (values in no order)'}`);
    this.focusNext(focus);
    this.changed();
    this.say(`“${variable.name}”: values ${ordinal ? 'in order, lowest first' : 'in no order'}.`);
  }

  // step: -1 up (lower), +1 down (higher). The two values swap numbers.
  moveValue(code, step, focus) {
    const book = this.project.categories;
    const variable = book.categoryOf(code);
    if (!variable) return;
    const other = book.moveValue(variable, code, step);
    if (!other) return;
    this.project.history.add(`Moved “${code}” ${step < 0 ? 'below' : 'above'} “${other}” in the variable “${variable.name}”; “${code}” is now value ${book.numberOf(variable, code)} and “${other}” value ${book.numberOf(variable, other)}`);
    // At an end the pressed button is disabled: focus goes to the other one.
    const end = variable.codes[step < 0 ? 0 : variable.codes.length - 1];
    this.focusNext(end.toLocaleLowerCase() === code.toLocaleLowerCase() ? (step < 0 ? 'moveValue-down' : 'moveValue-up') : focus);
    this.changed();
    this.say(`“${code}” is now value ${book.numberOf(variable, code)} of “${variable.name}”.`);
  }

  // fromId: the category the code is moved out of, where it sits in several.
  // Lane D: codes moved on the grouping board travel to where they land.
  // travel false: dropped where it lands (round 67), so only marked there.
  cueCodes(codes, { travel = true } = {}) {
    const at = (code) => `[data-drag="${CSS.escape(code)}"]`;
    cueMotion(codes.map(at), { from: travel ? codes.map((code) => this.container.querySelector(at(code))) : null });
  }

  moveCode(code, toId, fromId = null, { travel = true } = {}) {
    this.cueCodes([code], { travel });
    this.project.categories.move(code, toId, fromId);
    const to = toId ? `“${this.project.categories.byId(toId).name}”` : 'loose codes';
    this.project.history.add(`Moved the code “${code}” to ${to}`);
    this.focusNext(`code-${code}`);
    this.changed();
    this.say(`Moved “${code}” to ${to}.`);
  }

  // Design round 57 (D8): a category's codes become values on a scale, one per answer.
  // Round 16, side by side: one record per difference in grouping, with
  // the reason typed beside it. The buttons stay; the chosen one is marked.
  recordGrouping(key, choice) {
    const row = sideBySide(this.project).find((r) => groupingKey(r) === key);
    if (!row) return;
    recordGrouping(this.project, row, { choice, reason: this.groupingReasons?.[key] ?? '' });
    this.focusNext(`grouping-${key}-${choice}`);
    this.changed();
    this.say('Recorded. It is in the audit trail.');
  }

  setExclusive(categoryId, on) {
    const category = this.project.categories.byId(categoryId);
    if (!category || Boolean(category.exclusive) === on) return;
    this.project.categories.setExclusive(category, on);
    this.project.history.add(on ? `Made the codes of “${category.name}” values on a scale: one per answer` : `The codes of “${category.name}” are no longer values on a scale`);
    this.focusNext(`exclusive-${categoryId}`);
    this.changed();
    this.say(on ? `“${category.name}”: one value per answer.` : `“${category.name}”: any number of its codes per answer.`);
  }

  // Design round 57: a code also put in another category, where the kind allows it.
  alsoIn(code, toId) {
    if (!this.project.categories.alsoIn(code, toId)) return;
    const to = this.project.categories.byId(toId).name;
    this.project.history.add(`Also put the code “${code}” in “${to}”`);
    this.focusNext(`code-${code}`);
    this.changed();
    this.say(`“${code}” is also in “${to}”.`);
  }

  writeDifference(category, text) {
    this.project.categories.setDifference(category, text);
    this.save();
  }

  noteDifference(category) {
    this.project.noteDescription(category, 'difference');
    const text = category.difference?.trim();
    if (propertiesLabel(this.project.method)) this.project.history.add(text ? `Wrote the definition of “${category.name}”: “${text}”` : `Cleared the definition of “${category.name}”`);
    else this.project.history.add(text ? `Wrote what makes “${category.name}” different: “${text}”` : `Cleared what makes “${category.name}” different`);
    this.save();
  }

  // ---- design round 44: a category's properties and dimensions ----
  // A new property is work on the step; typing a range is kept as typed.
  addProperty(category, name) {
    const property = this.project.categories.addProperty(category, name, Date.now());
    this.project.history.add(`Added the property “${property.name}” to “${category.name}”`);
    this.catOpen ??= new Set();
    this.catOpen.add(category.id);
    this.focusNext(`prop-${property.id}-from`);
    this.changed();
    this.say(`Property “${property.name}” added. Write its range next.`);
  }

  writeProperty(category, property, field, text) {
    this.project.categories.setProperty(category, property, field, text);
    this.save();
  }

  // Throws with a message for the person when a name is emptied or taken.
  noteProperty(category, property, field, text) {
    const before = property.name;
    this.project.categories.setProperty(category, property, field, text);
    if (field === 'name') {
      if (before !== property.name) this.project.history.add(`Renamed the property “${before}” of “${category.name}” to “${property.name}”`);
    } else {
      const { from, to } = property;
      this.project.history.add(from.trim() || to.trim() ? `Wrote the range of “${property.name}” in “${category.name}”: from “${from.trim()}” to “${to.trim()}”` : `Cleared the range of “${property.name}” in “${category.name}”`);
    }
    this.save();
  }

  removeProperty(category, property) {
    this.project.categories.removeProperty(category, property);
    this.project.history.add(`Removed the property “${property.name}” from “${category.name}”`);
    this.focusNext(`prop-new-${category.id}`);
    this.changed();
    this.say(`Property “${property.name}” removed.`);
  }

  // Saves without re-drawing the tab, so focus stays where Tab sent it;
  // the categories tab re-draws only the map.
  // Phenomenography (outcome space): the structural aspect and what a
  // level adds are kept as typed; the audit trail gets them on leaving.
  writeAspect(category, field, text) {
    this.project.categories.setAspect(category, field, text);
    this.save();
  }

  noteAspect(category, field) {
    this.project.noteDescription(category, field);
    const text = category[field]?.trim();
    const what = { difference: `the referential aspect of “${category.name}”`, structural: `the structural aspect of “${category.name}”`, added: `what “${category.name}” adds to the levels below` }[field];
    this.project.history.add(text ? `Wrote ${what}: “${text}”` : `Cleared ${what}`);
    this.save();
  }

  // ---- design round 45: dimensions of variation ----
  // Returns an error message for the person, or null.
  addDimension(name) {
    try {
      const dimension = this.project.categories.addDimension(name);
      this.project.history.add(`Outcome space: added the dimension of variation “${dimension.name}”`);
      this.focusNext(this.project.categories.categories.length ? `dim-${dimension.id}-${this.project.categories.outcomeOrder()[0].id}` : 'dimNew');
      this.changed();
      return null;
    } catch (error) {
      return error.message;
    }
  }

  writeDimensionCell(dimension, categoryId, text) {
    if (!dimension) return;
    this.project.categories.setDimensionCell(dimension, categoryId, text);
    this.save();
  }

  noteDimensionCell(dimension, category) {
    if (!dimension || !category) return;
    const text = dimension.cells[category.id]?.trim();
    this.project.history.add(text ? `Outcome space: wrote how “${category.name}” treats the dimension “${dimension.name}”: “${text}”` : `Outcome space: cleared how “${category.name}” treats the dimension “${dimension.name}”`);
    this.save();
  }

  removeDimension(dimension) {
    if (!dimension) return;
    this.project.categories.removeDimension(dimension);
    this.project.history.add(`Outcome space: removed the dimension of variation “${dimension.name}”`);
    this.focusNext('dimNew');
    this.changed();
  }

  moveInOutcomeSpace(category, step) {
    const book = this.project.categories;
    if (!book.moveInOrder(category, step)) return;
    this.project.history.add(`Moved “${category.name}” ${step > 0 ? 'up' : 'down'} in the outcome space`);
    // Focus stays on the button pressed, or on the other one once it is at the end.
    const order = book.outcomeOrder();
    const atEnd = step > 0 ? order.at(-1) === category : order[0] === category;
    this.focusNext(`order-${(step > 0) !== atEnd ? 'up' : 'down'}-${category.id}`);
    this.changed();
  }

  setSameLevel(category, same) {
    category.sameLevel = same;
    this.project.history.add(same ? `Put “${category.name}” on the same level as the category below it in the outcome space` : `Put “${category.name}” on a level of its own in the outcome space`);
    this.focusNext(`same-${category.id}`);
    this.changed();
  }

  writePair(a, b, text) {
    this.project.categories.setPair(a, b, text);
    const said = text.trim();
    this.project.history.add(said ? `Wrote what separates “${a.name}” and “${b.name}”: “${said}”` : `Cleared what separates “${a.name}” and “${b.name}”`);
    this.save();
  }

  removeCategory(category) {
    let removed;
    try {
      removed = this.project.categories.remove(category);
    } catch (error) {
      this.say(error.message);
      return null;
    }
    const relations = this.project.relations.involving({ kind: 'category', ref: category.id }).length;
    this.project.relations.dropCategory(category.id);
    const lost = relations ? `, and its ${relations === 1 ? 'relation was' : `${relations} relations were`} removed` : '';
    const up = removed.children.length ? `; the ${removed.children.length === 1 ? 'category' : `${removed.children.length} categories`} under it moved up a level` : '';
    this.project.history.add(`Removed the ${groupWords(this.project.method).one} “${category.name}”; its codes are in no ${groupWords(this.project.method).one} again${up}${lost}`);
    this.focusNext('categoryField');
    this.changed();
    this.say(`${groupWords(this.project.method).One} “${category.name}” removed. Its codes are in no ${groupWords(this.project.method).one} again.`);
    return removed;
  }

  // ---- challenge a code ----
  indexesWith(code) {
    return this.project.codes.answersWith(code).map((id) => this.indexById.get(id)).filter((i) => i !== undefined);
  }

  challenge(code) {
    const decisions = this.project.challengeOf(code);
    const asIndexes = (ids) => ids.map((id) => this.indexById.get(id)).filter((i) => i !== undefined);
    const coded = this.indexesWith(code);
    // A student whose code came from a KODER column counts once, by the
    // answer that fits the code best, not by all of their answers.
    const hasCode = (id) => this.project.codes.codesOf(id).some((c) => c.toLocaleLowerCase() === code.toLocaleLowerCase());
    const together = this.project.broughtInGroups(code, hasCode).map(asIndexes).filter((g) => g.length > 1);
    const inGroup = new Set(together.flat());
    const groups = [...coded.filter((i) => !inGroup.has(i)).map((i) => [i]), ...together];
    const examples = pickAnswers(this.vectors, groups);
    const texts = this.answers.map((a) => a.text);
    const skip = new Set([...asIndexes(decisions.notThis), ...coded]);
    return {
      close: groupSameText(closeButNotCoded(this.vectors, examples, skip), texts),
      unlike: codedButUnlike(this.vectors, examples, texts, new Set(asIndexes(decisions.kept))),
      spread: closenessWithin(this.vectors, examples),
      codedCount: examples.length,
      together,
    };
  }

  maybeOtherCode(index, code) {
    const byCode = new Map(this.project.codes.names().map((name) => [name, this.indexesWith(name)]));
    return closestOtherCode(this.vectors, index, byCode, code);
  }

  // belongs: "Add the code" (true) or "Not this" (false), for the first
  // answer in "Close in meaning, but not coded".
  // shown: the answer on screen, when skipped ones moved it (design round 30).
  // options.suggested: false where the person decided before seeing the
  // computer's view (random sample); options.step names it in the audit trail.
  decideClose(belongs, why, shown = null, { suggested = true, step = 'Negative cases' } = {}) {
    const code = this.challengeCode;
    const first = shown ?? this.challenge(code).close[0];
    // Answers with the same words are one decision (user test round 3).
    const answers = first.same.map((i) => this.answers[i]);
    const who = this.whoOf(first.same);
    for (const answer of answers) {
      if (belongs) this.project.codeAnswer(answer.id, code, Date.now(), { suggested });
      else this.project.challengeOf(code).notThis.push(answer.id);
    }
    if (belongs) this.project.history.add(`${step}, “${code}”: added the code to ${who}`, { note: why });
    else this.project.history.add(`${step}, “${code}”: not this, ${who}`, { note: why });
    this.focusNext(belongs ? 'addCode' : 'notThis');
    this.changed();
    const count = answers.length > 1 ? ` to ${answers.length} answers` : '';
    this.say(belongs ? `Code “${code}” added${count}.` : `Left without the code${answers.length > 1 ? `: ${answers.length} answers` : ''}.`);
  }

  // "student 12", or "students 12, 40 and 98" for answers with the same words.
  whoOf(indexes) {
    const numbers = [...new Set(indexes.map((i) => this.numbers.get(this.answers[i].personId)))];
    if (numbers.length === 1) return `student ${numbers[0]}`;
    return `students ${numbers.slice(0, -1).join(', ')} and ${numbers.at(-1)}`;
  }

  // keep: "Fits the code" (true), "Negative case" ('negative': it keeps the
  // code but contradicts it, judged by the researcher; Lincoln and Guba
  // 1985) or "Remove the code" (false), for the first least typical answer.
  decideUnlike(keep, why, shown = null) {
    const code = this.challengeCode;
    const { unlike, together } = this.challenge(code);
    const first = shown ?? unlike[0];
    const answer = this.answers[first.index];
    const who = this.studentName(first.index).toLowerCase();
    if (keep) {
      this.project.challengeOf(code).kept.push(answer.id);
      this.project.history.add(keep === 'negative' ? `Negative case for “${code}”: ${who}, judged to contradict the code` : `Least typical for “${code}”: kept the code for ${who}`, { note: why });
    } else {
      // A code brought in for a whole student leaves the whole student.
      const student = together.find((g) => g.includes(first.index)) ?? [first.index];
      for (const i of student) this.project.uncodeAnswer(this.answers[i].id, code);
      this.project.history.add(`Least typical for “${code}”: removed the code from ${who}`, { note: why });
    }
    this.focusNext(keep ? 'keepCode' : 'removeCode');
    this.changed();
    this.say(keep === 'negative' ? 'Kept as a negative case.' : keep ? 'Code kept.' : `Code “${code}” removed from this answer.`);
  }

  // ---- compare groups ----
  // Every student once, with their groups from their first answer.
  students() {
    const seen = new Map();
    for (const answer of this.answers) {
      if (!seen.has(answer.personId)) {
        seen.set(answer.personId, { id: answer.personId, groups: Object.fromEntries(this.hidden.map((name) => [name, answer.background[name]])) });
      }
    }
    return [...seen.values()];
  }

  // Students someone has looked at: one of their answers was read here, or
  // has a code (codes brought in from the file count too).
  seenStudents() {
    const seen = new Set();
    for (const answer of this.answers) {
      if (this.project.readAnswers.has(answer.id) || this.project.codes.codesOf(answer.id).length) seen.add(answer.personId);
    }
    return seen;
  }

  compareOn(by, focusKey) {
    this.compareBy = by;
    this.compareChoice = this.compareChoice?.category ? { category: this.compareChoice.category } : null;
    this.focusNext(focusKey);
    this.render();
  }

  chooseCompare(choice, focusKey) {
    this.compareChoice = choice;
    this.focusNext(focusKey);
    this.render();
  }
}
