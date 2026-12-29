// De-identification decisions, word forms and the corpus tools' settings (epics B and C, design round 63).
// Methods of Project (core/project.js), kept in their own file to keep each
// file short; core/project.js mixes them into Project.prototype.
import { REASONS, LIST_VERSION, findWords, keyOf } from '../deidentify.js';
import { CORPUS, wordInTrail, toolNote, MAX_MIN_STUDENTS } from '../corpusTools.js';
import { COUNT_AS } from '../wordList.js';
import { LEXICON_NAME } from '../lemmas.js';
import { FIXES_VERSION } from '../lexiconFixes.js';
import { DEID } from './shared.js';

const whyColumn = ({ values, reasons, few }) => [`${values.length} ${values.length === 1 ? 'value' : 'values'}`, ...reasons.map((r) => REASONS[r]), few.length ? `${few.length} with fewer than five students` : ''].filter(Boolean).join('; ');

export class ProjectWords {
  // Epic B: a word the person decided does not identify anyone. The trail
  // gives the reason it was found, never the word itself.
  markNotIdentifying(row) {
    this.deid.notIdentifying = { ...this.deid.notIdentifying, [row.key]: true };
    this.history.add(`De-identification: marked a word as not identifying (${row.reasons.map((r) => REASONS[r]).join('; ')}; found ${row.uses} ${row.uses === 1 ? 'time' : 'times'})`, DEID);
  }

  unmarkNotIdentifying(key) {
    const { [key]: _gone, ...rest } = this.deid.notIdentifying;
    this.deid.notIdentifying = rest;
    this.history.add('De-identification: undid a “not identifying”', DEID);
  }

  // Epic B2: every use of a word shows as a numbered placeholder from now
  // on. The original file keeps the word, and so do the embeddings.
  replaceWord(row, texts) {
    this.deid.replace(row, texts);
    this.history.add(`De-identification: replaced a word with placeholders (${row.reasons.map((r) => REASONS[r]).join('; ')}; found ${row.uses} ${row.uses === 1 ? 'time' : 'times'}; word lists of ${LIST_VERSION})`,
      { ...DEID, flag: 'The embeddings are not recomputed: similar answers are still found from the original words, on this computer.' });
  }

  // Epic B2: words selected in a reading step become a detail of the
  // person's own, shown as a placeholder in every answer at once. Throws
  // for an empty selection.
  hideDetail(text, texts) {
    const clean = text.trim().replace(/\s+/gu, ' ');
    if (!clean) throw new Error('Select the words to replace first.');
    const key = keyOf(clean);
    if (!this.deid.own.some((w) => keyOf(w) === key)) this.deid.own = [...this.deid.own, clean];
    const row = findWords(texts, this.deid.own).find((r) => r.key === key);
    const { [key]: _kept, ...rest } = this.deid.notIdentifying;
    this.deid.notIdentifying = rest;
    this.replaceWord(row, texts);
    return row;
  }

  // The same name in small letters, which the rules leave alone since "per"
  // is also an ordinary word.
  replaceSmallLetters(key, texts, uses) {
    this.deid.replaceSmallLetters(key, texts);
    this.history.add(`De-identification: replaced a word also where it is written in small letters (found ${uses} ${uses === 1 ? 'time' : 'times'})`, DEID);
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
    this.history.add(named ? `Concordance: removed the form “${form}” from the search for “${key}”` : 'Concordance: removed a form of your own from a search', CORPUS);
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

  // A background column that stands beside the answers, decided on as a whole.
  // The trail names the column, as the methods section does, never a value.
  replaceColumn(column) {
    this.deid.columns.replace(column);
    this.history.add(`De-identification: replaced the values of “${column.name}” with placeholders (${whyColumn(column)})`, DEID);
  }

  markColumnNotIdentifying(column) {
    this.deid.columns.markNotIdentifying(column);
    this.history.add(`De-identification: marked the values of “${column.name}” as not identifying (${whyColumn(column)})`, DEID);
  }

  undoColumn(name) {
    this.deid.columns.undo(name);
    this.history.add(`De-identification: undid the decision on “${name}”`, DEID);
  }

  labelColumn(name, labels) {
    this.deid.columns.relabel(name, labels);
    this.history.add(`De-identification: wrote labels for the values of “${name}”`, DEID);
  }

  // Epic B2: the person decides each use of a word on its own.
  replaceWordByUse(row, texts) {
    this.deid.replaceByUse(row, texts);
    this.history.add(`De-identification: chose to decide a word use by use (${row.reasons.map((r) => REASONS[r]).join('; ')}; found ${row.uses} ${row.uses === 1 ? 'time' : 'times'})`, DEID);
  }

  decideUse(key, useId, choice, texts) {
    this.deid.decideUse(key, useId, choice, texts);
    this.history.add(choice === 'replace' ? 'De-identification: replaced one use of a word with its placeholder' : 'De-identification: kept one use of a word as written', DEID);
  }

  // A word the person typed goes off the list too: it was only there to be
  // replaced.
  unreplaceWord(key) {
    this.deid.unreplace(key);
    this.deid.own = this.deid.own.filter((word) => keyOf(word) !== key);
    this.history.add('De-identification: undid a placeholder; the word shows again', DEID);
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
}
