// The reading screen: paragraphs with similar ones beside them, growing a
// theme and outliers. Holds the reading state and saves themes and
// progress in this browser after every change. The route (epic H4) moves
// between this screen and the coding screen.
//
// Every change re-draws the tab, so the workspace remembers which control
// had focus and puts focus back on it, and tells screen readers when the
// answer being read changes.
import { markRail, watchWidth } from './frameRail.js';
import { $, esc } from './dom.js';
import { SCREENS, toolOn } from '../core/route.js';
import { blindNumbers } from '../core/answers.js';
import { RouteNav, renderLaterStep, renderPreconceptionsStep, tidyToolHeading } from './routeBar.js';
import { saveSession } from '../core/session.js';
import { proposalsFor } from '../core/themes.js';
import { renderReadTab } from './readTab.js';
import { renderGrowTab } from './growTab.js';
import { renderUnusualTab } from './unusualTab.js';
import { plural } from './plural.js';
import { whatIsLeft } from './whatIsLeft.js';
import { MeaningStatus } from './meaningStatus.js';
import { renderDeidentifyStep } from './deidentifyStep.js';
import { renderReportStep, renderOutputs } from './reportStep.js';
import { refreshWordsToCheck } from './shownText.js';
import { wireSelectionBar } from './selectionBar.js';
import { LoopBar } from './loopBar.js';
import { memoScreenOf, nameOf } from './memosStep.js';
import { memoDraftOf } from './memoDraft.js';
import { restoreTyped, watchTyped } from './typedFields.js';
import { idsNamed } from './besideAnswers.js';
import { TypedText } from '../core/typedText.js';
import { placeProjectBox, showMemoCount, projectButtonsHtml, projectPanelsHtml, renderMemosPage, wireProjectBar } from './projectBar.js';

const TABS = [
  ['read', 'Read', renderReadTab],
  ['grow', 'Theme suggestions', renderGrowTab],
  ['unusual', 'Outliers', renderUnusualTab],
];

// What to focus when the control that had focus is gone after a re-draw.
const FOCUS_FALLBACK = {
  yes: '[data-focus^="yes"], [data-focus="proposalsEnd"]',
  no: '[data-focus^="no"], [data-focus="proposalsEnd"]',
  takeout: '[data-focus^="takeout"], [data-focus="rename"]',
  sayyes: '[data-focus^="sayyes"], [data-focus="rejectedToggle"]',
};

export class Workspace {
  // route: { steps, step, onOpenStep, onStepChange }, see ui/routeBar.js.
  constructor(container, { corpus, session, key, fileName, shown, onNewFile, method, route, consent = null }) {
    this.container = container;
    this.project = session.project;
    this.method = method; // see wireProjectBar
    this.routeNav = new RouteNav({ ...route, screen: SCREENS.READING });
    this.loopBar = new LoopBar(this);
    this.corpus = corpus;
    this.themes = session.themes;
    this.read = session.read;
    this.key = key;
    this.typed = new TypedText(key); // typed in a field and not used yet (typedFields.js)
    this.fileName = fileName;
    this.consent = consent; // { column, rows } left out for saying no to consent
    // Epic K4: when the method hides groups while coding, they stay hidden
    // on this screen too, and people get the same numbers as in coding.
    this.blind = Boolean(this.project?.method) && toolOn(this.project, 'readCode'); // coding always hides groups
    this.numbers = blindNumbers(corpus.units.map((u) => u.personId));
    this.shown = this.blind ? [] : shown; // background columns shown on each answer line
    this.onNewFile = onNewFile;
    this.neighboursById = corpus.hasMeaning ? corpus.neighboursById() : new Map();
    // Until the model is done, the tabs show its progress where the
    // similar answers will appear.
    this.meaningStatus = new MeaningStatus(container);
    this.current = this.startAt(session.current);
    this.history = [];
    this.tab = (this.routeNav.firstTab() ?? { tab: 'read' }).tab;
    this.growTheme = 0;
    this.notice = null; // { text, undo } shown in place after a delete
    this.renaming = null; // the theme whose name is being edited in Grow a theme
    this.settings = { otherQuestionsOnly: false, showSpace: true, showRejected: false };
    this.read.add(corpus.unit(this.current).id);
    this.mount();
    this.announce();
  }

  // Round 5 S4 and round 6 T9: every step counts answers, as coding does,
  // and only answers: "9 of 1,195 answers read".
  readCount() {
    const answerOf = (id) => this.corpus.unit(this.corpus.indexOf(id))?.answerId;
    this.answerTotal ??= new Set(this.corpus.units.map((u) => u.answerId)).size;
    const answers = new Set([...this.read].map(answerOf).filter(Boolean)).size;
    const n = (x) => x.toLocaleString('en-GB');
    return `${n(answers)} of ${n(this.answerTotal)} answers read`;
  }

  personName(personId) { return this.blind || idsNamed(this) ? `Student ${this.numbers.get(personId)}` : personId; }

  startAt(savedId) {
    const saved = savedId === null ? undefined : this.corpus.indexOf(savedId);
    return saved ?? this.firstUnread() ?? 0;
  }

