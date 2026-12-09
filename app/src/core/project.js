// Everything a person decides in one project, beyond themes: when the
// computer helps, what they expected to find, their codes, and the history
// of decisions. Saved with the themes, in this browser only.
import { JudgementBook, ROLES } from './judgements.js';
import { placesAccounts, PRIMARY } from './accounts.js';
import { rulesOf, rulesFor, changesOf, parentsFixed, levelsFixed } from './kindRules.js';
import { otherValues } from './variables.js';
import { keepQuotes, wordCount, placeQuote, unplaceQuote } from './analysis.js';
import { SAMPLE, sampleOf, sampleWhere, sampleWhich, TOWARD } from './theoreticalSampling.js';
import { sampleSourceOf, drawSample } from './firstSample.js';
import { ProjectHistory } from './history.js';
import { CodeBook } from './codes.js';
import { CategoryBook } from './categories.js';
import { CodeCards, CARD_FIELD_NAMES } from './codeCards.js';
import { sameName } from './names.js';
import { CodingTimes } from './codingTimes.js';
import { SuggestedCodings } from './suggestedCodings.js';
import { ReadingWays } from './readingWays.js';
import { MemoBook } from './memos.js';
import { TheoryBook } from './theories.js';
import { HypothesisBook, hypothesisText } from './hypotheses.js';
import { FocusedCodes } from './focusedCoding.js';
import { Familiarisation, ORDERS } from './familiarisation.js';
import { RelationBook } from './relations.js';
import { presetFor, toolById, methodById, kindOf, TOOL_STATE, countsByDefault, groupWords } from './methods.js';
import { snapshotOf } from './rounds.js';
import { Deidentification, REASONS, LIST_VERSION, findWords, keyOf } from './deidentify.js';
import { CoderWork, keepSampleAside } from './coders.js';
import { QuoteBook } from './quotes.js';
import { FrameworkMatrix } from './frameworkMatrix.js';
import { wordKey } from './studiedWords.js';
import { termLabel, termCheckOf } from './termCheck.js';
import { FindingBook } from './findings.js';
import { ChangeBook, CHANGE, DECISION, openChanges, changeName } from './changes.js';
import { placedBeforeRewrite } from './lookAgain.js';
import { EVIDENCE, theoryLabel, relationLabel, evidenceOf, setEvidence, forgetEvidence } from './evidence.js';

const DEID = Object.freeze({ about: 'deidentify' });
import { computerSettingsOf } from './computerTools.js';
import { CORPUS, corpusSettingsOf, wordInTrail, toolNote, MAX_MIN_STUDENTS } from './corpusTools.js';
import { COUNT_AS } from './wordList.js';
import { LEXICON_NAME } from './lemmas.js';
import { FIXES_VERSION } from './lexiconFixes.js';
const QUOTE = 'quote';

// Entries of the method record in the audit trail (epic H6).
const METHOD = Object.freeze({ about: 'method' });
const leftOut = (reason) => `The method’s authors leave this out: ${reason}`;

export const HELP = Object.freeze({ WHILE: 'while', AFTER: 'after' });
export const HELP_NAMES = Object.freeze({ while: 'While I read', after: 'After I have coded' });

// One entry per student; a code already listed for the student is not added twice.
function noteCodes(entries, answerIds, codes) {
  const key = answerIds.join('\n');
  let entry = entries.find((e) => e.answerIds.join('\n') === key);
  if (!entry) {
    entry = { answerIds: [...answerIds], codes: [] };
    entries.push(entry);
  }
  for (const code of codes) if (!entry.codes.some((c) => sameName(c, code))) entry.codes.push(code);
}

// The version of the method routes this app draws. Saved work records it,
// so a later change to a route can move a saved step to the same tool
// (core/stepMigration.js). 1: up to 6 December 2026. 2: Åkerlind's
// phenomenography reads and codes before drafting categories. 3: grounded
// theory no longer has a Codebook step (focused coding, round 1 design).
export const ROUTES_VERSION = 17;

// Step names kept in visitedSteps and workedSteps; a renamed step keeps
// its mark (design round 39: the grounded theory saturation step also
// holds theoretical sampling).
const RENAMED_STEPS = Object.freeze({ 'Theoretical saturation': 'Theoretical sampling and saturation', 'Outliers and surprises': 'Outliers', 'Connect codes': 'Connect codes and identify themes' });
const renamedStep = (name) => RENAMED_STEPS[name] ?? name;

// When a judgement was made, in milliseconds (judgements keep an ISO time).
const timeOf = (j) => (j.at ? Date.parse(j.at) || 0 : 0);

