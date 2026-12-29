// Coding the answer in view: add, apply and remove codes, code parts, peek at and open a code, suggestions.
// Methods of CodingWorkspace (ui/coding/codingWorkspace.js), kept in their own
// file to keep each file short; codingWorkspace.js mixes them into its prototype.
import { QUOTE_REMINDER } from '../../../core/deidentify.js';
import { sameName } from '../../../core/names.js';
import { otherValues, variableOf } from '../../../core/variables.js';
import { WAYS } from '../../../core/readingWays.js';
import { cueMotion } from '../../motion.js';
import { quoteText, wordsIn } from '../../../core/quotes.js';
import { quotesFor } from '../../../core/report.js';
import { placeWords, snapToWords } from '../parts.js';
import { appliedPlaces } from '../appliedInList.js';
import { forgetTypedFor } from '../readCode/typedCode.js';

export class WorkspaceCoding {
  // ---- codes ----
  // draw: false when the next answer opens at once (Shift+Enter), so the
  // screen is drawn once, not twice (performance on slow phones).
  addCode(name, { draw = true } = {}) {
    const isNew = !this.project.findCode(name);
    const code = this.codeByHand(this.current, name);
    if (code === null) return { code: name.trim(), added: false };
    if (isNew) this.joinSplit(code);
    this.reusedCode = isNew ? null : { answerId: this.answers[this.current].id, code };
    cueMotion(`#answerCodes [data-peek="${CSS.escape(code)}"]`);
    // Design round 65: the cursor stays in the code field for the next
    // code. (Round 3 sent it to the answer so J, K and D worked at once;
    // then a second code starting with one of them moved to another
    // answer.) Esc leaves the field; Shift+Enter applies the code and moves on.
    forgetTypedFor(this, code);
    this.aboutThisAnswer(`Coded “${code}”`);
    if (draw) { this.focusNext('codeField'); this.changed(); } else this.savedAsChange();
    return { code, added: true };
  }

  // wordsBefore: what was typed for an answer when a similar code was chosen
  // instead in the list under the field (similarNames.js).
  keepWordsBefore(answerId, code) {
    const before = this.wordsBefore;
    this.wordsBefore = null;
    if (before?.answerId === answerId && sameName(before.code, code)) this.project.keepFirstWords(answerId, code, before.words, this.studentName(this.indexById.get(answerId)).toLowerCase());
  }

  // Codes answer i with a code the person typed, and writes it in the audit
  // trail. Returns the code's name, or null when the answer has it already.
  codeByHand(i, name) {
    const answerId = this.answers[i].id;
    const isNew = !this.project.findCode(name);
    const replaced = otherValues(this.project, answerId, this.project.findCode(name) ?? name.trim());
    const code = this.project.codeAnswer(answerId, name);
    if (code === null) return null;
    this.keepWordsBefore(answerId, code);
    if (isNew) this.project.history.add(this.project.words`Made the code “${code}”`);
    // Design round 48: one value per variable, and the audit trail says which one went.
    if (replaced.length) this.project.history.add(`Applied “${code}” in place of “${replaced.join('”, “')}” to ${this.studentName(i).toLowerCase()} (one value of “${variableOf(this.project, code).name}” per answer)`);
    return code;
  }

  // Codes answer i where it was picked on the map, with its words in full
  // beside the field (28 Dec 2026: from noticing a group on the map to one
  // coded answer took 6 to 9 presses by way of the list). It counts as read
  // and judged, like an answer opened in the list.
  codeOnMap(i, name) {
    const { id } = this.answers[i];
    const code = this.codeByHand(i, name);
    if (code === null) return null;
    this.project.readingWays.note(id, WAYS.OTHER);
    this.markRead(i);
    this.project.judgedAnswers.add(id);
    this.project.suggested.see(id);
    this.typedOnMap ??= new Set();
    this.typedOnMap.add(`${id}|${code}`);
    return code;
  }

  // Whether a code was typed for this answer on the map since the app was opened.
  codedOnMap(id, code) { return Boolean(this.typedOnMap?.has(`${id}|${code}`)); }

  // Shape check (6 Dec 2026): applies the code to a similar answer (index j),
  // from the similar answers beside the answer being read. The audit trail
  // says so, and focus stays on the button. redraw(focus): draws only the
  // list the button is in; without it the screen is drawn again.
  applyCode(j, code, focus, foundAs = 'a similar answer', redraw = null) {
    if (!code || this.codeFound(j, code, foundAs) === null) return;
    this.changedAt(focus, redraw);
    this.say(`Coded “${code}”.`);
  }

  // Takes a code off an answer it was applied to here and that has not been
  // opened since: the same press the other way (codesToApply.js).
  removeFound(j, code, focus, foundAs = 'a similar answer', redraw = null) {
    this.project.uncodeAnswer(this.answers[j].id, code);
    this.project.history.add(`Removed “${code}” from ${foundAs} (${this.studentName(j).toLowerCase()})`);
    this.changedAt(focus, redraw);
    this.say(`Removed “${code}”.`);
  }

