// Coding answers and segments, machine-assisted runs, changes that reopen work, and renaming and merging codes.
// Methods of Project (core/project.js), kept in their own file to keep each
// file short; core/project.js mixes them into Project.prototype.
import { renameInReadAgain } from '../readAgain.js';
import { rulesFor } from '../kindRules.js';
import { otherValues } from '../variables.js';
import { CARD_FIELD_NAMES } from '../codeCards.js';
import { sameName } from '../names.js';
import { isReadForCoding } from '../readForCoding.js';
import { wordKey } from '../studiedWords.js';
import { CHANGE, DECISION, openChanges, changeName } from '../changes.js';
import { goneBack, isGoingBack } from '../changedToday.js';
import { readsAgain } from '../theoreticalSampling.js';
import { CORPUS } from '../corpusTools.js';
import { METHOD } from './shared.js';
import { condense, relevanceOf, markRelevance, UNIT_ROLES, REASON_NAMES, partUnit } from '../meaningUnits.js';

const condensedText = (project, unit) => project.judgements.find(unit, 'unit:condensed', 'condensed')?.value ?? '';

export class ProjectCoding {
  // label: what the memo is about, in words. also: more things it is about.
  // next: for a memo on the whole project, the label of the step to start
  // at next time (design round 41), or null.
  writeMemo(about, text, label, also = [], { next = null, discussed = false, reflexive = false, continues = null } = {}) {
    const memo = this.memos.add(about, text, Date.now(), also, { discussed, reflexive, continues });
    const plan = about.kind === 'project' && next ? next : null;
    if (plan) this.plan = { label: plan, at: memo.at, fresh: true };
    const wrote = memo.continues ? 'Continued a memo' : 'Wrote a memo';
    this.history.add(reflexive ? 'Wrote in the reflexive journal' : about.kind === 'project' ? `${wrote} on the project${plan ? `; planned next: ${plan}` : ''}` : `${wrote} on ${label}`);
    return memo;
  }

  // Real work was done (the workspace's changed()). The save of the memo
  // that made the plan does not count; any later work ends the plan, so
  // Continue goes back to where the work is.
  noteWork() {
    if (!this.plan) return;
    if (this.plan.fresh) delete this.plan.fresh;
    else this.plan = null;
  }

  // An answer opened while coding.
  openForCoding(answerId) {
    this.noteLaterCoding(answerId);
    this.readAnswers.add(answerId);
    if (readsAgain(this)) this.noteReopened(answerId);
  }

  // Every answer of a sample opened again was opened before, so readAnswers
  // cannot say how far it is.
  noteReopened(answerId) {
    const { ids, reopened } = this.codingSample;
    if (ids.includes(answerId) && !reopened.includes(answerId)) reopened.push(answerId);
  }

  // Called before an answer is opened or coded: the later coding step counts
  // only the answers it reaches first (core/codingPasses.js).
  noteLaterCoding(answerId) {
    if (this.onLaterCoding() && !isReadForCoding(this, answerId)) this.laterAnswers.add(answerId);
  }

  // Gives an answer a code and remembers when, and whether it was applied
  // from a computer suggestion. Returns the code as stored, or null when
  // the answer already had it.
  // Where the kind's values exclude each other (quantitative content
  // analysis, design round 48; Mayring deductive, design round 57) a code
  // that is a value takes the other value off the answer: one value per
  // variable or dimension.
  codeAnswer(answerId, name, at = Date.now(), { suggested = false } = {}) {
    this.noteLaterCoding(answerId);
    const replaced = otherValues(this, answerId, this.findCode(name) ?? name);
    const isNew = !this.findCode(name);
    const goingBack = isGoingBack(this, answerId, at);
    const code = this.codes.add(answerId, this.findCode(name) ?? name);
    if (code !== null && isNew && !suggested) this.reopenForNewCode(code, answerId, at);
    if (code !== null && !suggested) this.changes.coded(code, answerId);
    if (code !== null) for (const other of replaced) this.uncodeAnswer(answerId, other);
    if (code !== null) this.codingTimes.mark(answerId, code, at);
    if (code !== null) this.codingChanges.mark(answerId, code, at);
    if (code !== null && goingBack) this.goneBackTo[answerId] = goneBack(this.goneBackTo[answerId], at);
    if (code !== null && suggested) this.suggested.mark(answerId, code, at);
    return code;
  }

