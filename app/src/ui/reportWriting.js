// Design round 53 (8 Dec 2026, coverage gap 6): the analysis of each theme
// or category is written in the report step, the method's "Writing up".
// Under each theme: its definition (as before), then its analysis, the
// person's paragraphs with quotes placed between them (Braun and Clarke
// 2006: extracts embedded in an analytic narrative). The side panel shows
// the evidence for the theme being written: the coded answers to quote
// (what "Choose quotes" listed under each theme before) and the memos on
// the theme and its codes (Charmaz 2014: memos become the draft). A quote
// chosen and not placed yet waits under the text until it is.
import { heldBelow, condensable } from '../core/categoryHolds.js';
import { placesAccounts } from '../core/accounts.js';
import { quoteSourceHtml, sourceLine } from './quoteSource.js';
import { QUOTE_REMINDER } from '../core/deidentify.js';
import { $, $$, esc } from './dom.js';
import { plural } from './plural.js';
import { hlName, hlStyle } from './highlight.js';
import { memoWhen } from './memoBlock.js';
import { writingWords, groupWords, levelName } from '../core/methods.js';
import { writesAnalysis, quotesFor } from '../core/report.js';
import { analysisOf, setText, addParagraph, placedQuotes, wordCount } from '../core/analysis.js';
import { piecesOfAnswer, piecesText, quotePieces, wordsIn } from '../core/quotes.js';
import { sameName } from '../core/names.js';
import { inNumberOrder } from '../core/answers.js';
import { subjectsOf, byLine } from '../core/memos.js';
import { markWritten, WIDE } from './frameRail.js';
import { hasRoomForColumn, markOpenTheme, refreshThemeColumn, themeColumnHtml, wireThemeColumn } from './themeColumn.js';
import { codesFoldHtml, wireCodesFold } from './coding/codesFold.js';
import { checkWordsHtml, coveredIn, mayIdentify, withUncheckedCovered } from './shownText.js';
import { findingSubjects } from '../core/findings.js';

// Design round 55, part 2: besides its categories, a kind writes about its
// own unit (core/findings.js): the storyline, each theory's surprises, the
// matrix's interpretation, each search term's meaning. These holders are
// written with the same tool and lead the report.
export function findingHolders(ws) {
  return findingSubjects(ws.project).map((s) => ({ subject: s, holder: ws.project.findings.holder(s.id, headingOf(ws, s)) }));
}
// A search term that may identify a student stands in its heading as a name
// is written, so the heading gets the same placeholder as the text under it.
const headingOf = (ws, { name, word }) => (word && mayIdentify(ws, word) ? name.replace(`“${word}”`, `“${word[0].toUpperCase()}${word.slice(1)}”`) : name);
const holderOf = (ws, id) => ws.project.categories.byId(id) ?? findingHolders(ws).find((f) => f.subject.id === id)?.holder ?? null;
const subjectOf = (ws, id) => findingHolders(ws).find((f) => f.subject.id === id)?.subject ?? null;
const WRITE_WORDS = { analysis: 'Analysis', condensate: null };

// Plan 2 B1 (9 Dec, walk + Mayring expert): three quotes in view are enough
// to choose from while writing; Show all opens the rest in place (design
// round 24). Ten quotes of 60 words made the page 806 words on a full project.
const SHOWN = 3;
const SHOWN_WORDS = 60;
const NARROW = '(max-width: 900px)';

// Whether this report writes an analysis per theme: a method that writes
// one, a report built from themes or categories, and at least one theme.
export function writesHere(ws) {
  const { project } = ws;
  if (condensing(ws)) return project.categories.categories.length > 0;
  if (findingSubjects(project).length) return true;
  return writesAnalysis(project) && project.categories.categories.length > 0;
}

// Malterud's step 3 (Condensation): the same page shows only the
// condensates, one per code group, beside the group's coded answers.
export const condensing = (ws) => ws.routeNav?.step?.tool === 'condensation';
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