  mount() {
    this.container.innerHTML = `<section class="work">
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
    this.projectBar = wireProjectBar(this.container, { project: this.project, method: this.method, onChange: () => this.changed(), memos: this.memoPlace(), outputs: (box, draw) => renderOutputs(box, this, draw) });
    wireSelectionBar(this);
    watchTyped(this);
    this.render();
  }

  // The model has found every paragraph's similar answers.
  meaningReady() {
    this.neighboursById = this.corpus.neighboursById();
    this.render();
    this.say('Similar answers are ready.');
  }

  showTab(tab) {
    this.tab = tab;
    this.projectBar?.close();
    this.render();
  }

  // Another workspace has taken this one's place on the screen (main.js).
  leave() { this.isLeft = true; }

  render() {
    if (this.isLeft) return;
    const focusKey = this.takeFocusRequest() ?? document.activeElement?.closest?.('[data-focus]')?.dataset.focus;
    refreshWordsToCheck(this);
    this.routeNav.follow(this, this.tab);
    markRail(this.container, this);
    const progress = $('#progress', this.container);
    progress.hidden = this.tab !== 'read'; // one count, on the reading step only
    progress.textContent = this.readCount();
    document.onkeydown = null; // each tab sets its own keys
    $('#viewSlot', this.container).innerHTML = ''; // reading steps put the List or Map switch here (epic G2)
    const body = $('#tabBody', this.container);
    if (this.tab === 'later') renderLaterStep(body, this.routeNav.step);
    else if (this.tab === 'preconceptions') renderPreconceptionsStep(body, this);
    else if (this.tab === 'memos') renderMemosPage(body, this, false);
    else if (this.tab === 'deidentify') renderDeidentifyStep(body, this);
    else if (this.tab === 'report') renderReportStep(body, this);
    else TABS.find(([id]) => id === this.tab)[2](body, this);
    tidyToolHeading(body, this.routeNav.step, this);
    restoreTyped(this, body);
    if (focusKey) this.refocus(focusKey);
  }

  // A step can ask for focus to land somewhere new after the re-draw,
  // such as the next proposal after a yes or no.
  focusNext(key) { this.focusRequest = key; }

  takeFocusRequest() {
    const key = this.focusRequest;
    this.focusRequest = null;
    return key;
  }

  // What the Memos sheet and page ask of this screen (projectBar.js).
  memoPlace() {
    return { screen: () => memoScreenOf(this), save: () => this.saveMemoWriting(), written: () => this.memoWritten(), openPage: () => this.method.memos?.() };
  }

  // Returns whether there was a memo to save.
  saveMemoWriting() {
    const draft = memoDraftOf(this.project);
    if (!draft.hasWords) return false;
    draft.writeTo(this.project, (about) => nameOf(this.project, about));
    this.save();
    return true;
  }

  saveMemoDrafts() { this.saveMemoWriting(); }

  memoWritten(focusKey = null) {
    if (focusKey) this.focusNext(focusKey);
    this.changed();
    this.say('Memo saved.');
  }

  // Tells screen readers what just happened.
  say(text) { $('#announce', this.container).textContent = text; }

  themedCount() {
    const themed = new Set(this.themes.themes.flatMap((t) => [...t.members]));
    return [...themed].filter((id) => this.corpus.indexOf(id) !== undefined).length;
  }

  refocus(key) {
    const kind = key.split('-')[0];
    let target = $(`[data-focus="${key}"]`, this.container) ?? (FOCUS_FALLBACK[kind] && $(FOCUS_FALLBACK[kind], this.container));
    if (target?.disabled) target = $('#nextUnread', this.container);
    target?.focus({ preventScroll: true });
  }

  // carriesOn: false for a file saved or looked at (reportExports.js), which
  // is not where the work stopped.
  changed({ carriesOn = true } = {}) {
    const at = this.routeNav?.current ?? this.project.step;
    if (carriesOn) {
      this.project.workStep = at; // where Continue goes back to (design round 29)
      this.project.noteWork(); // design round 41: work after a plan ends it
    }
    const label = this.routeNav?.steps[at]?.label;
    if (label) this.project.workedSteps.add(label); // design round 33: the step's mark shows work, not a visit
    this.save();
    this.render();
  }

  save() {
    if (this.isLeft) return;
    showMemoCount(this.container, this.project);
    this.project.leftAtStop = whatIsLeft(this, this.routeNav?.steps[this.project.workStep]);
    saveSession(this.key, {
      themes: this.themes,
      read: this.read,
      current: this.idOf(this.current),
      project: this.project,
      about: { fileName: this.fileName, savedAt: Date.now() },
    });
  }

  announce() {
    const unit = this.corpus.unit(this.current);
    const question = unit.question ? `, ${this.corpus.questionName(unit.question).toLowerCase()}` : '';
    $('#announce', this.container).textContent = `Answer from ${this.personName(unit.personId)}${question}.`;
  }

  // ---- reading ----
  idOf(i) { return this.corpus.unit(i).id; }

  isRead(i) { return this.read.has(this.idOf(i)); }

  // Opens one paragraph, found by its id (from the uses of a word).
  openParagraph(id) { this.go(this.corpus.indexOf(id)); }

  go(i, { remember = true } = {}) {
    if (remember && i !== this.current) this.history.push(this.current);
    this.current = i;
    this.read.add(this.idOf(i));
    this.tab = 'read';
    this.changed();
    this.announce();
    this.bringAnswerIntoView();
  }

  // On a narrow screen the answer is above the similar answers, so after a
  // move the page scrolls up to show the new answer's start.
  bringAnswerIntoView() {
    const answer = $('.answer', this.container);
    if (answer && answer.getBoundingClientRect().top < 0) answer.scrollIntoView({ block: 'start' });
  }

  back() {
    if (this.history.length) this.go(this.history.pop(), { remember: false });
  }

  firstUnread(from = -1) {
    const n = this.corpus.size;
    for (let k = 1; k <= n; k++) {
      const i = (from + k + n) % n;
      if (!this.isRead(i)) return i;
    }
    return null;
  }

  nextUnread() {
    const i = this.firstUnread(this.current);
    if (i !== null) this.go(i);
  }

  neighbours() {
    return this.corpus.neighboursOf(this.current, { otherQuestionsOnly: this.settings.otherQuestionsOnly });
  }

  nextSimilar() {
    const list = this.neighbours();
    if (!list.length) return;
    const [next] = list.find(([j]) => !this.isRead(j)) ?? list[0];
    this.go(next);
  }

  setting(name, value) {
    this.settings[name] = value;
    this.render();
  }

  // ---- themes ----
  // Throws with a message for the person when the name is empty or taken.
  // Round 4, R3: a project with a method codes whole answers here too.
  get codesHere() { return Boolean(this.project?.method); }

  addCode(name) {
    if (!name.trim()) throw new Error('Type a code first.');
    const answerId = this.corpus.unit(this.current).answerId;
    const isNew = !this.project.findCode(name);
    const code = this.project.codeAnswer(answerId, name);
    if (code === null) throw new Error('This answer already has that code.');
    if (isNew) this.project.history.add(this.project.words`Made the code “${code}”`);
    this.focusNext('quote'); // back to the answer, so the move keys work
    this.changed();
    return code;
  }

  removeCode(code) {
    this.project.uncodeAnswer(this.corpus.unit(this.current).answerId, code);
    const stillUsed = this.project.codes.names().some((n) => n.toLocaleLowerCase() === code.toLocaleLowerCase());
    if (!stillUsed) this.project.history.add(this.project.words`Removed the code “${code}”`);
    this.say(`Removed “${code}” from this answer.`);
    this.focusNext('codeHere');
    this.changed();
  }

  createTheme(name, { withCurrent = true } = {}) {
    const theme = this.themes.create(name, withCurrent ? this.idOf(this.current) : null);
    this.growTheme = this.themes.themes.length - 1;
    this.changed();
    return theme;
  }

  renameTheme(theme, name) {
    this.themes.rename(theme, name);
    this.focusNext('rename');
    this.changed();
    this.say(`Renamed to “${theme.name}”.`);
  }

  deleteTheme(theme) {
    const removed = this.themes.remove(theme);
    this.growTheme = Math.max(0, Math.min(this.growTheme, this.themes.themes.length - 1));
    this.notice = {
      text: theme.members.size ? `“${esc(theme.name)}” deleted, with its ${plural(theme.members.size, 'answer')}.` : `“${esc(theme.name)}” deleted.`,
      undo: () => {
        this.themes.restore(removed);
        this.growTheme = this.themes.themes.indexOf(theme);
        this.notice = null;
        this.focusNext(`pick-${this.growTheme}`);
        this.changed();
        this.say(`“${theme.name}” is back.`);
      },
    };
    // The notice, with its Undo, stays until another theme is deleted or
    // another file is loaded, so a mistake noticed later can still be undone.
    this.focusNext('undo'); // never leave focus on the next theme's Delete
    this.changed();
    this.say(`“${theme.name}” deleted. Undo is next to this message.`);
  }

  toggleTheme(theme) {
    const id = this.idOf(this.current);
    if (theme.has(id)) theme.remove(id); else theme.add(id);
    this.changed();
  }

  proposals(theme) { return proposalsFor(theme, this.neighboursById); }

  decide(theme, unitId, belongs) {
    if (belongs) theme.confirmProposal(unitId); else theme.rejectProposal(unitId);
    this.read.add(unitId);
    this.focusNext('yes-0');
    this.changed();
    const done = belongs ? `Added to “${theme.name}”.` : `Left out of “${theme.name}”.`;
    const next = this.proposals(theme).length ? '' : ' No more close answers.';
    this.say(done + next);
  }

  // Back out of a confirmed answer; it can be proposed again.
  takeOut(theme, unitId, k) {
    theme.remove(unitId);
    this.focusNext(`takeout-${k}`);
    this.changed();
    this.say(`Removed from “${theme.name}”.`);
  }

  // A "no" changed to a "yes".
  changeToYes(theme, unitId, k) {
    theme.confirmProposal(unitId);
    this.focusNext(`sayyes-${k}`);
    this.changed();
    this.say(`Added to “${theme.name}”.`);
  }
}