  // Design round 55: applies a machine-assisted coding run for one
  // variable. codes: { answerId: value }, every code the computer would
  // give. Each code goes on dashed (the computer's mark), except on the
  // answers in spot (part 7): those are held back for the person to code
  // blind, and the run keeps the computer's value to compare. The run is
  // written in the audit trail with its check. Returns the run.
  applyMachineRun({ variable, threshold, codes, alpha, groups, left, weak = [], spot = [] }, at = Date.now()) {
    const held = new Set(spot.filter((id) => id in codes));
    const run = { id: `m${this.machine.next++}`, at, variable, threshold, codes: { ...codes }, alpha, groups, share: { coded: Object.keys(codes).length - held.size, left }, undone: null, spot: held.size ? { ids: [...held], at, done: null, alpha: null, n: 0, groups: [] } : null };
    for (const [id, value] of Object.entries(codes)) if (!held.has(id)) this.codeAnswer(id, value, at, { suggested: true });
    this.machine.runs.push(run);
    const n = (x) => (x === null || x === undefined ? 'cannot be computed' : x.toFixed(2));
    const perGroup = groups.map((g) => `${g.group} ${g.alpha === null ? `too few to judge (${g.n})` : n(g.alpha)}`).join(', ');
    this.history.add(`Machine-assisted coding of “${variable}” (multinomial logistic regression on the embeddings): coded ${run.share.coded.toLocaleString('en-GB')} of ${left.toLocaleString('en-GB')} answers left, where its confidence was at least ${Math.round(threshold * 100)} %; checked on held-out answers (5-fold cross-validation), Krippendorff’s alpha ${n(alpha)}; by group and question: ${perGroup}${weak.length ? `. Applied although alpha was under 0.800 in: ${weak.join(', ')}` : ''}${held.size ? `. Held back ${held.size} answer${held.size === 1 ? "" : "s"} it coded, at random, for a blind spot check` : ''}`, METHOD);
    return run;
  }

  // Part 7: the run whose spot check is not finished, or null.
  openSpotCheck() {
    return this.machine.runs.find((r) => r.spot && !r.spot.done && !r.undone) ?? null;
  }

  // Part 7: records the spot check's result, { n, alpha, groups }, with
  // group names, and writes it in the audit trail.
  finishSpotCheck(runId, { n, alpha, groups }, at = Date.now()) {
    const run = this.machine.runs.find((r) => r.id === runId);
    if (!run?.spot || run.spot.done) return;
    Object.assign(run.spot, { done: at, n, alpha, groups });
    const v = (x) => (x === null ? `too few to judge` : x.toFixed(2));
    const perGroup = groups.length ? `; by group and question: ${groups.map((g) => `${g.group} ${v(g.alpha)}${g.alpha === null ? ` (${g.n})` : ''}`).join(', ')}` : '';
    this.history.add(this.words`Spot check of machine-assisted coding of “${run.variable}”: coded ${n} of its answers, drawn at random, without seeing the computer’s codes; Krippendorff’s alpha between you and the computer ${v(alpha)}${perGroup}`, METHOD);
  }

  // Takes a run's codes off, where the answer still has the value the
  // computer gave and the person has not looked at it since. Returns how
  // many came off.
  undoMachineRun(runId, at = Date.now()) {
    const run = this.machine.runs.find((r) => r.id === runId && !r.undone);
    if (!run) return 0;
    let off = 0;
    const held = new Set(run.spot?.ids ?? []);
    const given = Object.entries(run.codes).filter(([id]) => !held.has(id));
    for (const [id, value] of given) {
      if (this.codes.hasCode(id, value) && this.suggested.unseen(id, value)) { this.uncodeAnswer(id, value); off += 1; }
    }
    run.undone = at;
    this.history.add(this.words`Undid machine-assisted coding of “${run.variable}”: removed ${off} computer codes${off < given.length ? `; ${given.length - off} you had looked at stay` : ''}`, METHOD);
    return off;
  }