export const showAllHtml = (ws) => `<button class="btn small show" id="writeAll" data-focus="writeAll" aria-pressed="${Boolean(ws.reportAll)}">${ws.reportAll ? 'One at a time' : 'Show all'}</button>`;

// The theme whose evidence the side panel shows: the one last written in,
// or the first not written yet, or the first.
function focusOf(ws) {
  const ordered = condensing(ws) ? condensable(ws.project) : [...findingHolders(ws).map((f) => f.holder), ...ws.project.categories.ordered()];
  const notWritten = ordered.find((h) => !(condensing(ws) ? String(h.condensate ?? '').trim() : wordCount(h)));
  const focused = ws.themeInWork ? holderOf(ws, ws.themeInWork) : null;
  // Condensing: a group open in the report may only hold subgroups.
  if (!focused || (condensing(ws) && !ordered.includes(focused))) ws.themeInWork = (notWritten ?? ordered[0])?.id ?? null;
  return ws.themeInWork ? holderOf(ws, ws.themeInWork) : null;
}

// Check walk of round 16 cause 3: the one theme open for writing got the
// two-line box sized for a stack of them; writing is that screen's job, so
// its box opens eight lines tall.
const OPEN_ROWS = 8;
const rows = (value, least = 2) => Math.max(least, Math.min(18, Math.ceil(value.length / 70) + (value.match(/\n/g)?.length ?? 0)));

// The analysis under one theme. quotes: the quotes chosen for it (by its
// codes); quoteHtml(quote, where, placedIn) draws one quote.
export function writingHtml(ws, category, quotes, quoteHtml, prompt = null) {
  const words = prompt ? WRITE_WORDS : writingWords(ws.project.method) ?? WRITE_WORDS;
  const g = groupWords(ws.project.method);
  const blocks = analysisOf(category);
  const placed = new Set(placedQuotes(category));
  let paragraph = 0;
  const lastText = blocks.findLastIndex((b) => b.quote === undefined);
  const least = (k) => (oneAtATime(ws) && ws.themeInWork === category.id && k === lastText ? OPEN_ROWS : 2);
  const body = blocks.map((block, k) => {
    if (block.quote !== undefined) {
      const quote = ws.project.quotes.byId(block.quote);
      return quote ? `<ul class="reportQuotes placedQuote${ws.reportFlash === `${category.id}|${quote.id}` ? ' flash' : ''}" style="${hlStyle(category.colour)}">${quoteHtml(quote, `${category.id}-in`, category.id)}</ul>` : '';
    }
    paragraph += 1;
    const label = `${words.analysis} of “${category.name}”${blocks.length > 1 ? `, paragraph ${paragraph}` : ''}`;
    return `<textarea class="field analysisText${least(k) === OPEN_ROWS ? ' openText' : ''}" data-para="${category.id}" data-k="${k}" data-focus="para-${category.id}-${k}" rows="${rows(block.text, least(k))}" aria-label="${esc(label)}"${k === 0 && blocks.length === 1 ? ` placeholder="${esc(prompt ?? `${words.analysis} of this ${g.one}: what the answers show and what it means, with quotes`)}"` : ''}>${esc(block.text)}</textarea>`;
  }).join('');
  const waiting = quotes.filter((q) => !placed.has(q.id));
  const narrow = matchMedia(NARROW).matches && ws.themeInWork === category.id;
  // Round 16, cause 3: the condensate is written in Condensation; here it
  // is shown to write from, not asked for again.
  const condensate = words.condensate && String(category.condensate ?? '').trim()
    ? `<div class="diff condensate readOnly"><b>${esc(words.condensate)}</b><p>${esc(category.condensate)}</p></div>`
    : words.condensate && !prompt && condensable(ws.project).includes(category) ? `<p class="small">No ${esc(words.condensate.toLowerCase())} written for it yet in ${esc(ws.routeNav?.nameOf?.(['condensation'], 'Condensation') || 'Condensation')}.</p>` : '';
  return `${condensate}<div class="analysis" role="group" aria-label="${esc(`${words.analysis} of “${category.name}”`)}">${words.condensate ? `<b>${esc(words.analysis)}</b>` : ''}${body}</div>
    ${waiting.length ? `<div class="notInText"><p class="small">${plural(waiting.length, 'quote')} not in your analysis text</p>
      <ul class="reportQuotes toChoose">${waiting.map((q) => quoteHtml(q, category.id).replace('<div class="nav">', `<div class="nav"><button class="btn small make" data-place="${q.id}" data-cat="${category.id}" data-focus="place-${category.id}-${q.id}">Place in the text</button>`)).join('')}</ul></div>` : ''}
    ${narrow ? `<div class="reportSide inline">${writingSideHtml(ws, null)}</div>` : ''}`;
}

