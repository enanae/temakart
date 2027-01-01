// The kind's rules, question summaries, accounts, reviewing themes and saturation.
// Methods of Project (core/project.js), kept in their own file to keep each
// file short; core/project.js mixes them into Project.prototype.
import { ROLES } from '../judgements.js';
import { placesAccounts, PRIMARY } from '../accounts.js';
import { rulesOf, rulesFor, changesOf, parentsFixed, levelsFixed } from '../kindRules.js';
import { SAMPLE, sampleWhere } from '../theoreticalSampling.js';
import { count } from '../counted.js';
import { similarThatDiffer } from '../closeToCode.js';
import { MOVE_NAMES } from '../notSaturated.js';
import { groupWords } from '../methods.js';
import { placedBeforeRewrite } from '../lookAgain.js';
import { METHOD, timeOf } from './shared.js';
import { THEME_REVIEW_NAMES, reviewOf } from '../themeReviews.js';

export class ProjectReview {
  // Reviewing themes, level 1: does this answer fit the theme? label: the
  // student, for the audit trail.
  // Design round 57 (D): an experienced researcher changes one of the two
  // rules the Method panel offers; back to the kind's own value removes the
  // change. Written in the audit trail.
  setRule(name, value) {
    const own = rulesOf(this.method)[name];
    if ((name === 'parents' && parentsFixed(rulesOf(this.method))) || (name === 'levels' && levelsFixed(rulesOf(this.method)))) return false;
    const before = rulesFor(this)[name];
    if (before === value) return false;
    if (value === own) delete this.ruleChanges[name]; else this.ruleChanges = changesOf({ ...this.ruleChanges, [name]: value });
    if (rulesFor(this)[name] === before) return false;
    const g = groupWords(this.method);
    const text = name === 'parents'
      ? (value === 'many' ? `Changed the method’s rule: a code can sit in more than one ${g.one}` : `Changed the method’s rule: a code sits in one ${g.one} only`)
      : name === 'condense' ? (value === 'on' ? 'Changed the method’s rule: each meaning unit gets a condensed meaning unit before its code' : 'Changed the method’s rule: meaning units are coded as written, not condensed')
        : name === 'strategy' ? (value === 'mark first' ? 'Changed the method’s rule: mark relevant text first, then code (Hsieh and Shannon’s first strategy)' : 'Changed the method’s rule: code at once (Hsieh and Shannon’s second strategy)')
          : `Changed the method’s rule: ${g.many} can have up to ${value} levels`;
    this.history.add(text, METHOD);
    return true;
  }

  // Design round 57 (expert review, Fereday and Muir-Cochrane 2006, stage
  // 3): a summary of every answer to one question, in the person's words.
  // A judgement on the question as unit; an empty text clears it.
  questionSummary(question) {
    return this.judgements.find({ question }, `question:${question}`, ROLES.SUMMARY)?.value ?? '';
  }

  setQuestionSummary(question, text, name) {
    const clean = String(text ?? '').trim();
    if (clean === this.questionSummary(question)) return false;
    const label = `question:${question}`;
    const had = this.judgements.remove({ question }, label, ROLES.SUMMARY);
    if (clean) this.judgements.add({ unit: { question }, label, role: ROLES.SUMMARY, value: clean });
    this.history.add(clean ? `${had ? 'Changed' : 'Wrote'} the summary of “${name}”` : `Cleared the summary of “${name}”`, METHOD);
    return true;
  }

  // Design round 57: where the kind judges whole students, a student's
  // account sits in one category (null takes it out). label: the student's
  // name, for the audit trail.
  placementOf(personId) {
    return this.judgements.where({ role: PRIMARY }).find((j) => j.unit.student === String(personId))?.label ?? null;
  }

