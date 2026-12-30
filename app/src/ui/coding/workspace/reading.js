// Which answers to read, and in what order: the first sample, a pattern, a change, a question; Next answer and Most different.
// Methods of CodingWorkspace (ui/coding/codingWorkspace.js), kept in their own
// file to keep each file short; codingWorkspace.js mixes them into its prototype.
import { asksAboutTyped } from '../readCode/typedCode.js';
import { FIRST_SAMPLE, includedWords } from '../../../core/included.js';
import { waitingWords } from '../../computerWait.js';
import { WAYS } from '../../../core/readingWays.js';
import { SAMPLE, sampleIds, sampleWhere, sampleWhich, TOWARD } from '../../../core/theoreticalSampling.js';
import { categoryAnswers } from '../../../core/propertyAnswers.js';
import { CHANGE_SCOPE, readingChange, readingSplit } from '../changeBar.js';
import { SURPRISE_SCOPE } from '../../../core/theories.js';
import { changeName, REVISION } from '../../../core/changes.js';
import { codesEveryAnswer } from '../../../core/readForCoding.js';
import { RELIABILITY } from '../../../core/coders.js';
import { FINAL_TEST } from '../../../core/finalTest.js';
import { UNCONDENSED, uncondensedIds } from '../../../core/meaningUnits.js';
import { UNCODED, uncodedIds } from '../../../core/uncoded.js';
import { codingProgress } from '../../../core/readForCoding.js';
import { CHANGED_TODAY, changedToday } from '../../../core/changedToday.js';
import { CODED, READ_AGAIN, WITHOUT_CODE, askForMore, nextAgain, openAgain, readingAgainNow, recordReadAgain, settleAgain, startedReadingAgain } from '../../../core/readAgain.js';
import { canReadAgain } from '../../readAgainMarks.js';
import { UNNAMED, patternById, patternsOfRun, scopeAnswerIds } from '../../../core/patterns.js';

export class WorkspaceReading {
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