// Coded passages of a theme: whole answers and coded segments that carry
// one of its codes, in the file's order. keep: keys of passages quoted in
// this visit, shown in place as "In the text".
// Every coded answer or part with the category's codes; chosen: it is a
// quote in the report already.
function codedPiecesOf(ws, category, known) {
  const { project } = ws;
  const { byId } = known;
  if (placesAccounts(project.method)) return accountPiecesOf(ws, category, byId);
  const codes = findingCodes(ws, category) ?? project.categories.allCodes(category);
  const inIt = (list) => list.some((code) => codes.some((c) => sameName(c, code)));
  const quoted = new Set((subjectOf(ws, category.id) ? project.quotes.quotes : quotesFor(project, category)).map(pieceKey));
  const found = [];
  const marked = surprising(ws, category);
  const ids = marked ? [...marked] : inNumberOrder(project.codes.byAnswer.keys(), known);
  for (const answerId of ids) {
    const answer = byId.get(answerId);
    if (!answer) continue;
    if (marked) { found.push({ answerId, from: 0, to: answer.text.length }); continue; }
    if (inIt(project.codes.wholeCodesOf(answerId))) found.push({ answerId, from: 0, to: answer.text.length });
    for (const s of project.codes.segmentsOf(answerId)) if (inIt(s.codes)) found.push({ answerId, from: s.from, to: s.to });
  }
  return found.map((p) => ({ ...p, key: pieceKey(p), inText: quoted.has(pieceKey(p)) }));
}
const pieceKey = (p) => `${p.answerId}|${p.from}|${p.to}`;

// Where whole accounts are placed and nothing is coded (Åkerlind), the
// answers of the students placed in the category.
function accountPiecesOf(ws, category, byId) {
  const placed = ws.project.placedIn(category);
  const quoted = new Set(ws.project.quotes.quotes.map(pieceKey));
  return [...byId.values()].filter((a) => placed.has(String(a.personId)))
    .map((a) => ({ answerId: a.id, from: 0, to: a.text.length }))
    .map((p) => ({ ...p, key: pieceKey(p), inText: quoted.has(pieceKey(p)) }));
}

// The pieces the panel lists: those not chosen yet, and those chosen in
// this visit, which stay where they were pressed.
const listedOf = (ws, pieces) => pieces.filter((p) => !p.inText || (ws.reportPlaced ?? new Set()).has(p.key));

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
  if (placesAccounts(ws.project.method)) return 'No answers left to quote: each is a quote already, or no account is placed here yet.';
  return ws.project.words('No coded answers left to quote: each is a quote already, or none has its codes yet.');
}

