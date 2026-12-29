// Design round 53 (8 Dec 2026, coverage gap 6): the analysis of each theme
// or category is written in the report step, the method's "Writing up".
// Under each theme: its definition, then its analysis, the person's paragraphs
// with quotes placed between them (Braun and Clarke 2006: extracts embedded
// in an analytic narrative).
// 29 Dec 2026: text and quotes stand on one page, without a box around each
// (writing/quoteInText.js), and the panel beside it holds what there is to
// write from (writing/evidence.js). Every quote had pushed the place to write
// under the edge of the window, and none could be less than a whole answer.
import { heldBelow, condensable } from '../core/categoryHolds.js';
import { $, $$, esc } from './dom.js';
import { plural } from './plural.js';
import { hlName } from './highlight.js';
import { writingWords, groupWords, levelName } from '../core/methods.js';
import { writesAnalysis } from '../core/report.js';
import { analysisOf, analysisTexts, setText, addParagraph, wordCount } from '../core/analysis.js';
import { markWritten, WIDE } from './frameRail.js';
import { hasRoomForColumn, markOpenTheme, refreshThemeColumn, themeColumnHtml, wireThemeColumn } from './themeColumn.js';
import { codesFoldHtml, wireCodesFold } from './coding/codesFold.js';
import { withUncheckedCovered } from './shownText.js';
import { findingSubjects } from '../core/findings.js';
import { condensing, findingHolders, focusOf, holderOf } from './writing/subjects.js';
import { quoteInTextHtml, wireQuotesInText } from './writing/quoteInText.js';
import { memosInText, wireSide, writingSideHtml } from './writing/evidence.js';

export { condensing, findingHolders, writingSideHtml };

const WRITE_WORDS = { analysis: 'Analysis', condensate: null };

const NARROW = '(max-width: 900px)';

// Whether this report writes an analysis per theme: a method that writes
// one, a report built from themes or categories, and at least one theme.
export function writesHere(ws) {
  const { project } = ws;
  if (condensing(ws)) return project.categories.categories.length > 0;
  if (findingSubjects(project).length) return true;
  return writesAnalysis(project) && project.categories.categories.length > 0;
}

const condensateWord = (ws) => writingWords(ws.project.method)?.condensate ?? 'Condensate';

function condensateHtml(ws, category, label) {
  return `<label class="diff condensate"><b>${esc(label)}</b>
      <textarea class="field analysisText${oneAtATime(ws) ? ' openText' : ''}" data-condensate="${category.id}" data-focus="condensate-${category.id}" rows="${rows(category.condensate ?? '', oneAtATime(ws) ? OPEN_ROWS : 2)}">${esc(category.condensate ?? '')}</textarea></label>`;
}

// The condensation step: each code group (and each group under it) with
// its condensate. Returns the page's main column.
export function condenseHtml(ws) {
  const book = ws.project.categories;
  const g = groupWords(ws.project.method);
  const label = condensateWord(ws);
  const focus = writingFocusId(ws);
  const one = oneAtATime(ws);
  const listOf = (list) => (list.length && !matchMedia(WIDE).matches ? `<ol class="writeRows">${list.map((c) => writeRowHtml(ws, c, hlName(c), book.depthOf(c))).join('')}</ol>` : '');
  const ordered = condensable(ws.project);
  const at = ordered.findIndex((c) => c.id === focus);
  if (one && at >= 0) return `${listOf(ordered.slice(0, at))}${condenseOne(ws, ordered[at], label, g)}${listOf(ordered.slice(at + 1))}`;
  return ordered.map((category) => condenseOne(ws, category, label, g)).join('');
}