  // Story B1: placing an account again where it is, after the category's
  // description was rewritten, keeps it there against the new description.
  placeAccount(personId, category, label) {
    const wasId = this.placementOf(personId);
    const was = wasId ? this.categories.byId(wasId) : null;
    const again = Boolean(was && placedBeforeRewrite(this, was).includes(String(personId)));
    if (wasId === (category?.id ?? null)) {
      if (!again) return false;
      this.judgements.remove({ student: personId }, wasId, PRIMARY);
      this.judgements.add({ unit: { student: personId }, label: wasId, role: PRIMARY });
      this.history.add(`Looked again at the account of ${label.toLowerCase()} after the description of “${was.name}” was rewritten: it stays there`, METHOD);
      return true;
    }
    if (wasId) this.judgements.remove({ student: personId }, wasId, PRIMARY);
    if (category) this.judgements.add({ unit: { student: personId }, label: category.id, role: PRIMARY });
    const level = category ? this.categories.levels().find((l) => l.categories.includes(category))?.level : null;
    const who = label.toLowerCase();
    const at = level ? ` (level ${level})` : '';
    let text = `Removed the account of ${who} from “${was?.name ?? 'its category'}”`;
    if (category && was) text = `Moved the account of ${who} from “${was.name}” to “${category.name}”${at}`;
    else if (category) text = `Placed the account of ${who} in “${category.name}”${at}`;
    if (again) text = `Looked again at the account of ${who} after the description of “${was.name}” was rewritten: ${text.charAt(0).toLowerCase()}${text.slice(1)}`;
    this.history.add(text, METHOD);
    return true;
  }

  // Whether students are counted by where their accounts are placed: once
  // any account is placed, in a kind that judges whole students.
  countsByPlacement() {
    return placesAccounts(this.method) && this.judgements.where({ role: PRIMARY }).length > 0;
  }

  // Every student whose whole account has a place, in any category.
  placedStudents() {
    return placesAccounts(this.method) ? new Set(this.judgements.where({ role: PRIMARY }).map((j) => j.unit.student)) : new Set();
  }

  // The students placed in a category or one under it.
  placedIn(category) {
    const ids = new Set([category.id, ...this.categories.descendantsOf(category).map((c) => c.id)]);
    return new Set(this.judgements.where({ role: PRIMARY }).filter((j) => ids.has(j.label)).map((j) => j.unit.student));
  }

  reviewFits(category, answerId, label) {
    this.judgeAgain(category, answerId, ROLES.FITS);
    if (!this.judgements.add({ unit: { answer: answerId }, label: category.id, role: ROLES.FITS })) return;
    this.history.add(`Reviewing themes: the answer from ${label} fits “${category.name}”`, METHOD);
  }

  // Level 2, a theme against the whole dataset: what will be done with it.
  // Choosing the same again leaves it open.
  reviewTheme(theme, choice) {
    const was = reviewOf(this, theme);
    const now = was.choice === choice ? null : choice;
    this.themeReviews[theme.id] = { ...was, choice: now, at: Date.now() };
    this.history.add(now ? `Reviewing themes against the whole dataset: “${theme.name}”, ${THEME_REVIEW_NAMES[now].toLowerCase()}` : `Reviewing themes against the whole dataset: “${theme.name}”, left open again`, METHOD);
  }

  // Why, kept while it is typed; one audit trail line once it is left.
  draftThemeReview(theme, why) { this.themeReviews[theme.id] = { ...reviewOf(this, theme), why }; }

  noteThemeReview(theme) {
    const why = reviewOf(this, theme).why.trim();
    this.history.add(why ? `Reviewing themes against the whole dataset: “${theme.name}”: ${why}` : `Cleared the note on “${theme.name}” against the whole dataset`, METHOD);
  }

  // The answers judged to fit this theme or category, in the order judged.
  fitsOf(categoryId) {
    return this.judgements.answersWith(categoryId, ROLES.FITS);
  }