  changedAt(focus, redraw) {
    if (redraw) { this.changedInPlace(); redraw(focus); return; }
    this.focusNext(focus);
    this.changed();
  }

  // Codes answer j, which the computer found, and writes it in the audit
  // trail; the caller draws the screen. Returns the code's name, or null.
  codeFound(j, name, foundAs) {
    const isNew = !this.project.findCode(name);
    const replaced = otherValues(this.project, this.answers[j].id, this.project.findCode(name) ?? name);
    const code = this.project.codeAnswer(this.answers[j].id, name, Date.now(), { suggested: true });
    if (code === null) return null;
    this.keepWordsBefore(this.answers[j].id, code);
    if (isNew) this.project.history.add(this.project.words`Made the code “${code}”`);
    this.project.history.add(`Applied “${code}”${replaced.length ? ` in place of “${replaced.join('”, “')}”` : ''} to ${foundAs} (${this.studentName(j).toLowerCase()})`);
    return code;
  }

  // Design round 30: takes a code off every answer it was applied to from
  // a suggestion, in one step that the audit trail records.
  removeSuggested(code) {
    const ids = this.project.suggested.answersFrom(code, this.project.codes.answersWith(code));
    const places = appliedPlaces(this, code, ids);
    for (const id of ids) this.project.uncodeAnswer(id, code);
    this.project.history.add(`Removed “${code}” from the ${ids.length === 1 ? 'answer' : `${ids.length} answers`} it was applied to ${places}`);
    this.bookPanel = null;
    this.focusNext('underTitle');
    this.changed();
    this.say(`Removed “${code}” from ${ids.length === 1 ? '1 answer' : `${ids.length} answers`}.`);
  }

  // Design round 48: a value pressed on the answer's row for its
  // variable. Pressing the value it has takes it off.
  pressValue(code, focus) {
    const answerId = this.answers[this.current].id;
    this.focusNext(focus);
    if (this.project.codes.wholeCodesOf(answerId).some((c) => c.toLocaleLowerCase() === code.toLocaleLowerCase())) {
      this.project.uncodeAnswer(answerId, code);
      this.aboutThisAnswer();
      this.changed();
      this.say(`Removed “${code}” from this answer.`);
      return;
    }
    const replaced = otherValues(this.project, answerId, code);
    this.addCode(code, { draw: false });
    this.focusNext(focus);
    this.changed();
    this.say(replaced.length ? `“${code}” in place of “${replaced.join('”, “')}”.` : `Coded “${code}”.`);
  }

  removeCode(code) {
    this.peekCode = null;
    this.project.uncodeAnswer(this.answers[this.current].id, code);
    const stillUsed = this.project.codes.names().some((n) => n.toLocaleLowerCase() === code.toLocaleLowerCase());
    if (!stillUsed) this.project.history.add(this.project.words`Removed the code “${code}”`);
    this.focusNext('quote');
    this.aboutThisAnswer(`Removed “${code}”`);
    this.changed();
    this.say(`Removed “${code}” from this answer.`);
  }

  // ---- coded segments (design round 6): part of the current answer ----
  // place: { answerId, from, to } in the answer's text (selectionBar.js).
  // inVivo: the name is the participant's own words (Code in vivo).
  // draw: false when the caller draws the screen itself after it.
  codePart(place, name, { inVivo = false, draw = true, focus = 'quote' } = {}) {
    const isNew = !this.project.findCode(name);
    const answer = this.answers[this.indexById.get(place.answerId)];
    const { from, to } = snapToWords(answer.text, place.from, place.to);
    const { code } = this.project.codeSegment(place.answerId, from, to, name);
    if (code === null) return { code: name.trim(), added: false };
    this.keepWordsBefore(place.answerId, code);
    this.reusedCode = isNew ? null : { answerId: place.answerId, code };
    if (isNew) this.joinSplit(code);
    if (isNew) this.project.history.add(inVivo ? this.project.words`Made the in vivo code “${code}”, from the words of answer ${place.answerId}` : this.project.words`Made the code “${code}”`);
    this.chosen = { answerId: place.answerId, from, to }; // the next code can be for the same words
    this.aboutThisAnswer(`Coded “${code}” in ${placeWords(answer, [this.chosen])}`);
    if (draw) { this.focusNext(focus); this.changed(); } else this.savedAsChange();
    return { code, added: true };
  }

  uncodePart(segmentId, code) {
    this.project.uncodeSegment(segmentId, code);
    if (!this.project.codes.find(code)) this.project.history.add(this.project.words`Removed the code “${code}”`);
    if (!this.project.codes.hasCode(this.answers[this.current].id, code)) this.peekCode = null;
    this.focusNext(this.peekCode ? 'peekOpen' : 'quote');
    this.aboutThisAnswer();
    this.changed();
    this.say(`Removed “${code}” from these words.`);
  }