function condenseOne(ws, category, label, g) {
  const book = ws.project.categories;
  return `<section class="reportCat${book.depthOf(category) ? ' reportSub' : ''}" aria-labelledby="cat-${category.id}" style="--depth:${book.depthOf(category)}" data-writing="${category.id}">
      <h4 id="cat-${category.id}">${hlName(category)}</h4>
      ${codesFoldHtml(ws, category.codes) || `<p class="small">${esc(heldBelow(ws.project, category)) || ws.project.words('No codes yet')}</p>`}
      ${condensateHtml(ws, category, `${label} of this ${(levelName(ws.project.method, book.heightOf(book.topOf(category)), book.depthOf(category)) ?? g.one)}`)}
      ${matchMedia(NARROW).matches && ws.themeInWork === category.id ? `<div class="reportSide inline">${writingSideHtml(ws, null)}</div>` : ''}
    </section>`;
}

// Journey walk round 16, cause 3: the writing steps opened on every theme
// at once, a stack of empty boxes that read as a form. Now one theme is
// written at a time (the one chosen in the step list, or the first not
// written); the others are one line each, a contents list in the report's
// order (Shneiderman: overview first, details on demand). Show all opens
// the whole stack, to read it through.
export const oneAtATime = (ws) => !ws.reportAll;
export const writingFocusId = (ws) => focusOf(ws)?.id ?? null;

// One line for a theme not being written now: its name, how much is
// written, and the first words; pressing it writes it.
// On a laptop the column of names (themeColumn.js) is the one list; the page
// shows no second copy.
export function writeRowHtml(ws, holder, nameHtml, depth = 0) {
  if (matchMedia(WIDE).matches) return '';
  const words = condensing(ws) ? String(holder.condensate ?? '').split(/\s+/).filter(Boolean).length : wordCount(holder);
  const first = condensing(ws) ? String(holder.condensate ?? '') : analysisOf(holder).find((b) => b.quote === undefined && b.text.trim())?.text ?? '';
  const start = first.trim().split(/\s+/).slice(0, 12).join(' ');
  return `<li class="writeRow" style="--depth:${depth}"><button class="btn small" data-write-open="${esc(holder.id)}" data-focus="write-${esc(holder.id)}">${nameHtml}</button>
    <span class="small">${words ? `${plural(words, 'word')}${start ? ` · ${esc(start)}${first.trim().split(/\s+/).length > 12 ? '…' : ''}` : ''}` : 'Not started'}</span></li>`;
}

export const showAllHtml = (ws) => `<button class="btn small show" id="writeAll" data-focus="writeAll" aria-pressed="${Boolean(ws.reportAll)}">${ws.reportAll ? 'One at a time' : `Read all ${esc(groupWords(ws.project.method).many)}`}</button>`;

// Check walk of round 16 cause 3: the one theme open for writing got the
// two-line box sized for a stack of them; writing is that screen's job, so
// its box opens eight lines tall.
const OPEN_ROWS = 8;
const rows = (value, least = 2) => Math.max(least, Math.min(18, Math.ceil(value.length / 70) + (value.match(/\n/g)?.length ?? 0)));

// How tall each paragraph begins: the open theme's only one fills the page; one
// that follows a quote is a line to write on.
function leastRows(ws, holder, blocks, k) {
  if (blocks.length > 1) return k === blocks.length - 1 ? 2 : 1;
  return oneAtATime(ws) && ws.themeInWork === holder.id ? OPEN_ROWS : 2;
}

