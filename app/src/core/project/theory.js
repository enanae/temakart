// Rounds, theories, hypotheses, focused codes, relations and the core category: building an account of the data.
// Methods of Project (core/project.js), kept in their own file to keep each
// file short; core/project.js mixes them into Project.prototype.
import { hypothesisText } from '../hypotheses.js';
import { ORDERS } from '../familiarisation.js';
import { countsByDefault } from '../methods.js';
import { snapshotOf } from '../rounds.js';
import { keepSampleAside } from '../coders.js';
import { CHANGE } from '../changes.js';
import { keepWording } from '../revision.js';
import { EVIDENCE, theoryLabel, relationLabel, evidenceOf, setEvidence, forgetEvidence } from '../evidence.js';
import { METHOD } from './shared.js';

const SELECTION_NAMES = { criterion: 'the selection criterion', abstraction: 'the level of abstraction', question: 'the research question' };

export class ProjectTheory {
  // The codes of selective coding: the core category's and the ones that
  // relate to it.
  codesForCore() { return this.relations.selectiveCodes(this.categories, this.codes.names()); }

  // The answers selective coding still asks for: with none of those codes, and
  // not marked as not about the core.
  remainingForCore(answerIds) {
    const forCore = new Set(this.codesForCore().map((code) => code.toLowerCase()));
    return answerIds.filter((id) => !this.relations.notRelevant.has(id) && !this.codes.codesOf(id).some((code) => forCore.has(code.toLowerCase())));
  }

  // Epic H12: the round of the method's loop now under way, from 1.
  get round() { return this.rounds.length + 1; }

  // Saves the codebook and categories as this round and starts the next.
  startRound(note = '') {
    const n = this.round;
    this.rounds = [...this.rounds, { n, at: Date.now(), note: note.trim(), saved: snapshotOf(this) }];
    this.loopEnded = null;
    this.history.add(`Started round ${n + 1}; the codebook and categories were saved as round ${n}`, { ...METHOD, note });
    keepSampleAside(this, n);
  }

  // Design round 58: in a free loop, a version saved when the person wants
  // one (reflexive TA's thematic maps), in the same store as rounds.
  saveVersion(note = '') {
    const n = this.round;
    this.rounds = [...this.rounds, { n, at: Date.now(), note: note.trim(), saved: snapshotOf(this), version: true }];
    this.history.add(this.words`Saved version ${n} of the codes and categories`, { ...METHOD, note });
  }

  // The person ends the loop; end is the method's own words for it.
  endLoop(end) {
    this.loopEnded = { at: Date.now(), round: this.round };
    this.history.add(`Ended the loop after round ${this.round}: ${end}`, METHOD);
  }

  // Returns whether anything changed.
  notePreconceptions(text) {
    if (!text.trim() || text.trim() === this.expectation?.text) return false;
    const first = !this.expectation;
    this.expectation = { text: text.trim(), at: Date.now() };
    this.history.add(first ? 'Wrote down my preconceptions' : 'Changed my preconceptions', METHOD);
    return true;
  }

  // Abductive analysis: the theories you bring. Each change is written in
  // the audit trail, so the reader can see what was brought before reading.
  addTheory(name, predicts) {
    const theory = this.theories.add(name, predicts);
    this.history.add(`Added a theory I bring: ${theory.name}${theory.predicts ? `, which predicts: ${theory.predicts}` : ''}`, METHOD);
    // Design round 58 (abductive A6, A9): the answers that surprised the
    // theories brought before are read again through the new one.
    const earlier = Object.keys(this.theories.surprises ?? {}).filter((id) => (this.theories.surprises[id] ?? []).length);
    if (this.changes.madeOther(CHANGE.THEORY, theory.name, earlier)) this.history.add(`${earlier.length} ${earlier.length === 1 ? 'answer' : 'answers'} surprising for earlier theories are listed to read again through ${theory.name}`, METHOD);
    return theory;
  }

  updateTheory(id, fields) {
    const change = this.theories.update(id, fields);
    if (change) this.history.add(`Changed a theory I bring: ${change}`, METHOD);
    return change;
  }

  removeTheory(id) {
    const theory = this.theories.remove(id);
    if (theory) forgetEvidence(this, theoryLabel(id)); // story B2
    if (theory) this.history.add(`Removed the theory ${theory.name}, and the surprises marked for it`, METHOD);
    return theory;
  }

  // Design round 53: hypotheses in quantitative content analysis, each
  // dated in the audit trail, so a reader sees what was planned before the
  // main coding and what was not.
  addHypothesis(fields, options = {}) {
    const h = this.hypotheses.add(fields, options);
    this.history.add(`Wrote hypothesis H${h.number}: ${hypothesisText(h)}${h.expect ? `; expected: ${h.expect}` : ''}${h.afterCoding ? ' (written after coding all answers had begun)' : ''}`, METHOD);
    return h;
  }

  removeHypothesis(id) {
    const h = this.hypotheses.remove(id);
    if (h) this.history.add(`Removed hypothesis H${h.number}: ${hypothesisText(h)}`, METHOD);
    return h;
  }

