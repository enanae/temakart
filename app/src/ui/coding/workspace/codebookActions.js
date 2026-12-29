// The codebook: choose a code, find answers close to it, cards, bringing in and sharing a codebook, and renaming, merging and splitting codes.
// Methods of CodingWorkspace (ui/coding/codingWorkspace.js), kept in their own
// file to keep each file short; codingWorkspace.js mixes them into its prototype.
import { searchVector, closestAnswers, searchedWith, similarFirst } from '../../../core/closeToCode.js';
import { setSample } from '../../../core/coders.js';
import { receiveFinalSample } from '../../../core/finalTest.js';
import { readSheets } from '../../../file/workbook.js';
import { readCodebook, readSearchTerms, findExampleAnswer, codebookFileSheets, codeMemos } from '../../../core/codebookFile.js';
import { readQdc } from '../../../core/refiQda.js';
import { writeSheets } from '../../../file/workbook.js';
import { answerFingerprints } from '../../../core/fingerprint.js';
import { methodById, kindOf, exampleName } from '../../../core/methods.js';
import { saveFile, datedName } from '../../saveFile.js';
import { deidSheet, readDeidSheet, applySharedDeid } from '../../../core/sharedDeid.js';
import { projectTexts } from '../../../core/deidentify.js';
import { inOwnWords } from '../../../core/partnerFile.js';
import { sheetsForPartner } from '../../shownText.js';
import { cueMotion } from '../../motion.js';
import { sameName } from '../../../core/names.js';
import { codeCounts } from '../codeCount.js';
import { afterMove, codesToCompare } from '../answersUnderCode.js';

const CLOSE_PAGE = 10; // answers close to a code shown at a time

export class WorkspaceCodebook {
  // A method with a Codebook step keeps a codebook; grounded theory,
  // reflexive thematic analysis and others keep codes with what they mean,
  // without coding rules or a codebook file (semantic search in every
  // method, 6 Dec 2026).
  keepsCodebook() {
    return !this.project.method || this.routeNav.steps.some((s) => s.tool === 'codeCards');
  }

  // The code shown in the Codebook tab: the one chosen, else the first.
  shownCode() {
    const names = this.project.codeNames();
    const chosen = this.bookCode && this.project.findCode(this.bookCode);
    return chosen ?? codeCounts(this, names)[0]?.code ?? null; // the one the list begins with
  }

  chooseBookCode(code, focus = `book-${code}`) {
    this.bookCode = code;
    this.bookPanel = null;
    this.focusNext(focus);
    this.render();
  }

  // Design round 14: the answers closest in meaning to a code, from its
  // definition and the answers that have it. The definition is read by the
  // embedding model in this browser. A search runs when the person asks
  // for it; answers given the code from the list leave the list, and the
  // search itself stays until it is asked for again.
  async findCloseToCode(code) {
    const definition = this.project.codeCards.of(code).definition.trim();
    const coded = this.project.codes.answersWith(code).map((id) => this.indexById.get(id)).filter((i) => i !== undefined);
    const key = JSON.stringify([code, definition, coded]);
    if (this.closeSearch?.key === key && this.closeSearch.state === 'ready') return;
    const search = { key, code, definition, state: 'reading', shown: CLOSE_PAGE, coded: coded.length };
    this.closeSearch = search;
    if (!this.hasMeaning) { search.state = 'waiting'; return; }
    if (!definition && !coded.length) { search.state = 'empty'; return; }
    try {
      // A definition is read once; adding answers to the code searches again without reading it again.
      this.definitionVectors ??= new Map();
      if (definition && !this.definitionVectors.has(definition)) this.definitionVectors.set(definition, await this.readOne(definition, () => this.say('Starting the embedding model for the definition.')));
      const said = definition ? this.definitionVectors.get(definition) : null;
      search.hits = closestAnswers(this.vectors, searchVector(said, coded.map((i) => this.vectors[i])), new Set(coded));
      search.state = 'ready';
      if (this.closeSearch !== search) return;
      // One audit-trail line per code and definition, not one per decision.
      this.searchesNoted ??= new Set();
      if (!this.searchesNoted.has(`${code}\n${definition}`)) {
        this.searchesNoted.add(`${code}\n${definition}`);
        this.project.history.add(this.project.words`Searched for answers close to the code “${code}”, from ${searchedWith(Boolean(definition), coded.length)}`);
        this.save();
      }
    } catch (error) {
      search.state = 'failed';
      search.error = error?.message ?? String(error);
    }
    // Later, not inside the render that asked for the search.
    if (this.closeSearch === search && (['challenge', 'outliers'].includes(this.tab) || this.similarCode)) queueMicrotask(() => this.render());
  }

