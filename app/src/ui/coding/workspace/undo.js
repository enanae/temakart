// Design round 69 (Lane D, mistakes and undo): one Undo for every change to
// the project. Ctrl or Cmd+Z, outside a text field, takes back the last
// change, again and again for this visit (the last 20); with Shift it does it
// again. The top bar names what Undo brings back, in the change's own words.
// The audit trail says it was undone. Deleting what is kept in this browser
// stays final (it is not a project change and asks first).
// Methods of CodingWorkspace (ui/coding/codingWorkspace.js), kept in their own
// file to keep each file short; codingWorkspace.js mixes them into its prototype.
import { Project } from '../../../core/project.js';

const KEEP = 20;
// Where the person is, not what they made: moving between answers and steps
// is not a change to undo, and an undo leaves the person where they are.
// Found at real size on the survey twin (backlog 7.10): moving on also
// marks the answer you leave as judged (round 64), and Familiarisation keeps
// its place, order and what was read in one record; both are reading, not
// work, so Next answer and Next question made Undo say "Undo: Answer from
// student 310" and take the person back instead of undoing their work.
const PLACE = ['routes', 'step', 'visitedSteps', 'workedSteps', 'workedOn', 'workStep', 'currentAnswer', 'readAnswers', 'judgedAnswers', 'laterAnswers', 'leftAtStop', 'allOpenedAt', 'comparedCodes', 'readAgain', 'openedCodes', 'readingWays', 'codingTimes', 'familiarisation', 'goneThrough'];
// The audit trail only grows: an undone change stays in it, with "Undid".
const KEPT_AS_IS = [...PLACE, 'history'];

const content = (state) => {
  const copy = { ...state };
  for (const key of PLACE) delete copy[key];
  return JSON.stringify(copy);
};

// Six-week plan week 3: Undo named whatever the screen said last, so a
// change that says nothing borrowed an older message that was not the
// person's work ("Undo: Next most different is ready", "Undo: Similarity and
// shared words hidden"). Only words said since the change name it.
export function changeWords(lastSaid, saidBefore) {
  const fresh = lastSaid && lastSaid.at > saidBefore ? lastSaid.text.trim().replace(/\.$/, '') : '';
  return fresh || 'the last change';
}

// The fields the cursor lands in after each move have nothing of their own to
// undo until something is typed, so there the keys are the project's.
const nothingTyped = (field) => field.matches('#codeField, #condensed-whole') && !field.dataset.typedIn && field.value === (field.defaultValue ?? '');

let current = null; // the workspace the keys act on
function listen() {
  if (listen.on || typeof document === 'undefined') return;
  listen.on = true;
  document.addEventListener('input', ({ target }) => { if (target.dataset) target.dataset.typedIn = 'yes'; }, true);
  document.addEventListener('keydown', (event) => {
    if (!current?.container?.isConnected || !(event.ctrlKey || event.metaKey) || event.altKey || event.key.toLowerCase() !== 'z') return;
    const t = event.target;
    if (t?.closest?.('input, textarea, select, [contenteditable="true"]') && !nothingTyped(t)) return; // text fields keep their own undo
    event.preventDefault();
    if (event.shiftKey) current.redo(); else current.undo();
  }, true);
}

export class WorkspaceUndo {
  // From mount: the project as it is now is what the first Undo goes back to.
  startUndo() {
    this.undoStack = [];
    this.redoStack = [];
    this.lastState = JSON.stringify(this.project); // a string: later changes cannot reach into it
    this.pendingPoint = null;
    this.lastKept = new Map();
    current = this;
    listen();
    this.drawUndo();
  }

  // From changedInPlace, before saving: the state before this change.
  undoPoint() {
    if (this.restoring || !this.undoStack) return;
    this.pendingPoint = { state: this.lastState, label: '', kept: this.lastKept, at: this.undoPlace(), saidBefore: this.lastSaid?.at ?? 0, ...this.changeAbout }; // Reviewing themes' decisions of this visit come back with it
    this.changeAbout = null;
  }

