// The panel beside the text: what there is to write from (design round 53).
// The quotes chosen earlier for the theme, its coded answers, and the memos:
// first those on the theme and its codes, then the others (Charmaz 2014:
// memos become the draft). A pressed sentence goes into the text where the
// person was writing; what is in the text already wears the theme's colour.
import { $, $$, esc } from '../dom.js';
import { plural } from '../plural.js';
import { hlStyle } from '../highlight.js';
import { memoWhen } from '../memoBlock.js';
import { quoteSourceHtml, sourceLine } from '../quoteSource.js';
import { checkWordsHtml, coveredIn, piecesHtml } from '../shownText.js';
import { placesAccounts } from '../../core/accounts.js';
import { analysisOf, placedQuotes } from '../../core/analysis.js';
import { inNumberOrder } from '../../core/answers.js';
import { QUOTE_REMINDER } from '../../core/deidentify.js';
import { subjectsOf, byLine } from '../../core/memos.js';
import { groupWords } from '../../core/methods.js';
import { sameName } from '../../core/names.js';
import { holds, placeOf, stretchesOf, withSentence } from '../../core/quotedParts.js';
import { quotedWords } from '../../core/quotes.js';
import { categoriesOfQuote, quotesFor } from '../../core/report.js';
import { condensing, focusOf, subjectOf } from './subjects.js';
import { openQuoteInText, quotePiecesOf } from './quoteInText.js';
import { sentencesHtml, wireSentences } from './sentences.js';

// Plan 2 B1 (9 Dec, walk + Mayring expert): three answers in view are enough
// to choose from while writing; Show all opens the rest in place.
const SHOWN = 3;

const wholeAnswer = (answer) => ({ answerId: answer.id, from: 0, to: answer.text.length });

// Whole answers and coded segments that carry one of these codes, in the
// order lists of answers have.
function codedPieces(ws, codes, known) {
  const inIt = (list) => list.some((code) => codes.some((c) => sameName(c, code)));
  const { codes: book } = ws.project;
  return inNumberOrder(book.byAnswer.keys(), known).flatMap((answerId) => {
    const answer = known.byId.get(answerId);
    if (!answer) return [];
    return [
      ...(inIt(book.wholeCodesOf(answerId)) ? [wholeAnswer(answer)] : []),
      ...book.segmentsOf(answerId).filter((s) => inIt(s.codes)).map(({ from, to }) => ({ answerId, from, to })),
    ];
  });
}

const codesOf = (ws, category) => findingCodes(ws, category) ?? ws.project.categories.allCodes(category);

function piecesOf(ws, category, known) {
  if (placesAccounts(ws.project.method)) return accountPiecesOf(ws, category, known.byId);
  const marked = surprising(ws, category);
  if (marked) return [...marked].map((id) => known.byId.get(id)).filter(Boolean).map(wholeAnswer);
  return codedPieces(ws, codesOf(ws, category), known);
}

// Where whole accounts are placed and nothing is coded (Åkerlind), the
// answers of the students placed in the category.
function accountPiecesOf(ws, category, byId) {
  const placed = ws.project.placedIn(category);
  return [...byId.values()].filter((a) => placed.has(String(a.personId))).map(wholeAnswer);
}

// A finding's evidence: the core category's codes for the storyline; the
// answers marked surprising for a theory; otherwise its memos only.
function findingCodes(ws, holder) {
  const subject = subjectOf(ws, holder.id);
  if (!subject) return null;
  const core = ws.project.relations.core;
  if (subject.id === 'storyline' && core?.kind === 'category') {
    const category = ws.project.categories.byId(core.ref);
    return category ? ws.project.categories.allCodes(category) : [];
  }
  if (subject.id === 'storyline' && core?.kind === 'code') return [core.ref];
  // Plan 4, week 3 (teachers): with no core category, Charmaz integrates
  // every category, so the answers of all of them are the evidence.
  if (subject.id === 'storyline' && !core && ws.project.method?.kind === 'constructivist') return ws.project.categories.categories.flatMap((c) => ws.project.categories.allCodes(c));
  // Check walk: a latent theme's evidence is the answers of the categories
  // it runs through (Graneheim and Lundman 2004), not none.
  if (subject.id.startsWith('theme:')) {
    const theme = ws.project.findings.themes.find((t) => t.id === subject.id);
    return (theme?.categories ?? []).map((id) => ws.project.categories.byId(id)).filter(Boolean).flatMap((c) => ws.project.categories.allCodes(c));
  }
  return [];
}
function surprising(ws, holder) {
  const theoryId = subjectOf(ws, holder.id)?.theoryId;
  if (!theoryId) return null;
  return new Set(ws.project.theories.surprisesFor(theoryId));
}

