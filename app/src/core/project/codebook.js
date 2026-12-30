// Codes as a codebook: definitions, code cards, quotes, search terms, condensates and the first sample.
// Methods of Project (core/project.js), kept in their own file to keep each
// file short; core/project.js mixes them into Project.prototype.
import { CODED, READ_AGAIN, startedReadingAgain } from '../readAgain.js';
import { isQuestionColumn, columnName } from '../frameworkMatrix.js';
import { ROLES } from '../judgements.js';
import { rulesFor } from '../kindRules.js';
import { categoriesOfQuote } from '../report.js';
import { keepQuotes, wordCount, placeQuote, placedQuotes, replaceQuote, unplaceQuote } from '../analysis.js';
import { sampleSourceOf, drawSample } from '../firstSample.js';
import { CARD_FIELD_NAMES } from '../codeCards.js';
import { sameName } from '../names.js';
import { startsFromCodebook, codebookName } from '../methods.js';
import { wordKey } from '../studiedWords.js';
import { termLabel, termCheckOf } from '../termCheck.js';
import { CHANGE } from '../changes.js';
import { revisionState } from '../revision.js';
import { listedNames } from '../columnsTogether.js';

// A codebook table's Category column as a code tree: one category per
// name, holding the codes in its rows; null when the column is empty.
function categoryColumnTree(rows) {
  const byCategory = new Map();
  for (const row of rows) if (row.category) byCategory.set(row.category, [...(byCategory.get(row.category) ?? []), row.name]);
  if (!byCategory.size) return null;
  const tree = [...byCategory].map(([name, codes]) => ({ name, children: codes.map((code) => ({ name: code, children: [] })) }));
  return { tree, from: 'its Category column' };
}
import { CORPUS, wordInTrail } from '../corpusTools.js';
import { DEID, QUOTE, METHOD, noteCodes } from './shared.js';

export class ProjectCodebook {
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

  // 9 Dec (Nelson route with imported codes): the codes on an answer that
  // were applied in the app, leaving out those that came in from the data
  // file (a codes column or a REFI-QDA project) and were not applied again.
  ownCodesOf(answerId) {
    const imported = this.broughtIn.filter((b) => b.answerIds.includes(answerId)).flatMap((b) => b.codes);
    return this.codes.codesOf(answerId).filter((c) => !imported.some((x) => sameName(x, c)));
  }

  // How many answers have a code applied in the app, and how many codes
  // were applied there (see ownCodesOf).
  ownCodedCount() {
    if (!this.broughtIn.length) return this.codes.byAnswer.size;
    let n = 0;
    for (const id of this.codes.byAnswer.keys()) if (this.ownCodesOf(id).length) n++;
    return n;
  }

  ownCodeCount() {
    const names = new Set();
    for (const id of this.codes.byAnswer.keys()) for (const c of this.ownCodesOf(id)) names.add(c.trim().toLocaleLowerCase());
    return names.size;
  }

  // For one code: the groups of answer ids that came in together for one
  // student and still all have the code.
  broughtInGroups(code, hasCode) {
    return this.broughtIn
      .filter((b) => b.codes.some((c) => sameName(c, code)))
      .map((b) => b.answerIds.filter((id) => hasCode(id)))
      .filter((ids) => ids.length > 1);
  }

  // Every code: those on answers, then those only in a brought-in codebook,
  // then those whose only answers are being recoded.
  // The codes that can be put in a category: where the codebook comes first,
  // also the ones no answer has yet, since the category system is made before
  // the coding (Mayring 2014; round 27).
  codesToGroup() { return this.method && startsFromCodebook(this.method) ? this.codeNames() : this.codes.names(); }

  codeNames() {
    const names = this.codes.names();
    const add = (more) => { for (const name of more) if (!names.some((n) => sameName(n, name))) names.push(name); };
    add(this.codeCards.listed());
    add(this.codesBeingRecoded());
    return names;
  }

  // The codes of the first coding, set aside while its answers are recoded.
  codesBeingRecoded() {
    const kept = [this.coders, this.finalCoders].flatMap(({ recode }) => Object.values(recode?.answers ?? {}));
    return [...new Set(kept.flatMap(({ whole, parts }) => [...whole, ...parts.map((part) => part.code)]))];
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
    this.history.add(this.words`Made the code “${typed}” in the ${codebookName(this.method)}`);
    this.reopenForNewCode(typed);
    return typed;
  }

