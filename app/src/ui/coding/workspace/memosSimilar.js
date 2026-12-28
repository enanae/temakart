// Memos on what is in view; when similar answers show, sealed or open; the spot check.
// Methods of CodingWorkspace (ui/coding/codingWorkspace.js), kept in their own
// file to keep each file short; codingWorkspace.js mixes them into its prototype.
import { $ } from '../../dom.js';
import { HELP } from '../../../core/project.js';
import { groupStudents, groupsByStudent } from '../../../core/groups.js';
import { isOrdinal } from '../../../core/categories.js';
import { spotCheck } from '../../../core/machineCoding.js';
import { machineQuestions } from '../machineView.js';
import { saveReadingMemo } from '../readingMemo.js';
import { aboutOf, wireMemoBlocks, wireMemosInView } from '../../memoBlock.js';
import { groupWords } from '../../../core/methods.js';
import { codeNeighbours } from '../codeSuggestions.js';

export class WorkspaceMemosSimilar {
  // ---- memos (epic A3) ----
  memosAbout(about) { return this.project.memos.about(about.kind, about.ref); }

  wireMemos(root) {
    wireMemoBlocks(root, {
      open: (key) => {
        this.memoWriting = this.memoWriting?.key === key ? null : { key, draft: '' };
        this.focusNext(this.memoWriting ? 'memoText' : `memo-${key}`);
        this.render();
        $('[data-memo-form]', root)?.scrollIntoView({ block: 'nearest' }); // it opened below the window's edge
      },
      // Esc closes the field and keeps what is written, as moving on does.
      close: (key) => {
        const saved = this.saveMemoWriting();
        this.focusNext(`memo-${key}`);
        this.render();
        if (saved) this.say('Memo saved.');
      },
      cancel: (key) => { this.memoWriting = null; this.focusNext(`memo-${key}`); this.render(); },
      draft: (key, text, discussed = this.memoWriting?.discussed ?? false) => { this.memoWriting = { key, draft: text, discussed }; },
      save: (key, text, { discussed = false } = {}) => {
        const error = this.saveMemo(key, text, { discussed });
        if (error) return error;
        this.memoWriting = null;
        this.focusNext(`memo-${key}`);
        this.changed();
        this.say('Memo saved.');
        return null;
      },
    });
    wireMemosInView(root, {
      keep: (key, text) => { this.memoDrafts[key] = text; },
      save: (key, text) => {
        const error = this.saveMemo(key, text);
        if (error) return error;
        delete this.memoDrafts[key];
        if (root.contains(document.activeElement)) this.focusNext(`memo-${key}`);
        this.changed();
        this.say('Memo saved.');
        return null;
      },
    });
  }

  // Returns what is wrong, or null when the memo is written.
  saveMemo(key, text, options = {}) {
    const about = aboutOf(key);
    try {
      this.project.writeMemo(about, text, this.memoTarget(about).label, [], options);
      return null;
    } catch (error) {
      return error.message;
    }
  }

  // A memo not saved yet is saved when the step, or the answer it is about,
  // is left, so nothing written is lost (28 Dec 2026: a memo on an answer was
  // gone after Next answer; 16 of 19 simulated users want it saved).
  saveMemoDrafts() {
    for (const [key, text] of Object.entries(this.memoDrafts)) if (text.trim()) this.saveMemo(key, text);
    this.memoDrafts = {};
    this.saveMemoWriting();
    this.saveReadingMemo();
  }

  // The memo beside what is read in Familiarisation. Returns whether there was one.
  saveReadingMemo() {
    if (!saveReadingMemo(this)) return false;
    this.memoSaved();
    return true;
  }

  memoSaved() {
    this.changeAbout = { words: 'Memo saved' };
    this.savedAsChange();
  }