// The analysis of one theme or finding: its paragraphs and quotes on one page.
export function writingHtml(ws, category, known, prompt = null) {
  const words = prompt ? WRITE_WORDS : writingWords(ws.project.method) ?? WRITE_WORDS;
  const g = groupWords(ws.project.method);
  const blocks = analysisOf(category);
  let paragraph = 0;
  const body = blocks.map((block, k) => {
    if (block.quote !== undefined) {
      const quote = ws.project.quotes.byId(block.quote);
      return quote ? quoteInTextHtml(ws, category, quote, known) : '';
    }
    paragraph += 1;
    const label = `${words.analysis} of “${category.name}”${blocks.length > 1 ? `, paragraph ${paragraph}` : ''}`;
    return `<textarea class="analysisText" data-para="${category.id}" data-k="${k}" data-focus="para-${category.id}-${k}" rows="${rows(block.text, leastRows(ws, category, blocks, k))}" aria-label="${esc(label)}"${k === 0 && blocks.length === 1 ? ` placeholder="${esc(prompt ?? `${words.analysis} of this ${g.one}: what the answers show and what it means, with quotes`)}"` : ''}>${esc(block.text)}</textarea>`;
  }).join('');
  const narrow = matchMedia(NARROW).matches && ws.themeInWork === category.id;
  // Round 16, cause 3: the condensate is written in Condensation; here it
  // is shown to write from, not asked for again.
  const condensate = words.condensate && String(category.condensate ?? '').trim()
    ? `<div class="diff condensate readOnly"><b>${esc(words.condensate)}</b><p>${esc(category.condensate)}</p></div>`
    : words.condensate && !prompt && condensable(ws.project).includes(category) ? `<p class="small">No ${esc(words.condensate.toLowerCase())} written for it yet in ${esc(ws.routeNav?.nameOf?.(['condensation'], 'Condensation') || 'Condensation')}.</p>` : '';
  return `${condensate}${words.condensate ? `<b>${esc(words.analysis)}</b>` : ''}<div class="analysis${oneAtATime(ws) ? ' alone' : ''}" role="group" aria-label="${esc(`${words.analysis} of “${category.name}”`)}">${body}</div>
    ${narrow ? `<div class="reportSide inline">${writingSideHtml(ws, known)}</div>` : ''}`;
}

// Where the person was writing: { cat, k, caret }.
function remember(ws, area) {
  ws.reportCaret = { cat: area.dataset.para, k: Number(area.dataset.k), caret: area.selectionStart ?? area.value.length };
}

function caretIn(ws, category) {
  const at = ws.reportCaret;
  return at && at.cat === category.id ? at : { k: null, caret: null };
}

function grow(area) {
  area.style.height = 'auto';
  area.style.height = `${area.scrollHeight + 2}px`;
}

// Ctrl or Cmd with Home or End: the beginning or the end of the whole text.
function goToEdge(event, paragraphs) {
  if (!(event.ctrlKey || event.metaKey) || event.shiftKey || !['Home', 'End'].includes(event.key)) return false;
  event.preventDefault();
  const area = paragraphs.at(event.key === 'Home' ? 0 : -1);
  area.focus();
  const caret = event.key === 'Home' ? 0 : area.value.length;
  area.setSelectionRange(caret, caret);
  return true;
}

// The arrow keys go from one paragraph to the next past a quote, as in one
// text; Tab stops at the quotes.
function goOverQuotes(event, areas) {
  const area = event.target;
  if (goToEdge(event, areas.filter((other) => other.dataset.para === area.dataset.para))) return;
  const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
  if (!step || event.shiftKey || area.selectionStart !== area.selectionEnd) return;
  if (area.selectionStart !== (step > 0 ? area.value.length : 0)) return;
  const next = areas[areas.indexOf(area) + step];
  if (next?.dataset.para !== area.dataset.para) return;
  event.preventDefault();
  next.focus();
  const caret = step > 0 ? 0 : next.value.length;
  next.setSelectionRange(caret, caret);
}

function wireParagraphs(body, ws, { written, edited }) {
  const { project } = ws;
  const areas = $$('[data-para]', body);
  for (const area of areas) {
    grow(area);
    area.oninput = () => {
      const holder = holderOf(ws, area.dataset.para);
      const hadText = analysisTexts(holder).length > 0;
      setText(holder, Number(area.dataset.k), area.value);
      grow(area);
      remember(ws, area);
      ws.reportEdited = area.dataset.para;
      ws.save();
      if (hadText !== analysisTexts(holder).length > 0) written(); // the count and the theme's mark follow the first word
      edited(holder);
    };
    area.addEventListener('keydown', (event) => goOverQuotes(event, areas));
    for (const type of ['keyup', 'click', 'select', 'focus']) area.addEventListener(type, () => remember(ws, area));
    area.onchange = () => { project.noteAnalysis(holderOf(ws, area.dataset.para)); written(); };
  }
  // A press on the empty part of the page writes on at the end of the text.
  for (const page of $$('.analysis', body)) page.onclick = (event) => { if (event.target === page) $$('[data-para]', page).at(-1)?.focus(); };
}

