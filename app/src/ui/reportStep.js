// Epic D0: the Report step, the last step of every route. It opens on what
// the method ends in (for categories and themes: each one with the quotes
// chosen for it, D1), with the method choices draft beside it (D4). It
// shows on either screen.
import { readyLineHtml, wireReadyLine } from './coding/readyLine.js';
import { $, $$, esc } from './dom.js';
import { plural } from './plural.js';
import { piecesHtml } from './shownText.js';
import { answersFromUnits, answerVectors, blindNumbers } from '../core/answers.js';
import { productName, quotesByCategory, studentsIn, extrasOf, mainOf, MAIN } from '../core/report.js';
import { levelName } from '../core/methods.js';
import { matrixHtml, wordsHtml } from './reportMain.js';
import { extrasHtml } from './reportProducts.js';
import { piecesOfAnswer, piecesText, quotePieces } from '../core/quotes.js';
import { methodDraft, coreqCovered, draftText } from '../core/methodDraft.js';
import { toolOn, routeOf } from '../core/route.js';
import { BUILD_ID } from './version.js';
import { exportsHtml, wireExports } from './reportExports.js';

// The answers and blind student numbers, worked out once per file.
const known = new WeakMap();
function answersOf(ws) {
  let kept = known.get(ws.corpus);
  if (!kept) {
    const answers = answersFromUnits(ws.corpus.units);
    kept = { answers, byId: new Map(answers.map((a) => [a.id, a])), numbers: blindNumbers(answers.map((a) => a.personId)) };
    known.set(ws.corpus, kept);
  }
  return kept;
}

export const groupNamesOf = (ws) => ws.hidden ?? ws.shown ?? [];

function quoteHtml(ws, quote, where) {
  const { byId, numbers } = answersOf(ws);
  const answer = byId.get(quote.answerId);
  if (!answer) return `<li class="reportQuote"><p class="small">This quote is from an answer that is not in the file you have open.</p></li>`;
  const pieces = quotePieces(piecesOfAnswer(ws.project.deid, answer.id, answer.personId, answer.text), quote);
  const groups = groupNamesOf(ws).map((name) => `${esc(name)}: ${esc(answer.background?.[name] || '(none)')}`);
  const key = `${where}-${quote.id}`;
  return `<li class="reportQuote"><blockquote>“${piecesHtml(pieces).trim()}”</blockquote>
    <p class="small cite">Student ${numbers.get(answer.personId)} · ${esc(answer.personId)} in the file${groups.length ? ` · ${groups.join(' · ')}` : ''}</p>
    ${quote.note ? `<p class="small why">Why this quote: ${esc(ws.project.deid.shown(quote.note, null))}</p>` : ''}
    <div class="nav"><button class="btn small go" data-open="${quote.id}" data-focus="open-${key}">Open the answer</button>
    <button class="btn small away" data-out="${quote.id}" data-focus="out-${key}">Take out of the report</button></div></li>`;
}

const quotesHtml = (ws, quotes, where) => (quotes.length
  ? `<ul class="reportQuotes">${quotes.map((q) => quoteHtml(ws, q, where)).join('')}</ul>`
  : '<p class="small">No quotes chosen yet.</p>');

// Design round 14: the report shows the group table of Compare groups
// wherever the route has that step, so results are counted one way.
function extrasFor(project) {
  const extras = extrasOf(project);
  const compares = project.method && routeOf(project).some((s) => s.tool === 'compare');
  return compares && !extras.includes('counts') ? ['counts', ...extras] : extras;
}

function productHtml(ws, context) {
  const extras = extrasHtml(ws, extrasFor(ws.project), context);
  const main = mainOf(ws.project);
  if (main === MAIN.WORDS) return `${wordsHtml(ws, context, (quotes, where) => quotesHtml(ws, quotes, where))}${extras}`;
  const groups = groupsHtml(ws);
  return main === MAIN.MATRIX ? `${matrixHtml(ws, context)}<h4 class="reportPart">Themes with quotes</h4>${groups}${extras}` : `${groups}${extras}`;
}

