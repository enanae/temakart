// Going through the answers of a split code once, with all its new codes.
// Methods of CodingWorkspace (ui/coding/codingWorkspace.js), kept in their own
// file to keep each file short; codingWorkspace.js mixes them into its prototype.
import { WAYS } from '../../../core/readingWays.js';
import { changeOf, readingSplit } from '../changeBar.js';

export class WorkspaceSplitting {
  // From the code's own page to the coding step, on the first answer that is
  // not gone through; back to the same page afterwards.
  goThroughSplit(code) {
    const from = this.openedFromGrouping;
    const { id } = this.project.goThroughSplit(code, this.order.map((i) => this.answers[i].id));
    this.openStepWithTab('code');
    this.readChange(changeOf(this, id));
    this.splitOpenedFrom = from;
    this.say(this.project.words`Going through the answers coded “${code}” again.`);
  }

  // Moving on is what counts an answer as gone through: scrolling past it, or
  // applying one code, is not (19-user walk, 28 Dec 2026).
  goNextInSplit(change) {
    const { id } = this.answers[this.current];
    if (change.listed.includes(id)) this.project.markGoneThrough(change.id, id);
    const next = changeOf(this, change.id)?.ids.map((left) => this.indexById.get(left)).find((i) => i !== undefined && i !== this.current);
    if (next !== undefined) { this.go(next, { way: WAYS.OTHER }); return; }
    this.finishSplit(change);
  }

  finishSplit({ label }) {
    this.project.codingPattern = null;
    this.project.noteSplitDone(label);
    this.backToSplitCode(label);
    this.changed();
    this.say(this.project.words`Every answer coded “${label}” is gone through.`);
  }

  backToSplitCode(code) {
    this.openCard(code);
    this.openedFromGrouping = this.splitOpenedFrom ?? null;
    this.focusNext('splitState');
  }

  // The answers gone through before a new code was made.
  lookAtMadeLate(changeId) {
    this.openStepWithTab('code');
    this.readChange(changeOf(this, changeId));
  }

  pressSplitCode({ label }, name, focus) {
    const on = this.project.pressSplitCode(label, this.answers[this.current].id, name);
    this.focusNext(focus);
    this.aboutThisAnswer(on ? `Coded “${name}”` : `Removed “${name}”`);
    this.changed();
    this.say(on ? `Coded “${name}”.` : `Removed “${name}” from this answer.`);
  }

  // A code first made while the answers are gone through is one of the new codes.
  joinSplit(code) {
    const split = readingSplit(this);
    if (split) this.project.noteSplit(split.label, code, [this.answers[this.current].id], true);
  }

  removeSplitSource(code) {
    const count = this.project.removeSplitSource(code);
    this.focusNext('splitState');
    this.changed();
    this.say(`Removed “${code}” from ${count === 1 ? '1 answer' : `${count} answers`}.`);
  }
}