export class Project {
  constructor({ help = null, expectation = null, history = [], codes = {}, similarOpen = false, readAnswers = [], currentAnswer = null, categories = {}, challenges = {}, broughtIn = [], codesLeftOut = [], codeCards = {}, codingTimes = {}, codingChanges = {}, suggested = {}, memos = {}, method = null, methodNoteSeen = false, step = null, rounds = [], loopEnded = null, deid = {}, readingWays = {}, coders = {}, wordForms = {}, quotes = {}, report = {}, stopWordChanges = {}, corpusTools = {}, computerTools = {}, matrix = {}, studiedWords = [], theories = {}, hypotheses = {}, machine = {}, focused = {}, familiarisation = {}, relations = {}, saturated = {}, review = {}, judgements = [], segments = {}, codingQuestion = null, codingPattern = null, codingSample = null, firstSample = undefined, themesCarried = false, visitedSteps = [], workedSteps = [], workStep = null, plan = null, selection = {}, selectionAt = null, showCounts = null, findings = {}, ruleChanges = {}, termNames = {}, termChecks = {}, changes = {}, accountQuestions = null, countWordsAs = COUNT_AS.LEMMAS, separatedForms = [], pickedReadings = {} } = {}) {
    this.help = help; // null until chosen
    this.method = method; // { id, kind, called } from core/methods.js, or null for a project from before methods
    this.methodNoteSeen = methodNoteSeen; // the one-time note offering a method was answered
    this.step = step; // the route step last open, or null
    this.visitedSteps = new Set(visitedSteps.map(renamedStep)); // names of the steps opened (design round 29)
    this.workedSteps = new Set(workedSteps.map(renamedStep)); // names of the steps where work was saved (design round 33: marks show work, not visits)
    this.workStep = Number.isInteger(workStep) ? workStep : null; // the step of the last real work: where Continue goes (design round 29, part 4)
    // Design round 41 (round 14): the step a memo on the project said to start
    // at next time. Continue follows it until the next real work.
    // Design round 54 (Mayring, inductive, Q1): the selection criterion and
    // the level of abstraction, written before categories are formed.
    // Design round 55: student counts on interpretive screens; null keeps
    // the kind's default (countsByDefault).
    this.showCounts = typeof showCounts === 'boolean' ? showCounts : null;
    this.findings = FindingBook.fromJSON(findings); // design round 55: the kind's own result, written
    this.selection = { criterion: selection?.criterion ?? '', abstraction: selection?.abstraction ?? '' };
    this.selectionAt = Number.isFinite(selectionAt) ? selectionAt : null; // design round A4: when the criterion or level was last written
    this.plan = plan?.label ? { label: plan.label, at: plan.at ?? null } : null;
    this.rounds = rounds; // epic H12: [{ n, at, note, saved }] for each round finished
    this.deid = Deidentification.fromJSON(deid); // epic B: decisions on words that may identify a student
    this.wordForms = { ...wordForms }; // epic C1: { word: [forms the person added] }
    // Design round 63: count all forms of a word together, or as written;
    // forms the person separated again; readings they picked { form: lemma }.
    this.countWordsAs = Object.values(COUNT_AS).includes(countWordsAs) ? countWordsAs : COUNT_AS.LEMMAS;
    this.separatedForms = [...separatedForms];
    this.pickedReadings = { ...pickedReadings };
    this.stopWordChanges = { added: [...(stopWordChanges.added ?? [])], removed: [...(stopWordChanges.removed ?? [])] }; // epic C3
    this.corpusTools = corpusSettingsOf(corpusTools); // epic C4: settings of the corpus tools, and which were used
    this.computerTools = computerSettingsOf(computerTools); // epic H7: unit, random seed, model read with
    this.coders = CoderWork.fromJSON(coders); // epic F: two coders
    this.quotes = QuoteBook.fromJSON(quotes); // epic D1: quotes chosen for the report
    this.studiedWords = [...studiedWords]; // epic D0: words studied in summative content analysis
    this.termNames = { ...termNames }; // design round 61: { word: the search term's own name }
    this.termChecks = { ...termChecks }; // design round 61: { word: { sample: [{ id, hit }], words, bar, drawnAt } }
    // epic D4: the method choices draft as the person edited it, or null;
    // B3: { group key: 'leave' | 'keep' } for groups of fewer than five students
    this.report = { draft: report.draft ?? null, smallGroups: { ...report.smallGroups } };
    this.loopEnded = loopEnded; // { at, round } once the person ended the loop
    this.expectation = expectation; // { text, at } or null
    this.familiarisation = Familiarisation.fromJSON(familiarisation); // whole interviews read before coding
    this.firstSample = firstSample; // design round 42: { students, seed, of, source, done } , null for the whole file, undefined until the file is known
    this.codingQuestion = codingQuestion; // design round 9: code one question at a time, or null for all
    this.codingPattern = codingPattern; // design round 31: read one named pattern (its id), the unnamed clusters ('unnamed'), the theoretical sample ('sample'), or null
    this.codingSample = sampleOf(codingSample); // design round 39: the last theoretical sample, { categoryId, name, group, ids, at }
    // Theoretical saturation (design round 5): categories the person judged
    // saturated, { [categoryId]: { at, memo } }, the memo saying why.
    this.saturated = { ...saturated };
    this.themesCarried = themesCarried; // one model for themes: old reading-screen themes became codes
    // Reviewing themes (Braun and Clarke's phase 4): per theme, the answers
    // the person checked and found to fit, { [categoryId]: [answerId] }.
    this.judgements = JudgementBook.fromJSON(judgements, { review }); // design round 57: one model; old review marks become judgements
    this.matrix = FrameworkMatrix.fromJSON(matrix, this.judgements); // epic D0: the framework matrix's summaries, kept as judgements since round 57
    this.relations = RelationBook.fromJSON(relations); // theoretical or axial coding: how categories and codes relate
    this.focused = FocusedCodes.fromJSON(focused); // grounded theory: focused codes over the initial ones
    this.hypotheses = HypothesisBook.fromJSON(hypotheses); // quantitative content analysis: hypotheses, or describe only (design round 53)
    // Design round 55: machine-assisted coding runs, { runs, next }; each run
    // { id, at, variable, threshold, codes: { answerId: value }, alpha,
    // groups: [{ group, n, alpha }], share, undone }. Codes and numbers only;
    // the model itself is never kept.
    this.machine = { runs: Array.isArray(machine?.runs) ? machine.runs.filter((r) => r && r.codes) : [], next: Number.isInteger(machine?.next) ? machine.next : 1 };
    this.theories = TheoryBook.fromJSON(theories); // abductive analysis: theories you bring, and the answers that surprise them
    this.history = ProjectHistory.fromJSON(history);
    this.codes = CodeBook.fromJSON(codes, segments); // whole answers, and coded segments (design round 6)
    this.categories = CategoryBook.fromJSON(categories);
    this.ruleChanges = changesOf(ruleChanges); // design round 57: the researcher's changes to the kind's rules
    this.changes = ChangeBook.fromJSON(changes); // design round 58: changes that reopen earlier work
    // Design round 59: the question of an answer, set by the workspace that
    // has the file (never saved; the file holds it).
    this.questionOfAnswer = null;
    // Story B1: the student who wrote an answer, set the same way.
    this.studentOfAnswer = null;
    // Design round 59 (Åkerlind 2005): the questions whose answers form one
    // student's account, or null for every question.
    this.accountQuestions = Array.isArray(accountQuestions) && accountQuestions.length ? accountQuestions.map(String) : null;
    this.categories.levelsOf = () => rulesFor(this).levels;
    this.codeCards = CodeCards.fromJSON(codeCards);
    this.codingTimes = CodingTimes.fromJSON(codingTimes);
    // Story B1: when each answer last got or lost each code, so a framework
    // cell charted before a recode can be looked at again.
    this.codingChanges = CodingTimes.fromJSON(codingChanges);
    this.suggested = SuggestedCodings.fromJSON(suggested); // design round 30: codings applied from a suggestion
    this.memos = MemoBook.fromJSON(memos);
    // Challenge decisions per code: { code: { notThis: [answerId], kept: [answerId] } }
    this.challenges = Object.fromEntries(Object.entries(challenges).map(([code, d]) => [code, { notThis: [...(d.notThis ?? [])], kept: [...(d.kept ?? [])] }]));
    // Codes brought in from a KODER column, which codes a whole student:
    // [{ answerIds, codes }], one entry per student. Challenge uses it to
    // count each such student once, by one answer.
    this.broughtIn = broughtIn.map(({ answerIds, codes: c }) => ({ answerIds: [...answerIds], codes: [...c] }));
    // Codes from the file the person chose to leave out, same shape, so a
    // later visit does not ask about them again.
    this.codesLeftOut = codesLeftOut.map(({ answerIds, codes: c }) => ({ answerIds: [...answerIds], codes: [...c] }));
    this.similarOpen = similarOpen; // similar answers opened for good
    // Reading in the code-first way goes by whole answers, not paragraphs.
    this.readAnswers = new Set(readAnswers);
    this.currentAnswer = currentAnswer;
    this.readingWays = ReadingWays.fromJSON(readingWays); // epic E1: how each answer was first reached
  }

  // A project saved before design round 63 counted words as written, and
  // keeps doing so until the person changes the setting.
  static fromJSON(json) { return new Project({ countWordsAs: COUNT_AS.FORMS, ...(json ?? {}) }); }

  get chosen() { return this.help !== null; }

  // Epic H1: the method and kind, how the computer helps (help), and what
  // groups of codes are called. Also sets the help.
  // tools: switches set on the method screen ("I'll choose the tools
  // myself"); other methods start with none.
  chooseMethod({ id, kind, called, help, label, tools = {} }, expectationText = '') {
    const first = this.method === null;
    const otherLoop = !first && (id !== this.method.id || kind !== this.method.kind);
    const resets = this.methodResets;
    this.method = { id, kind, called, tools: { ...tools }, added: [] };
    this.methodNoteSeen = true;
    this.step = null; // the new route starts at its first step
    this.visitedSteps = new Set();
    this.workStep = null;
    this.plan = null; // a plan names a step of the old route
    if (otherLoop) { this.rounds = []; this.loopEnded = null; }
    if (!first && !this.readAnswers.size && !this.codes.byAnswer.size) this.firstSample = undefined; // design round 42: drawn again for the new method // another method's loop starts at round 1
    this.history.add(`${first ? 'Chose' : 'Changed'} the method: ${label}`, { ...METHOD, flag: resets.length ? `Back to this method’s defaults: ${resets.join('; ')}. The codes stay.` : '' });
    if (this.help === null) this.history.add(`Chose when the computer helps: ${HELP_NAMES[help]}`, METHOD);
    else if (help !== this.help) this.history.add(`Switched when the computer helps to: ${HELP_NAMES[help]}`, METHOD);
    this.help = help;
    this.notePreconceptions(expectationText);
  }