  // The answers coded by a machine-assisted run that is not undone (not
  // those held back for its spot check, which the person codes).
  machineCoded() {
    const ids = new Set();
    for (const run of this.machine.runs) {
      if (run.undone) continue;
      const held = new Set(run.spot?.ids ?? []);
      for (const id of Object.keys(run.codes)) if (!held.has(id)) ids.add(id);
    }
    return ids;
  }

  // A run that is not undone gave the answer this code.
  computerApplied(answerId, code) {
    return this.machine.runs.some((run) => !run.undone && !run.spot?.ids.includes(answerId) && sameName(run.codes[answerId] ?? '', code));
  }

  // The words written for the answer before this code was chosen instead.
  keepFirstWords(answerId, code, words, who) {
    this.firstWords.mark(answerId, code, words);
    this.history.add(this.words`Chose the code “${code}” instead of the words “${words}” (${who})`);
  }

  // Called before a code is removed, while the answer still has it.
  noteRemoving(answerId) {
    const at = Date.now();
    if (isGoingBack(this, answerId, at)) this.goneBackTo[answerId] = goneBack(this.goneBackTo[answerId], at);
  }

  uncodeAnswer(answerId, code) {
    if (this.codes.hasCode(answerId, code)) this.noteRemoving(answerId);
    if (this.codes.hasCode(answerId, code)) this.codingChanges.mark(answerId, code);
    this.codes.remove(answerId, code);
    this.codingTimes.forget(answerId, code);
    this.firstWords.forget(answerId, code);
    this.suggested.forget(answerId, code);
  }

  // Takes a code off the whole answer, leaving it on any part.
  uncodeWhole(answerId, code) {
    this.noteRemoving(answerId);
    this.codes.removeWhole(answerId, code);
    this.codingChanges.mark(answerId, code);
    if (!this.codes.hasCode(answerId, code)) { this.codingTimes.forget(answerId, code); this.firstWords.forget(answerId, code); this.suggested.forget(answerId, code); }
  }

  // Codes part of an answer (design round 6): characters from..to of its
  // text. The time is kept per answer and code, as for whole answers, so
  // the saturation curve and rechecks count the answer once. Returns
  // { code, segment }, code null when that stretch already had it.
  codeSegment(answerId, from, to, name, at = Date.now()) {
    this.noteLaterCoding(answerId);
    const hadIt = this.codes.hasCode(answerId, this.findCode(name) ?? name);
    const isNew = !this.findCode(name);
    const goingBack = isGoingBack(this, answerId, at);
    const result = this.codes.addToSegment(answerId, from, to, this.findCode(name) ?? name);
    if (result.code !== null && !hadIt) this.codingTimes.mark(answerId, result.code, at);
    if (result.code !== null) this.codingChanges.mark(answerId, result.code, at);
    if (result.code !== null && goingBack) this.goneBackTo[answerId] = goneBack(this.goneBackTo[answerId], at);
    if (result.code !== null && isNew) this.reopenForNewCode(result.code, answerId, at);
    if (result.code !== null) this.changes.coded(result.code, answerId);
    return result;
  }

  uncodeSegment(segmentId, code) {
    const segment = this.codes.removeFromSegment(segmentId, code);
    if (segment) this.noteRemoving(segment.answerId);
    if (segment && !this.codes.hasCode(segment.answerId, code)) { this.codingTimes.forget(segment.answerId, code); this.firstWords.forget(segment.answerId, code); this.suggested.forget(segment.answerId, code); }
    return segment;
  }