// Memos on the theme, on a theme under it, or on one of its codes,
// newest first; for a finding, every memo, newest first.
function memosOf(ws, category) {
  const { project } = ws;
  if (subjectOf(ws, category.id)) return project.memos.newestFirst();
  const codes = project.categories.allCodes(category);
  const ids = new Set();
  const walk = (c) => { ids.add(c.id); project.categories.childrenOf(c).forEach(walk); };
  walk(category);
  return project.memos.newestFirst().filter((m) => subjectsOf(m).some((a) => (a.kind === 'category' && ids.has(a.ref)) || (a.kind === 'code' && codes.some((c) => sameName(c, a.ref)))));
}

function aboutLine(ws, memo) {
  return subjectsOf(memo).map(({ kind, ref }) => (kind === 'code' ? ws.project.words`the code “${esc(ref)}”` : kind === 'category' ? `“${esc(ws.project.categories.byId(ref)?.name ?? '')}”` : '')).filter(Boolean).join(' and ') || 'the project';
}

// Why the coded answers list is empty, said truly for each kind of item.
function emptyAnswers(ws, holder) {
  const subject = subjectOf(ws, holder.id);
  if (subject?.id.startsWith('theme:') && !findingCodes(ws, holder).length) return 'Tick the categories this theme runs through in “Categories (manifest) and themes (latent)”, view Themes (latent); their coded answers then show here.';
  if (subject?.id === 'storyline' && !ws.project.relations.core && ws.project.method?.kind !== 'constructivist') return 'No core category chosen yet, so no coded answers show here; the memos do.';
  if (subject && !subject.id.startsWith('theme:') && subject.id !== 'storyline') return 'Written from the memos, without coded answers.';
  if (placesAccounts(ws.project.method)) return 'No answers to quote: no account is placed here yet.';
  return ws.project.words('No answers to quote yet. Coded answers are shown here once the codes for this text have been applied.');
}

// ---- the coded answers ----

const placedHere = (ws, category, answerId) => placedQuotes(category).map((id) => ws.project.quotes.byId(id)).filter((quote) => quote?.answerId === answerId);

const whoSaid = (ws, answer) => sourceLine(esc(ws.quoteWho?.(answer.id) ?? 'the answer'), ws.corpus.questionLabel(answer.question));

function answerHtml(ws, category, piece, known) {
  const answer = known.byId.get(piece.answerId);
  const who = quoteSourceHtml(whoSaid(ws, answer), `data-open-answer="${esc(answer.id)}"`);
  const covered = checkWordsHtml(ws, coveredIn(quotePiecesOf(ws, answer, piece)), `side-${esc(answer.id)}-${piece.from}`);
  if (condensing(ws)) return `<li class="reportQuote"><blockquote>“${piecesHtml(quotePiecesOf(ws, answer, piece)).trim()}”</blockquote>${covered}${who}</li>`;
  const held = placedHere(ws, category, answer.id).flatMap(stretchesOf);
  const label = `Answer of student ${known.numbers.get(answer.personId)}: press a sentence to quote it`;
  return `<li class="reportQuote" style="${hlStyle(category.colour)}">${sentencesHtml(ws, answer, { within: piece, held, label, key: `side-${answer.id}` })}${covered}${who}</li>`;
}

// One code's answers, where the theme has several codes: a quote is looked
// for by the code it stands for (the CAQDAS teacher of the walk).
function codeChoiceHtml(ws, category, codes, chosen) {
  if (codes.length < 2 || placesAccounts(ws.project.method) || surprising(ws, category)) return '';
  const { project } = ws;
  const options = codes.map((code) => `<option value="${esc(code)}"${code === chosen ? ' selected' : ''}>${esc(project.deid.shown(code, null))}</option>`).join('');
  return `<select class="field evidenceCode" data-evidence-code data-focus="evidenceCode" aria-label="${project.words('Answers with the code')}" data-own><option value="">${project.words`All ${codes.length} codes`}</option>${options}</select>`;
}

function answersHtml(ws, category, pieces, known) {
  const codes = codesOf(ws, category);
  const code = codes.includes(ws.evidenceCode) ? ws.evidenceCode : null;
  const found = code ? codedPieces(ws, [code], known) : pieces;
  if (!pieces.length) return `<p class="small">${emptyAnswers(ws, category)}</p>`;
  const all = ws.reportSideAll === category.id;
  const note = condensing(ws) ? '' : `<p class="small quoteReminder">Press a sentence to quote it, or select words in it. ${QUOTE_REMINDER}</p>`;
  const more = found.length > SHOWN ? `<button class="btn small show" data-side-all data-focus="sideAll" aria-expanded="${all}">${all ? 'Show fewer' : `Show all ${found.length}`}</button>` : '';
  return `${codeChoiceHtml(ws, category, codes, code)}${note}<ul class="reportQuotes sideList">${(all ? found : found.slice(0, SHOWN)).map((p) => answerHtml(ws, category, p, known)).join('')}</ul>${more}`;
}