  // Epic A4: a codebook table fills code cards. A card that already has a
  // different definition, example or rule keeps its own, and the report
  // says so. exampleOf(row) -> an answer id or null; the row has a quote
  // (example) or, from a temakart codebook file, an answer id (exampleId).
  bringInCodebook({ rows, sheetName, fileName, tree = null }, exampleOf) {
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
    // Backlog 5.3: a .qdc codebook brings its code tree instead, so its
    // parent codes become categories (as from a REFI-QDA project).
    const grouping = tree ? { tree, from: 'its parent codes' } : categoryColumnTree(rows);
    if (grouping?.tree.length) {
      const named = new Set(rows.map((row) => row.name.toLocaleLowerCase()));
      const grouped = this.categories.bringInTree(grouping.tree, (name) => (named.has(name.toLocaleLowerCase()) ? this.findCode(name) ?? null : null));
      if (grouped.made || grouped.placed) Object.assign(report, { categories: grouped.made, grouped: grouped.placed, groupedFrom: grouping.from });
    }
    const from = sheetName ? `“${fileName}” (sheet ${sheetName})` : `“${fileName}”`;
    const kept = report.kept.length ? `; kept your own ${report.kept.length === 1 ? report.kept[0] : `text in ${report.kept.length} places`}` : '';
    const grouped = report.grouped ? `; grouped ${report.grouped} ${report.grouped === 1 ? 'code' : 'codes'} into ${report.categories} ${report.categories === 1 ? 'category' : 'categories'} from ${report.groupedFrom}` : '';
    this.history.add(this.words`Imported a codebook with ${rows.length} ${this.codeNoun[rows.length === 1 ? 0 : 1]} from ${from}${grouped}${kept}`);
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
      this.history.add(this.words`Grouped ${report.placed} imported ${this.codeNoun[report.placed === 1 ? 0 : 1]} into ${report.made} ${report.made === 1 ? 'category' : 'categories'} from the parent codes in the REFI-QDA project`);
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
    const themesNow = () => JSON.stringify(this.quotes.at(place)?.themes);
    const before = [this.quotes.size, themesNow()];
    const quote = this.quotes.add(place);
    const theme = place.theme == null ? null : this.categories.byId(place.theme);
    if (this.quotes.size > before[0] || themesNow() !== before[1]) this.history.add(`Chose a quote for ${theme ? `“${theme.name}”` : 'the report'} from ${who} (${words} ${words === 1 ? 'word' : 'words'})`, { about: QUOTE, note: quote.note });
    return quote;
  }

  // Whether the background columns also show for students in groups of fewer
  // than five. together: from columnsTogether. The trail names the columns,
  // never a value.
  showSmallGroups(together) {
    this.report.shownTogether = { names: together.names, small: together.small };
    this.history.add(`De-identification: chose to show ${listedNames(together.names)} also for the ${together.small} ${together.small === 1 ? 'student' : 'students'} in groups of fewer than five`, DEID);
  }

  leaveOutSmallGroups() {
    this.report.shownTogether = null;
    this.report.smallGroups = {};
    this.history.add('De-identification: left out the background columns for students in groups of fewer than five', DEID);
  }

  // Every category and finding whose text holds the quote.
  holdersOfQuote(id) { return [...this.categories.categories, ...this.findings.all].filter((holder) => placedQuotes(holder).includes(id)); }

  // Other words of the same answer are quoted in this category's text. Another
  // text with the quote keeps its words, so a new quote stands here then.
  // who, words: as in chooseQuote. Returns the id of the quote now in the text.
  changeQuoteIn(category, id, place, { who, words }) {
    const isElsewhere = this.holdersOfQuote(id).some((holder) => holder.id !== category.id);
    const now = isElsewhere ? this.quotes.add({ ...this.quotes.byId(id), ...place, chosenInText: true, theme: this.categories.byId(category.id) ? category.id : null }).id : id;
    if (isElsewhere) replaceQuote(category, id, now);
    else this.quotes.change(id, place);
    this.history.add(`Changed which words are quoted from ${who} (${words} ${words === 1 ? 'word' : 'words'})`, { about: QUOTE });
    return now;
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
    const under = isQuestionColumn(code) ? `the question “${columnName(code)}”` : `the code “${code}”`;
    if (again) this.history.add(`Looked again at the summary for ${who} under ${under} after recoding: ${what.toLowerCase()}`, { about: 'matrix' });
    else this.history.add(`Framework matrix: ${what.toLowerCase()} for ${who} under ${under}`, { about: 'matrix' });
    return true;
  }

  // Story B1: a summary charted before a recode still stands.
  summaryStands(personId, code, who) {
    if (!this.matrix.restamp(personId, code)) return false;
    this.history.add(this.words`Looked again at the summary for ${who} under the code “${code}” after recoding: it stands`, { about: 'matrix' });
    return true;
  }

  // Epic D0: a word studied in summative content analysis. named: false
  // when the word may identify a student, so the trail does not name it.
  studyWord(word, { named = true } = {}) {
    const key = wordKey(word);
    if (!key || this.studiedWords.includes(key)) return false;
    this.studiedWords = [...this.studiedWords, key];
    this.history.add(`Added ${wordInTrail(key, named)} to the search terms (summative content analysis)`, CORPUS);
    return true;
  }