  // A coded segment kept as a quote for the report, as Use as quote does
  // for selected words; pressed again, it is taken back.
  quotePart(segmentId) {
    const segment = this.project.codes.segmentById(segmentId);
    if (!segment) return;
    const kept = this.project.quotes.ofAnswer(segment.answerId).find((q) => q.from === segment.from && q.to === segment.to);
    if (kept) this.takeBackQuote(kept, `quote-${segmentId}`);
    else this.keepQuote(segment.answerId, segment, `quote-${segmentId}`);
  }

  // The words the code stands on: its coded segment, or the whole answer.
  quotePlace(answerId, code) {
    return this.project.codes.segmentWith(answerId, code) ?? { from: 0, to: this.answers[this.indexById.get(answerId)].text.length };
  }

  quoteOf(answerId, code, theme) {
    const { from, to } = this.quotePlace(answerId, code);
    return quotesFor(this.project, theme).find((q) => q.answerId === answerId && q.from === from && q.to === to);
  }

  // Plan 10: the words a code stands on, kept as a quote from beside the
  // theme's definition; pressed again, it is taken back.
  quoteAnswer(answerId, code, theme, focus) {
    const quote = this.quoteOf(answerId, code, theme);
    if (quote) this.takeBackQuote(quote, focus, theme);
    else this.keepQuote(answerId, this.quotePlace(answerId, code), focus, theme.id);
  }

  takeBackQuote(quote, focus, theme = null) {
    const who = this.quoteWho(quote.answerId);
    const staysElsewhere = theme ? this.project.removeQuoteFrom(theme, quote.id, who) : false;
    if (!theme) this.project.removeQuote(quote.id, who);
    this.focusNext(focus);
    this.changed();
    this.say(staysElsewhere ? `Removed the quote from “${theme.name}”.` : 'Removed the quote from the report.');
  }

  keepQuote(answerId, { from, to }, focus, theme = null) {
    const answer = this.answers[this.indexById.get(answerId)];
    const place = { answerId, personId: answer.personId, from, to, theme };
    this.project.chooseQuote(place, { who: this.quoteWho(answerId), words: wordsIn(quoteText(this.project.deid, place, answer.text)) });
    this.focusNext(focus);
    this.changed();
    this.say(`Kept as a quote for the report (${this.project.quotes.size} so far). ${QUOTE_REMINDER}`);
  }

  // Returns whether the text changed (and the screen was drawn again).
  // ---- code cards (epic A1): a small card at the code, the full card in
  // the Codebook tab ----
  // Pressing a code on the answer opens or closes its small card.
  peek(code) {
    this.peekCode = this.peekCode === code ? null : code;
    this.focusNext(this.peekCode ? 'peekOpen' : `chip-${code}`);
    this.render();
  }

  closePeek() {
    const code = this.peekCode;
    this.peekCode = null;
    this.focusNext(`chip-${code}`);
    this.render();
  }

  // panel: a panel of the entry to open with it.
  openCard(code, panel = null) {
    this.peekCode = null;
    this.bookCode = this.project.findCode(code) ?? code;
    this.bookPanel = panel;
    this.codeOrder = null;
    this.readingWithout = false;
    this.showTab('codebook', 'cardCodeField');
    globalThis.scrollTo?.(0, 0); // the coding screen may have been scrolled down
  }

  // Design round 30: "Find answers close to this code" opens the Suggestions
  // tab for that code, where the search from its definition runs (one door).
  // In Pattern confirmation it shows the search, not the random sample.
  // Six-week plan, week 2: on the coding screen it centres the similar
  // answers on the code instead, beside the answer being read, so the
  // person's own answer stays in view (19-user walk, option A).
  openSuggestions(code) {
    if (this.closeSearchInPlace()) { this.centreSimilarOn(code); return; }
    this.peekCode = null;
    this.challengeCode = this.project.findCode(code) ?? code;
    const from = { tab: this.tab, step: this.routeNav.current };
    this.openStepWithTab('challenge');
    // Round 21: where the list opened on the same step, its way back goes
    // where the press was made.
    this.closeFrom = from.step === this.routeNav.current ? from.tab : null;
    const tool = this.routeNav.step?.tool;
    this.flagChoice = { tab: this.tab, tool, kind: 'suggestions' };
    this.closeFor = { tab: this.tab, tool };
    this.focusNext('flag-suggestions');
    this.render();
  }

  // True where "Find answers close to this code" centres the similar
  // answers: wherever the coding screen is open (Coding, Indexing,
  // Preliminary coding ...), but not on the reliability sample, coded blind.
  closeSearchInPlace() {
    return this.tab === 'code' && !this.sampleBlind;
  }
}