  // What choosing a method again puts back to its defaults: tools switched
  // in the Method panel and steps added from other methods, in words.
  get methodResets() {
    if (!this.method) return [];
    const tools = Object.entries(this.method.tools ?? {}).map(([id, on]) => `${toolById(id)?.name ?? id} switched ${on ? 'on' : 'off'}`);
    const added = (this.method.added ?? []).map(([id, kind]) => {
      const method = methodById(id);
      return `the steps of ${method ? `${method.name}, ${kindOf(method, kind).name}` : id} added`;
    });
    return [...tools, ...added];
  }

  // Epic H5: a tool switched on or off in the Method panel. reason: why the
  // method's authors leave it out, when they do; the audit trail keeps it
  // as a note, and nothing is blocked. "Similar answers while reading" is
  // how the computer helps.
  switchTool(tool, on, { name, reason = null }) {
    const flag = reason && on ? leftOut(reason) : '';
    if (tool === 'similar') {
      this.help = on ? HELP.WHILE : HELP.AFTER;
      this.history.add(`Switched when the computer helps to: ${HELP_NAMES[this.help]}`, { ...METHOD, flag });
      return;
    }
    this.method.tools = { ...this.method.tools, [tool]: on };
    this.history.add(`Switched ${on ? 'on' : 'off'} ${name}${on ? '' : '; what was made with it is kept'}`, { ...METHOD, flag });
  }

  // Epic H5: the steps of another method join the route; names follow the
  // first method. A step that brings a tool the first method's authors
  // leave out is kept, and the audit trail says so (epic H6).
  addSteps(methodId, kindId, label) {
    this.method.added = [...(this.method.added ?? []), [methodId, kindId]];
    const base = presetFor(this.method.id, this.method.kind);
    const against = [...new Set(presetFor(methodId, kindId).steps.map(([, tool]) => tool))]
      .filter((tool) => base.tools[tool]?.state === TOOL_STATE.OFF && this.method.tools[tool] === undefined)
      .map((tool) => `${toolById(tool).name}: ${base.tools[tool].reason}`);
    this.history.add(`Added the steps of ${label}`, { ...METHOD, flag: against.length ? leftOut(against.join(' ')) : '' });
  }

  // Epic B: a word the person decided does not identify anyone. The trail
  // gives the reason it was found, never the word itself.
  markNotIdentifying(row) {
    this.deid.notIdentifying = { ...this.deid.notIdentifying, [row.key]: true };
    this.history.add(`De-identification: marked a word as not identifying (${row.reasons.map((r) => REASONS[r]).join('; ')}; ${row.uses} ${row.uses === 1 ? 'use' : 'uses'})`, DEID);
  }

  unmarkNotIdentifying(key) {
    const { [key]: _gone, ...rest } = this.deid.notIdentifying;
    this.deid.notIdentifying = rest;
    this.history.add('De-identification: took back a “not identifying”', DEID);
  }

  // Epic B2: every use of a word shows as a numbered placeholder from now
  // on. The original file keeps the word, and so do the embeddings.
  replaceWord(row, texts) {
    this.deid.replace(row, texts);
    this.history.add(`De-identification: replaced a word with placeholders (${row.reasons.map((r) => REASONS[r]).join('; ')}; ${row.uses} ${row.uses === 1 ? 'use' : 'uses'})`,
      { ...DEID, flag: 'The embeddings are not recomputed: similar answers are still found from the original words, on this computer.' });
  }

  // Epic C1: a form of a word the person adds to its search, such as
  // nynorsk "tverrfagleg" for "tverrfaglig". Throws for an empty form or
  // one already there.
  // named: whether the audit trail may name the words (epic C4).
  addWordForm(word, form, { named = false } = {}) {
    const key = word.trim().toLocaleLowerCase('nb');
    const clean = form.trim().toLocaleLowerCase('nb');
    if (!clean) throw new Error('Type a form first.');
    const forms = this.wordForms[key] ?? [];
    if (clean === key || forms.includes(clean)) throw new Error('That form is in the search already.');
    this.wordForms = { ...this.wordForms, [key]: [...forms, clean] };
    this.history.add(named ? `Concordance: added the form “${clean}” to the search for “${key}”` : 'Concordance: added a form of your own to a search', CORPUS);
  }

  removeWordForm(word, form, { named = false } = {}) {
    const key = word.trim().toLocaleLowerCase('nb');
    this.wordForms = { ...this.wordForms, [key]: (this.wordForms[key] ?? []).filter((f) => f !== form) };
    this.history.add(named ? `Concordance: took the form “${form}” out of the search for “${key}”` : 'Concordance: took a form of your own out of a search', CORPUS);
  }

  formsOf(word) { return this.wordForms[word.trim().toLocaleLowerCase('nb')] ?? []; }

  // Design round 63: how word tools count words (wordList.js COUNT_AS).
  setCountWordsAs(value) {
    if (!Object.values(COUNT_AS).includes(value) || value === this.countWordsAs) return;
    this.countWordsAs = value;
    this.history.add(value === COUNT_AS.LEMMAS
      ? `Counting rules: count all forms of a word together (${LEXICON_NAME}, corrections of ${FIXES_VERSION})`
      : 'Counting rules: count words as written', CORPUS);
  }

  // A form counted on its own again, or joined with its word again.
  separateForm(form, lemma, { named = false } = {}) {
    const f = form.trim().toLocaleLowerCase('nb');
    if (!f || this.separatedForms.includes(f)) return;
    this.separatedForms = [...this.separatedForms, f];
    const { [f]: _, ...rest } = this.pickedReadings;
    this.pickedReadings = rest;
    this.history.add(named ? `Counting rules: counted “${f}” on its own, not as a form of “${lemma}”` : 'Counting rules: counted a form on its own', CORPUS);
  }

  joinFormAgain(form, { named = false } = {}) {
    if (!this.separatedForms.includes(form) && !this.pickedReadings[form]) return;
    this.separatedForms = this.separatedForms.filter((f) => f !== form);
    const { [form]: _, ...rest } = this.pickedReadings;
    this.pickedReadings = rest;
    this.history.add(named ? `Counting rules: counted “${form}” as the dictionary does again` : 'Counting rules: counted a form as the dictionary does again', CORPUS);
  }

  // A form with two readings (bruker: bruke or bruker), counted under one.
  pickReading(form, lemma, { named = false } = {}) {
    this.pickedReadings = { ...this.pickedReadings, [form]: lemma };
    this.separatedForms = this.separatedForms.filter((f) => f !== form);
    this.history.add(named ? `Counting rules: counted “${form}” as a form of “${lemma}”` : 'Counting rules: picked the reading of a form', CORPUS);
  }

  // Epic C3: the person's changes to the stop-word list. Leaving a word
  // out adds it; counting a shipped stop word after all takes it out.
  leaveOutWord(word, { named = false } = {}) {
    const w = word.trim().toLocaleLowerCase('nb');
    if (!w) throw new Error('Type a word first.');
    const { added, removed } = this.stopWordChanges;
    this.stopWordChanges = removed.includes(w)
      ? { added, removed: removed.filter((x) => x !== w) }
      : { added: added.includes(w) ? added : [...added, w], removed };
    this.history.add(`Word frequencies: left out ${wordInTrail(w, named)} as a stop word`, CORPUS);
  }

