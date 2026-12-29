// Splitting a code, and going through its answers once with the new codes.
// Methods of Project (core/project.js), kept in their own file to keep each
// file short; core/project.js mixes them into Project.prototype.
import { CHANGE, goneThroughKey } from '../changes.js';
import { rulesFor } from '../kindRules.js';
import { goneBack, isGoingBack } from '../changedToday.js';
import { sameName } from '../names.js';

const answerWords = (n) => `${n} ${n === 1 ? 'answer' : 'answers'}`;

export class ProjectSplitting {
  // Moves some answers from a code to a new or existing code, or adds that
  // code beside it (keep: the answers hold both ideas). Returns the code.
  splitCode(code, answerIds, name, { keep = false } = {}) {
    const source = this.findCode(code) ?? code;
    const isNew = !this.findCode(name);
    const to = keep ? this.addBesideCode(source, answerIds, name, isNew) : this.moveToCode(source, answerIds, name, isNew);
    if (isNew || this.isSplitInto(source, to)) this.noteSplit(source, to, answerIds, isNew);
    return to;
  }

  moveToCode(source, answerIds, name, isNew) {
    const now = Date.now();
    const goingBack = this.goneBackAmong(answerIds, now);
    const moved = this.codes.move(source, name, answerIds);
    const to = this.findCode(name);
    for (const id of moved) { this.codingTimes.forget(id, source); this.codingTimes.mark(id, to, now); this.suggested.forget(id, source); }
    for (const id of moved) this.codingChanges.mark(id, source, now);
    this.noteChanged(moved, to, goingBack, now);
    this.codeCards.forgetExample(source, moved);
    this.splitBroughtIn(source, moved);
    this.history.add(this.words`Split “${source}”: moved ${answerWords(moved.length)} to ${isNew ? this.words('the new code') : this.words('the code')} “${to}”`);
    return to;
  }

  addBesideCode(source, answerIds, name, isNew) {
    const added = this.placeBeside(source, answerIds, name);
    const to = this.findCode(name);
    this.history.add(this.words`Split “${source}”: applied ${isNew ? this.words('the new code') : this.words('the code')} “${to}” to ${answerWords(added.length)}, still coded “${source}” too`);
    return to;
  }

  // On the same part of the answer as the code it is split from.
  placeBeside(source, answerIds, name) {
    const now = Date.now();
    const goingBack = this.goneBackAmong(answerIds, now);
    const added = this.codes.addBeside(source, name, answerIds);
    const to = this.findCode(name);
    for (const id of added) this.codingTimes.mark(id, to, now);
    this.noteChanged(added, to, goingBack, now);
    return added;
  }

  goneBackAmong(answerIds, at) { return new Set(answerIds.filter((id) => isGoingBack(this, id, at))); }

  // These answers got a code by a split: changed like any other.
  noteChanged(answerIds, code, goingBack, at) {
    for (const id of answerIds) {
      this.codingChanges.mark(id, code, at);
      if (goingBack.has(id)) this.goneBackTo[id] = goneBack(this.goneBackTo[id], at);
    }
  }

  isSplitInto(source, code) { return this.splits.of(source)?.into.some((n) => sameName(n, code)) ?? false; }

  // A code made after some answers were gone through was not there to be
  // applied to them, so those are listed to look at again.
  noteSplit(source, to, answerIds, isNew) {
    this.splits.add(source, to, answerIds);
    const pass = this.splitPass(source);
    if (!isNew || !pass || this.changes.madeOf(to).length) return;
    const before = pass.ids.filter((id) => this.isGoneThrough(pass, id) && !this.codes.hasCode(id, to));
    if (this.changes.madeCode(to, before)) this.history.add(this.words`Made the code “${to}” after ${answerWords(before.length)} coded “${source}” had been gone through: they are listed to look at again`);
  }

  // ---- going through the answers ----
  splitPass(code) { return this.changes.made.find((c) => c.what === CHANGE.SPLIT && sameName(c.label, code)) ?? null; }

