// The coding screen: the researcher reads whole answers and codes them.
// Faculty and year stay hidden. When the computer helps after coding,
// similar answers are sealed until she opens them; when it helps while she
// reads, they are open. Every decision goes to the project history. Saves
// after every change, like the themes do. The route (epic H4) moves
// between this screen and the reading screen.
//
// Every change re-draws the tab, so the workspace puts focus back on the
// control that had it and tells screen readers what happened.
import { SIMILAR_SHOWN } from './codeSuggestions.js';
import { isLaterCoding } from '../../core/codingPasses.js';
import { registerSource } from '../palette.js';
import { renderHypothesesTab } from './hypothesesTab.js';
import { howItReadsHtml, wireHowItReads } from './howItReads.js';
import { markRail, markRailThings, watchWidth } from '../frameRail.js';
import { $, esc } from '../dom.js';
import { cueMotion, playCue } from '../motion.js';
import { SCREENS } from '../../core/route.js';
import { RouteNav, renderLaterStep, renderPreconceptionsStep, tidyToolHeading } from '../routeBar.js';
import { saveSession } from '../../core/session.js';
import { answersFromUnits, answerVectors, blindNumbers, mixedOrder, inNumberOrder } from '../../core/answers.js';
import { sourceLine } from '../quoteSource.js';
import { carryThemesIntoCodes } from '../../core/themes.js';
import { renderPatternsTab } from './patternsTab.js';
import { VarietyTracker } from '../../core/variety.js';
import { dot, mostSimilar } from '../../core/neighbours.js';
import { MeaningStatus } from '../meaningStatus.js';
import { renderDeidentifyStep } from '../deidentifyStep.js';
import { renderReportStep, renderOutputs } from '../reportStep.js';
import { refreshWordsToCheck } from '../shownText.js';
import { wireSelectionBar } from '../selectionBar.js';
import { LoopBar } from '../loopBar.js';
import { WAYS } from '../../core/readingWays.js';
import { renderSaturationTab } from './saturationTab.js';
import { placeProjectBox, showMemoCount, projectButtonsHtml, projectPanelsHtml, renderMemosPage, wireProjectBar } from '../projectBar.js';
import { renderReadCodeTab } from './readCodeTab.js';
import { renderCodebookTab } from './codebookTab.js';
import { renderRelateTab } from './relateTab.js';
import { renderNoCodeTab } from './noCodeTab.js';
import { renderSelectiveTab } from './selectiveTab.js';
import { renderExplanationsTab } from './explanationsTab.js';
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
import { SharedWords } from '../../core/sharedWords.js';
import { whatIsLeft } from '../whatIsLeft.js';
import { landingPlace } from './readCode/landing.js';
import { asksAboutTyped, forgetMoveKeys } from './readCode/typedCode.js';
import { fitBench, watchBench, keepInView, watchLists } from '../bench.js';
import { WorkspaceReading } from './workspace/reading.js';
import { WorkspaceCoding } from './workspace/codingActions.js';
import { WorkspaceCodebook } from './workspace/codebookActions.js';
import { WorkspaceCoders } from './workspace/coders.js';
import { WorkspaceSimilar } from './workspace/similar.js';
import { WorkspaceMemos } from './workspace/memos.js';
import { WorkspaceCategories } from './workspace/categories.js';
import { WorkspaceNegativeCases } from './workspace/negativeCases.js';
import { WorkspaceSplitting } from './workspace/splitting.js';
import { WorkspaceUndo } from './workspace/undo.js';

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
  ['coders', 'Coding consistency', renderCodersTab],
  ['finalTest', 'Reliability after coding (final)', renderCodersTab],
  ['hypotheses', 'Hypotheses', renderHypothesesTab],
  ['matrix', 'Framework matrix', renderMatrixTab],
  ['relate', 'Relate categories and codes', renderRelateTab],
  ['nocode', 'Answers no code fits', renderNoCodeTab],
  ['selective', 'Selective coding', renderSelectiveTab],
  ['explanations', 'Possible explanations', renderExplanationsTab],
  ['review', 'Reviewing themes', renderReviewTab],
  ['outliers', 'Outliers', renderFlaggedTab],
  ['patterns', 'Clusters and topic models', renderPatternsTab],
];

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
    this.tellProject();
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
    this.foundEarly = null; // see useFound
    if (corpus.hasMeaning) this.useMeaning();
    else this.useFound();
    this.order = mixedOrder(this.answers.map((a) => a.id));
    this.placeInOrder = new Map(this.order.map((i, place) => [i, place]));
    this.current = this.indexById.get(this.project.currentAnswer) ?? this.nextInMixedOrder(null) ?? 0;
    this.trail = []; // answers visited, for Back
    const first = this.routeNav.firstTab() ?? { tab: 'code' };
    this.tab = opening ? (opening === 'memos' ? 'memos' : 'home') : first.tab;
    this.openedHere = null; // the answer whose similar answers are open just now
    this.nearInFull = new Set(); // similar answers shown in full in the list
    this.categoryView = 'board';
    this.wordsView = 'counts'; // epic C5: the Words step shows counts or the concordance
    if (first.view) this.setView(first.tab, first.view);
    this.chosenCode = null; // the code in a category that Move here would move
    this.justKept = null; // the two codes kept a moment ago, until another code is pressed
    this.comparedWith = null; // the code in no category pressed just before the chosen one, to compare the two
    this.similarCodes = null; // the codes with similar ones side by side, once sorted so (codeOrder.js)
    this.codeRead = null; // the code whose answers show beside the grouping board
    this.picked = []; // loose codes pressed together (design round 28)
    this.besideCode = null; // the code open in the side panel, beside the answer (readCode/codeBeside.js)
    this.peekCode = null; // the code whose small card is open on the answer
    this.part = null; // { anchor, end }: the sentences chosen in the answer (design round 6)
    this.unitChoice = null; // { answerId, part }: whole or part, as chosen on that answer (readCode/chosenPart.js)
    this.chosen = null; // the part the code field codes; null: the whole answer (readCode/chosenPart.js)
    this.bookCode = null; // the code shown in the Codebook tab
    this.entryOpen = false; // while Mayring's guideline is revised: one category's whole entry instead of the table
    this.bookPanel = null; // null, 'answers', 'example', 'merge' or 'split'
    this.memoFrom = null; // { tab, focus }: where the Memos page was opened from, on a phone
    this.typedCodes = new Map(); // answer id -> a code typed and not applied yet (readCode/typedCode.js)
    this.ahead = []; // the answers left with Back, the last one last: Next answer returns to them
    this.typedUnits = new Map(); // condensed meaning units typed before their part was chosen
    this.asksWhichPart = false; // the line under the code field asks what is typed there is for
    this.arrowsChoose = false; // ↓ and ↑ choose sentences though a field holds words
    this.heldMove = null; // the move that waits for an answer about it
    this.memoDrafts = {}; // memo key -> what is written in a memo field in view, not saved yet
    this.lastMove = 'mixed'; // 'mixed' or 'different': the filled move button
    this.bookReport = null; // what the last codebook file brought in
    this.workStep = this.project.workStep ?? this.routeNav.current; // the step of the last real work, kept with the project (re-entry walk; design round 29)
    this.mount();
    this.startUndo(); // design round 69
    // Round 76: the palette finds a code by name and opens its entry, as a press on its row in Your codes does.
    registerSource('codes', () => this.project.codeNames().map((name) => ({ name, key: '', run: () => this.openCard(name) })));
    this.announce();
  }

  // What the project asks the open file, never saved with it. Told again after
  // an Undo, which puts back a project read from its saved form.
  tellProject() {
    this.project.questionOfAnswer = (id) => this.answers[this.indexById.get(id)]?.question;
    this.corpus.writtenIn = (question) => this.project.questionWordings[question] ?? '';
    this.project.studentOfAnswer = (id) => { const a = this.answers[this.indexById.get(id)]; return a ? String(a.personId) : null; }; // story B1
    this.project.onLaterCoding = () => isLaterCoding(this.routeNav.steps, this.routeNav.current);
  }

  // ---- the model's part ----
  useMeaning() {
    this.vectors = answerVectors(this.answers, this.corpus.vectors);
    const read = [...this.project.readAnswers].map((id) => this.indexById.get(id)).filter((i) => i !== undefined);
    this.variety = new VarietyTracker(this.vectors, read, this.corpus.scale.similar);
  }

  get hasMeaning() { return this.variety !== null; }

  // Plan 4 week 5: the similar answers of an answer are final as soon as
  // every answer they are picked from has its embedding. During a first
  // sample that is the sample, long before the whole file. foundEarly holds
  // those answers' vectors, and the sample they are for. True when it changed.
  useFound() {
    const sample = this.project.activeSample;
    if (this.hasMeaning || (this.foundEarly && this.foundEarly.sample === sample)) return false;
    const { found } = this.corpus;
    const pickedFrom = this.sampleAnswers();
    if (!pickedFrom.every((a) => a.unitIndexes.every((i) => found[i]))) return false;
    const vectors = answerVectors(pickedFrom, found);
    this.foundEarly = { sample, byAnswer: new Map(pickedFrom.map((a, k) => [this.indexById.get(a.id), vectors[k]])) };
    return true;
  }

  vectorOf(i) {
    if (this.hasMeaning) return this.vectors[i];
    return this.foundEarly?.sample === this.project.activeSample ? this.foundEarly?.byAnswer.get(i) : undefined;
  }

  // Whether an answer's similar answers can be shown.
  similarReady(i = this.current) { return this.vectorOf(i) !== undefined; }

  // The paragraphs the model reads first: the first sample's, or null.
  firstUnits() {
    return this.project.activeSample ? new Set(this.sampleAnswers().flatMap((a) => a.unitIndexes)) : null;
  }

  // Called by main.js once useFound has found them.
  showFound() {
    if (this.tab === 'codebook') this.followUnder?.(); // the list under a code can be ordered now
    if (this.tab !== 'code' || !this.similarVisible || !this.similarReady()) return;
    this.renderKeepingTyped();
    this.say('Similar answers ready.');
  }

  // Called by main.js when the model has read every paragraph.
  meaningReady() {
    const waiting = this.tab === 'familiarise' && Boolean(this.container.querySelector('.famWaiting'));
    this.useMeaning();
    this.renderKeepingTyped();
    this.say(waiting ? 'The answers are now shown in clusters.' : 'Next most different is ready.');
  }

  // The closest answers from other students, best first: [[index, similarity]].
  // While a first sample is open they come from the sample only (plan 4
  // week 4), so a code applied to one counts towards the sample being coded.
  similarTo(i) { return this.rankedSimilar(i).slice(0, SIMILAR_SHOWN); }

  // Every one of them; the map colours them by how similar they are.
  rankedSimilar(i) {
    if (!this.vectorOf(i)) return [];
    const own = this.answers[i].personId;
    const nonAnswers = this.nonAnswerIndexes(); // design round "Short answers and non-answers"
    const allowed = (j) => this.answers[j].personId !== own && !nonAnswers.has(j) && this.inSample(this.answers[j].personId);
    return mostSimilar(i, this.answers.length, (j) => this.vectorOf(j), allowed);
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
    wireSelectionBar(this);
    this.projectBar = wireProjectBar(this.container, {
      project: this.project,
      method: this.method,
      explain: { html: () => howItReadsHtml(this), wire: (box) => wireHowItReads(box, this) },
      memos: this.memoPlace(),
      onChange: (words) => this.changedAs(words),
      returnToWork: () => this.toNextWork(),
      outputs: (box, draw) => renderOutputs(box, this, draw), // design round 35
    });
    this.render();
    // Saved once the screen is drawn, so the press that opened it is answered sooner.
    if (this.sampleDrawn) { this.sampleDrawn = false; setTimeout(() => this.save()); }
  }

  // Design round 13 (5A): the Overview button in the step header opens
  // the Project overview, which lists the steps with how far each is.
  showOverview() { this.showTab('home', 'homeTitle'); }

  showTab(tab, focusKey = null) {
    if (tab !== 'code' && asksAboutTyped(this, () => this.showTab(tab, focusKey))) return;
    const saved = this.closeSheets(tab);
    this.tab = tab;
    if (tab !== 'codebook') this.openedFromGrouping = null;
    this.closeFor = null; // a search asked for from a code lasts until another step or tab opens
    if (focusKey) this.focusNext(focusKey);
    this.render();
    if (saved) this.say('Memo saved.');
  }

  // For the list of steps (routeBar.js), before it leaves the coding step.
  asksAboutTyped(goOn) { return asksAboutTyped(this, goOn); }

  // The computer finished something: what the person is typing stays (full
  // route check, 23 Dec: a code half typed was gone when the similar
  // answers came).
  renderKeepingTyped() {
    const fields = () => [...this.container.querySelectorAll('#tabBody :is(textarea, input):not([type=checkbox], [type=radio])')].filter((f) => f.dataset.focus);
    const typed = new Map(fields().filter((f) => f.value).map((f) => [f.dataset.focus, f.value]));
    const asked = Boolean($('#addToCodebook', this.container));
    this.render();
    for (const field of fields()) if (typed.has(field.dataset.focus)) field.value = typed.get(field.dataset.focus);
    const field = document.activeElement;
    if (field?.id === 'codeField') field.setSelectionRange?.(field.value.length, field.value.length);
    if (asked) this.askAboutCodebook?.();
  }

  render() {
    const focusKey = this.takeFocusRequest() ?? document.activeElement?.closest?.('#tabBody [data-focus]')?.dataset.focus;
    refreshWordsToCheck(this);
    this.routeNav.follow(this.container, this.tab, { categories: this.categoryView, words: this.wordsView, compare: this.compareView, matrix: this.matrixView }[this.tab] ?? null);
    if (this.undoStack) this.drawUndo(); // round 77: Undo shows on the step it was made on
    const progress = $('#progress', this.container);
    progress.hidden = this.tab !== 'code'; // one count, on the coding step only
    progress.textContent = ''; // the step's own count, in its unit (frameRail markCountLine)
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
    // The answer counts as opened when a coding step shows it, not when the project loads.
    if (this.tab === 'code' && this.answers[this.current]) this.markRead(this.current);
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
    const away = this.closeSearchInPlace() ? null : this.stepAwayWithTab('challenge');
    return away ? this.project.words`Find answers close to this code in “${esc(away)}”` : this.project.words('Find answers close to this code');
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
    // What was pressed is gone or can't be pressed, as Continue on the overview.
    if ((!target || target.disabled) && this.tab === 'code') target = $(`#tabBody [data-focus="${landingPlace(this)}"]`, this.container);
    if (!target || target.disabled) target = $('#nextInOrder', this.container);
    target?.focus({ preventScroll: true });
    // A text box drawn again (for example when the computer finishes
    // reading) keeps the caret at the end of what was typed.
    if (target?.matches('textarea, input[type=text], input:not([type])')) target.setSelectionRange(target.value.length, target.value.length);
  }

  // The cursor where the next work starts (readCode/landing.js), also after
  // an Undo or a closed panel: left on the button, the first space of the
  // next code pressed Undo again (simulated users, 28 Dec 2026). Returns
  // whether this screen has such a place.
  toNextWork() {
    const place = this.tab === 'code' ? landingPlace(this) : null;
    if (!place || !$(`#tabBody [data-focus="${place}"]`, this.container)) return false;
    this.refocus(place);
    return true;
  }

  say(text) {
    $('#announce', this.container).textContent = text;
    this.lastSaid = { text, at: (this.lastSaid?.at ?? 0) + 1 }; // Undo names a change by what was said after it (undo.js)
  }

  // carriesOn: false for a file saved or looked at (reportExports.js), which
  // is not where the work stopped.
  // words: what Undo calls the change, where the screen says nothing of it.
  changedAs(words = null) {
    if (words) this.changeAbout = { words };
    this.changed();
  }

  // undoable: false for a move to another answer, which is not work to undo.
  changed({ carriesOn = true, undoable = true } = {}) {
    this.changedInPlace({ carriesOn, undoable });
    this.render();
  }

  // Work saved by a part that draws itself (Pattern detection's clusters):
  // the same as changed(), without drawing the tab again, but the list of
  // steps and Next follow the work (Ane, 8 Dec: all clusters read and
  // named, yet Next stayed plain until the screen was opened again).
  changedInPlace({ carriesOn = true, undoable = true } = {}) {
    this.noteWorkHere({ carriesOn });
    if (undoable) this.undoPoint(); // design round 69: the state before this change can come back
    this.save();
    markRail(this.container, this);
  }

  // The open step holds work now, and Continue comes back to it. Text written
  // in a field counts too: the step said "Not started" under a theme's
  // written idea (blind walk, 26 Dec).
  noteWorkHere({ carriesOn = true } = {}) {
    if (carriesOn) {
      this.workStep = this.routeNav.current; // re-entry walk: Continue goes back to real work, not a look
      this.project.workStep = this.workStep;
      this.project.noteWork(); // design round 41: work after a plan ends it
    }
    const { label } = this.routeNav.steps[this.routeNav.current] ?? {};
    if (label) this.project.workedSteps.add(label); // design round 33: the step's mark shows work, not a visit
  }

  // Saves without re-drawing, for text typed into a field.
  save() {
    showMemoCount(this.container, this.project);
    this.project.currentAnswer = this.answers[this.current].id;
    this.project.leftAtStop = whatIsLeft(this, this.routeNav.steps[this.workStep]);
    saveSession(this.key, {
      themes: this.session.themes,
      read: this.session.read,
      current: this.session.current,
      project: this.project,
      about: { fileName: this.fileName, savedAt: Date.now() },
    });
    this.noteSaved();
  }

  // ---- answers and students ----
  answer(i) { return this.answers[i]; }

  studentName(i) { return this.personName(this.answers[i].personId); }

  // Who gave an answer and to which question, on the line beside it wherever
  // it stands away from its question (28 Dec 2026: "Don't know" under a theme
  // could be about the benefits or the drawbacks).
  answerSourceHtml(i) { return sourceLine(esc(this.studentName(i)), this.corpus.questionLabel(this.answers[i].question)); }

  // Every list of answers starts in random order, that of the blind student
  // numbers: survey files hold classmates together, and the first ten
  // decide what a code or theme seems to be about.
  get answersByNumber() {
    if (!this.numberOrder) {
      const byId = new Map(this.answers.map((a) => [a.id, a]));
      this.numberOrder = inNumberOrder(byId.keys(), { byId, numbers: this.numbers }).map((id) => byId.get(id));
    }
    return this.numberOrder;
  }

  answersWithCode(code) {
    const has = new Set(this.project.codes.answersWith(code));
    return this.answersByNumber.map((a) => a.id).filter((id) => has.has(id));
  }

  // One name per student in Read and code, the history and Compare.
  personName(personId) { return `Student ${this.numbers.get(personId)}`; }

  // In Compare, where groups are shown, the name also says where the
  // student is in the file, so answers can be found again in the sheet.
  // How the audit trail names an answer a quote is from (epic D1).
  quoteWho(answerId) {
    const i = this.indexById.get(answerId);
    return i === undefined ? `answer ${answerId}` : `${this.studentName(i).toLowerCase()}'s answer`;
  }

  personInFile(personId) { return `${this.personName(personId)} · ${personId} in your data file`; }

  // The same student's other answers, in file order.
  otherAnswers(i) {
    const { personId, id } = this.answers[i];
    return this.answers.map((a, j) => j).filter((j) => this.answers[j].personId === personId && this.answers[j].id !== id);
  }

  studentOf(answerId) { return this.answers[this.indexById.get(answerId)]?.personId ?? answerId; }

  // The cursor goes to the code field, so a screen reader hears the new
  // answer from here; where the cursor lands on the answer, it reads it itself.
  announce(before = '') {
    const answer = this.answers[this.current];
    const prompt = answer.question ? `, ${this.corpus.questionName(answer.question).toLowerCase()}` : '';
    const quote = $('.answer .quote', this.container);
    const text = quote && quote !== document.activeElement ? ` ${quote.textContent.trim()}` : '';
    this.say(`${before}Answer from ${this.studentName(this.current).toLowerCase()}${prompt}.${text}`);
  }

  // ---- moving ----
  isRead(i) { return this.project.readAnswers.has(this.answers[i].id); }

  markRead(i) {
    this.project.openForCoding(this.answers[i].id);
    this.variety?.markRead(i);
  }

  // way: how the answer was reached (core/readingWays.js), for the
  // new-codes curve.
  // Opens the whole answer a paragraph belongs to (from the uses of a
  // word).
  openParagraph(id) { this.go(this.indexById.get(this.corpus.unit(this.corpus.indexOf(id)).answerId)); }

  // fromSimilar: opened from the similar answers, which stay shown for it
  // (you asked for them already; six-week plan, week 2).
  // ahead: the answers Next answer returns to; any other way in starts anew.
  // keepTyped: what is typed stays with its answer, without a question.
  go(i, options = {}) {
    const { remember = true, way = WAYS.OTHER, fromSimilar = false, ahead = [], keepTyped = false } = options;
    const fresh = i !== this.current;
    if (fresh && !keepTyped && asksAboutTyped(this, () => this.go(i, options))) return;
    const memo = this.leaveMemos() ? 'Memo saved. ' : '';
    const keepSimilar = fromSimilar && this.similarVisible;
    this.project.readingWays.note(this.answers[i].id, way);
    if (fresh) forgetMoveKeys(this);
    if (remember && i !== this.current) this.trail.push(this.current);
    // Design round 30: leaving an answer keeps the codes applied to it from
    // suggestions; their chips are drawn as the person's own from now on.
    if (i !== this.current && this.answers[this.current]) this.project.suggested.see(this.answers[this.current].id);
    // Design round 64: moving on from an answer is judging it (the residue).
    if (i !== this.current && this.answers[this.current]) this.project.judgedAnswers.add(this.answers[this.current].id);
    this.current = i;
    this.notRelevantOpen = false;
    this.openedHere = keepSimilar ? i : null; // else similar answers seal again for the next answer
    this.nearInFull.clear();
    this.peekCode = null;
    this.ahead = ahead;
    if (fresh) this.besideCode = null; // the next answer starts from all the codes
    this.part = null;
    this.chosen = null;
    this.markRead(i);
    this.finishSpotCheck();
    this.tab = 'code';
    if (fresh) cueMotion('#tabBody .answer .meta'); // design round 64: a new student, marked where the eye starts
    if (fresh && !this.focusRequest) this.focusNext(landingPlace(this, { byKey: this.movingByKey }));
    this.changed({ undoable: false });
    this.announce(memo);
    // In the short-answer list the row being coded is kept in view (design round 13).
    const row = $('.answerList .here', this.container);
    if (row) { keepInView(row); return; }
    const answerBox = $('.answer', this.container);
    if (answerBox?.closest('.work.fit')) answerBox.scrollTop = 0; // a new answer starts at its top
    else if (answerBox && answerBox.getBoundingClientRect().top < 0) answerBox.scrollIntoView({ block: 'start' });
  }
}

// The methods kept in ui/coding/workspace/, one file per area of work.
for (const part of [WorkspaceReading, WorkspaceCoding, WorkspaceCodebook, WorkspaceCoders, WorkspaceSimilar, WorkspaceMemos, WorkspaceCategories, WorkspaceNegativeCases, WorkspaceSplitting, WorkspaceUndo]) {
  const { constructor, ...methods } = Object.getOwnPropertyDescriptors(part.prototype);
  Object.defineProperties(CodingWorkspace.prototype, methods);
}