  // Design round 64: Graneheim and Lundman's condensed meaning unit, in the
  // researcher's own words, a judgement on the unit (a whole answer, or a
  // part). who: "student 4", for the audit trail. Returns whether it changed.
  condenseUnit(unit, text, who = 'an answer') {
    const had = condensedText(this, unit);
    if (!condense(this.judgements, unit, text)) return false;
    const what = !String(text).trim() ? 'Cleared the condensed meaning unit' : had ? 'Changed the condensed meaning unit' : 'Condensed a meaning unit';
    this.history.add(`${what} (${who}${unit.segment ? ', part of the answer' : ''})`);
    return true;
  }

  // Design round 64: selected words become a meaning unit of their own, or
  // are marked relevant (Hsieh and Shannon's first strategy), with no code
  // yet. Returns the segment.
  makeUnit(answerId, from, to, { relevant = false } = {}) {
    const segment = this.codes.addUnit(answerId, from, to);
    if (relevant) markRelevance(this.judgements, partUnit(segment), UNIT_ROLES.RELEVANT);
    this.history.add(relevant ? 'Marked text as relevant, to code' : 'Marked a meaning unit');
    return segment;
  }

  unitMark(unit) {
    return relevanceOf(this.judgements, unit);
  }

  // Design round 64: relevant, not relevant (value: the reason), the rest
  // of the answer not relevant, or left for later; role null takes the mark
  // off. A meaning unit made by hand goes with its mark when it is
  // taken off and nothing else holds it.
  markUnit(unit, role, value = null, who = 'an answer') {
    if (!markRelevance(this.judgements, unit, role, value)) return false;
    const where = `${who}${unit.segment ? ', part of the answer' : ''}`;
    const text = role === UNIT_ROLES.NOT_RELEVANT ? `Marked not relevant: ${REASON_NAMES[value]?.toLowerCase() ?? value} (${where})`
      : role === UNIT_ROLES.REST ? `Marked the rest of the answer not relevant (${where})`
        : role === UNIT_ROLES.LATER ? `Left for later in Answers no code fits (${where})`
          : role === UNIT_ROLES.RELEVANT ? `Marked text as relevant, to code (${where})`
            : `Removed the relevance mark (${where})`;
    this.history.add(text);
    this.codes.dropUncoded();
    this.codes.changed();
    return true;
  }

  // Design round 64: the analysis table's rows chosen for the appendix.
  setExampleRows(keys) {
    this.report.examples = [...new Set(keys)];
  }

  // Answers with the code that were coded, or last rechecked, before its
  // definition or rule last changed (epic A2).
  codedBeforeChange(code) {
    const change = this.codeCards.lastChange(code);
    if (change === null) return [];
    return this.codes.answersWith(code).filter((id) => (this.codingTimes.at(id, code) ?? 0) < change);
  }

  // who: how the history names the answer, such as "student 040".
  stillFits(code, answerId, who) {
    this.codingTimes.mark(answerId, code);
    this.history.add(`Rechecked “${code}” for ${who}: still fits`);
  }

  // Design round 58: a code made once a codebook, template or framework
  // exists reopens the answers read before it, in kinds whose rule says
  // so (the code was not there when they were read). except: the answer
  // it was made on.
  reopenForNewCode(code, except = null, at = Date.now()) {
    if (!rulesFor(this).newCodes || !this.hasCodebook(code)) return;
    const ids = [...this.readAnswers].filter((id) => id !== except && !this.codes.hasCode(id, code));
    if (this.changes.madeCode(code, ids, at)) this.history.add(this.words`Made the code “${code}” after ${ids.length} ${ids.length === 1 ? 'answer was' : 'answers were'} read: they are listed to look at again`);
  }

  // A codebook, template or framework other than the new code itself.
  hasCodebook(code) {
    return this.categories.categories.length > 0 || this.codeNames().some((c) => !sameName(c, code) && this.codeCards.of(c).fromCodebook);
  }

