// Negative cases and outliers, and comparing groups of students.
// Methods of CodingWorkspace (ui/coding/codingWorkspace.js), kept in their own
// file to keep each file short; codingWorkspace.js mixes them into its prototype.
import { closeButNotCoded, codedButUnlike, closenessWithin, closestOtherCode, pickAnswers, groupSameText, sameText } from '../../../core/challenge.js';
import { nonAnswerIds, wholeUnit, UNIT_ROLES, REASONS } from '../../../core/meaningUnits.js';

export class WorkspaceNegativeCases {
  // ---- challenge a code ----
  indexesWith(code) {
    return this.project.codes.answersWith(code).map((id) => this.indexById.get(id)).filter((i) => i !== undefined);
  }

  // ---- non-answers (design round "Short answers and non-answers", 9 Dec) ----
  // Indexes of the answers the person set aside as non-answers.
  nonAnswerIndexes() {
    return new Set([...nonAnswerIds(this.project.judgements)].map((id) => this.indexById.get(id)).filter((i) => i !== undefined));
  }

  // Sets one answer aside as a non-answer, with every answer in exactly the
  // same words ("vet ikke" from four students is one decision). Returns
  // the indexes set aside.
  setNonAnswer(index) {
    const words = sameText(this.answers[index].text);
    const same = this.answers.map((a, i) => (sameText(a.text) === words ? i : -1)).filter((i) => i >= 0);
    for (const i of same) this.project.markUnit(wholeUnit(this.answers[i].id), UNIT_ROLES.NOT_RELEVANT, REASONS.NON_ANSWER, this.studentName(i).toLowerCase());
    this.changedInPlace();
    return same;
  }

  challenge(code) {
    const decisions = this.project.challengeOf(code);
    const asIndexes = (ids) => ids.map((id) => this.indexById.get(id)).filter((i) => i !== undefined);
    const left = this.nonAnswerIndexes();
    const coded = this.indexesWith(code).filter((i) => !left.has(i));
    // A student whose code came from a KODER column counts once, by the
    // answer that fits the code best, not by all of their answers.
    const hasCode = (id) => this.project.codes.codesOf(id).some((c) => c.toLocaleLowerCase() === code.toLocaleLowerCase());
    const together = this.project.broughtInGroups(code, hasCode).map(asIndexes).filter((g) => g.length > 1);
    const inGroup = new Set(together.flat());
    const groups = [...coded.filter((i) => !inGroup.has(i)).map((i) => [i]), ...together];
    const examples = pickAnswers(this.vectors, groups);
    const texts = this.answers.map((a) => a.text);
    const skip = new Set([...asIndexes(decisions.notThis), ...coded, ...left]);
    return {
      close: groupSameText(closeButNotCoded(this.vectors, examples, skip), texts),
      unlike: codedButUnlike(this.vectors, examples, new Set(asIndexes(decisions.kept))),
      spread: closenessWithin(this.vectors, examples),
      codedCount: examples.length,
      together,
    };
  }

  maybeOtherCode(index, code) {
    const byCode = new Map(this.project.codes.names().map((name) => [name, this.indexesWith(name)]));
    return closestOtherCode(this.vectors, index, byCode, code);
  }

  // belongs: "Apply the code" (true) or "Not this" (false), for the first
  // answer in "Close in meaning, but not coded".
  // shown: the answer on screen, when skipped ones moved it (design round 30).
  // options.suggested: false where the person decided before seeing the
  // computer's view (random sample); options.step names it in the audit trail.
  decideClose(belongs, why, shown = null, { suggested = true, step = 'Negative cases' } = {}) {
    const code = this.challengeCode;
    const first = shown ?? this.challenge(code).close[0];
    // Answers with the same words are one decision (user test round 3).
    const answers = first.same.map((i) => this.answers[i]);
    const who = this.whoOf(first.same);
    for (const answer of answers) {
      if (belongs) this.project.codeAnswer(answer.id, code, Date.now(), { suggested });
      else this.project.challengeOf(code).notThis.push(answer.id);
    }
    if (belongs) this.project.history.add(`${step}, “${code}”: applied the code to ${who}`, { note: why });
    else this.project.history.add(`${step}, “${code}”: not this, ${who}`, { note: why });
    this.focusNext(belongs ? 'addCode' : 'notThis');
    this.changed();
    const count = answers.length > 1 ? ` to ${answers.length} answers` : '';
    this.say(belongs ? `Applied “${code}”${count}.` : `Left without the code${answers.length > 1 ? `: ${answers.length} answers` : ''}.`);
  }

  // "student 12", or "students 12, 40 and 98" for answers with the same words.
  whoOf(indexes) {
    const numbers = [...new Set(indexes.map((i) => this.numbers.get(this.answers[i].personId)))];
    if (numbers.length === 1) return `student ${numbers[0]}`;
    return `students ${numbers.slice(0, -1).join(', ')} and ${numbers.at(-1)}`;
  }

  // keep: "Fits the code" (true), "Negative case" ('negative': it keeps the
  // code but contradicts it, judged by the researcher; Lincoln and Guba
  // 1985) or "Remove the code" (false), for the first least typical answer.
  decideUnlike(keep, why, shown = null) {
    const code = this.challengeCode;
    const { unlike, together } = this.challenge(code);
    const first = shown ?? unlike[0];
    const answer = this.answers[first.index];
    const who = this.studentName(first.index).toLowerCase();
    if (keep) {
      this.project.challengeOf(code).kept.push(answer.id);
      this.project.history.add(keep === 'negative' ? `Negative case for “${code}”: ${who}, judged to contradict the code` : `Least typical for “${code}”: kept the code for ${who}`, { note: why });
    } else {
      // A code brought in for a whole student leaves the whole student.
      const student = together.find((g) => g.includes(first.index)) ?? [first.index];
      for (const i of student) this.project.uncodeAnswer(this.answers[i].id, code);
      this.project.history.add(`Least typical for “${code}”: removed the code from ${who}`, { note: why });
    }
    this.focusNext(keep ? 'keepCode' : 'removeCode');
    this.changed();
    this.say(keep === 'negative' ? 'Kept as a negative case.' : keep ? 'Code kept.' : `Code “${code}” removed from this answer.`);
  }

  // ---- compare groups ----
  // Every student once, with their groups from their first answer.
  students() {
    const seen = new Map();
    for (const answer of this.answers) {
      if (!seen.has(answer.personId)) {
        seen.set(answer.personId, { id: answer.personId, groups: Object.fromEntries(this.hidden.map((name) => [name, answer.background[name]])) });
      }
    }
    return [...seen.values()];
  }

  // Students someone has looked at: one of their answers was read here, or
  // has a code (codes brought in from the file count too).
  seenStudents() {
    const seen = new Set();
    for (const answer of this.answers) {
      if (this.project.readAnswers.has(answer.id) || this.project.codes.codesOf(answer.id).length) seen.add(answer.personId);
    }
    return seen;
  }

  compareOn(by, focusKey) {
    this.compareBy = by;
    this.compareChoice = this.compareChoice?.category ? { category: this.compareChoice.category } : null;
    this.focusNext(focusKey);
    this.render();
  }

  chooseCompare(choice, focusKey) {
    this.compareChoice = choice;
    this.focusNext(focusKey);
    this.render();
  }
}