// The side panel: the evidence for the theme being written.
export function writingSideHtml(ws, known) {
  const category = focusOf(ws);
  if (!category) return '';
  const file = known ?? ws.reportKnown;
  if (!file) return '';
  const { byId } = file;
  const coded = codedPiecesOf(ws, category, file);
  const passages = listedOf(ws, coded);
  const memos = memosOf(ws, category);
  // A finding with no coded answers behind it, such as a storyline written
  // from sorted memos (Glaser 1978), opens on its memos.
  const view = ws.reportSideView === 'memos' || (!ws.reportSideView && !passages.length && memos.length) ? 'memos' : 'answers';
  const text = analysisOf(category).map((b) => b.text ?? '').join('\n');
  const { deid } = ws.project;
  const all = ws.reportSideAll === category.id;
  let list;
  if (view === 'answers') {
    const shown = all ? passages : passages.slice(0, SHOWN);
    // The answers are the person's data (data-own, screenLoad), as in Reviewing themes and Charting.
    const elsewhere = coded.length - passages.length;
    const chosen = elsewhere ? `${elsewhere} of them ${elsewhere === 1 ? 'is a quote' : 'are quotes'} in the report already.` : '';
    const notes = [chosen, condensing(ws) ? '' : `Press an answer to quote it. ${QUOTE_REMINDER}`].filter(Boolean).join(' ');
    list = shown.length ? `${notes ? `<p class="small quoteReminder">${notes}</p>` : ''}<ul class="reportQuotes sideList" data-own>${shown.map((p) => {
      const answer = byId.get(p.answerId);
      const pieces = quotePieces(piecesOfAnswer(deid, answer.id, answer.personId, answer.text), p);
      const words = piecesText(pieces).trim().split(/\s+/);
      const cut = words.length > SHOWN_WORDS ? `${words.slice(0, SHOWN_WORDS).join(' ')} …` : words.join(' ');
      // Second look (9 Dec, cause D): press the quote itself to use it; once
      // in the text it wears the theme's highlighter. The student line under
      // it opens the answer. (Two filled buttons on every quote before.)
      const quote = `“${esc(cut)}”`;
      const who = sourceLine(esc(ws.quoteWho?.(p.answerId) ?? 'the answer'), ws.corpus.questionLabel(answer.question));
      const body = condensing(ws) ? `<blockquote>${quote}</blockquote>`
        : p.inText ? `<blockquote class="inText" style="${hlStyle(category.colour)}">${quote}<span class="small doneMark" role="status"> In the text</span></blockquote>`
          : `<button class="quotePick" data-use-quote="${esc(p.key)}" data-focus="use-${esc(p.key)}" title="Use as quote"><blockquote>${quote}</blockquote><span class="srOnly">, use as quote</span></button>`;
      return `<li class="reportQuote">${body}${checkWordsHtml(ws, coveredIn(pieces), `side-${esc(p.key)}`)}
        ${quoteSourceHtml(who, `data-open-answer="${esc(p.answerId)}"`)}</li>`;
    }).join('')}</ul>${passages.length > SHOWN ? `<button class="btn small show" data-side-all data-focus="sideAll" aria-expanded="${all}">${all ? 'Show fewer' : `Show all ${passages.length}`}</button>` : ''}`
      : `<p class="small">${emptyAnswers(ws, category)}</p>`;
  } else {
    list = memos.length ? `<ul class="memoList sideList">${memos.map((m) => {
      const inText = text.includes(m.text.trim());
      return `<li><span class="small">${esc(memoWhen(m.at))}${esc(byLine(m))} · on ${aboutLine(ws, m)}</span><p data-own>${esc(deid.shown(m.text, null))}</p>
        <div class="nav">${condensing(ws) ? '' : inText ? '<span class="small doneMark" role="status">In the text</span>' : `<button class="btn small make" data-use-memo="${esc(m.id)}" data-focus="usememo-${esc(m.id)}">Use in the text</button>`}</div></li>`;
    }).join('')}</ul>` : ws.project.words('<p class="small">No memos on it or its codes yet.</p>');
  }
  // A finding over several categories (integrating them, the storyline)
  // draws on part of all coded answers: a count there read as a second
  // number for "answers coded" (plan 5, week 1).
  const left = subjectOf(ws, category.id) ? '' : ` ${coded.length}`;
  return `<h2 class="srOnly">${esc(category.name)}</h2>
    <div class="seg" role="group" data-arrows aria-label="Show">
      <button class="${view === 'answers' ? 'on' : ''}" data-side-view="answers" data-focus="sideView-answers" aria-pressed="${view === 'answers'}">${placesAccounts(ws.project.method) ? 'Answers' : 'Coded answers'}${left}</button>
      <button class="${view === 'memos' ? 'on' : ''}" data-side-view="memos" data-focus="sideView-memos" aria-pressed="${view === 'memos'}">${subjectOf(ws, category.id) ? 'Memos' : 'Memos on it'} ${memos.length}</button>
    </div>
    <div class="sidePanel">${list}</div>`;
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

export function wireWriting(body, ws, known, openAnswer) {
  const { project } = ws;
  const book = project.categories;
  ws.reportKnown = known;
  const written = () => { ws.save(); refreshThemeColumn(body, writingThings(ws)); markWritten(ws.container, ws); };
  const redrawSide = () => {
    const side = $('#reportSide', body);
    if (side && !matchMedia(NARROW).matches) { side.innerHTML = withUncheckedCovered(ws, () => writingSideHtml(ws, known)); wireSide(side, ws, known, openAnswer); }
  };
  const focusTheme = (id) => {
    if (!id || ws.themeInWork === id) return;
    ws.themeInWork = id;
    ws.reportPlaced = new Set();
    ws.reportSideAll = null;
    for (const section of $$('[data-writing]', body)) section.classList.toggle('writing', section.dataset.writing === id);
    markOpenTheme(body, id);
    if (matchMedia(NARROW).matches) ws.render(); else redrawSide();
  };
  for (const section of $$('[data-writing]', body)) section.addEventListener('focusin', () => focusTheme(section.dataset.writing));
  for (const button of $$('[data-write-open]', body)) button.onclick = () => openForWriting(ws, button.dataset.writeOpen, ws.container);
  wireThemeColumn(body, (id) => openForWriting(ws, id, ws.container));
  wireCodesFold(body, ws);
  $('#writeAll', body)?.addEventListener('click', () => { ws.reportAll = !ws.reportAll; ws.focusNext('writeAll'); ws.render(); });
  for (const area of $$('[data-para]', body)) {
    grow(area);
    area.oninput = () => {
      const category = holderOf(ws, area.dataset.para);
      setText(category, Number(area.dataset.k), area.value);
      grow(area);
      remember(ws, area);
      ws.reportEdited = area.dataset.para;
      ws.save();
    };
    for (const type of ['keyup', 'click', 'select', 'focus']) area.addEventListener(type, () => remember(ws, area));
    area.onchange = () => { project.noteAnalysis(holderOf(ws, area.dataset.para)); written(); };
  }
  for (const area of $$('[data-condensate]', body)) {
    grow(area);
    area.oninput = () => { project.writeCondensate(book.byId(area.dataset.condensate), area.value); grow(area); ws.save(); };
    area.onchange = () => { project.noteCondensate(book.byId(area.dataset.condensate)); written(); };
  }
  const who = (answerId) => ws.quoteWho?.(answerId) ?? `answer ${answerId}`;
  for (const button of $$('[data-place]', body)) {
    button.onclick = () => {
      const category = holderOf(ws, button.dataset.cat);
      const quote = project.quotes.byId(button.dataset.place);
      const { k, caret } = caretIn(ws, category);
      const after = project.placeQuoteIn(category, quote.id, who(quote.answerId), k, caret);
      afterPlacing(ws, category, quote.id, after);
    };
  }
  for (const button of $$('[data-unplace]', body)) {
    button.onclick = () => {
      const category = holderOf(ws, button.dataset.cat);
      const quote = project.quotes.byId(button.dataset.unplace);
      project.unplaceQuoteFrom(category, quote.id, who(quote.answerId));
      ws.focusNext(`place-${category.id}-${quote.id}`);
      ws.say(`Removed the quote from the analysis of “${category.name}”. It is now with the quotes not in your analysis text.`);
      ws.changed();
    };
  }
  for (const side of $$('#reportSide, .reportSide.inline', body)) wireSide(side, ws, known, openAnswer);
}

function afterPlacing(ws, category, quoteId, after) {
  ws.reportFlash = `${category.id}|${quoteId}`;
  ws.reportCaret = { cat: category.id, k: after, caret: 0 };
  ws.focusNext(`para-${category.id}-${after}`);
  ws.say(`The quote is in the text of “${category.name}”, where you were writing.`);
  ws.changed();
  // The new place in the text, in view; the flash fades by itself.
  requestAnimationFrame(() => {
    const placed = document.querySelector('.placedQuote.flash');
    placed?.scrollIntoView({ block: 'nearest' });
    setTimeout(() => { if (ws.reportFlash === `${category.id}|${quoteId}`) ws.reportFlash = null; placed?.classList.remove('flash'); }, 1600);
  });
}

function wireSide(side, ws, known, openAnswer) {
  const { project } = ws;
  const category = focusOf(ws);
  if (!category) return;
  for (const button of $$('[data-side-view]', side)) {
    button.onclick = () => { ws.reportSideView = button.dataset.sideView; ws.focusNext(button.dataset.focus); ws.render(); };
  }
  for (const button of $$('.notCheckedTag', side)) button.onclick = () => ws.routeNav.open(Number(button.dataset.step), ws);
  $('[data-side-all]', side)?.addEventListener('click', () => { ws.reportSideAll = ws.reportSideAll === category.id ? null : category.id; ws.focusNext('sideAll'); ws.render(); });
  for (const button of $$('[data-use-quote]', side)) {
    button.onclick = () => {
      const [answerId, from, to] = button.dataset.useQuote.split('|');
      const answer = known.byId.get(answerId);
      const place = { answerId, personId: answer.personId, from: Number(from), to: Number(to), theme: subjectOf(ws, category.id) ? null : category.id };
      const words = wordsIn(piecesText(quotePieces(piecesOfAnswer(project.deid, answerId, answer.personId, answer.text), place)));
      const who = ws.quoteWho?.(answerId) ?? `answer ${answerId}`;
      const quote = project.chooseQuote(place, { who, words });
      ws.reportPlaced = new Set([...(ws.reportPlaced ?? []), button.dataset.useQuote]);
      const { k, caret } = caretIn(ws, category);
      afterPlacing(ws, category, quote.id, project.placeQuoteIn(category, quote.id, who, k, caret));
    };
  }
  for (const button of $$('[data-use-memo]', side)) {
    button.onclick = () => {
      const memo = project.memos.memos.find((m) => m.id === button.dataset.useMemo);
      const { k } = caretIn(ws, category);
      const at = addParagraph(category, memo.text, k);
      project.noteAnalysis(category);
      ws.reportCaret = { cat: category.id, k: at, caret: analysisOf(category)[at].text.length };
      ws.focusNext(`para-${category.id}-${at}`);
      ws.say(`The memo is in the text of “${category.name}”, as a paragraph you can edit. The memo itself stays as written.`);
      ws.changed();
    };
  }
  for (const button of $$('[data-open-answer]', side)) {
    button.onclick = () => openAnswer(button.dataset.openAnswer);
  }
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

export const writingColumnHtml = (ws) => (hasRoomForColumn() ? themeColumnHtml(writingThings(ws), { label: groupWords(ws.project.method).Many, marks: 'Text', openId: writingFocusId(ws) }) : '');

export function openForWriting(ws, id, container) {
  ws.themeInWork = id;
  ws.reportPlaced = new Set();
  const blocks = analysisOf(holderOf(ws, id));
  ws.focusNext(condensing(ws) ? `condensate-${id}` : `para-${id}-${blocks.length - 1}`);
  ws.render();
  container?.querySelector(`[data-writing="${CSS.escape(id)}"]`)?.scrollIntoView({ block: 'nearest' });
}
