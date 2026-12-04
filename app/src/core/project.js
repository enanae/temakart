// Everything a person decides in one project, beyond themes: when the
// computer helps, what they expected to find, their codes, and the history
// of decisions. Saved with the themes, in this browser only.
import { ProjectHistory } from './history.js';
import { CodeBook } from './codes.js';
import { CategoryBook } from './categories.js';

export const HELP = Object.freeze({ WHILE: 'while', AFTER: 'after' });
export const HELP_NAMES = Object.freeze({ while: 'While I read', after: 'After I have coded' });

export class Project {
  constructor({ help = null, expectation = null, history = [], codes = {}, similarOpen = false, readAnswers = [], currentAnswer = null, categories = {}, challenges = {}, broughtIn = [] } = {}) {
    this.help = help; // null until chosen
    this.expectation = expectation; // { text, at } or null
    this.history = ProjectHistory.fromJSON(history);
    this.codes = CodeBook.fromJSON(codes);
    this.categories = CategoryBook.fromJSON(categories);
    // Challenge decisions per code: { code: { notThis: [answerId], kept: [answerId] } }
    this.challenges = Object.fromEntries(Object.entries(challenges).map(([code, d]) => [code, { notThis: [...(d.notThis ?? [])], kept: [...(d.kept ?? [])] }]));
    // Codes brought in from a KODER column, which codes a whole student:
    // [{ answerIds, codes }], one entry per student. Challenge uses it to
    // count each such student once, by one answer.
    this.broughtIn = broughtIn.map(({ answerIds, codes: c }) => ({ answerIds: [...answerIds], codes: [...c] }));
    this.similarOpen = similarOpen; // similar answers opened for good
    // Reading in the code-first way goes by whole answers, not paragraphs.
    this.readAnswers = new Set(readAnswers);
    this.currentAnswer = currentAnswer;
  }

  static fromJSON(json) { return new Project(json ?? {}); }

  get chosen() { return this.help !== null; }

  choose(help, expectationText = '') {
    this.help = help;
    this.history.add(`Chose when the computer helps: ${HELP_NAMES[help]}`);
    if (expectationText.trim()) {
      this.expectation = { text: expectationText.trim(), at: Date.now() };
      this.history.add('Wrote down what I expect to find');
    }
  }

  switchHelp() {
    this.help = this.help === HELP.AFTER ? HELP.WHILE : HELP.AFTER;
    this.history.add(`Switched when the computer helps to: ${HELP_NAMES[this.help]}`);
  }

  // The challenge decisions for one code, made on first use.
  challengeOf(code) {
    this.challenges[code] ??= { notThis: [], kept: [] };
    return this.challenges[code];
  }

  // Remembers codes brought in for one student, once.
  noteBroughtIn(answerIds, codes) {
    const key = answerIds.join('\n');
    if (this.broughtIn.some((b) => b.answerIds.join('\n') === key)) return;
    this.broughtIn.push({ answerIds: [...answerIds], codes: [...codes] });
  }

  // For one code: the groups of answer ids that came in together for one
  // student and still all have the code.
  broughtInGroups(code, hasCode) {
    const same = (a, b) => a.trim().toLocaleLowerCase() === b.trim().toLocaleLowerCase();
    return this.broughtIn
      .filter((b) => b.codes.some((c) => same(c, code)))
      .map((b) => b.answerIds.filter((id) => hasCode(id)))
      .filter((ids) => ids.length > 1);
  }

  toJSON() {
    return {
      help: this.help,
      expectation: this.expectation,
      history: this.history.toJSON(),
      codes: this.codes.toJSON(),
      categories: this.categories.toJSON(),
      challenges: this.challenges,
      broughtIn: this.broughtIn,
      similarOpen: this.similarOpen,
      readAnswers: [...this.readAnswers],
      currentAnswer: this.currentAnswer,
    };
  }
}