function wireCondensates(body, ws, written) {
  const { project } = ws;
  const groupOf = (area) => project.categories.byId(area.dataset.condensate);
  for (const area of $$('[data-condensate]', body)) {
    grow(area);
    area.oninput = () => { project.writeCondensate(groupOf(area), area.value); grow(area); ws.save(); };
    area.onchange = () => { project.noteCondensate(groupOf(area)); written(); };
  }
}

export function wireWriting(body, ws, known, openAnswer) {
  const { project } = ws;
  ws.reportKnown = known;
  const written = () => { ws.save(); refreshThemeColumn(body, writingThings(ws)); markWritten(ws.container, ws); };
  const who = (answerId) => ws.quoteWho?.(answerId) ?? `answer ${answerId}`;
  ws.focusText = (holderId) => putCaret(body, ws, ws.reportCaret?.cat === holderId ? ws.reportCaret : endOf(ws, holderId));
  ws.backToText = () => { const at = ws.reportCaret; ws.changed(); if (at) putCaret(body, ws, at); };
  const placeQuote = (category, quote) => {
    const { k, caret } = caretIn(ws, category);
    const after = project.placeQuoteIn(category, quote.id, who(quote.answerId), k, caret);
    ws.lastPlaced = { holder: category.id, quote: quote.id, k: after };
    ws.quoteOpen = null;
    ws.reportFlash = `${category.id}|${quote.id}`;
    ws.reportCaret = { cat: category.id, k: after, caret: 0 };
    ws.say(`The quote is in the text of “${category.name}”, where you were writing.`);
    ws.backToText();
    endFlash(ws, body);
  };
  const useMemo = (category, memo) => {
    const at = addParagraph(category, memo.text, caretIn(ws, category).k);
    project.noteAnalysis(category);
    ws.reportCaret = { cat: category.id, k: at, caret: analysisOf(category)[at].text.length };
    ws.say(`The memo is in the text of “${category.name}”, as a paragraph you can edit. The memo itself stays as written.`);
    ws.backToText();
  };
  const redrawSide = () => {
    if (matchMedia(NARROW).matches) { ws.render(); return; }
    const side = $('#reportSide', body);
    if (!side) return;
    side.innerHTML = withUncheckedCovered(ws, () => writingSideHtml(ws, known));
    wireThis(side);
  };
  const wireThis = (side) => wireSide(side, ws, known, { placeQuote, useMemo, openAnswer, redraw: redrawSide });
  const focusTheme = (id) => {
    if (!id || ws.themeInWork === id) return;
    ws.themeInWork = id;
    ws.reportSideAll = null;
    ws.evidenceCode = null;
    for (const section of $$('[data-writing]', body)) section.classList.toggle('writing', section.dataset.writing === id);
    markOpenTheme(body, id);
    redrawSide();
  };
  for (const section of $$('[data-writing]', body)) section.addEventListener('focusin', () => focusTheme(section.dataset.writing));
  for (const button of $$('[data-write-open]', body)) button.onclick = () => openForWriting(ws, button.dataset.writeOpen, ws.container);
  wireThemeColumn(body, (id) => openForWriting(ws, id, ws.container));
  wireCodesFold(body, ws);
  $('#writeAll', body)?.addEventListener('click', () => {
    ws.reportAll = !ws.reportAll;
    ws.focusNext('writeAll');
    ws.render();
    if (ws.reportAll) $(`[data-writing="${CSS.escape(ws.themeInWork ?? '')}"]`, body)?.scrollIntoView({ block: 'start' });
  });
  // A memo says "In the text" only as long as its words are there.
  const edited = (category) => { if (memosInText(ws, category) !== $('#reportSide [data-memos-used]', body)?.dataset.memosUsed) redrawSide(); };
  wireParagraphs(body, ws, { written, edited });
  wireCondensates(body, ws, written);
  wireQuotesInText(body, ws, known, (id) => holderOf(ws, id));
  for (const button of $$('[data-unplace]', body)) button.onclick = () => {
    const category = holderOf(ws, button.dataset.cat);
    const quote = project.quotes.byId(button.dataset.unplace);
    const at = analysisOf(category).findIndex((block) => block.quote === quote.id) - 1;
    const caret = analysisOf(category)[at].text.length;
    project.removeQuoteFromText(category, quote.id, who(quote.answerId));
    ws.quoteOpen = null;
    ws.reportCaret = { cat: category.id, k: at, caret };
    ws.say(`Removed the quote from the text of “${category.name}”.${project.quotes.byId(quote.id) ? ' It is with the quotes not in your analysis text.' : ''}`);
    ws.backToText();
  };
  for (const side of $$('#reportSide, .reportSide.inline', body)) wireThis(side);
}