  setDescribeOnly(on) {
    if (Boolean(this.hypotheses.describeOnly) === on) return false;
    this.hypotheses.setDescribeOnly(on);
    this.history.add(on ? 'Chose to describe only: no hypotheses, no planned tests' : 'No longer describe only', METHOD);
    return true;
  }

  // A test on a table no hypothesis named, labelled exploratory.
  testExploratory(comparison, text) {
    if (!this.hypotheses.addExploratory(comparison)) return false;
    this.history.add(`Exploratory test (not planned): ${text}`, METHOD);
    return true;
  }

  // label: how the answer is named in the audit trail (who said it).
  toggleSurprise(answerId, theoryId, label) {
    const on = this.theories.toggleSurprise(answerId, theoryId);
    if (on) setEvidence(this, theoryLabel(theoryId), answerId, null); // story B2: surprising, so it no longer fits
    const { name } = this.theories.byId(theoryId);
    this.history.add(on ? `Marked an answer from ${label} as surprising for ${name}` : `Unmarked an answer from ${label} as surprising for ${name}`, METHOD);
    return on;
  }

  // Story B2: the answer fits the theory (evidence for it). Fitting and
  // surprising exclude each other. Returns whether it now fits.
  toggleTheoryFits(answerId, theoryId, label) {
    const theory = this.theories.byId(theoryId);
    if (!theory) throw new Error('No such theory.');
    const on = evidenceOf(this, theoryLabel(theoryId), answerId) !== EVIDENCE.SUPPORTS;
    if (on && this.theories.isSurprising(answerId, theoryId)) this.theories.toggleSurprise(answerId, theoryId);
    setEvidence(this, theoryLabel(theoryId), answerId, on ? EVIDENCE.SUPPORTS : null);
    this.history.add(on ? `Marked an answer from ${label} as fitting ${theory.name}` : `Unmarked an answer from ${label} as fitting ${theory.name}`, METHOD);
    return on;
  }

  // Expert review A7: why a surprising answer does not fit the theory.
  setSurpriseWhy(answerId, theoryId, text, label) {
    if (!this.theories.setWhy(answerId, theoryId, text)) return;
    const { name } = this.theories.byId(theoryId);
    this.history.add(`Wrote why an answer from ${label} does not fit ${name}`, METHOD);
  }

  // Focused coding (Charmaz): choose the most significant or frequent
  // initial codes as focused codes, group others under them, then code the
  // answers that have none. Initial codes stay on the answers.
  chooseFocusedCode(code) {
    const name = this.findCode(code) ?? code;
    if (!this.focused.choose(name)) return;
    this.focused.fitsNow((id) => this.codes.codesOf(id));
    this.history.add(`Chose “${name}” as a focused code`, METHOD);
  }

  unchooseFocusedCode(code) {
    const ungrouped = this.focused.unchoose(code);
    if (ungrouped === null) return;
    const note = ungrouped.length ? `; ${ungrouped.map((c) => `“${c}”`).join(', ')} no longer grouped under it` : '';
    this.history.add(`“${code}” is no longer a focused code${note}`, METHOD);
  }

  // focused: a focused code, or '' to take the code out of its group.
  groupUnderFocusedCode(code, focused) {
    if (!focused) {
      const was = this.focused.ungroup(code);
      if (was) this.history.add(`Removed the initial code “${code}” from under the focused code “${was}”`, METHOD);
      return;
    }
    this.focused.groupUnder(code, focused);
    this.history.add(`Grouped the initial code “${code}” under the focused code “${this.focused.groupOf(code)}”`, METHOD);
  }

  // Design round 55: whether student counts show on the interpretive
  // screens and the report.
  countsShown() { return this.showCounts ?? countsByDefault(this.method); }

  setShowCounts(on) {
    if (on === this.countsShown()) return false;
    this.showCounts = on;
    this.history.add(on ? 'Showed student counts in Grouping and in the report' : 'Hid student counts in Grouping and in the report', METHOD);
    return true;
  }

  // Design round 54: Mayring's selection criterion ('criterion'), level of
  // abstraction ('abstraction') or research question ('question'), in the
  // person's words. Returns whether it changed.
  setSelection(field, text) {
    const value = text.trim();
    if (!(field in this.selection) || value === this.selection[field]) return false;
    const had = Boolean(this.selection[field]);
    if (had) keepWording(this, field);
    this.selection[field] = value;
    this.selectionAt = Date.now();
    const what = SELECTION_NAMES[field];
    this.history.add(value ? `${had ? 'Changed' : 'Wrote'} ${what}: ${value}` : `Removed ${what}`, METHOD);
    return true;
  }