  showBookPanel(panel, focusKey) {
    this.bookPanel = this.bookPanel === panel ? null : panel;
    this.focusNext(this.bookPanel ? focusKey : `panel-${panel}`);
    this.render();
  }

  // Typed text is kept at once; the audit trail gets one entry when the
  // person leaves the field.
  draftCard(code, field, value) {
    this.project.draftCard(code, field, value);
    this.save();
  }

  noteCard(code, field) {
    this.project.noteCard(code, field);
    this.save();
  }

  chooseExample(code, answerId, focusKey = 'panel-example') {
    this.project.writeCard(code, 'example', answerId);
    this.bookPanel = null;
    this.focusNext(focusKey);
    this.changed();
    this.say(`The ${exampleName(this.project.method)} for “${code}” is now ${this.studentName(this.indexById.get(answerId)).toLowerCase()}'s answer.`);
  }

  // Epic F: the fingerprint of the interview file, made once.
  fingerprints() {
    this.fingerprintsMade ??= answerFingerprints(this.answers);
    return this.fingerprintsMade;
  }

  // An example named by answer id counts only when this file has it.
  exampleOf(row) {
    if (row.exampleId) return this.indexById.has(row.exampleId) ? row.exampleId : null;
    return findExampleAnswer(row.example, this.answers);
  }

  // A4: a codebook file fills the code cards. F1: a temakart codebook
  // file also says whether it was made with this interview file and for
  // which method.
  async bringInCodebook(fileName, buffer) {
    try {
      if (/\.qdc$/i.test(fileName)) {
        const { rows, tree } = readQdc(new TextDecoder('utf-8').decode(buffer));
        this.bookReport = { ...this.project.bringInCodebook({ rows, tree, fileName }, () => null), fileName };
        this.bookCode = null;
        this.focusNext('reportClose');
        this.changed();
        return;
      }
      const { secret } = await this.fingerprints();
      const sheets = await inOwnWords(this.project, readSheets(buffer), secret);
      // Round 16: search terms come with the codebook (summative content
      // analysis), also in a file that holds no codes yet.
      const terms = readSearchTerms(sheets);
      let book;
      try { book = readCodebook(sheets); } catch (error) { if (!terms.length) throw error; book = null; }
      const report = book ? this.project.bringInCodebook({ ...book, fileName }, (row) => this.exampleOf(row)) : { codes: 0, added: 0, kept: [] };
      this.bookReport = { ...report, fileName, terms: this.project.bringInSearchTerms(terms, fileName) };
      const shared = readDeidSheet(sheets);
      if (shared) this.bookReport.deid = await this.bringInDeid(shared, fileName);
      if (book?.about) {
        const { file } = await this.fingerprints();
        this.bookReport.otherFile = Boolean(book.about.fingerprint) && book.about.fingerprint !== file;
        const [id, kind] = book.about.method.split('/');
        const method = methodById(id);
        const mine = this.project.method;
        if (method && (!mine || mine.id !== id || mine.kind !== kind)) this.bookReport.otherMethod = method.kinds.length > 1 ? `${method.name}, ${kindOf(method, kind).name}` : method.name;
        // Design round 43: the partner's reliability sample comes with the
        // codebook, so both code the same answers.
        // Design round 56: answers of earlier rounds' samples are left out
        // of the next, on both computers.
        if (book.about.sampleEarlier?.length && !this.bookReport.otherFile) this.leaveOutEarlier(book.about.sampleEarlier);
        if (book.about.sampleSize && !this.project.coders.sample && !this.bookReport.otherFile) this.bookReport.sample = setSample(this.project, this.reliabilityPool(book.about.sampleSkip), book.about.sampleSize, { skip: this.reliabilitySkip(book.about.sampleSkip) }).ids.length;
        // Plan 7: the final test's sample, unless it was drawn here.
        if (!this.bookReport.otherFile && !this.project.finalCoders.sample) this.bookReport.finalSample = receiveFinalSample(this.project, book.about.finalSample.filter((answer) => this.indexById.has(answer)));
      }
      this.bookCode = null;
    } catch (error) {
      this.bookReport = { error: error.message };
    }
    this.focusNext('reportClose');
    this.changed();
  }