  // Design round 58 (Nelson 2020): a rerun moved answers in or out of a
  // named pattern; they are listed to read before the pattern is used.
  patternRerun(name, ids) {
    if (this.changes.madeOther(CHANGE.PATTERN, name, ids)) this.history.add(`${ids.length} ${ids.length === 1 ? 'answer' : 'answers'} joined or left the pattern “${name}” in the new run: listed to read again`, METHOD);
  }

  // Design round 58: the changes with answers still to look at.
  openChanges() { return openChanges(this, rulesFor(this).goingBack === 'required'); }

  // Story B1: a search term's words changed; the answers with uses coded
  // under its old words are listed to look at again. One open list per
  // term: a second change adds to it. named: whether the trail may name it.
  reopenTermUses(word, ids, { named = true } = {}) {
    const key = wordKey(word);
    if (!key || !ids.length) return null;
    const open = this.changes.made.find((c) => c.what === CHANGE.TERM && c.key === key && !this.changes.isLeft(c.id) && this.changes.openIds(c).length);
    let change = open;
    if (open) open.ids.push(...ids.filter((id) => !open.ids.includes(id)));
    else {
      change = this.changes.madeOther(CHANGE.TERM, named ? this.termName(key) : '', ids);
      change.key = key;
    }
    const n = this.changes.openIds(change).length;
    this.history.add(`The words of ${named ? `the search term “${this.termName(key)}”` : 'a search term'} changed: ${n} ${n === 1 ? 'answer with coded uses is' : 'answers with coded uses are'} listed to look at again`, CORPUS);
    return change;
  }

  // A person's decision on one reopened answer: the code still fits (a
  // changed definition), or not this code (it comes off, or for a new
  // code, the answer is looked at and left without it).
  decideChange(change, answerId, decision, who) {
    if (change.what === 'definition') {
      if (decision === DECISION.FITS) { this.stillFits(change.label, answerId, who); return; }
      this.uncodeAnswer(answerId, change.label);
      this.history.add(`Rechecked “${change.label}” for ${who}: not this code, removed`);
      return;
    }
    this.changes.decide(change.id, answerId, decision);
    if (change.what === CHANGE.PATTERN) this.history.add(`Read the answer from ${who} again after the pattern “${change.label}” changed in a rerun`);
    else if (change.what === CHANGE.THEORY) this.history.add(`Read the answer from ${who} again through ${change.label}`);
    else if (change.what === CHANGE.TRIAL) this.history.add(this.words`Checked the codes of ${who} against the revised categories: they stand`);
    else if (change.what === CHANGE.TERM) this.history.add(this.words`Checked the codes of ${who} after ${change.label ? `the search term “${change.label}”` : 'a search term'} changed: they stand`);
    else this.history.add(this.words`Looked again at ${who} for the new code “${change.label}”: not this code`);
  }

  // The person leaves the rest of a list, with a reason.
  leaveChange(change, reason) {
    this.changes.leave(change.id, reason);
    this.history.add(`Left the answers still to look at: ${changeName(change)}${reason.trim() ? `: “${reason.trim()}”` : ''}`);
  }

  renameCode(code, name) {
    const old = this.findCode(code) ?? code;
    const other = this.findCode(name);
    if (other && !sameName(other, old)) throw new Error(`There is already a code called “${other}”. Merge the two codes instead.`);
    const ids = this.codes.answersWith(old);
    const renamed = this.codes.rename(old, name);
    if (renamed === old) return renamed;
    this.codingTimes.move(old, renamed, ids);
    this.codingChanges.move(old, renamed, ids);
    this.firstWords.move(old, renamed, ids);
    this.suggested.move(old, renamed, ids);
    this.codeCards.rename(old, renamed);
    this.memos.moveCode(old, renamed);
    this.focused.moveCode(old, renamed);
    this.relations.moveCode(old, renamed);
    this.categories.renameCode(old, renamed);
    this.renameChallenge(old, renamed);
    this.renameBroughtIn(old, renamed);
    this.matrix.moveCode(old, renamed);
    this.changes.rename(old, renamed);
    this.splits.rename(old, renamed);
    if (this.openedCodes.delete(old)) this.openedCodes.add(renamed);
    this.keptBoth.rename(old, renamed);
    renameInReadAgain(this, old, renamed);
    this.history.add(this.words`Renamed the code “${old}” to “${renamed}”`);
    return renamed;
  }