function groupsHtml(ws) {
  const { project } = ws;
  const { groups, loose } = quotesByCategory(project);
  const personOf = (id) => answersOf(ws).byId.get(id)?.personId;
  const called = project.method?.called ?? 'themes';
  const howTo = '<p class="small">To add a quote, select words in an answer and press <b>Use as quote</b>.</p>';
  if (!groups.length && !loose.length) {
    return `${readyLineHtml(ws, `Your ${called} show here with the quotes you choose. You have no quotes yet: select words in an answer and press Use as quote.`, { tab: 'code' })}<p data-help="Quotes">Your ${esc(called)} show here with the quotes you choose for them. To choose a quote, select words in an answer in any reading step and press Use as quote.</p>`;
  }
  const levels = groups.some((g) => g.depth > 0);
  const book = project.categories;
  const levelOf = (category) => levelName(project.method, book.heightOf(book.topOf(category)), book.depthOf(category));
  const blocks = groups.map(({ category, codes, quotes, number, depth }) => `<section class="reportCat${depth ? ' reportSub' : ''}" aria-labelledby="cat-${category.id}" style="--depth:${depth}">
    <h4 id="cat-${category.id}" role="heading" aria-level="${4 + depth}"><span class="swatch" style="background:var(${category.colour})" aria-hidden="true"></span>${levels ? `${number} ` : ''}${esc(category.name)}${levels && levelOf(category) ? ` <span class="small">(${esc(levelOf(category))})</span>` : ''}</h4>
    <p class="small">${plural(studentsIn(project, category, personOf), 'student')}${codes.length ? ` · codes: ${codes.map(esc).join(', ')}` : ' · no codes yet'}</p>
    ${category.difference ? `<p class="small">What sets it apart: ${esc(category.difference)}</p>` : ''}
    ${quotesHtml(ws, quotes, category.id)}</section>`).join('');
  const rest = loose.length ? `<section class="reportCat" aria-labelledby="cat-loose"><h4 id="cat-loose">Quotes not under any of your ${esc(called)} yet</h4>
    <p class="small">Their answers have no code that is in one of your ${esc(called)}.</p>${quotesHtml(ws, loose, 'loose')}</section>` : '';
  return `${howTo}${blocks}${rest}`;
}

function draftFacts(ws) {
  const { answers } = answersOf(ws);
  return {
    answers: answers.length,
    students: new Set(answers.map((a) => a.personId)).size,
    modelId: ws.corpus.modelId ?? null,
    groupNames: groupNamesOf(ws),
    toolOn: (id) => (ws.project.method ? toolOn(ws.project, id) : false),
    version: BUILD_ID,
  };
}

function draftHtml(ws) {
  const sentences = methodDraft(ws.project, draftFacts(ws));
  const edited = ws.project.report.draft;
  const covered = coreqCovered(sentences);
  return `<summary><h3 id="draftTitle">Methods section draft</h3></summary>
    <p class="small" id="draftHelp">Written from your audit trail; your edits are kept.</p>
    <label class="srOnly" for="draftText">Methods section draft</label>
    <textarea id="draftText" class="field draftText" data-focus="draftText" aria-describedby="draftHelp">${esc(edited ?? draftText(sentences))}</textarea>
    <p data-help="Methods section draft">Covers these COREQ items (Tong and colleagues 2007): ${covered.map((c) => `${c.n} ${esc(c.name.toLowerCase())}`).join('; ')}.</p>
    <div class="nav"><button class="btn small go" id="draftCopy" data-focus="draftCopy">Copy the draft</button>
    ${edited === null ? '' : '<button class="btn small" id="draftAgain" data-focus="draftAgain">Write it again from the audit trail</button>'}</div>`;
}