// Quotes chosen for the theme while coding or defining, not in its text yet.
function chosenHtml(ws, category, known) {
  if (condensing(ws) || subjectOf(ws, category.id)) return '';
  const placed = placedQuotes(category);
  const chosen = quotesFor(ws.project, category).filter((q) => !placed.includes(q.id) && !q.chosenInText && known.byId.has(q.answerId));
  if (!chosen.length) return '';
  const several = (quote) => categoriesOfQuote(ws.project, quote).length > 1;
  const items = chosen.map((quote) => {
    const answer = known.byId.get(quote.answerId);
    const pieces = quotePiecesOf(ws, answer, quote);
    return `<li class="reportQuote"><button class="quotePick" data-place="${quote.id}" data-focus="place-${category.id}-${quote.id}"><span data-own>“${piecesHtml(pieces).trim()}”</span> <span class="small quoteBy">(Student ${known.numbers.get(answer.personId)})</span><span class="srOnly">, place in the text</span></button>${checkWordsHtml(ws, coveredIn(pieces), `chosen-${quote.id}`)}
      ${quote.note ? `<p class="small why">Why this quote: ${esc(ws.project.deid.shown(quote.note, null))}</p>` : ''}
      <div class="nav"><button class="btn small away" data-out="${quote.id}" data-from="${category.id}" data-focus="out-${category.id}-${quote.id}">${several(quote) ? `Remove from this ${groupWords(ws.project.method).one}` : 'Remove from the report'}</button></div></li>`;
  }).join('');
  return `<section class="chosenQuotes" style="${hlStyle(category.colour)}"><h3 class="small">${plural(chosen.length, 'quote')} not in your analysis text</h3>
    <p class="small">Press a quote to place it in the text.</p><ul class="reportQuotes">${items}</ul></section>`;
}

// ---- the memos ----

const isInText = (memo, text) => text.includes(memo.text.trim());
const wordsOf = (category) => analysisOf(category).map((block) => block.text ?? '').join('\n');

// Which memos have their words in the text, as one value to compare.
export const memosInText = (ws, category) => ws.project.memos.memos.filter((memo) => isInText(memo, wordsOf(category))).map(({ id }) => id).join(' ');

function memoHtml(ws, memo, text) {
  const use = isInText(memo, text) ? '<span class="small doneMark" role="status">In the text</span>' : `<button class="btn small make" data-use-memo="${esc(memo.id)}" data-focus="usememo-${esc(memo.id)}">Use in the text</button>`;
  return `<li><span class="small">${esc(memoWhen(memo.at))}${esc(byLine(memo))} · on ${aboutLine(ws, memo)}</span><p data-own>${esc(ws.project.deid.shown(memo.text, null))}</p>
    <div class="nav">${condensing(ws) ? '' : use}</div></li>`;
}

function memosHtml(ws, category, own) {
  const all = ws.project.memos.newestFirst();
  if (!all.length) return '<p class="small">No memos yet.</p>';
  const others = all.filter((memo) => !own.includes(memo));
  const text = wordsOf(category);
  const part = (title, memos) => (memos.length ? `<h3 class="small">${title} ${memos.length}</h3><ul class="memoList sideList">${memos.map((memo) => memoHtml(ws, memo, text)).join('')}</ul>` : '');
  if (subjectOf(ws, category.id)) return part('All memos', all);
  return `${part(`On this ${groupWords(ws.project.method).one}`, own)}${part('Other memos', others)}`;
}

// ---- the panel ----

export function writingSideHtml(ws, known) {
  const category = focusOf(ws);
  const file = known ?? ws.reportKnown;
  if (!category || !file) return '';
  const pieces = piecesOf(ws, category, file);
  const own = memosOf(ws, category);
  // A finding with no coded answers behind it, such as a storyline written
  // from sorted memos (Glaser 1978), opens on its memos.
  const view = ws.reportSideView === 'memos' || (!ws.reportSideView && !pieces.length && own.length) ? 'memos' : 'answers';
  // A finding over several categories (integrating them, the storyline)
  // draws on part of all coded answers: a count there read as a second
  // number for "answers coded" (plan 5, week 1).
  const count = subjectOf(ws, category.id) ? '' : ` ${pieces.length}`;
  const tab = (id, words) => `<button class="${view === id ? 'on' : ''}" data-side-view="${id}" data-focus="sideView-${id}" aria-pressed="${view === id}">${words}</button>`;
  return `<h2 class="srOnly">${esc(category.name)}</h2>
    <div class="seg" role="group" data-arrows aria-label="Show">
      ${tab('answers', `${placesAccounts(ws.project.method) ? 'Answers' : 'Coded answers'}${count}`)}${tab('memos', `Memos ${ws.project.memos.memos.length}`)}
    </div>
    <div class="sidePanel" data-memos-used="${esc(memosInText(ws, category))}" data-list="${esc(`${category.id}|${view}|${ws.evidenceCode ?? ''}`)}">${view === 'memos' ? memosHtml(ws, category, own) : `${chosenHtml(ws, category, file)}${answersHtml(ws, category, pieces, file)}`}</div>`;
}