  isGoneThrough(pass, answerId) { return this.goneThrough.has(goneThroughKey(pass.id, answerId)); }

  // How far the split of a code is, or null when it was not split:
  // { into, all (every answer that has or had the code), withNew, gone,
  //   goneWithNew, left, pass }.
  splitState(code) {
    const split = this.splits.of(code);
    if (!split) return null;
    const pass = this.splitPass(code);
    const all = [...new Set([...(pass?.ids ?? []), ...split.coded, ...this.codes.answersWith(code)])];
    const hasNew = (id) => split.into.some((name) => this.codes.hasCode(id, name));
    const withNew = all.filter(hasNew);
    const gone = pass ? all.filter((id) => this.isGoneThrough(pass, id)) : [];
    const seen = new Set(gone);
    return {
      into: split.into, all, withNew, gone, pass, left: all.filter((id) => !seen.has(id)),
      goneWithNew: gone.filter(hasNew),
    };
  }

  // Lists every answer of a split code to go through, the ones with no new
  // code first. inOrder: all answer ids in the random order, since a list by
  // similarity would make the last ones look like answers that do not fit.
  // Returns the change (core/changes.js).
  goThroughSplit(code, inOrder) {
    const { all, withNew, pass } = this.splitState(code);
    const place = new Map(inOrder.map((id, k) => [id, k]));
    const has = new Set(withNew);
    const listed = [...all].sort((a, b) => has.has(a) - has.has(b) || place.get(a) - place.get(b));
    if (!pass) return this.changes.madeOther(CHANGE.SPLIT, this.findCode(code) ?? code, listed);
    pass.ids.push(...listed.filter((id) => !pass.ids.includes(id)));
    this.changes.takeUp(pass.id);
    return pass;
  }

  // The person moved on from an answer of the list: it is gone through,
  // with or without a new code.
  markGoneThrough(changeId, answerId) { this.goneThrough.add(goneThroughKey(changeId, answerId)); }

  noteSplitDone(code) {
    const { all, goneWithNew } = this.splitState(code);
    this.history.add(this.words`Went through all ${answerWords(all.length)} coded “${code}” after splitting it: ${goneWithNew.length} have a new code, ${all.length - goneWithNew.length} have none`);
  }

  // Applies one of the new codes to one answer, or removes it again. Returns
  // whether the answer has it now.
  pressSplitCode(code, answerId, name) {
    if (this.codes.hasCode(answerId, name)) { this.removeSplitCode(code, answerId, name); return false; }
    if (rulesFor(this).exclusive) this.replaceInSplit(code, answerId, name);
    else if (this.codes.hasCode(answerId, code)) this.placeBeside(code, [answerId], name);
    else this.codeAnswer(answerId, name);
    this.changes.coded(name, answerId);
    return true;
  }

  // One code per answer: the new one stands in place of the others.
  replaceInSplit(code, answerId, name) {
    this.codeAnswer(answerId, name);
    for (const other of [code, ...this.splits.of(code).into]) if (!sameName(other, name) && this.codes.hasCode(answerId, other)) this.uncodeAnswer(answerId, other);
  }

  // Where an answer has one code only, it gets the first one again.
  removeSplitCode(code, answerId, name) {
    this.uncodeAnswer(answerId, name);
    if (rulesFor(this).exclusive && !this.codes.codesOf(answerId).length) this.codeAnswer(answerId, code);
  }

  // Once its answers are gone through, the first code can come off those
  // with a new one; the others keep it. Returns how many it came off.
  removeSplitSource(code) {
    const ids = this.splitState(code).withNew.filter((id) => this.codes.hasCode(id, code));
    for (const id of ids) this.uncodeAnswer(id, code);
    this.codeCards.forgetExample(code, ids);
    this.splitBroughtIn(code, ids);
    this.history.add(this.words`Removed the code “${code}” from ${answerWords(ids.length)} with a code split from it`);
    return ids.length;
  }
}