export function renderReportStep(body, ws) {
  const label = ws.routeNav.step?.label ?? 'Report';
  const { answers, byId, numbers } = answersOf(ws);
  const { deid } = ws.project;
  const context = {
    answers, answersById: byId, numbers, groupNames: groupNamesOf(ws), fileName: ws.fileName ?? '',
    shownAnswer: (a) => piecesText(piecesOfAnswer(deid, a.id, a.personId, a.text)),
    draftFacts: draftFacts(ws),
    vectors: ws.corpus.vectors ? () => answerVectors(answers, ws.corpus.vectors) : null,
  };
  body.innerHTML = `<div class="reportStep">
    <h2 class="toolHead">${esc(label)}</h2>
    <div class="reportCols${mainOf(ws.project) === MAIN.MATRIX ? ' wide' : ''}">
      <section class="box reportProduct" aria-labelledby="productTitle"><h3 id="productTitle" tabindex="-1" data-focus="productTitle">${esc(productName(ws.project))}</h3>${productHtml(ws, context)}</section>
      <details class="box reportDraft reportFold" data-fold="draft"${foldOpen(ws, 'draft')}>${draftHtml(ws)}</details>
    </div>
    <details class="box reportExports reportFold" data-fold="exports"${foldOpen(ws, 'exports')}>${exportsHtml(ws, context)}</details></div>`;
  wireReport(body, ws);
  wireExports(body, ws, context);
}

// Round 9, problem 2: on a narrow screen the results come first and the
// methods section draft is folded under them; on a wide screen the draft
// is open beside the results. The exports are folded at every size: open,
// eight files each with its own check were the most closed doors of any
// screen on a laptop (screen limits, 6 Dec). A section the person opens or
// closes stays so for this visit.
const NARROW = '(max-width: 900px)';
function foldOpen(ws, part) {
  const chosen = ws.reportFolds?.[part];
  const open = chosen ?? (part === 'exports' ? false : !window.matchMedia(NARROW).matches);
  return open ? ' open' : '';
}

function wireReport(body, ws) {
  const { project } = ws;
  wireReadyLine(body, ws);
  for (const fold of $$('[data-fold]', body)) {
    fold.ontoggle = () => { ws.reportFolds = { ...ws.reportFolds, [fold.dataset.fold]: fold.open }; };
  }
  const who = (quote) => ws.quoteWho?.(quote.answerId) ?? `answer ${quote.answerId}`;
  for (const button of $$('[data-out]', body)) {
    button.onclick = () => {
      const quote = project.quotes.byId(button.dataset.out);
      project.removeQuote(quote.id, who(quote));
      ws.focusNext('productTitle');
      ws.say('The quote is out of the report. You can choose it again from the answer.');
      ws.changed();
    };
  }
  for (const button of $$('[data-sheet]', body)) {
    button.onclick = () => { ws.reportSheet = Number(button.dataset.sheet); ws.focusNext(button.dataset.focus); ws.render(); };
  }
  for (const button of $$('[data-open-answer]', body)) {
    button.onclick = () => openQuoted(ws, { answerId: button.dataset.openAnswer, from: 0 });
  }
  for (const button of $$('[data-open]', body)) {
    button.onclick = () => openQuoted(ws, project.quotes.byId(button.dataset.open));
  }
  const draft = $('#draftText', body);
  draft.oninput = () => {
    project.report.draft = draft.value;
    ws.save();
    if (!$('#draftAgain', body)) $('#draftCopy', body).after(againButton(ws));
  };
  $('#draftCopy', body).onclick = async () => {
    try {
      await navigator.clipboard.writeText(draft.value);
      ws.say('The draft is copied. Paste it into your method section.');
    } catch {
      draft.select();
      ws.say('Copying was blocked by the browser. The draft is selected: press Ctrl+C or Command+C.');
    }
  };
  $('#draftAgain', body)?.replaceWith(againButton(ws));
}

// Shown once the person has edited the draft.
function againButton(ws) {
  const again = document.createElement('button');
  again.className = 'btn small';
  again.id = 'draftAgain';
  again.dataset.focus = 'draftAgain';
  again.textContent = 'Write it again from the audit trail';
  again.onclick = () => {
    ws.project.report.draft = null;
    ws.focusNext('draftText');
    ws.say('The draft is written again from your audit trail.');
    ws.changed();
  };
  return again;
}

// Opens the answer a quote is from, in this screen's reading step.
function openQuoted(ws, quote) {
  if (ws.indexById) { ws.go(ws.indexById.get(quote.answerId)); return; }
  const place = ws.corpus.units.filter((u) => u.answerId === quote.answerId);
  let at = 0;
  const paragraph = place.find((u) => { const end = at + u.text.length; const here = quote.from < end; at = end + 2; return here; }) ?? place[0];
  ws.openParagraph(paragraph.id);
}