  // Backlog 6.7: a term list from an earlier study or cohort, read from
  // the Search terms sheet of a codebook file (the file Draft and exports
  // saves), in Choose search terms.
  importSearchTerms(fileName, buffer, focus) {
    let added = 0;
    let terms = [];
    try {
      terms = readSearchTerms(readSheets(buffer));
      added = this.project.bringInSearchTerms(terms, fileName);
    } catch (error) {
      this.say(`Could not read “${fileName}”: ${error.message}`);
      return;
    }
    this.focusNext(focus);
    this.changed();
    this.say(!terms.length ? `“${fileName}” has no Search terms sheet.` : added ? `Imported ${added} ${added === 1 ? 'word' : 'words'} of search terms from “${fileName}”.` : `Every search term in “${fileName}” is here already.`);
  }

  // B2 decisions from a codebook file, matched by fingerprint.
  async bringInDeid(shared, fileName) {
    const { secret } = await this.fingerprints();
    const result = await applySharedDeid(this.project.deid, shared, projectTexts(this.project, this.corpus.units), secret);
    if (result.applied || result.kept) this.project.history.add(`De-identification: imported ${result.applied} ${result.applied === 1 ? 'decision' : 'decisions'} from “${fileName}”${result.kept ? `; kept your own for ${result.kept}` : ''}`, { about: 'deidentify' });
    return result;
  }

  // F1: what the codebook file would hold, for the Share panel.
  shareSummary() {
    const { plain, quoting } = codeMemos(this.project, this.answers);
    const { deid } = this.project;
    const own = new Set(deid.own.map((w) => w.trim().toLocaleLowerCase('nb')));
    const ownDecided = [...Object.keys(deid.replaced), ...Object.keys(deid.notIdentifying)].filter((key) => own.has(key)).length;
    return { codes: this.project.codeNames().length, memos: plain.length + (this.shareQuoting ? quoting.length : 0), quoting: quoting.length, ownDecided };
  }

  async shareCodebook() {
    const { file, secret } = await this.fingerprints();
    const withQuoting = Boolean(this.shareQuoting);
    const deid = await deidSheet(this.project.deid, secret);
    const sheets = await sheetsForPartner(this, () => codebookFileSheets(this.project, { fingerprint: file, answers: this.answers, withQuoting, deid }), secret);
    const name = datedName('codebook');
    saveFile(name, writeSheets(sheets));
    const { codes, memos } = this.shareSummary();
    this.project.history.add(this.project.words`Exported a codebook file for a second coder: ${codes} ${this.project.codeNoun[codes === 1 ? 0 : 1]}, ${memos} ${memos === 1 ? 'memo' : 'memos'} on codes${withQuoting ? ', including memos that quote an answer' : ''}`);
    this.bookPanel = null;
    this.bookReport = { saved: name };
    this.focusNext('reportClose');
    this.changed();
    this.say(`Saved ${name} to your downloads.`);
  }

  // ---- epic F: two coders ----



  // Returns an error message for the person, or null when renamed.
  renameCodeTo(code, name) {
    try {
      const renamed = this.project.renameCode(code, name);
      const stillOpen = sameName(this.bookCode ?? this.shownCode() ?? '', code);
      this.renameInView(code, renamed);
      if (stillOpen) this.focusNext('cardCodeField');
      this.changed();
      this.say(`Renamed to “${renamed}”.`);
      return null;
    } catch (error) {
      return error.message;
    }
  }

  renameInView(code, name) {
    const same = (a) => a && a.toLocaleLowerCase() === code.toLocaleLowerCase();
    if (same(this.bookCode)) this.bookCode = name;
    if (same(this.challengeCode)) this.challengeCode = name;
    if (same(this.chosenCode)) this.chosenCode = name;
    if (same(this.codeRead)) this.codeRead = name;
    this.codeOrder = this.codeOrder?.map((c) => (same(c) ? name : c));
    this.picked = this.picked.map((c) => (same(c) ? name : c));
  }

  // onBoard: merged on the grouping board; the cursor lands on the kept code.
  // inList: merged from Possible duplicates in Your codes (coding screen).
  // Lane D (rounds 63 and 65): the kept code is marked where it is in the
  // list, and the cursor stays in the list on it, not on Next answer.
  mergeCode(from, into, { inList = false, onBoard = false } = {}) {
    const result = this.project.mergeCodes(from, into);
    this.renameInView(from, result.into);
    this.bookCode = result.into;
    this.bookPanel = null;
    if (onBoard) { // the merged code shows its answers, and is not pressed for the next one
      this.picked = this.picked.filter((code) => !sameName(code, result.into));
      this.codeRead = result.into;
    }
    if (inList) {
      cueMotion(`.codeRows [data-code-row="${CSS.escape(result.into)}"]`);
      this.focusNext(`codeRow-${result.into}`);
    } else { // the list stays where the person was reading it
      this.keepListPlace = !onBoard;
      this.focusNext(onBoard ? 'openTheCode' : 'underTitle');
    }
    this.changed();
    const lost = result.lost.length ? ` “${result.into}” kept its own ${result.lost.map((f) => (f === 'rule' ? 'coding rule' : f)).join(' and ')}.` : '';
    this.say(`Merged “${from}” into “${result.into}”.${lost}`);
  }