  // Design round 57 (phenomenography, Marton 1986): an answer that sits on
  // the border of a category is kept aside as borderline; such answers
  // sharpen the category's description. Where the kind's rules allow it.
  reviewBorderline(category, answerId, label) {
    this.judgeAgain(category, answerId, ROLES.BORDERLINE);
    if (!this.judgements.add({ unit: { answer: answerId }, label: category.id, role: ROLES.BORDERLINE })) return;
    this.history.add(`Reviewing: the answer from ${label} is borderline for “${category.name}”`, METHOD);
  }

  borderlineOf(categoryId) {
    return this.judgements.answersWith(categoryId, ROLES.BORDERLINE);
  }

  // The answers decided in reviewing: fits or borderline. Design round 58:
  // a decision made before the category's description was rewritten is
  // open again, since it was made against the old description (Marton
  // 1986; Braun and Clarke 2006, phase 4).
  checkedIn(categoryId) {
    const since = this.categories.byId(categoryId)?.rewrittenAt ?? 0;
    const after = (role) => this.judgements.where({ label: categoryId, role }).filter((j) => timeOf(j) >= since).map((j) => j.unit.answer);
    return new Set([...after(ROLES.FITS), ...after(ROLES.BORDERLINE)]);
  }

  // A decision taken again replaces one made before a rewrite.
  judgeAgain(category, answerId, role) {
    const old = this.judgements.find({ answer: answerId }, category.id, role);
    if (old && timeOf(old) < (category.rewrittenAt ?? 0)) this.judgements.remove({ answer: answerId }, category.id, role);
  }

  // Design round 58: the person left a category's description (or an
  // aspect of it). Rewriting a description that was already written
  // reopens the decisions made against it. Returns whether it reopened.
  // Design round 59: the questions a variable applies to; all of them
  // (or none chosen) means every question.
  setVariableQuestions(variable, questions, all) {
    const chosen = [...new Set(questions.map(String))].filter((q) => all.map(String).includes(q));
    variable.questions = chosen.length && chosen.length < all.length ? chosen : undefined;
    this.history.add(variable.questions ? `The variable “${variable.name}” applies to ${variable.questions.length} of ${all.length} questions` : `The variable “${variable.name}” applies to every question`);
  }

  // Design round 59: the questions that form one account (Åkerlind 2005).
  setAccountQuestions(questions, all) {
    const chosen = [...new Set(questions.map(String))].filter((q) => all.map(String).includes(q));
    this.accountQuestions = chosen.length && chosen.length < all.length ? chosen : null;
    this.history.add(this.accountQuestions ? `An account is a student’s answers to ${this.accountQuestions.length} of ${all.length} questions` : 'An account is a student’s answers to every question');
  }

  noteDescription(category, field) {
    const text = (category[field] ?? '').trim();
    const before = (category.noted ?? {})[field] ?? '';
    category.noted = { ...category.noted, [field]: text };
    if (!before || before === text) return false;
    category.rewrittenAt = Date.now();
    const reopened = this.judgements.where({ label: category.id }).filter((j) => j.role === ROLES.FITS || j.role === ROLES.BORDERLINE).length;
    const placed = this.judgements.where({ label: category.id, role: PRIMARY }).length; // story B1
    if (reopened) this.history.add(`Rewrote the description of “${category.name}”: ${reopened} ${reopened === 1 ? 'answer judged' : 'answers judged'} against the old one ${reopened === 1 ? 'is' : 'are'} to look at again`, METHOD);
    if (placed) this.history.add(`Rewrote the description of “${category.name}”: ${placed} ${placed === 1 ? 'account placed' : 'accounts placed'} against the old one ${placed === 1 ? 'is' : 'are'} to look at again`, METHOD);
    return reopened + placed > 0;
  }

  // Week 6: the answer does not fit the theme; its codes of the theme come
  // off it, and stay in the codebook.
  reviewNotFit(category, answerId, codes, label) {
    for (const code of codes) this.uncodeAnswer(answerId, code);
    for (const role of [ROLES.FITS, ROLES.BORDERLINE]) this.judgements.remove({ answer: answerId }, category.id, role);
    this.history.add(`Reviewing themes: the answer from ${label} does not fit “${category.name}”; removed ${codes.map((c) => `“${c}”`).join(', ')} from it`, METHOD);
  }