  // Familiarisation: the order whole interviews are read in.
  // What a question asked, in the words of the survey. Empty takes it away.
  // Returns whether it changed. name: the question as the file names it.
  writeWhatWasAsked(question, wording, name) {
    const words = wording.trim();
    if (words === (this.questionWordings[question] ?? '')) return false;
    const { [question]: before, ...others } = this.questionWordings;
    this.questionWordings = words ? { ...others, [question]: words } : others;
    this.history.add(words ? `Wrote what ${name} asked: “${words}”` : `Removed what ${name} asked`, METHOD);
    return true;
  }

  setFamiliarisationOrder(order) {
    if (order === this.familiarisation.order) return;
    this.familiarisation.order = order;
    const how = { [ORDERS.SPREAD]: 'in a spread across groups, group names hidden', [ORDERS.LENGTH]: 'shortest first', [ORDERS.SIMILAR]: 'in clusters of similar answers', [ORDERS.FILE]: 'in file order', [ORDERS.RANDOM]: 'in random order (that of the student numbers)' }[order];
    this.history.add(`Reading before coding: read ${this.familiarisation.mode === 'question' ? 'the answers' : 'the interviews'} ${how}`, METHOD);
  }

  // Familiarisation: read one interview at a time, or every answer to one
  // question at a time (short answers).
  setFamiliarisationMode(mode) {
    if (mode === this.familiarisation.mode) return;
    this.familiarisation.mode = mode;
    this.history.add(mode === 'question' ? 'Reading before coding: read every answer to one question at a time' : 'Reading before coding: read one student’s answers at a time', METHOD);
  }

  // label: the student, for the audit trail.
  noFocusedCodeFits(answerId, label) {
    this.focused.noneFits.add(answerId);
    this.history.add(`Focused coding: no focused code fits the answer from ${label}`, METHOD);
  }

  // Theoretical coding (Glaser, Charmaz) or axial coding (Strauss and
  // Corbin): how two categories or codes relate, in the method's words.
  // name(thing) gives what the audit trail calls it. A memo, if written, is
  // about both ends (relation ends and memo subjects share one shape).
  addRelation(from, words, to, name, memoText = '') {
    const relation = this.relations.add(from, words, to);
    this.history.add(`Related ${name(from)} ${words} ${name(to)}`, METHOD);
    if (memoText.trim()) {
      const memo = this.writeMemo(from, memoText, `how ${name(from)} ${words} ${name(to)}`, [to]);
      relation.memo = memo.id;
    }
    return relation;
  }

  // Story B2: an answer supports a relation, contradicts it (a negative
  // case for it), or neither (role null). label: the student, for the trail.
  judgeRelation(relationId, answerId, role, label, name) {
    const relation = this.relations.relations.find((r) => r.id === relationId);
    if (!relation || !setEvidence(this, relationLabel(relationId), answerId, role)) return false;
    const claim = `${name(relation.from)} ${relation.words} ${name(relation.to)}`;
    this.history.add(role ? `The answer from ${label} ${role === EVIDENCE.SUPPORTS ? 'supports' : 'contradicts'} the relation: ${claim}` : `The answer from ${label} is no longer evidence for or against the relation: ${claim}`, METHOD);
    return true;
  }

  removeRelation(id, name) {
    forgetEvidence(this, relationLabel(id)); // story B2
    const relation = this.relations.remove(id);
    if (relation) this.history.add(`Removed the relation: ${name(relation.from)} ${relation.words} ${name(relation.to)}`, METHOD);
  }

  // thing: a category or code, or null for none.
  setCoreCategory(thing, name) {
    this.relations.core = thing ? { ...thing } : null;
    this.history.add(thing ? `Chose ${name(thing)} as the core category` : 'No core category chosen', METHOD);
  }

  // Theoretical sorting: by -1 moves a memo up, +1 down.
  moveMemoInSort(id, by) {
    if (!this.relations.moveMemo(this.memos.memos, id, by, this.categories)) return false;
    this.history.add(`Theoretical sorting: moved a memo ${by < 0 ? 'up' : 'down'} in its pile`, METHOD);
    return true;
  }

  // Expert review GT16: a memo put in the pile under a category, or in no
  // pile with ''.
  putMemoInPile(id, categoryId) {
    const memo = this.memos.memos.find((m) => m.id === id);
    if (!memo || !this.relations.putInPile(memo, categoryId, this.categories)) return false;
    const name = this.categories.byId(categoryId)?.name;
    this.history.add(name ? `Theoretical sorting: put a memo under “${name}”` : 'Theoretical sorting: removed a memo from its pile', METHOD);
    return true;
  }

  // Glaser's selective coding: once the core category is chosen, code only
  // for it and the codes that relate to it.
  markRelatedToCore(code, on) {
    const name = this.findCode(code) ?? code;
    if (this.relations.setRelated(name, on)) this.history.add(on ? `Selective coding: “${name}” relates to the core category` : `Selective coding: “${name}” no longer marked as relating to the core category`, METHOD);
  }

  // label: the student, for the audit trail.
  notRelevantToCore(answerId, label) {
    this.relations.notRelevant.add(answerId);
    this.history.add(`Selective coding: the answer from ${label} is not about the core category`, METHOD);
  }
}