  countWordAgain(word, shipped, { named = false } = {}) {
    const w = word.trim().toLocaleLowerCase('nb');
    const { added, removed } = this.stopWordChanges;
    this.stopWordChanges = added.includes(w)
      ? { added: added.filter((x) => x !== w), removed }
      : { added, removed: shipped.has(w) && !removed.includes(w) ? [...removed, w] : removed };
    this.history.add(`Word frequencies: counted ${wordInTrail(w, named)}, not a stop word`, CORPUS);
  }

  // Epic C4: the first use of a corpus tool says how it works. Returns
  // whether this was the first use.
  useCorpusTool(tool) {
    if (this.corpusTools.used.includes(tool)) return false;
    this.corpusTools.used.push(tool);
    this.history.add(toolNote(tool, this), CORPUS);
    return true;
  }

  setKeyMinStudents(n) {
    const clean = Math.min(Math.max(Math.round(n), 1), MAX_MIN_STUDENTS);
    if (!Number.isFinite(clean) || clean === this.corpusTools.keyMinStudents) return;
    const before = this.corpusTools.keyMinStudents;
    this.corpusTools.keyMinStudents = clean;
    this.history.add(`Keywords (keyness): words used by fewer than ${clean} students left out (was ${before})`, CORPUS);
  }

  setUseStopWords(on) {
    if (on === this.corpusTools.useStopWords) return;
    this.corpusTools.useStopWords = on;
    this.history.add(on ? 'Word frequencies: stop words left out again' : 'Word frequencies: stop words counted', CORPUS);
  }

  // Round 4, R18: the spoken fillers as a second stop list.
  setLeaveOutFillers(on) {
    if (on === this.corpusTools.leaveOutFillers) return;
    this.corpusTools.leaveOutFillers = on;
    this.history.add(on ? 'Word frequencies: spoken fillers left out as well' : 'Word frequencies: spoken fillers counted again', CORPUS);
  }

  // Epic B2: the person decides each use of a word on its own.
  replaceWordByUse(row, texts) {
    this.deid.replaceByUse(row, texts);
    this.history.add(`De-identification: chose to decide a word use by use (${row.reasons.map((r) => REASONS[r]).join('; ')}; ${row.uses} ${row.uses === 1 ? 'use' : 'uses'})`, DEID);
  }

  decideUse(key, useId, choice, texts) {
    this.deid.decideUse(key, useId, choice, texts);
    this.history.add(choice === 'replace' ? 'De-identification: replaced one use of a word with its placeholder' : 'De-identification: kept one use of a word as written', DEID);
  }

  unreplaceWord(key) {
    this.deid.unreplace(key);
    this.history.add('De-identification: took back a placeholder; the word shows again', DEID);
  }

  // Throws when the label is empty or holds the word it hides.
  relabelWord(key, text) {
    const label = this.deid.relabel(key, text);
    this.history.add('De-identification: rewrote a placeholder label', DEID);
    return label;
  }

  unlabelWord(key) {
    this.deid.unlabel(key);
    this.history.add('De-identification: went back to the numbered placeholder', DEID);
  }

  // Epic B2: words selected in a reading step become a detail of the
  // person's own, shown as a placeholder in every answer at once. Throws
  // for an empty selection.
  hideDetail(text, texts) {
    const clean = text.trim().replace(/\s+/gu, ' ');
    if (!clean) throw new Error('Select the words to hide first.');
    const key = keyOf(clean);
    if (!this.deid.own.some((w) => keyOf(w) === key)) this.deid.own = [...this.deid.own, clean];
    const row = findWords(texts, this.deid.own).find((r) => r.key === key);
    const { [key]: _kept, ...rest } = this.deid.notIdentifying;
    this.deid.notIdentifying = rest;
    this.deid.replace(row, texts);
    this.history.add(`De-identification: hid a detail selected while reading (${row.uses} ${row.uses === 1 ? 'use' : 'uses'})`,
      { ...DEID, flag: 'The embeddings are not recomputed: similar answers are still found from the original words, on this computer.' });
    return row;
  }

  showWordsToCheck(on) {
    this.deid.showToCheck = on;
    this.history.add(on ? 'Switched on: show words to check while reading' : 'Switched off: show words to check while reading', DEID);
  }

  // A word or phrase of the person's own to check. Throws for an empty one
  // or one already listed.
  addWordToCheck(text) {
    const clean = text.trim();
    if (!clean) throw new Error('Type a word or phrase first.');
    if (this.deid.own.some((w) => w.toLocaleLowerCase('nb') === clean.toLocaleLowerCase('nb'))) throw new Error('That one is on the list already.');
    this.deid.own = [...this.deid.own, clean];
    this.history.add(`De-identification: added a word or phrase of your own to check (word lists of ${LIST_VERSION})`, DEID);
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
    this.history.add(`Saved version ${n} of the codes and categories`, { ...METHOD, note });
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
    this.history.add(`Brought a theory: ${theory.name}${theory.predicts ? `, which predicts: ${theory.predicts}` : ''}`, METHOD);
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
    if (theory) this.history.add(`Took away the theory ${theory.name}, and the surprises marked for it`, METHOD);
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
    if (this.focused.choose(name)) this.history.add(`Chose “${name}” as a focused code`, METHOD);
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
      if (was) this.history.add(`Took the initial code “${code}” out from under the focused code “${was}”`, METHOD);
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
    this.history.add(on ? 'Showed student counts on the board and in the report' : 'Hid student counts on the board and in the report', METHOD);
    return true;
  }

  // Design round 54: Mayring's selection criterion ('criterion') or level
  // of abstraction ('abstraction'), in the person's words. Returns whether
  // it changed.
  setSelection(field, text) {
    const value = text.trim();
    if (!(field in this.selection) || value === this.selection[field]) return false;
    const had = Boolean(this.selection[field]);
    this.selection[field] = value;
    this.selectionAt = Date.now();
    const what = field === 'criterion' ? 'the selection criterion' : 'the level of abstraction';
    this.history.add(value ? `${had ? 'Changed' : 'Wrote'} ${what}: ${value}` : `Removed ${what}`, METHOD);
    return true;
  }

  // Familiarisation: the order whole interviews are read in.
  setFamiliarisationOrder(order) {
    if (order === this.familiarisation.order) return;
    this.familiarisation.order = order;
    const how = { [ORDERS.SPREAD]: 'in a spread across groups, group names hidden', [ORDERS.LENGTH]: 'shortest first', [ORDERS.SIMILAR]: 'in clusters of similar answers', [ORDERS.FILE]: 'in file order' }[order];
    this.history.add(`Familiarisation: read ${this.familiarisation.mode === 'question' ? 'the answers' : 'the interviews'} ${how}`, METHOD);
  }