  // Returns { into, answers, lost }: the code kept, how many answers moved,
  // and the code card fields of `from` that differed and were not kept.
  mergeCodes(from, into) {
    const source = this.findCode(from) ?? from;
    const target = this.findCode(into);
    if (!target) throw new Error(`There is no code called “${into.trim()}”.`);
    const hadTarget = new Set(this.codes.answersWith(target).filter((id) => !this.suggested.has(id, target)));
    this.suggested.move(source, target, this.codes.answersWith(source), (id) => hadTarget.has(id));
    this.codingTimes.move(source, target, this.codes.answersWith(source));
    this.codingChanges.move(source, target, this.codes.answersWith(source));
    this.firstWords.move(source, target, this.codes.answersWith(source));
    const answers = this.codes.merge(source, target);
    const lost = this.codeCards.merge(source, target);
    this.codeCards.commit(target);
    this.categories.mergeCode(source, target);
    this.memos.moveCode(source, target);
    this.focused.moveCode(source, target);
    this.relations.moveCode(source, target);
    this.mergeChallenge(source, target);
    this.renameBroughtIn(source, target);
    this.matrix.moveCode(source, target);
    this.changes.forget(source);
    this.splits.merge(source, target);
    this.openedCodes.delete(source);
    this.keptBoth.forget(source);
    this.keptBoth.forget(target);
    renameInReadAgain(this, source, target);
    const dropped = lost.length ? `; kept the ${lost.map((f) => CARD_FIELD_NAMES[f]).join(' and ')} of “${target}”` : '';
    this.history.add(this.words`Merged the code “${source}” into “${target}” (${answers} ${answers === 1 ? 'answer' : 'answers'})${dropped}`);
    return { into: target, answers, lost };
  }

  // Two codes compared by their answers, and both kept.
  keepBothCodes(one, other) {
    this.keptBoth.add(one, other);
    this.history.add(this.words`Compared the codes “${one}” and “${other}” by their answers and kept both`);
  }

  isCodeOpened(code) { return this.openedCodes.has(code); }

  renameChallenge(old, name) {
    const key = Object.keys(this.challenges).find((k) => sameName(k, old));
    if (!key) return;
    this.challenges[name] = this.challenges[key];
    if (key !== name) delete this.challenges[key];
  }

  // "Kept" still holds for the merged code; "not this" was a judgement about
  // the old code only, so it is not carried over.
  mergeChallenge(from, into) {
    const key = Object.keys(this.challenges).find((k) => sameName(k, from));
    if (!key) return;
    const target = this.challengeOf(into);
    for (const id of this.challenges[key].kept) if (!target.kept.includes(id)) target.kept.push(id);
    delete this.challenges[key];
  }

  renameBroughtIn(old, name) {
    for (const entry of this.broughtIn) {
      if (!entry.codes.some((c) => sameName(c, old))) continue;
      const others = entry.codes.filter((c) => !sameName(c, old));
      entry.codes = others.some((c) => sameName(c, name)) ? others : [...others, name];
    }
  }

  // Answers moved out of a brought-in student's code are coded one by one
  // from now on; the student's answers that keep the code stay together.
  splitBroughtIn(code, movedIds) {
    const moved = new Set(movedIds);
    const added = [];
    for (const entry of this.broughtIn) {
      if (!entry.answerIds.some((id) => moved.has(id)) || !entry.codes.some((c) => sameName(c, code))) continue;
      entry.codes = entry.codes.filter((c) => !sameName(c, code));
      const staying = entry.answerIds.filter((id) => !moved.has(id));
      if (staying.length > 1) added.push({ answerIds: staying, codes: [code] });
    }
    this.broughtIn = [...this.broughtIn.filter((entry) => entry.codes.length), ...added];
  }
}
