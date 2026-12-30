// Memos: what is open in the work, which the Memos sheet starts about, and
// how what is written there or in a field in view is kept.
// Methods of CodingWorkspace (ui/coding/codingWorkspace.js), kept in their own
// file to keep each file short; codingWorkspace.js mixes them into its prototype.
import { $ } from '../../dom.js';
import { saveReadingMemo } from '../readingMemo.js';
import { aboutOf, openThingIn, wireMemosInView } from '../../memoBlock.js';
import { memoScreenOf } from '../../memosStep.js';
import { memoDraftOf } from '../../memoDraft.js';
import { groupWords, propertiesLabel } from '../../../core/methods.js';
import { shownHtml } from '../../shownText.js';
import { piecesOfAnswer, piecesText } from '../../../core/quotes.js';

const SNIPPET = 50; // letters of a similar answer in the list of what a memo may also be about

export class WorkspaceMemos {
  memosAbout(about) { return this.project.memos.about(about.kind, about.ref); }

  // What the Memos sheet and page ask of this screen (projectBar.js).
  memoPlace() {
    return {
      screen: () => memoScreenOf(this),
      save: () => this.saveMemoWriting(),
      written: () => this.memoWritten(),
      openPage: (from = null) => { this.memoFrom = from && { tab: this.tab, focus: from }; this.showTab('memos', 'memoText'); },
    };
  }

  // The thing that is open: the screen's own part for it says so.
  thingOpen() { return openThingIn($('#tabBody', this.container)) ?? { about: [], beside: [] }; }

  // What a memo on an answer may be about too, nearest first.
  alsoAbout(subjects) {
    const i = this.indexById.get(subjects.find(({ kind }) => kind === 'answer')?.ref);
    if (i === undefined) return [];
    const similar = this.similarShownFor(i) ? this.similarTo(i) : [];
    return [
      { label: 'Similar answers', items: similar.map(([j]) => ({ kind: 'answer', ref: this.answers[j].id, name: `${this.studentName(j)}: ${this.firstWords(j)}` })) },
      { label: this.project.words('Codes on this answer'), items: this.project.codes.codesOf(this.answers[i].id).map((code) => ({ kind: 'code', ref: code, name: code })) },
    ];
  }

  // As the project shows them, placeholders included.
  firstWords(i) {
    const { id, personId, text } = this.answers[i];
    const words = piecesText(piecesOfAnswer(this.project.deid, id, personId, text)).trim();
    return words.length > SNIPPET ? `${words.slice(0, SNIPPET).trimEnd()}…` : words;
  }

  // The memo fields that stay in view beside what they are about.
  wireMemos(root) {
    wireMemosInView(root, {
      keep: (key, text) => { this.memoDrafts[key] = text; },
      save: (key, text) => {
        const error = this.saveMemo(key, text);
        if (error) return error;
        delete this.memoDrafts[key];
        this.memoWritten(root.contains(document.activeElement) ? `memo-${key}` : null);
        return null;
      },
    });
  }

  // Returns what is wrong, or null when the memo is written.
  saveMemo(key, text) {
    const about = aboutOf(key);
    try {
      this.project.writeMemo(about, text, this.memoTarget(about).label);
      return null;
    } catch (error) {
      return error.message;
    }
  }

  // A memo not saved yet is saved when the step, or the answer it is about,
  // is left, so nothing written is lost (28 Dec 2026: a memo on an answer was
  // gone after Next answer; 16 of 19 simulated users want it saved).
  saveMemoDrafts() {
    const written = Object.entries(this.memoDrafts).filter(([, text]) => text.trim());
    for (const [key, text] of written) this.saveMemo(key, text);
    this.memoDrafts = {};
    if (written.length) this.save(); // the tab may be closing: no later change stores it
    this.leaveMemos();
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

  // What is written in the Memos sheet or on its page. Returns whether there
  // was a memo to save.
  saveMemoWriting() {
    const draft = memoDraftOf(this.project);
    if (!draft.hasWords) return false;
    draft.writeTo(this.project, (about) => this.memoTarget(about).label);
    this.memoSaved();
    return true;
  }

  // The person moves on: a memo written is saved and its sheet closes; an
  // empty sheet stays and follows. Returns whether there was a memo to save.
  leaveMemos() {
    const saved = this.saveMemoWriting();
    if (saved) this.projectBar?.close();
    return saved;
  }

  // Another step or tab opens (tab). Returns whether there was a memo to save.
  closeSheets(tab) {
    const saved = tab !== 'memos' && this.leaveMemos();
    this.projectBar?.close();
    if (tab === 'memos') return false; // the page takes over what is written, and what it is about
    this.memoFrom = null;
    memoDraftOf(this.project).clear();
    return saved;
  }

  // The work drawn anew once a memo is written, so its thing shows it.
  memoWritten(focusKey = null) {
    if (focusKey) this.focusNext(focusKey);
    this.changedAs('Memo saved');
    this.say('Memo saved.');
  }

  // From the Memos page to the thing it was opened from (on a phone).
  backFromMemos() {
    const { tab, focus } = this.memoFrom;
    this.memoFrom = null;
    this.showTab(tab, focus);
  }

  // What a memo is about: a label for the audit trail and the Memos sheet,
  // how to go there, and an answer's words.
  memoTarget({ kind, ref }) {
    if (kind === 'code') return { label: `the code “${ref}”`, open: () => this.openCard(ref) };
    if (kind === 'category') {
      const category = this.project.categories.byId(ref);
      if (!category) return { label: 'a removed category' };
      return { label: `the ${groupWords(this.project.method).one} “${category.name}”`, open: () => (propertiesLabel(this.project.method) ? this.readCategory(category, `memo-category|${ref}`) : this.showTab('categories', `memo-category|${ref}`)) };
    }
    if (kind === 'answer') {
      const i = this.indexById.get(ref);
      if (i === undefined) return { label: 'an answer' };
      const { question } = this.answers[i];
      const asked = question ? `, ${this.corpus.questionName(question).toLowerCase()}` : '';
      return { label: `${this.studentName(i).toLowerCase()}'s answer${asked}`, open: () => this.go(i), html: shownHtml(this.project, this.answers[i]) };
    }
    if (kind === 'interview') {
      return { label: `${this.personName(ref).toLowerCase()}'s answers`, open: () => { this.project.familiarisation.open(ref, this.answers.filter((a) => a.personId === ref).map((a) => a.id)); this.showTab('familiarise', 'interviewMemo'); } };
    }
    return { label: 'the project' };
  }
}