  // Familiarisation: read one interview at a time, or every answer to one
  // question at a time (short answers).
  setFamiliarisationMode(mode) {
    if (mode === this.familiarisation.mode) return;
    this.familiarisation.mode = mode;
    this.history.add(mode === 'question' ? 'Familiarisation: read every answer to one question at a time' : 'Familiarisation: read one whole interview at a time', METHOD);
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
    this.history.add(name ? `Theoretical sorting: put a memo under “${name}”` : 'Theoretical sorting: took a memo out of its pile', METHOD);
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
    let text = `Took the account of ${who} out of “${was?.name ?? 'its category'}”`;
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

  reviewTakeOff(category, answerId, code, label) {
    this.uncodeAnswer(answerId, code);
    this.history.add(`Reviewing themes: took “${code}” off the answer from ${label}; it did not fit “${category.name}”`, METHOD);
  }

  reviewMove(category, answerId, code, to, label) {
    const target = this.splitCode(code, [answerId], to);
    this.history.add(`Reviewing themes: the answer from ${label} did not fit “${category.name}”; moved its code “${code}” to “${target}”`, METHOD);
    return target;
  }

  // Theoretical saturation is the researcher's judgement about a category
  // (Glaser and Strauss 1967; Charmaz 2014), so marking one asks why.
  markSaturated(category, why) {
    const memo = this.writeMemo({ kind: 'category', ref: category.id }, why, `the category “${category.name}”`);
    this.saturated[category.id] = { at: memo.at, memo: memo.id };
    this.history.add(`Judged the category “${category.name}” saturated: “${memo.text}”`, METHOD);
  }

  // Theoretical sampling (design round 39): the next answers to read for a
  // category, with a memo on what it still lacks when the person wrote one.
  sampleFor(category, { group = null, ids, memo = '', toward = TOWARD.CLOSE }) {
    if (memo.trim()) this.writeMemo({ kind: 'category', ref: category.id }, memo, `the category “${category.name}”`);
    this.codingSample = { categoryId: category.id, name: category.name, group, toward, ids: [...ids], at: Date.now() };
    this.codingPattern = SAMPLE;
    this.codingQuestion = null;
    const where = sampleWhere(group);
    this.history.add(`Theoretical sampling for the category “${category.name}”: ${ids.length} ${sampleWhich(toward)} not yet read, from ${where}`, METHOD);
  }

  unmarkSaturated(category) {
    if (!this.saturated[category.id]) return;
    delete this.saturated[category.id];
    this.history.add(`No longer judges the category “${category.name}” saturated`, METHOD);
  }

  // A project from before methods keeps its tools; the note is shown once.
  get offerMethod() { return this.method === null && !this.methodNoteSeen; }

  notNowMethod() { this.methodNoteSeen = true; }

  // The challenge decisions for one code, made on first use.
  challengeOf(code) {
    this.challenges[code] ??= { notThis: [], kept: [] };
    return this.challenges[code];
  }

  // Remembers codes brought in for one student, once.
  noteBroughtIn(answerIds, codes) {
    noteCodes(this.broughtIn, answerIds, codes);
  }

  noteLeftOut(answerIds, codes) {
    noteCodes(this.codesLeftOut, answerIds, codes);
  }

  // For one code: the groups of answer ids that came in together for one
  // student and still all have the code.
  broughtInGroups(code, hasCode) {
    return this.broughtIn
      .filter((b) => b.codes.some((c) => sameName(c, code)))
      .map((b) => b.answerIds.filter((id) => hasCode(id)))
      .filter((ids) => ids.length > 1);
  }

  // Every code: those on answers, then those only in a brought-in codebook.
  codeNames() {
    const names = this.codes.names();
    return [...names, ...this.codeCards.listed().filter((k) => !names.some((n) => sameName(n, k)))];
  }

  // The code as spelled in the project, or null.
  findCode(name) { return this.codeNames().find((n) => sameName(n, name)) ?? null; }

  // Epic K3: a code written into the codebook before any answer has it,
  // as a deductive codebook from theory starts. Returns the code.
  defineCode(name) {
    const typed = name.trim();
    if (!typed) throw new Error('Type a code first.');
    if (this.findCode(typed)) throw new Error(`There is already a code called “${this.findCode(typed)}”.`);
    this.codeCards.set(typed, 'fromCodebook', true);
    this.codeCards.commit(typed);
    this.history.add(`Made the code “${typed}” in the codebook`);
    this.reopenForNewCode(typed);
    return typed;
  }

  // Epic A4: a codebook table fills code cards. A card that already has a
  // different definition, example or rule keeps its own, and the report
  // says so. exampleOf(row) -> an answer id or null; the row has a quote
  // (example) or, from a temakart codebook file, an answer id (exampleId).
  bringInCodebook({ rows, sheetName, fileName }, exampleOf) {
    const report = { codes: rows.length, added: 0, kept: [], examplesFound: 0, examplesMissing: 0 };
    for (const row of rows) {
      const code = this.findCode(row.name) ?? row.name;
      if (!this.findCode(code)) report.added++;
      this.codeCards.set(code, 'fromCodebook', true);
      const given = Boolean(row.example || row.exampleId);
      const example = given ? exampleOf(row) : null;
      if (given) report[example ? 'examplesFound' : 'examplesMissing']++;
      const incoming = { definition: row.definition, rule: row.rule, source: row.source, example };
      for (const [field, value] of Object.entries(incoming)) {
        if (!value) continue;
        const own = this.codeCards.of(code)[field];
        if (own && own !== value) report.kept.push(`${CARD_FIELD_NAMES[field]} of “${code}”`);
        else this.codeCards.set(code, field, value);
      }
      this.codeCards.commit(code);
    }
    // Method review (8 Dec, D9): a Category column groups the codes, as a
    // theory's main categories do; a code already in a category stays.
    const byCategory = new Map();
    for (const row of rows) if (row.category) byCategory.set(row.category, [...(byCategory.get(row.category) ?? []), row.name]);
    if (byCategory.size) {
      const tree = [...byCategory].map(([name, codes]) => ({ name, children: codes.map((code) => ({ name: code, children: [] })) }));
      const grouped = this.categories.bringInTree(tree, (name) => (byCategory.has(name) ? null : this.findCode(name) ?? null));
      report.categories = grouped.made;
      report.grouped = grouped.placed;
    }
    const from = sheetName ? `“${fileName}” (sheet ${sheetName})` : `“${fileName}”`;
    const kept = report.kept.length ? `; kept your own ${report.kept.length === 1 ? report.kept[0] : `text in ${report.kept.length} places`}` : '';
    const grouped = report.grouped ? `; grouped ${report.grouped} ${report.grouped === 1 ? 'code' : 'codes'} into ${report.categories} ${report.categories === 1 ? 'category' : 'categories'} from its Category column` : '';
    this.history.add(`Imported a codebook with ${rows.length} ${rows.length === 1 ? 'code' : 'codes'} from ${from}${grouped}${kept}`);
    return report;
  }

  // Parent codes from a REFI-QDA project become categories (see
  // CategoryBook.bringInTree), with one line in the audit trail.
  bringInCodeTree(tree) {
    if (!tree.length) return null;
    const report = this.categories.bringInTree(tree, (name) => {
      const code = this.codes.find(name); // codes put on answers only
      return code ?? null;
    });
    if (report.made || report.placed) {
      this.history.add(`Grouped ${report.placed} imported ${report.placed === 1 ? 'code' : 'codes'} into ${report.made} ${report.made === 1 ? 'category' : 'categories'} from the parent codes in the REFI-QDA project`);
    }
    return report;
  }

  // ---- changing codes (fix story 1 from user test round 3, epic A1) ----
  // Each change keeps the code book, code cards, categories, challenge
  // decisions and brought-in codes in step, and is written to the history.

  // Returns true when the field changed, and writes the change to the
  // audit trail.
  writeCard(code, field, value) {
    const changed = this.draftCard(code, field, value);
    if (changed) this.noteCard(code, field);
    return changed;
  }

  // Keeps text while it is typed, without an audit trail entry per key;
  // noteCard() writes one entry once the person leaves the field.
  draftCard(code, field, value) { return this.codeCards.set(code, field, value); }

  noteCard(code, field) {
    const what = CARD_FIELD_NAMES[field];
    const filled = this.codeCards.of(code)[field];
    this.history.add(filled ? `Changed the ${what} of “${code}”` : `Cleared the ${what} of “${code}”`);
    this.codeCards.commit(code);
  }

  // A3: a dated memo. label names what it is about in the audit trail,
  // such as "the code “tid”" or "student 040's answer".
  // Epic D1: a quote for the report. The audit trail says whose answer it
  // is from and how long it is, never its words. who: "student 4's answer".
  chooseQuote(place, { who, words }) {
    const before = this.quotes.size;
    const quote = this.quotes.add(place);
    if (this.quotes.size > before) this.history.add(`Chose a quote for the report from ${who} (${words} ${words === 1 ? 'word' : 'words'})`, { about: QUOTE, note: quote.note });
    return quote;
  }

  // Epic B3: a group of fewer than five students named beside a quote in
  // an export is left out or kept. The trail names neither the group nor
  // the quote, since the trail can be exported too.
  decideSmallGroup(key, choice, students) {
    this.report.smallGroups = { ...this.report.smallGroups, [key]: choice };
    this.history.add(`Export check: ${choice === 'leave' ? 'left out' : 'kept'} the group of a quote from a group of ${students} ${students === 1 ? 'student' : 'students'}`, DEID);
  }

  noteQuote(id, note, who) {
    const quote = this.quotes.byId(id);
    if (!quote || quote.note === note.trim()) return null;
    this.quotes.setNote(id, note);
    this.history.add(`Wrote why the quote from ${who} was chosen`, { about: QUOTE, note });
    return quote;
  }

  // Epic D0: charting a summary into the framework matrix. The trail says
  // whose cell and which code, never the summary. who: "student 4".
  // again (story B1): the cell was charted before the student's answers
  // were recoded, so this is looking at it again.
  chartSummary(personId, code, text, who, { again = false } = {}) {
    const had = this.matrix.summary(personId, code);
    if (!this.matrix.set(personId, code, text)) return false;
    const what = !text.trim() ? 'Cleared the summary' : had ? 'Changed the summary' : 'Charted a summary';
    if (again) this.history.add(`Looked again at the summary for ${who} under the code “${code}” after recoding: ${what.toLowerCase()}`, { about: 'matrix' });
    else this.history.add(`Framework matrix: ${what.toLowerCase()} for ${who} under the code “${code}”`, { about: 'matrix' });
    return true;
  }

  // Story B1: a summary charted before a recode still stands.
  summaryStands(personId, code, who) {
    if (!this.matrix.restamp(personId, code)) return false;
    this.history.add(`Looked again at the summary for ${who} under the code “${code}” after recoding: it stands`, { about: 'matrix' });
    return true;
  }

  // Epic D0: a word studied in summative content analysis. named: false
  // when the word may identify a student, so the trail does not name it.
  studyWord(word, { named = true } = {}) {
    const key = wordKey(word);
    if (!key || this.studiedWords.includes(key)) return false;
    this.studiedWords = [...this.studiedWords, key];
    this.history.add(`Chose to study ${wordInTrail(key, named)} in the report (summative content analysis)`, CORPUS);
    return true;
  }

  unstudyWord(word, { named = true } = {}) {
    const key = wordKey(word);
    if (!this.studiedWords.includes(key)) return false;
    this.studiedWords = this.studiedWords.filter((w) => w !== key);
    this.history.add(`Stopped studying ${wordInTrail(key, named)} in the report`, CORPUS);
    return true;
  }

  // Round 16 (deferred item): search terms from a partner's codebook or
  // coding file ([{ term, word }]). A word you study already keeps your own
  // name for it. Returns how many words were added.
  bringInSearchTerms(terms, fileName) {
    let added = 0;
    for (const { term, word } of terms) {
      const key = wordKey(word);
      if (!key || this.studiedWords.includes(key)) continue;
      this.studiedWords = [...this.studiedWords, key];
      if (term && term !== key) this.termNames = { ...this.termNames, [key]: term };
      added += 1;
    }
    if (added) this.history.add(`Imported ${added} ${added === 1 ? 'search term word' : 'search term words'} from “${fileName}”`, CORPUS);
    return added;
  }

  // Design round 61: a search term's own name ("Cooperation" for
  // samarbeid, team, sammen). An empty name gives the word back.
  termName(word) { const key = wordKey(word); return this.termNames[key] || key; }

  nameTerm(word, name, { named = true } = {}) {
    const key = wordKey(word);
    const clean = name.trim();
    if ((this.termNames[key] ?? '') === clean || (!this.termNames[key] && clean === key)) return false;
    const next = { ...this.termNames };
    if (clean && clean !== key) next[key] = clean; else delete next[key];
    this.termNames = next;
    this.history.add(named ? `Named the search term “${key}” “${clean || key}”` : 'Named a search term', CORPUS);
    return true;
  }

  // Design round 61: a blind, mixed sample for checking a search term.
  // sample: [{ id, hit }]; words: the term's words when it was drawn.
  // A new sample clears the marks of the old one.
  startTermCheck(word, sample, words, { named = true } = {}) {
    const key = wordKey(word);
    const label = termLabel(key);
    for (const j of [...this.judgements.where({ label })]) this.judgements.remove(j.unit, label, j.role);
    this.termChecks = { ...this.termChecks, [key]: { sample: sample.map(({ id, hit }) => ({ id: String(id), hit: Boolean(hit) })), words: [...words], bar: null, drawnAt: Date.now() } };
    const half = sample.filter((x) => x.hit).length;
    this.history.add(`Drew a blind sample to check the search term ${named ? `“${this.termName(key)}”` : ''}: ${half} answers with a hit and ${sample.length - half} without`.replace('term :', 'term:'), CORPUS);
  }

  // The bar, set before the first answer: how many of the hits must be
  // about the term. Returns false once an answer is marked.
  setTermBar(word, bar) {
    const key = wordKey(word);
    const check = this.termChecks[key];
    if (!check || this.judgements.where({ label: termLabel(key) }).length) return false;
    const hits = check.sample.filter((x) => x.hit).length;
    const n = Math.round(Number(bar));
    if (!Number.isInteger(n) || n < 1 || n > hits) throw new Error(`Type a number from 1 to ${hits}.`);
    if (check.bar === n) return false;
    this.termChecks = { ...this.termChecks, [key]: { ...check, bar: n, barAt: Date.now() } };
    this.history.add(`Search term check: set before the first answer that it holds if at least ${n} of ${hits} hits are about the term`, CORPUS);
    return true;
  }

  // fits: true, false, or null to take the mark back.
  markTermAnswer(word, answerId, fits) {
    const key = wordKey(word);
    const label = termLabel(key);
    const unit = { answer: answerId };
    this.judgements.remove(unit, label, ROLES.FITS);
    this.judgements.remove(unit, label, ROLES.DOES_NOT_FIT);
    if (fits === true) this.judgements.add({ unit, label, role: ROLES.FITS });
    if (fits === false) this.judgements.add({ unit, label, role: ROLES.DOES_NOT_FIT });
    const check = termCheckOf(this, key);
    if (check?.done && fits !== null) this.history.add(`Checked the search term “${this.termName(key)}” on a blind sample: ${check.hits.fits} of ${check.hits.of} hits and ${check.others.fits} of ${check.others.of} answers without a hit were about it`, CORPUS);
  }

  removeQuote(id, who) {
    const quote = this.quotes.remove(id);
    if (quote) {
      for (const holder of [...this.categories.categories, ...this.findings.all]) keepQuotes(holder, (q) => q !== id);
      this.history.add(`Took the quote from ${who} out of the report`, { about: QUOTE });
    }
    return quote;
  }

  // Design round 53: the analysis of a category, written in the report
  // step. The trail says how long it is, never its words, as it may be
  // long and is exported with the trail.
  noteAnalysis(category) {
    const words = wordCount(category);
    this.history.add(words ? `Wrote the analysis of “${category.name}” (${words} ${words === 1 ? 'word' : 'words'})` : `Cleared the analysis of “${category.name}”`, { about: QUOTE });
  }

  placeQuoteIn(category, quoteId, who, k = null, caret = null) {
    const after = placeQuote(category, quoteId, k, caret);
    this.history.add(`Placed the quote from ${who} in the analysis of “${category.name}”`, { about: QUOTE });
    return after;
  }

  unplaceQuoteFrom(category, quoteId, who) {
    if (unplaceQuote(category, quoteId)) this.history.add(`Took the quote from ${who} out of the analysis of “${category.name}”`, { about: QUOTE });
  }

  // Round 16 walk, cause 4: Graneheim and Lundman's latent themes.
  addLatentTheme(name) {
    const theme = this.findings.addTheme(name);
    this.history.add(`Made the theme “${theme.name}” (latent content)`, METHOD);
    return theme;
  }

  toggleLatentThemeCategory(theme, category) {
    const on = this.findings.toggleThemeCategory(theme, category.id);
    this.history.add(on ? `The theme “${theme.name}” runs through “${category.name}”` : `The theme “${theme.name}” no longer runs through “${category.name}”`, METHOD);
    return on;
  }

  removeLatentTheme(theme) {
    this.findings.removeTheme(theme);
    this.history.add(`Removed the theme “${theme.name}”`, METHOD);
  }

  writeCondensate(category, text) {
    category.condensate = text;
  }

  noteCondensate(category) {
    const words = String(category.condensate ?? '').split(/\s+/).filter(Boolean).length;
    this.history.add(words ? `Wrote the condensate of “${category.name}” (${words} ${words === 1 ? 'word' : 'words'})` : `Cleared the condensate of “${category.name}”`, { about: QUOTE });
  }

  // Design round 42: the first sample, drawn once the file is known, for a
  // method whose sources develop the codes on part of the material. A
  // project that already holds reading or codes (saved before 8 Dec 2026)
  // keeps working on the whole file. Returns whether anything changed.
  ensureFirstSample(personIds, seed = Date.now() % 2147483647) {
    if (this.firstSample !== undefined || !this.method) return false;
    const source = sampleSourceOf(this.method);
    const fresh = !this.readAnswers.size && !this.codes.byAnswer.size;
    const drawn = source && fresh ? drawSample(personIds, seed) : null;
    this.firstSample = drawn ? { ...drawn, source, done: false } : null;
    if (drawn) this.history.add(`First sample: ${drawn.students.length} of ${drawn.of} students drawn at random (seed ${seed}), to develop the codes before coding the remaining answers; ${source}`, METHOD);
    return true;
  }

  // Design round A4 (Lane A, 9 Dec; Mayring 2014): the selection criterion
  // and level of abstraction are a first version while the first sample is
  // coded, and are revised once it is ('revise'), as Mayring revises them
  // after 10 to 50 % of the material. 'revised' once written after that;
  // null where the kind has no criterion or there is no first sample.
  get selectionState() {
    if (this.method?.kind !== 'mayringInductive' || !this.firstSample) return null;
    if (!this.firstSample.done) return 'first';
    const after = this.firstSample.doneAt ?? 0;
    return this.selectionAt && this.selectionAt > after ? 'revised' : 'revise';
  }

  // The first sample while it is being worked on, or null.
  get activeSample() { return this.firstSample && !this.firstSample.done ? this.firstSample : null; }

  // Turns from the first sample to the remaining answers.
  codeRemainingAnswers() {
    if (!this.activeSample) return;
    this.firstSample = { ...this.firstSample, done: true, doneAt: Date.now() };
    this.history.add(`Coding the remaining answers, after the first sample of ${this.firstSample.students.length} students`, METHOD);
    // Design round 58 (Mayring D7, emergent Q8): the first sample's answers
    // are coded again with the categories as they are now.
    if (rulesFor(this).recodeTrial) {
      const ids = [...this.readAnswers].filter((id) => this.codes.codesOf(id).length);
      if (this.changes.madeOther(CHANGE.TRIAL, 'the first sample', ids)) this.history.add(`${ids.length} ${ids.length === 1 ? 'answer' : 'answers'} of the first sample are listed to code again with the revised categories`, METHOD);
    }
  }

  // The Method panel's choice: a first sample (drawn again if there was
  // none), or the whole file from the start.
  useFirstSample(on, personIds, seed = Date.now() % 2147483647) {
    if (on && this.activeSample) return;
    if (!on) {
      if (!this.activeSample) return;
      this.firstSample = null;
      this.history.add('Switched off the first sample: every step counts the whole file', METHOD);
      return;
    }
    const source = sampleSourceOf(this.method) ?? 'a pilot phase on part of the material (Schreier 2012)';
    const drawn = drawSample(personIds, seed);
    if (!drawn) return;
    this.firstSample = { ...drawn, source, done: false };
    this.history.add(`First sample: ${drawn.students.length} of ${drawn.of} students drawn at random (seed ${seed}), to develop the codes before coding the remaining answers; ${source}`, METHOD);
  }

  // Design round 9: the coding order keeps to one question (its value in
  // the file), or to all questions with null. label: the question in words.
  codeOneQuestion(question, label) {
    if (question === this.codingQuestion && this.codingPattern === null) return;
    this.codingQuestion = question;
    this.codingPattern = null;
    this.history.add(question === null ? 'Coding all questions again' : `Coding one question at a time: ${label}`);
  }

  // Design round 31: Pattern refinement reads one pattern at a time
  // (its id, or 'unnamed' for the answers in no named pattern).
  // label: the pattern in words, for the audit trail.
  readPattern(scope, label) {
    if (scope === this.codingPattern) return;
    this.codingPattern = scope;
    this.codingQuestion = null;
    this.history.add(`Reading ${label}`);
  }

  // label: what the memo is about, in words. also: more things it is about.
  // next: for a memo on the whole project, the label of the step to start
  // at next time (design round 41), or null.
  writeMemo(about, text, label, also = [], { next = null, discussed = false, reflexive = false } = {}) {
    const memo = this.memos.add(about, text, Date.now(), also, { discussed, reflexive });
    const plan = about.kind === 'project' && next ? next : null;
    if (plan) this.plan = { label: plan, at: memo.at, fresh: true };
    this.history.add(reflexive ? 'Wrote in the reflexive journal' : about.kind === 'project' ? `Wrote a memo on the project${plan ? `; planned next: ${plan}` : ''}` : `Wrote a memo on ${label}`);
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

  // Gives an answer a code and remembers when, and whether it was applied
  // from a computer suggestion. Returns the code as stored, or null when
  // the answer already had it.
  // Where the kind's values exclude each other (quantitative content
  // analysis, design round 48; Mayring deductive, design round 57) a code
  // that is a value takes the other value off the answer: one value per
  // variable or dimension.
  codeAnswer(answerId, name, at = Date.now(), { suggested = false } = {}) {
    const replaced = otherValues(this, answerId, this.findCode(name) ?? name);
    const isNew = !this.findCode(name);
    const code = this.codes.add(answerId, this.findCode(name) ?? name);
    if (code !== null && isNew && !suggested) this.reopenForNewCode(code, answerId, at);
    if (code !== null && !suggested) this.changes.coded(code, answerId);
    if (code !== null) for (const other of replaced) this.uncodeAnswer(answerId, other);
    if (code !== null) this.codingTimes.mark(answerId, code, at);
    if (code !== null) this.codingChanges.mark(answerId, code, at);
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
    this.history.add(`Machine-assisted coding of “${variable}” (multinomial logistic regression on the embeddings): coded ${run.share.coded.toLocaleString('en-GB')} of ${left.toLocaleString('en-GB')} answers left, where at least ${Math.round(threshold * 100)} % sure; checked on held-out answers (5-fold cross-validation), Krippendorff’s alpha ${n(alpha)}; by group and question: ${perGroup}${weak.length ? `. Applied although alpha was under 0.800 in: ${weak.join(', ')}` : ''}${held.size ? `. Held back ${held.size} answer${held.size === 1 ? "" : "s"} it coded, at random, for a blind spot check` : ''}`, METHOD);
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
    this.history.add(`Spot check of machine-assisted coding of “${run.variable}”: coded ${n} of its answers, drawn at random, without seeing the computer’s codes; Krippendorff’s alpha between you and the computer ${v(alpha)}${perGroup}`, METHOD);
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
    this.history.add(`Undid machine-assisted coding of “${run.variable}”: took ${off} computer codes off${off < given.length ? `; ${given.length - off} you had looked at stay` : ''}`, METHOD);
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

  uncodeAnswer(answerId, code) {
    if (this.codes.hasCode(answerId, code)) this.codingChanges.mark(answerId, code);
    this.codes.remove(answerId, code);
    this.codingTimes.forget(answerId, code);
    this.suggested.forget(answerId, code);
  }

  // Takes a code off the whole answer, leaving it on any part.
  uncodeWhole(answerId, code) {
    this.codes.removeWhole(answerId, code);
    this.codingChanges.mark(answerId, code);
    if (!this.codes.hasCode(answerId, code)) { this.codingTimes.forget(answerId, code); this.suggested.forget(answerId, code); }
  }

  // Codes part of an answer (design round 6): characters from..to of its
  // text. The time is kept per answer and code, as for whole answers, so
  // the saturation curve and rechecks count the answer once. Returns
  // { code, segment }, code null when that stretch already had it.
  codeSegment(answerId, from, to, name, at = Date.now()) {
    const hadIt = this.codes.hasCode(answerId, this.findCode(name) ?? name);
    const isNew = !this.findCode(name);
    const result = this.codes.addToSegment(answerId, from, to, this.findCode(name) ?? name);
    if (result.code !== null && !hadIt) this.codingTimes.mark(answerId, result.code, at);
    if (result.code !== null) this.codingChanges.mark(answerId, result.code, at);
    if (result.code !== null && isNew) this.reopenForNewCode(result.code, answerId, at);
    if (result.code !== null) this.changes.coded(result.code, answerId);
    return result;
  }

  uncodeSegment(segmentId, code) {
    const segment = this.codes.removeFromSegment(segmentId, code);
    if (segment && !this.codes.hasCode(segment.answerId, code)) { this.codingTimes.forget(segment.answerId, code); this.suggested.forget(segment.answerId, code); }
    return segment;
  }

  // Graneheim and Lundman's condensed meaning unit, in the researcher's
  // own words.
  condenseSegment(segmentId, text) {
    return this.codes.condense(segmentId, text);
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
    if (this.changes.madeCode(code, ids, at)) this.history.add(`Made the code “${code}” after ${ids.length} ${ids.length === 1 ? 'answer was' : 'answers were'} read: they are listed to look at again`);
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
      this.history.add(`Rechecked “${change.label}” for ${who}: not this code, taken off`);
      return;
    }
    this.changes.decide(change.id, answerId, decision);
    if (change.what === CHANGE.PATTERN) this.history.add(`Read the answer from ${who} again after the pattern “${change.label}” changed in a rerun`);
    else if (change.what === CHANGE.THEORY) this.history.add(`Read the answer from ${who} again through ${change.label}`);
    else if (change.what === CHANGE.TRIAL) this.history.add(`Checked the codes of ${who} against the revised categories: they stand`);
    else if (change.what === CHANGE.TERM) this.history.add(`Checked the codes of ${who} after ${change.label ? `the search term “${change.label}”` : 'a search term'} changed: they stand`);
    else this.history.add(`Looked again at ${who} for the new code “${change.label}”: not this code`);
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
    this.history.add(`Renamed the code “${old}” to “${renamed}”`);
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
    const dropped = lost.length ? `; kept the ${lost.map((f) => CARD_FIELD_NAMES[f]).join(' and ')} of “${target}”` : '';
    this.history.add(`Merged the code “${source}” into “${target}” (${answers} ${answers === 1 ? 'answer' : 'answers'})${dropped}`);
    return { into: target, answers, lost };
  }

  // Moves some answers from a code to a new or existing code. Returns the
  // code they moved to.
  splitCode(code, answerIds, name) {
    const source = this.findCode(code) ?? code;
    const isNew = !this.findCode(name);
    const moved = this.codes.move(source, name, answerIds);
    const to = this.findCode(name);
    const now = Date.now();
    for (const id of moved) { this.codingTimes.forget(id, source); this.codingTimes.mark(id, to, now); this.suggested.forget(id, source); }
    this.codeCards.forgetExample(source, moved);
    this.splitBroughtIn(source, moved);
    const count = `${moved.length} ${moved.length === 1 ? 'answer' : 'answers'}`;
    this.history.add(`Split “${source}”: moved ${count} to ${isNew ? 'the new code' : 'the code'} “${to}”`);
    return to;
  }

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

  toJSON() {
    return {
      routes: ROUTES_VERSION,
      help: this.help,
      method: this.method,
      methodNoteSeen: this.methodNoteSeen,
      step: this.step,
      visitedSteps: [...this.visitedSteps],
      workedSteps: [...this.workedSteps],
      workStep: this.workStep,
      plan: this.plan ? { label: this.plan.label, at: this.plan.at } : null,
      selection: this.selection,
      selectionAt: this.selectionAt,
      showCounts: this.showCounts,
      findings: this.findings.toJSON(),
      ruleChanges: this.ruleChanges,
      changes: this.changes.toJSON(),
      accountQuestions: this.accountQuestions,
      rounds: this.rounds,
      loopEnded: this.loopEnded,
      deid: this.deid,
      wordForms: this.wordForms,
      countWordsAs: this.countWordsAs,
      separatedForms: this.separatedForms,
      pickedReadings: this.pickedReadings,
      stopWordChanges: this.stopWordChanges,
      corpusTools: this.corpusTools,
      computerTools: this.computerTools,
      coders: this.coders,
      quotes: this.quotes.toJSON(),
      studiedWords: this.studiedWords,
      termNames: this.termNames,
      termChecks: this.termChecks,
      report: this.report,
      expectation: this.expectation,
      theories: this.theories.toJSON(),
      hypotheses: this.hypotheses.toJSON(),
      machine: this.machine,
      focused: this.focused.toJSON(),
      familiarisation: this.familiarisation.toJSON(),
      relations: this.relations.toJSON(),
      saturated: this.saturated,
      themesCarried: this.themesCarried,
      judgements: this.judgements.toJSON(),
      history: this.history.toJSON(),
      codes: this.codes.toJSON(),
      segments: this.codes.segmentsJSON(),
      categories: this.categories.toJSON(),
      challenges: this.challenges,
      broughtIn: this.broughtIn,
      codesLeftOut: this.codesLeftOut,
      codeCards: this.codeCards.toJSON(),
      codingTimes: this.codingTimes.toJSON(),
      codingChanges: this.codingChanges.toJSON(),
      suggested: this.suggested.toJSON(),
      memos: this.memos.toJSON(),
      similarOpen: this.similarOpen,
      readAnswers: [...this.readAnswers],
      currentAnswer: this.currentAnswer,
      readingWays: this.readingWays.toJSON(),
      codingQuestion: this.codingQuestion,
      codingPattern: this.codingPattern,
      codingSample: this.codingSample,
      firstSample: this.firstSample,
    };
  }
}