// text: what the panel asks of the text beside it: placeQuote(category,
// quote), useMemo(category, memo). redraw(): draws the panel again.
export function wireSide(side, ws, known, { placeQuote, useMemo, openAnswer, redraw }) {
  const { project } = ws;
  const category = focusOf(ws);
  if (!category) return;
  const again = (focus) => { redraw(); document.querySelector(`#tabBody [data-focus="${CSS.escape(focus)}"]`)?.focus({ preventScroll: true }); };
  const fromTop = (focus) => { again(focus); side.scrollTop = 0; };
  for (const button of $$('[data-side-view]', side)) button.onclick = () => { ws.reportSideView = button.dataset.sideView; fromTop(button.dataset.focus); };
  for (const button of $$('.notCheckedTag', side)) button.onclick = () => ws.routeNav.open(Number(button.dataset.step), ws);
  const more = $('[data-side-all]', side);
  if (more) more.onclick = () => { ws.reportSideAll = ws.reportSideAll === category.id ? null : category.id; again('sideAll'); };
  const code = $('[data-evidence-code]', side);
  if (code) code.onchange = () => { ws.evidenceCode = code.value || null; fromTop('evidenceCode'); };
  for (const button of $$('[data-place]', side)) button.onclick = () => placeQuote(category, project.quotes.byId(button.dataset.place));
  for (const button of $$('[data-use-memo]', side)) button.onclick = () => useMemo(category, project.memos.memos.find((m) => m.id === button.dataset.useMemo));
  for (const button of $$('[data-open-answer]', side)) button.onclick = () => openAnswer(button.dataset.openAnswer);
  const quoteWords = (answerId, place) => {
    const answer = known.byId.get(answerId);
    const said = { who: ws.quoteWho?.(answerId) ?? `answer ${answerId}`, words: quotedWords(quotePiecesOf(ws, answer, place)) };
    const theme = subjectOf(ws, category.id) ? null : category.id;
    placeQuote(category, project.chooseQuote({ answerId, personId: answer.personId, ...place, theme, chosenInText: true }, said));
  };
  wireSentences(side, {
    textOf: (answerId) => known.byId.get(answerId).text,
    press: (answerId, sentence) => {
      const inText = placedHere(ws, category, answerId).find((quote) => holds(stretchesOf(quote), sentence));
      if (inText) showInText(ws, category, inText);
      else if (!addToLast(ws, category, answerId, sentence, known)) quoteWords(answerId, sentence);
    },
    wordsLabel: 'Quote these words',
    words: (answerId, place) => quoteWords(answerId, placeOf(known.byId.get(answerId).text, [place])),
  });
}

function showInText(ws, category, quote) {
  openQuoteInText(ws, category, quote.id);
  ws.focusNext(`fold-${category.id}-${quote.id}`);
  ws.render();
  document.querySelector(`[data-placed="${quote.id}"]`)?.scrollIntoView({ block: 'nearest' });
}

// Two sentences of one answer pressed one after the other are one quote (10
// of 13); with something written in between they are two (13 of 13).
function addToLast(ws, category, answerId, sentence, known) {
  const quote = ws.lastPlaced?.holder === category.id ? ws.project.quotes.byId(ws.lastPlaced.quote) : null;
  const caret = ws.reportCaret;
  const wroteNothing = caret?.cat === category.id && caret.k === ws.lastPlaced?.k && caret.caret === 0;
  if (!wroteNothing || quote?.answerId !== answerId || !quote.chosenInText) return false;
  const answer = known.byId.get(answerId);
  const place = withSentence(answer.text, quote, sentence);
  const id = ws.project.changeQuoteIn(category, quote.id, place, { who: ws.quoteWho?.(answerId) ?? `answer ${answerId}`, words: quotedWords(quotePiecesOf(ws, answer, place)) });
  ws.lastPlaced = { ...ws.lastPlaced, quote: id };
  ws.backToText();
  return true;
}