  // Returns whether there was a memo to save.
  saveMemoWriting() {
    const { key, draft = '', discussed } = this.memoWriting ?? {};
    this.memoWriting = null;
    if (!draft.trim() || this.saveMemo(key, draft, { discussed })) return false;
    this.memoSaved();
    return true;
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
  get similarVisible() { return this.similarShownFor(this.current); }

  // Whether they show for one answer only, asked for while coding blind.
  get similarForOneOnly() { return this.project.help !== HELP.WHILE && !this.project.similarOpen; }

  // Whether answer i's similar answers may show, in the list or on the map.
  similarShownFor(i) { return !this.sampleBlind && (!this.similarForOneOnly || this.openedHere === i); }

  // Design round 54 (expert review Q5): while the reliability sample is
  // coded (before the codings are compared), its answers are coded from the
  // codebook alone: no similar answers beside them, whatever the setting,
  // so both coders work under the same conditions.
  get sampleBlind() {
    if (this.current === null) return false;
    const id = this.answers[this.current]?.id;
    // Part 7: answers held back for a spot check are coded blind too.
    if (this.project.openSpotCheck()?.spot.ids.includes(id)) return true;
    return [this.project.coders, this.project.finalCoders].some(({ sample, partner }) => Boolean(sample) && !partner && sample.ids.includes(id));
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

  openSimilarHere(focus = 'similar-0') {
    this.showSimilarFor(this.current);
    this.focusNext(focus);
    this.changed();
  }

  showSimilarFor(i) {
    this.openedHere = i;
    this.project.history.add(`Showed similar answers for ${this.studentName(i).toLowerCase()}`);
  }

  openSimilarForGood() {
    this.showSimilarFromNowOn();
    this.focusNext('similar-0');
    this.changed();
  }

  showSimilarFromNowOn() {
    this.project.similarOpen = true;
    this.project.history.add('Showed similar answers from now on');
  }

  sealSimilar() {
    this.project.similarOpen = false;
    this.openedHere = null;
    this.project.history.add('Hid similar answers again');
    this.focusNext('side-similar');
    this.changed();
  }

  // Plan 4 week 4: a similar answer is read in full where it stands in the
  // list, without leaving the answer being coded; pressing it again cuts it.
  toggleNearInFull(j) {
    if (!this.nearInFull.delete(j)) this.nearInFull.add(j);
  }

  // What the audit trail calls a similar answer a code was applied to. It
  // says "shown", never "read": the app knows only what was on the screen.
  nearFoundAs(j, foundAs) { return this.nearInFull.has(j) ? `${foundAs}, shown in full` : foundAs; }

  // ---- similar answers centred on a code (six-week plan, week 2) ----
  // "Find answers close to this code" on the coding screen: the similar
  // answers beside the answer centre on the code, and the answer being read
  // stays where it is. code: a code's name, or null for this answer.
  centreSimilarOn(code) {
    this.similarCode = code ? this.project.findCode(code) ?? code : null;
    this.peekCode = null;
    this.sideView = 'similar';
    this.searchOpen = false;
    if (code && !this.similarVisible) this.openedHere = this.current;
    this.project.history.add(code ? `Showed answers close to “${this.similarCode}”` : `Showed answers similar to ${this.studentName(this.current).toLowerCase()}`);
    this.focusNext(code ? 'centre-1' : 'centre-0');
    this.changed();
    globalThis.scrollTo?.(0, 0); // the answer being read stays first in view (main job first, 7 Dec)
  }

  // A decision on one answer of that list: Apply code, or Not this, which
  // the list remembers and the audit trail records (19-user walk, 14 Dec).
  decideNear(k, belongs) {
    const near = codeNeighbours(this);
    const item = near?.items[k];
    if (!item) return;
    const same = item.same ?? [item.index];
    const focus = `near-${Math.min(k, near.items.length - 2)}`;
    if (belongs) {
      for (const j of same) this.applyCode(j, near.code, focus, this.nearFoundAs(item.index, `an answer close to “${near.code}”`));
      return;
    }
    for (const j of same) this.project.challengeOf(near.code).notThis.push(this.answers[j].id);
    this.project.history.add(`Not this for “${near.code}”: ${this.whoOf(same)}`);
    this.focusNext(focus);
    this.changed();
  }
}