  // Before a change to the open answer. The answer may be another one when
  // Undo is read, so Undo says whose it was (backlog 20.6). words: the change
  // in its own words, where the next answer is what the screen says last.
  aboutThisAnswer(words = '') { this.changeAbout = { answerId: this.answers[this.current].id, words }; }

  // A change saved before the next answer opens, without drawing the screen.
  // Until 28 Dec 2026 it was no change to undo: after Shift+Enter, Undo took
  // back the code before it.
  savedAsChange() {
    this.undoPoint();
    this.save();
  }

  // From save(): keeps a point only if the project's content changed.
  noteSaved() {
    if (!this.undoStack) return;
    const now = JSON.stringify(this.project);
    const point = this.pendingPoint;
    this.pendingPoint = null;
    if (point && content(JSON.parse(point.state)) !== content(JSON.parse(now))) {
      this.undoStack.push(point);
      if (this.undoStack.length > KEEP) this.undoStack.shift();
      this.redoStack = [];
      // The change's own words come right after (say), in the same press.
      setTimeout(() => {
        point.label = point.words || changeWords(this.lastSaid, point.saidBefore);
        this.drawUndo();
      }, 0);
    }
    this.lastState = now;
    this.lastKept = new Map(this.reviewKept ?? []);
  }

  // Round 77 (with Lane A): Undo belongs to the step it was made on. It
  // shows, and Ctrl/Cmd+Z acts, only while the last change was made on the
  // step in view; back on that step, it is there again. A change on another
  // step is never taken back out of sight.
  undoPlace() { return this.routeNav?.step?.label ?? this.tab ?? ''; }

  undo() { this.step(this.undoStack, this.redoStack, 'Undid', 'Undone'); }

  redo() { this.step(this.redoStack, this.undoStack, 'Redid', 'Redone'); }

  step(from, to, record, said) {
    const point = from?.at(-1)?.at === this.undoPlace() ? from.pop() : null;
    if (!point) { this.say(record === 'Undid' ? 'Nothing to undo on this step.' : 'Nothing to redo on this step.'); return; }
    const { answerId } = point;
    to.push({ state: this.lastState, label: point.label, answerId, kept: new Map(this.reviewKept ?? []), at: point.at });
    const back = JSON.parse(point.state);
    const here = JSON.parse(this.lastState);
    for (const key of KEPT_AS_IS) back[key] = here[key]; // stay where you are; the audit trail keeps what happened
    this.restoring = true;
    Object.assign(this.project, Project.fromJSON(back));
    this.tellProject?.();
    this.project.history.add(`${record}: ${point.label}`);
    this.reviewMoving = null;
    if (this.reviewKept) this.reviewKept = new Map(point.kept);
    this.peekCode = null;
    if (this.variety) this.useMeaning();
    this.save();
    this.restoring = false;
    this.render();
    this.drawUndo();
    this.toNextWork?.();
    this.say(`${said}: ${this.changeName(point)}.`);
  }

  // Whose answer the change was on, when that is not the one that is open.
  changeName({ label, answerId }) {
    const i = this.indexById?.get(answerId);
    return i === undefined || (i === this.current && this.tab === 'code') ? label : `${label} (${this.studentName(i)})`;
  }

  // The top bar's Undo names what it brings back, while there is one.
  drawUndo() {
    const bar = typeof document === 'undefined' ? null : document.getElementById('privacy');
    if (!bar) return;
    let button = bar.querySelector('#undoLast');
    if (!button) {
      bar.insertAdjacentHTML('afterbegin', '<button class="btn small back undoLast" id="undoLast" type="button" hidden aria-keyshortcuts="Control+Z Meta+Z"></button>');
      button = bar.querySelector('#undoLast');
      button.onclick = () => current?.undo();
    }
    const last = this.undoStack.at(-1);
    const here = Boolean(last) && last.at === this.undoPlace();
    if (!here && button === document.activeElement) document.getElementById('stepName')?.focus({ preventScroll: true }); // focus is never left on a hidden button
    button.hidden = !here;
    button.textContent = here ? `Undo: ${this.changeName({ ...last, label: last.label || 'the last change' })}` : '';
    button.title = `${button.textContent || 'Undo'} (Ctrl+Z)`; // whole, where the bar cuts it
  }
}