  unstudyWord(word, { named = true } = {}) {
    const key = wordKey(word);
    if (!this.studiedWords.includes(key)) return false;
    this.studiedWords = this.studiedWords.filter((w) => w !== key);
    this.history.add(`Removed ${wordInTrail(key, named)} from the search terms`, CORPUS);
    return true;
  }

  // Round 16 (deferred item): search terms from a partner's codebook or
  // coding file ([{ term, word }]). A word you study already keeps your own
  // name for it. Returns how many words were added.
  bringInSearchTerms(terms, fileName) {
    let added = 0;
    for (const { term, word } of terms.filter((t) => !t.formOf)) {
      const key = wordKey(word);
      if (!key || this.studiedWords.includes(key)) continue;
      this.studiedWords = [...this.studiedWords, key];
      if (term && term !== key) this.termNames = { ...this.termNames, [key]: term };
      added += 1;
    }
    // Backlog 6.7: words added to a term, under the word they belong to.
    for (const { word, formOf } of terms.filter((t) => t.formOf)) {
      const key = wordKey(formOf);
      const form = wordKey(word);
      if (!key || !form || !this.studiedWords.includes(key) || form === key || this.formsOf(key).includes(form)) continue;
      this.wordForms = { ...this.wordForms, [key]: [...this.formsOf(key), form] };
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

  // Takes a quote away from one category. It stays under the others it stands
  // under; one that stood under this category only leaves the report.
  // Returns whether it is still in the report.
  removeQuoteFrom(category, id, who) {
    const others = categoriesOfQuote(this, this.quotes.byId(id)).filter((c) => c !== category);
    if (!others.length) { this.removeQuote(id, who); return false; }
    this.quotes.keepUnder(id, others.map((c) => c.id));
    keepQuotes(category, (q) => q !== id);
    this.history.add(`Removed the quote from ${who} from “${category.name}”`, { about: QUOTE });
    return true;
  }

  removeQuote(id, who) {
    const quote = this.quotes.remove(id);
    if (quote) {
      for (const holder of [...this.categories.categories, ...this.findings.all]) keepQuotes(holder, (q) => q !== id);
      this.history.add(`Removed the quote from ${who} from the report`, { about: QUOTE });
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
    if (unplaceQuote(category, quoteId)) this.history.add(`Removed the quote from ${who} from the analysis of “${category.name}”`, { about: QUOTE });
  }

  // A quote chosen while writing belongs to the text: removed from the text,
  // it leaves the report, unless another text holds it. One chosen earlier
  // goes back to the quotes to choose from (12 and 13 of 13, 29 Dec 2026).
  removeQuoteFromText(category, quoteId, who) {
    const others = this.holdersOfQuote(quoteId).filter((holder) => holder.id !== category.id);
    const quote = this.quotes.byId(quoteId);
    if (quote?.chosenInText && !others.length) { this.removeQuote(quoteId, who); return; }
    this.unplaceQuoteFrom(category, quoteId, who);
    if (quote?.chosenInText && quote.themes) this.quotes.keepUnder(quoteId, quote.themes.filter((id) => id !== category.id));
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
    if (drawn) this.history.add(this.words`First sample: ${drawn.students.length} of ${drawn.of} students drawn at random (seed ${seed}), to develop the codes before coding the remaining answers; ${source}`, METHOD);
    return true;
  }

  // Design round A4 (Lane A, 9 Dec; Mayring 2014): where the revision of
  // the criterion, the level of abstraction and the categories stands
  // (core/revision.js).
  get selectionState() { return revisionState(this); }

  // The first sample while it is being worked on, or null.
  get activeSample() { return this.firstSample && !this.firstSample.done ? this.firstSample : null; }

  // Turns from the first sample to the remaining answers.
  codeRemainingAnswers() {
    if (!this.activeSample) return;
    this.firstSample = { ...this.firstSample, done: true, doneAt: Date.now() };
    this.comparedCodes = false;
    this.openedCodes = new Set(); // their new answers are to be read as well
    this.history.add(`Coding the remaining answers, after the first sample of ${this.firstSample.students.length} students`, METHOD);
    // Design round 58 (Mayring D7, emergent Q8): the first sample's answers
    // are coded again with the categories as they are now.
    if (rulesFor(this).recodeTrial) {
      const ids = [...this.readAnswers].filter((id) => this.codes.codesOf(id).length);
      if (this.changes.madeOther(CHANGE.TRIAL, 'the first sample', ids)) this.history.add(this.words`${ids.length} ${ids.length === 1 ? 'answer' : 'answers'} of the first sample are listed to code again with the revised categories`, METHOD);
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
    this.history.add(this.words`First sample: ${drawn.students.length} of ${drawn.of} students drawn at random (seed ${seed}), to develop the codes before coding the remaining answers; ${source}`, METHOD);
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
    if (scope === READ_AGAIN) this.readAgain[CODED] ??= startedReadingAgain();
    this.codingQuestion = null;
    this.history.add(`Reading ${label}`);
  }
}