  // The first code with answers to compare, opened from the coding step once
  // its answers are coded (answersUnderCode.js).
  compareByCode() {
    this.codeOrder = null; // most used first, as of now
    this.bookCode = codeCounts(this, codesToCompare(this))[0].code;
    this.bookPanel = null;
    this.showTab('codebook', 'underTitle');
  }

  // A code opened from the grouping step, to be mended, with the way back
  // (28 Dec 2026: the doubt comes up there, and the way to the code's
  // entry was 4 to 11 presses).
  openCodeFromGrouping(code) {
    const from = this.routeNav.current;
    this.openCard(code);
    this.openedFromGrouping = { step: from };
    this.focusNext('underTitle');
    this.render();
  }

  backToGrouping() {
    const { step } = this.openedFromGrouping;
    this.codeRead = this.shownCode();
    this.routeNav.open(step, this);
    this.focusNext('openTheCode');
    this.render();
  }

  // The code chosen to be merged with the open one; kept while the answers
  // of the two are read.
  mergeChosen(code) {
    const { of, other } = this.mergeChoice ?? {};
    return of && sameName(of, code) ? this.project.findCode(other) : null;
  }

  chooseMerge(code, other) {
    this.mergeChoice = other ? { of: code, other } : null;
    this.focusNext('mergeWith');
    this.render();
  }

  // No decision about the two: back to the code that was open.
  cancelMerge() {
    this.mergeChoice = null;
    this.bookPanel = null;
    this.focusNext('panel-merge');
    this.render();
  }

  keepBothFromEntry(code, other) {
    this.project.keepBothCodes(code, other);
    this.cancelMerge();
    this.changed();
    this.say(this.project.words`Kept both “${code}” and “${other}”.`);
  }

  indexesWith(code) {
    return this.answersWithCode(code).map((id) => this.indexById.get(id)).filter((i) => i !== undefined);
  }

  // The embeddings of the answers under a code, by the answers' indexes.
  vectorsUnder(code) {
    const vectors = [];
    for (const i of this.indexesWith(code)) vectors[i] = this.vectorOf(i);
    return vectors;
  }

  // Whether every answer under a code has its embedding; in a first sample
  // that is long before the whole file has.
  similarOrderReady(code) { return this.indexesWith(code).every((i) => this.vectorOf(i) !== undefined); }

  // The answers under a code, those most similar to some of them first. The
  // order stays until it is asked for again, so nothing moves by itself.
  similarOrder(code, exampleIds) {
    const examples = exampleIds.map((id) => this.indexById.get(id));
    return similarFirst(this.vectorsUnder(code), this.indexesWith(code), examples).map((i) => this.answers[i].id);
  }

  // Takes a code off the answers ticked under it.
  removeFromAnswers(code, answerIds) {
    for (const id of answerIds) this.project.uncodeAnswer(id, code);
    const count = answerIds.length === 1 ? '1 answer' : `${answerIds.length} answers`;
    this.project.history.add(this.project.words`Removed the code “${code}” from ${count}, reading its answers together`);
    this.focusNext('underTitle');
    this.changed();
    this.say(`Removed “${code}” from ${count}.`);
  }

  // Moves the answers ticked under a code to a new code or another one, or
  // adds that code beside it (keep). The list keeps its order, and the code
  // stays at hand for the next answers that belong there.
  // Returns an error message for the person, or null when moved.
  moveAnswers(code, answerIds, name, { keep = false } = {}) {
    try {
      const to = this.project.splitCode(code, answerIds, name, { keep });
      if (this.answerTicks) this.answerTicks = afterMove(this.answerTicks, answerIds, { name: to, keep });
      this.focusNext('underTitle');
      this.changed();
      const count = answerIds.length === 1 ? '1 answer' : `${answerIds.length} answers`;
      this.say(keep ? `Applied “${to}” to ${count}.` : `Moved ${count} to “${to}”.`);
      return null;
    } catch (error) {
      return error.message;
    }
  }
}