  // Which answers the embedding model's lists are made from, in words: the
  // same on the coding step, in a search, on the map and in Suggestions
  // (backlog 13.3). wholeFile: the list does not keep to a first sample.
  includedAnswers({ wholeFile = false } = {}) {
    const setAside = this.nonAnswerIndexes();
    const sampled = Boolean(this.project.activeSample) && !wholeFile;
    const included = this.answers.filter((a, i) => !setAside.has(i) && (!sampled || this.inSample(a.personId)));
    return includedWords({ count: included.length, of: this.answers.length, which: sampled ? FIRST_SAMPLE : null, nonAnswers: sampled ? 0 : setAside.size });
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

  // Plan 5, week 5 (coming back): a new visit opens on the next answer to
  // read when the one open last has its codes; Back leads to that one. In
  // quantitative content analysis an answer gets a value for each variable,
  // so one code does not say that it is finished, and it stays open.
  goOnFromLast() {
    const { method, codes } = this.project;
    if (codesEveryAnswer(method) || !codes.codesOf(this.answers[this.current].id).length) return;
    const next = this.nextInMixedOrder();
    if (next === null) return;
    this.trail.push(this.current);
    this.current = next;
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
    if (scope === RELIABILITY || scope === FINAL_TEST) {
      // Design round 43: the reliability sample, in the random order.
      const { sample } = scope === FINAL_TEST ? this.project.finalCoders : this.project.coders;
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
    if (scope === UNCONDENSED) {
      const known = this.uncondensed();
      return known.length ? { pattern: null, uncondensed: true, shrinks: true, ids: known, set: new Set(known) } : null;
    }
    if (scope === UNCODED) {
      const known = this.uncoded();
      return known.length ? { pattern: null, uncoded: true, shrinks: true, ids: known, set: new Set(known) } : null;
    }
    if (scope === CHANGED_TODAY) {
      const changed = this.changedToday()?.ids;
      return changed ? { pattern: null, changed: true, ids: changed, set: new Set(changed) } : null;
    }
    if (scope === READ_AGAIN) {
      const known = this.project.readAgain[CODED].drawn.map(({ id }) => id).filter((id) => this.indexById.has(id));
      return { pattern: null, again: true, ids: known, set: new Set(known) };
    }
    const { patterns, groups: run } = this.project.computerTools;
    const runIds = run ? this.answers.filter((a) => (run.question === null || a.question === run.question) && !run.left?.includes(a.id)).map((a) => a.id) : [];
    const ids = scopeAnswerIds(scope === UNNAMED ? patternsOfRun(patterns, run) : patterns, scope, runIds);
    if (!ids) return null;
    const known = ids.filter((id) => this.indexById.has(id));
    return { pattern: scope === UNNAMED ? null : patternById(patterns, scope), ids: known, set: new Set(known) };
  }

  // The answers with a meaning unit not condensed yet, in the file's order.
  uncondensed() {
    const { codes, judgements } = this.project;
    return uncondensedIds({ answers: this.answers, codes, judgements });
  }

  // The answers whose codes were changed today by going back to them, or null.
  // The reliability sample is coded without a look at earlier work, and in a
  // first sample every answer is being coded.
  changedToday() {
    if (this.sampleBlind || this.project.activeSample) return null;
    const changed = changedToday(this.project);
    const ids = changed?.ids.filter((id) => this.indexById.has(id)) ?? [];
    return ids.length ? { ...changed, ids: ids.sort((a, b) => this.indexById.get(a) - this.indexById.get(b)) } : null;
  }

  // The answer to read again after this one (core/readAgain.js).
  nextToReadAgain(from = this.current) {
    const which = readingAgainNow(this.project);
    const ids = which === WITHOUT_CODE ? this.uncoded() : this.answers.map(({ id }) => id).filter((id) => this.project.codes.codesOf(id).length);
    return this.indexById.get(nextAgain(this.project, ids, this.answers[from]?.id, which)) ?? null;
  }

  // Called as an answer is left for another one, also when the person has
  // chosen to read others since it was opened. An answer opened from a list was
  // not picked at random, so it gets no mark.
  moveInReadAgain(to) {
    if (to === this.current) return;
    this.settleReadAgain(this.answers[this.current].id);
    const which = readingAgainNow(this.project);
    if (!which) return;
    const { id } = this.answers[to];
    if (this.project.readAgain[which].drawn.some((entry) => entry.id === id) || this.nextToReadAgain() === to) openAgain(this.project, id, which);
  }

  settleReadAgain(id, how) {
    settleAgain(this.project, id, how);
    for (const which of [CODED, WITHOUT_CODE]) recordReadAgain(this.project, which);
  }

  // The answer has been open long enough to be read.
  readToTheEnd(id) {
    if (!readingAgainNow(this.project) || this.answers[this.current].id !== id) return;
    this.settleReadAgain(id, { read: true, leave: false });
    this.changedInPlace({ undoable: false });
  }

  markRead(i) {
    this.project.openForCoding(this.answers[i].id);
    this.variety?.markRead(i);
  }

  // Kept when the person moves on from an answer or to another tab, so the
  // last answer's own first codes are not taken for going back.
  noteAllOpened() {
    if (this.project.allOpenedAt !== null) return;
    const { decided, of } = codingProgress(this.project, this.answers);
    if (of && decided >= of) this.project.allOpenedAt = Date.now();
  }

  // The answers opened and left without a code, in the file's order.
  uncoded({ butNot = null } = {}) {
    const { codes, readAnswers } = this.project;
    return uncodedIds({ answers: this.answers, codes, readAnswers, butNot });
  }

  // Reads one pattern (its id, or UNNAMED). label: it in words.
  readPattern(scope, label) {
    if (scope === UNCODED && canReadAgain(this)) this.project.readAgain[WITHOUT_CODE] ??= startedReadingAgain();
    this.project.readPattern(scope, label);
    if (!this.inScope(this.current) || this.project.readAnswers.has(this.answers[this.current].id)) {
      const i = this.nextInMixedOrder();
      if (i !== null) { this.go(i, { way: WAYS.MIXED }); return; }
    }
    this.changed();
  }

  // Design round 58: reads the answers a change reopened.
  readChange(change) {
    const which = change.label === REVISION ? 'the answers again, after the revision' : `the answers to look at again: ${changeName(change)}`;
    this.project.readPattern(`${CHANGE_SCOPE}${change.id}`, which);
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
    this.say(`Every answer to look at again is done: ${changeName(change)}.`);
    this.changed();
  }

  // Design round 39: theoretical sampling for a category. The answers
  // closest to the ones coded with it that are not read yet, from every
  // group or one (group: { by, value } or null). Opens the coding step
  // on the first of them. Returns the number of answers, 0 when none.
  sampleFor(category, { group = null, memo = '', toward = TOWARD.CLOSE } = {}) {
    if (!this.hasMeaning) return 0;
    const coded = this.answersOfCategory(category).map((id) => this.indexById.get(id));
    const ids = sampleIds({ vectors: this.vectors, answers: this.answers, coded, read: this.project.readAnswers, group, toward });
    if (!ids.length) return 0;
    this.project.sampleFor(category, { group, ids, memo, toward });
    this.readSample();
    this.say(`Theoretical sampling for “${category.name}”: ${ids.length} ${sampleWhich(toward)}, from ${sampleWhere(group)}.`);
    return ids.length;
  }

  // With every answer opened there is nothing new to sample: the answers coded
  // with the category are read again, now for what it lacks (12 of 18
  // simulated users, 29 Dec 2026).
  readAgainFor(category, { memo = '' } = {}) {
    const ids = this.answersOfCategory(category);
    this.project.sampleFor(category, { ids, memo, again: true });
    this.readSample();
    this.say(`${ids.length} answers coded with “${category.name}”, to read again.`);
  }

  answersOfCategory(category) { return categoryAnswers(this.project.codes, this.project.categories, category, this.answers.map(({ id }) => id)); }

  // Opens the coding step on the first answer of the sample, with the
  // category beside it.
  readSample() {
    this.closedCategory = null;
    this.besideCategory = null;
    this.besideCode = null;
    this.sideView = 'codes';
    this.save();
    this.openStepWithTab('code');
    this.go(this.indexById.get(this.project.codingSample.ids[0]));
    window.scrollTo(0, 0); // the coding step starts at its top, not where the form was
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
    if (this.trail.length) this.go(this.trail.pop(), { remember: false, keepTyped: true, ahead: [...this.ahead, this.current] });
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
    if (readingAgainNow(this.project)) return this.nextToReadAgain(from);
    if (pattern?.shrinks) {
      // The list gets shorter as units are condensed or answers coded, so the next one is the
      // next in the file, not the next place in the list.
      const list = pattern.ids.map((id) => this.indexById.get(id)).filter((i) => i !== from);
      return list.find((i) => i > (from ?? -1)) ?? list[0] ?? null;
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
    if (asksAboutTyped(this, () => this.goNextInMixedOrder())) return;
    this.lastMove = 'mixed';
    const split = readingSplit(this);
    if (split) { this.goNextInSplit(split); return; }
    // After Back, forward again. Until 28 Dec 2026 a new answer opened, and
    // the one that was left stayed without its codes (6 of 6 simulated users).
    const left = this.ahead.at(-1);
    if (left !== undefined && this.inScope(left)) { this.go(left, { ahead: this.ahead.slice(0, -1) }); return; }
    let i = this.nextInMixedOrder();
    const again = readingAgainNow(this.project);
    if (i === null && again) { askForMore(this.project, again); i = this.nextInMixedOrder(); }
    if (i !== null) this.go(i, { way: WAYS.MIXED });
  }

  goMostDifferent() {
    if (!this.hasMeaning) {
      this.say(`Next most different: ${waitingWords()}`);
      return;
    }
    if (asksAboutTyped(this, () => this.goMostDifferent())) return;
    this.lastMove = 'different';
    const i = this.variety.mostDifferent(this.project.codingQuestion === null && this.project.codingPattern === null ? null : (j) => this.inScope(j));
    if (i === null) this.say(this.project.codingPattern === SAMPLE || this.project.codingPattern === RELIABILITY ? 'Every answer in this sample has been read.' : this.project.codingPattern !== null ? 'Every answer in this pattern has been read.' : this.project.codingQuestion === null ? 'Every answer has been read.' : 'Every answer to this question has been read.');
    else this.go(i, { way: WAYS.VARIATION });
  }
}