  reviewMove(category, answerId, code, to, label) {
    const target = this.splitCode(code, [answerId], to);
    this.history.add(this.words`Reviewing themes: the answer from ${label} did not fit “${category.name}”; moved its code “${code}” to “${target}”`, METHOD);
    return target;
  }

  // Theoretical saturation is the researcher's judgement about a category
  // (Glaser and Strauss 1967; Charmaz 2014), so marking one asks why.
  markSaturated(category, why) {
    const memo = this.writeMemo({ kind: 'category', ref: category.id }, why, `the category “${category.name}”`);
    this.saturated[category.id] = { at: memo.at, memo: memo.id };
    delete this.notSaturated[category.id];
    this.history.add(`Judged the category “${category.name}” saturated: “${memo.text}”`, METHOD);
  }

  // The other judgement (29 Dec 2026): what is still missing in a category is
  // what its next answers are read for (Charmaz 2014, ch. 8: gaps in a
  // category lead the theoretical sampling).
  judgeNotSaturated(category, missing) {
    const text = missing.trim();
    if (text === this.missingIn(category)) return;
    // Written anew it is the same thought, so it goes on in the same memo.
    const memo = this.writeMemo({ kind: 'category', ref: category.id }, text, `the category “${category.name}”`, [], { continues: this.notSaturated[category.id]?.memo ?? null });
    this.notSaturated[category.id] = { ...this.notSaturated[category.id], at: memo.at, memo: memo.id };
    delete this.saturated[category.id];
    this.history.add(`Judged the category “${category.name}” not saturated yet: “${memo.text}”`, METHOD);
  }

  // What the person wrote is missing in it, or ''.
  missingIn(category) { return this.memos.byId(this.notSaturated[category.id]?.memo)?.text ?? ''; }

  // What the person will do about it, one of MOVES in their own words
  // (core/notSaturated.js); '' takes it back.
  decideFor(category, move, words) {
    const kept = this.notSaturated[category.id];
    const text = words.trim();
    if (!kept || text === (kept[move] ?? '')) return;
    if (text) kept[move] = text; else delete kept[move];
    this.history.add(`${MOVE_NAMES[move]}, for the category “${category.name}”: ${text ? `“${text}”` : 'removed'}`, METHOD);
  }

  // The answers were searched for what is missing in it.
  noteSearchedFor(category, listed, text) {
    this.notSaturated[category.id] = { ...this.notSaturated[category.id], searched: Date.now() };
    this.history.add(`Searched the answers for what is missing in the category “${category.name}”, “${text}”: ${similarThatDiffer(listed)} ${listed === 1 ? 'was' : 'were'} listed`, METHOD);
  }

  noteAddedTo(category, answerId) {
    const kept = this.notSaturated[category.id];
    if (kept && !kept.added?.includes(answerId)) kept.added = [...(kept.added ?? []), answerId];
  }

  // Theoretical sampling (design round 39): the next answers to read for a
  // category, with a memo on what it still lacks when the person wrote one.
  sampleFor(category, { group = null, ids, memo = '' }) {
    if (memo.trim()) this.judgeNotSaturated(category, memo);
    this.codingSample = { categoryId: category.id, name: category.name, group, ids: [...ids], at: Date.now() };
    this.codingPattern = SAMPLE;
    this.codingQuestion = null;
    this.history.add(`Theoretical sampling for the category “${category.name}”: ${count(ids.length, 'most similar answer')} not opened yet, from ${sampleWhere(group)}`, METHOD);
  }

  unmarkSaturated(category) {
    if (!this.saturated[category.id]) return;
    delete this.saturated[category.id];
    this.history.add(`No longer judges the category “${category.name}” saturated`, METHOD);
  }
}