function endOf(ws, holderId) {
  const blocks = analysisOf(holderOf(ws, holderId));
  const k = blocks.length - 1;
  return { cat: holderId, k, caret: blocks[k].text.length };
}

const LINES_IN_VIEW = 90; // px: about three lines of the text
const HEAD = 100; // px: the head of the step, which stays at the top

// The caret where the person was writing, with some lines under it in view.
// Nothing scrolls when they are.
function putCaret(body, ws, { cat, k, caret }) {
  const area = $(`[data-para="${CSS.escape(cat)}"][data-k="${k}"]`, body);
  if (!area) return;
  area.focus({ preventScroll: true });
  area.setSelectionRange(caret, caret);
  remember(ws, area);
  const { top, bottom } = area.getBoundingClientRect();
  const written = caret === 0 ? Math.min(bottom, top + LINES_IN_VIEW) : bottom;
  const under = Math.min(written + 16 - window.innerHeight, top - HEAD);
  if (under > 0) window.scrollBy(0, under);
}

// The new quote is marked for a moment.
function endFlash(ws, body) {
  const flash = ws.reportFlash;
  setTimeout(() => {
    if (ws.reportFlash !== flash) return;
    ws.reportFlash = null;
    $('.placedQuote.flash', body)?.classList.remove('flash');
  }, 1600);
}

// Back from the answer of a quote (ui/writing/wayBack.js): on with the text.
export function resumeWriting(ws) {
  const at = ws.reportCaret;
  if (at) putCaret($('#tabBody', ws.container), ws, at);
}

// What there is to write, for the column of names: a mark that is filled once
// there is any text. No tick: a few words are not a finished text (12.4).
function writingThings(ws) {
  const { categories } = ws.project;
  const thing = (holder, words, more) => ({ id: holder.id, spoken: words ? plural(words, 'word') : 'not started', share: [words ? 1 : 0, 1], left: words ? 0 : 1, ...more });
  const group = (c, words) => thing(c, words, { nameHtml: esc(ws.project.deid.shown(c.name, null)), colour: c.colour, depth: categories.depthOf(c) });
  if (condensing(ws)) return condensable(ws.project).map((c) => group(c, String(c.condensate ?? '').split(/\s+/).filter(Boolean).length));
  const findings = findingHolders(ws).map(({ holder }) => thing(holder, wordCount(holder), { nameHtml: esc(ws.project.deid.shown(holder.name, null)), colour: null }));
  return [...findings, ...categories.ordered().map((c) => group(c, wordCount(c)))];
}

// Under the names, all of them as one text to read through: 8 of the 13 who
// write missed it in the sketches without it.
export const writingColumnHtml = (ws) => (hasRoomForColumn() ? themeColumnHtml(writingThings(ws), { label: groupWords(ws.project.method).Many, marks: 'Text', openId: writingFocusId(ws), after: showAllHtml(ws) }) : '');

export function openForWriting(ws, id, container) {
  ws.themeInWork = id;
  ws.evidenceCode = null;
  const blocks = analysisOf(holderOf(ws, id));
  ws.focusNext(condensing(ws) ? `condensate-${id}` : `para-${id}-${blocks.length - 1}`);
  ws.render();
  container?.querySelector(`[data-writing="${CSS.escape(id)}"]`)?.scrollIntoView({ block: 'nearest' });
}
