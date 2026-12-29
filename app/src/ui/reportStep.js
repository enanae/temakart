// Epic D0: the Report step, the last step of every route. It opens on what
// the method ends in (for categories and themes: each one with the quotes
// chosen for it, D1), with the method choices draft beside it (D4). It
// shows on either screen.
import { stepsEnough } from './enoughForYou.js';
import { aboutCategory, aboutLabel, definitionOf, writesDefinitions } from '../core/themeTexts.js';
import { heldBelow } from '../core/categoryHolds.js';
import { placesAccounts } from '../core/accounts.js';
import { dataShape } from '../core/dataShape.js';
import { hlName } from './highlight.js';
import { readyLineHtml, wireReadyLine } from './coding/readyLine.js';
import { $, $$, esc, formatNumber } from './dom.js';
import { bindChoicePick } from './choicePick.js';
import { studentsOutOf } from './readBase.js';
import { studentsReadForCoding } from '../core/readForCoding.js';
import { plural } from './plural.js';
import { sampleOf, codingCount } from './stepProgress.js';
import { quoteSourceHtml, studentLine } from './quoteSource.js';
import { answersShown, groupNamesOf, groupsBeside, shownId } from './besideAnswers.js';
import { checkWordsHtml, coveredIn, ownHtml, piecesHtml, withUncheckedCovered, wordsReplaced } from './shownText.js';
import { answersFromUnits, answerVectors, blindNumbers, inNumberOrder } from '../core/answers.js';
import { hasLatentThemes } from './coding/categoryViews.js';
import { productName, quotesByCategory, categoriesOfQuote, quoteCandidates, studentsIn, extrasOf, mainOf, leadOf, MAIN } from '../core/report.js';
import { countsSwitchHtml, wireCountsSwitch } from './countsSwitch.js';
import { levelName, propertiesLabel, groupWords } from '../core/methods.js';
import { rememberWayBack } from './writing/wayBack.js';
import { writingHtml, writingSideHtml, wireWriting, writesHere, condensing, condenseHtml, findingHolders, oneAtATime, writingFocusId, writeRowHtml, showAllHtml, writingColumnHtml } from './reportWriting.js';
import { besideThemes, hasRoomForColumn } from './themeColumn.js';
import { codesFoldHtml } from './coding/codesFold.js';
import { wordsHtml } from './reportMain.js';
import { matrixHtml, wireMatrix } from './matrixView.js';
import { extrasHtml } from './reportProducts.js';
import { frequencyTablesHtml } from './frequencyTables.js';
import { ALL as ALL_QUESTIONS } from './coding/variablesView.js';
import { QUOTE_REMINDER } from '../core/deidentify.js';
import { analysisTableHtml, wireAnalysisTable } from './analysisTableView.js';
import { rulesFor, JUDGES } from '../core/kindRules.js';
import { piecesOfAnswer, piecesText, quotePieces, wordsIn } from '../core/quotes.js';
import { placementsOf, endsOf } from '../core/propertyAnswers.js';
import { methodDraft, checklistOf, draftText, placesToWrite } from '../core/methodDraft.js';
import { reportStateHtml, stepsNotStarted, stepsLeftOut } from './reportState.js';
import { toolOn, routeOf } from '../core/route.js';
import { VERSION_NAME } from './version.js';
import { exportsHtml, openCheckHtml, openCheckTitle, wireExports } from './reportExports.js';

// The answers and blind student numbers, worked out once per file.
const known = new WeakMap();
export function answersOf(ws) {
  let kept = known.get(ws.corpus);
  if (!kept) {
    const answers = answersFromUnits(ws.corpus.units);
    kept = { answers, byId: new Map(answers.map((a) => [a.id, a])), numbers: blindNumbers(answers.map((a) => a.personId)), students: new Set(answers.map((a) => a.personId)).size };
    known.set(ws.corpus, kept);
  }
  return kept;
}

export { groupNamesOf };

// A quote that stands under several themes is taken away from one at a time.
function removeHtml(ws, quote, where, key) {
  const several = categoriesOfQuote(ws.project, quote).length > 1;
  const label = several ? `Remove from this ${groupWords(ws.project.method).one}` : 'Remove from the report';
  return `<button class="btn small away" data-out="${quote.id}" data-from="${where}" data-focus="out-${key}">${label}</button>`;
}

function quoteHtml(ws, quote, where) {
  const { byId, numbers } = answersOf(ws);
  const answer = byId.get(quote.answerId);
  if (!answer) return `<li class="reportQuote"><p class="small">This quote is from an answer that is not in the file you have open.</p></li>`;
  const pieces = quotePieces(piecesOfAnswer(ws.project.deid, answer.id, answer.personId, answer.text), quote);
  const key = `${where}-${quote.id}`;
  // One set of buttons in view, for the quote in use (version 1.3): the
  // student line opens the answer, as in the side panel; what changes the
  // report shows when the quote is pointed at or reached with Tab.
  return `<li class="reportQuote"><blockquote>“${piecesHtml(pieces).trim()}”</blockquote>${checkWordsHtml(ws, coveredIn(pieces), key)}
    ${quoteSourceHtml([studentLine(numbers.get(answer.personId), shownId(ws, answer.personId), ws.corpus.questionLabel(answer.question)), ...groupsBeside(ws, answer)].join(' · '), `data-open="${quote.id}" data-focus="open-${key}"`)}
    ${quote.note ? `<p class="small why">Why this quote: ${esc(ws.project.deid.shown(quote.note, null))}</p>` : ''}
    <div class="nav">${removeHtml(ws, quote, where, key)}</div></li>`;
}

const quotesHtml = (ws, quotes, where) => (quotes.length
  ? `<ul class="reportQuotes">${quotes.map((q) => quoteHtml(ws, q, where)).join('')}</ul>`
  : '<p class="small">No quotes chosen yet.</p>');

// Design round 14: the report shows the group table of Compare groups
// wherever the route has that step, so results are counted one way.
// Design round 55: where the kind does not count, the group table waits
// behind the counts switch (Compare groups and the exports still count).
// The memos stand in the panel beside the text, so not once more under it (0 of
// 13 wanted them there). Memos the person has sorted keep their order here.
function memosBeside(ws) {
  const { memoOrder, memoPiles } = ws.project.relations;
  return writesHere(ws) && !memoOrder.length && !Object.keys(memoPiles).length;
}

function extrasFor(ws) {
  const { project } = ws;
  const extras = extrasOf(project).filter((part) => part !== 'counts' || project.countsShown()).filter((part) => part !== 'memos' || !memosBeside(ws));
  const compares = project.method && routeOf(project).some((s) => s.tool === 'compare');
  // Expert review Q10: the frequency tables replace students per group.
  if (mainOf(project) === MAIN.TABLES) return extras;
  return compares && project.countsShown() && !extras.includes('counts') ? ['counts', ...extras] : extras;
}

// While coding is still on the first sample, how far that part is stands
// beside the whole file (plan 5, week 2).
function sampleWords(ws) {
  if (!sampleOf(ws)) return '';
  const { coded, of } = codingCount(ws);
  return `; in the first sample, ${formatNumber(coded)} of ${formatNumber(of)}`;
}

// Plan 4, week 3 (design walk Q3, B): how much of the data the results
// come from, beside their heading, while not every answer is coded.
function codedFromHtml(ws) {
  if (placesAccounts(ws.project.method)) return placedFromHtml(ws);
  const total = ws.answers?.length ?? 0;
  const coded = ws.project.codes.byAnswer.size;
  if (!total || coded >= total) return '';
  return ` <span class="small codedFrom">· from ${formatNumber(coded)} of ${plural(total, 'answer')} coded${sampleWords(ws)}</span>`;
}

function placedFromHtml(ws) {
  const students = new Set((ws.answers ?? []).map((a) => a.personId)).size;
  return ` <span class="small codedFrom">· from ${formatNumber(ws.project.placedStudents().size)} of ${plural(students, 'account')} placed</span>`;
}

// Design round 55 (method review, cause 3): the report opens on the
// kind's own result. Grounded theory leads with the core category and how
// the categories relate; abductive analysis with the surprises for each
// theory brought. The categories with quotes follow.
function productHtml(ws, context) {
  const parts = extrasFor(ws);
  const lead = parts.filter((part) => leadOf(ws.project).includes(part));
  const extras = extrasHtml(ws, parts.filter((part) => !lead.includes(part)), context);
  const first = extrasHtml(ws, lead, context);
  const main = mainOf(ws.project);
  const written = findingsHtml(ws);
  const latent = latentPlaceHtml(ws);
  // Expert review Q10: the tables first, then agreement; the step that
  // counts by group keeps the group tables; quotes are optional.
  if (main === MAIN.TABLES) {
    const groupStep = ws.routeNav?.steps?.find((st) => st.tool === 'compare');
    return `${frequencyTablesHtml(ws)}${extras}
      ${groupStep ? `<p class="small">Tables by group and the tests are in ${groupStep.number ? `step ${groupStep.number}, ` : ''}${esc(groupStep.label)}.</p>` : ''}
      <details class="quotesOptional"${ws.quotesOpen ? ' open' : ''}><summary class="btn small show">Quotes (optional)</summary>${groupsHtml(ws)}</details>`;
  }
  if (main === MAIN.WORDS) return `${latent}${written}${wordsHtml(ws, context, (quotes, where) => quotesHtml(ws, quotes, where))}${extras}`;
  const groups = groupsHtml(ws);
  // One text open, chosen in the column of names: it comes first (backlog 7.8).
  if (writesHere(ws) && oneAtATime(ws) && hasRoomForColumn()) return `${written}${groups}${latent}${first}${extras}`;
  if (main === MAIN.MATRIX) return `${latent}${written}<h4 class="reportPart">Themes with quotes</h4>${groups}${extras}`;
  return lead.length || latent || written ? `${latent}${written}${first}<h4 class="reportPart">${esc(capitalised(ws.project.method?.called ?? 'categories'))} with quotes</h4>${groups}${extras}` : `${groups}${extras}`;
}
// Design round 55, part 2: the kind's own result, written with the same
// tool as each category's analysis (storyline, each theory's surprises,
// the matrix's interpretation, each search term's meaning).
function findingsHtml(ws) {
  const focus = writingFocusId(ws);
  const rows = findingHolders(ws).filter(({ holder }) => oneAtATime(ws) && holder.id !== focus);
  const open = findingHolders(ws).filter(({ holder }) => !oneAtATime(ws) || holder.id === focus);
  return `${rows.length && writeRowHtml(ws, rows[0].holder, '') ? `<ol class="writeRows">${rows.map(({ holder }) => writeRowHtml(ws, holder, esc(holder.name))).join('')}</ol>` : ''}${open.map(({ subject, holder }, i) => `<section class="reportCat finding${ws.themeInWork === holder.id ? ' writing' : ''}" aria-labelledby="finding-${i}" data-writing="${esc(holder.id)}">
    <h4 id="finding-${i}">${esc(ws.project.deid.shown(holder.name, null))}</h4>
    ${writingHtml(ws, holder, answersOf(ws), subject.prompt)}</section>`).join('')}`;
}

// Plan 5, week 4 (method teacher): the report leads with the latent themes,
// so their place is there also before one is named, with the way to it.
function latentPlaceHtml(ws) {
  if (!hasLatentThemes(ws) || ws.project.findings.themes.length || !ws.project.categories.top.length) return '';
  return `<section class="reportCat latentPlace" aria-labelledby="latentPlace"><h4 id="latentPlace">Themes (latent)</h4>
    <p class="small">No theme named yet. A theme links the categories by their underlying meaning (Graneheim and Lundman 2004).</p>
    <div class="nav"><button class="btn small go" id="nameTheme" data-focus="nameTheme">Name a theme</button></div></section>`;
}

function openLatentThemes(ws) {
  ws.routeNav.open(ws.routeNav.steps.findIndex((step) => step.tool === 'categories'), ws);
  ws.showCategoryView('themes');
}
const capitalised = (text) => text.charAt(0).toUpperCase() + text.slice(1);

// Design round 44: a grounded theory category shows its definition and
// its properties with their ranges; other methods what sets it apart.
// Design round 77: each property says how many answers show it, and
// quotes the first answer placed at each end of its range, so the reader
// sees where in the data the dimension comes from.
function categoryText(ws, category) {
  const { project } = ws;
  if (!propertiesLabel(project.method)) {
    const about = aboutCategory(project.method, category);
    const missing = writesDefinitions(project.method) && !definitionOf(category) ? '<p class="small">No definition yet</p>' : '';
    return about ? `<div class="written"><b>${aboutLabel(project.method, category)}</b><p data-own>${ownHtml(ws, about)}</p>${missing}</div>` : missing;
  }
  const properties = project.categories.propertiesOf(category);
  const range = (p) => (p.from.trim() || p.to.trim() ? `: from ${ownHtml(ws, p.from.trim() || '…')} to ${ownHtml(ws, p.to.trim() || '…')}` : '');
  const { byId } = answersOf(ws);
  const quote = (id) => { const a = byId.get(id); return a ? `“${esc(piecesText(piecesOfAnswer(project.deid, a.id, a.personId, a.text)).trim())}”` : ''; };
  const evidence = (p) => {
    const placed = placementsOf(project.judgements, category, p).length;
    if (!placed) return '';
    const ends = endsOf(project.judgements, category, p);
    const at = [ends.from && `${ownHtml(ws, p.from.trim())}: ${quote(ends.from)}`, ends.to && `${ownHtml(ws, p.to.trim())}: ${quote(ends.to)}`].filter(Boolean);
    return ` (${plural(placed, 'answer')})${at.length ? `<br>${at.join('<br>')}` : ''}`;
  };
  return `${category.difference?.trim() ? `<p class="small">Definition: ${ownHtml(ws, category.difference)}</p>` : ''}
    ${properties.length ? `<p class="small">${propertiesLabel(project.method)}:</p><ul class="small reportProps">${properties.map((p) => `<li>${ownHtml(ws, p.name)}${range(p)}${evidence(p)}</li>`).join('')}</ul>` : ''}`;
}

function groupsHtml(ws) {
  const { project } = ws;
  const { groups, loose } = quotesByCategory(project);
  const personOf = (id) => answersOf(ws).byId.get(id)?.personId;
  const called = project.method?.called ?? 'themes';
  if (!groups.length && !loose.length) {
    return `${readyLineHtml(ws, `No ${called} yet to choose quotes for.`)}<p data-help="Quotes">Under each of your ${esc(called)}, Choose quotes lists the answers and coded words that carry its ${project.codeNoun[1]}. Use as quote keeps the whole passage shown. To quote only some words, select them in an answer in any reading step and press Use as quote there.</p>`;
  }
  const levels = groups.some((g) => g.depth > 0);
  const writes = writesHere(ws);
  const book = project.categories;
  const base = studentsReadForCoding(project, answersOf(ws).answers).size;
  const levelOf = (category) => levelName(project.method, book.heightOf(book.topOf(category)), book.depthOf(category));
  // Round 16, cause 3: one theme written at a time, the others one line each.
  const focus = writes ? writingFocusId(ws) : null;
  const short = (g) => writes && oneAtATime(ws) && g.category.id !== focus;
  const nameOf = ({ category, number }) => hlName(category, `${levels ? `${number} ` : ''}${ownHtml(ws, category.name)}`);
  const blocks = groups.map((g) => (short(g) ? `<ol class="writeRows">${writeRowHtml(ws, g.category, nameOf(g), g.depth)}</ol>` : sectionOf(g))).join('').replace(/<\/ol><ol class="writeRows">/g, '').replace(/<ol class="writeRows"><\/ol>/g, '');
  function sectionOf({ category, codes, quotes, number, depth }) { return `<section class="reportCat${depth ? ' reportSub' : ''}${writes && ws.themeInWork === category.id ? ' writing' : ''}" aria-labelledby="cat-${category.id}" style="--depth:${depth}" data-writing="${category.id}">
    <h4 id="cat-${category.id}" role="heading" aria-level="${4 + depth}">${hlName(category, `${levels ? `${number} ` : ''}${ownHtml(ws, category.name)}`)}${levels && levelOf(category) ? ` <span class="small">(${esc(levelOf(category))})</span>` : ''}</h4>
    ${factsHtml(category, codes)}
    ${categoryText(ws, category)}
    ${writes ? writingHtml(ws, category, answersOf(ws)) : `${quotesHtml(ws, quotes, category.id)}${chooseQuotesHtml(ws, category)}`}</section>`; }
  function factsHtml(category, codes) {
    const facts = [project.countsShown() ? studentsOutOf(studentsIn(project, category, personOf), base) : '', codes.length ? '' : esc(heldBelow(project, category)) || project.words('No codes yet'), ws.categoryQuestions?.(category) ?? ''].filter(Boolean);
    return `<div class="themeFacts">${codesFoldHtml(ws, codes, (code) => project.deid.shown(code, null))}${facts.length ? `<p class="small">${facts.join(' · ')}</p>` : ''}</div>`;
  }
  const rest = loose.length ? project.words`<section class="reportCat" aria-labelledby="cat-loose"><h4 id="cat-loose">Quotes not under any of your ${esc(called)} yet</h4>
    <p class="small">${placesAccounts(project.method) ? `The student’s account is not placed in one of your ${esc(called)}.` : `Their answers have no code that is in one of your ${esc(called)}.`}</p>${quotesHtml(ws, loose, 'loose')}</section>` : '';
  return `${blocks}${rest}`;
}

// Design round 28 (round 11, problem 3): quotes are chosen here, under
// the category they are for, from the passages that carry its codes.
const SHOWN_WORDS = 60;
function chooseQuotesHtml(ws, category) {
  const open = ws.reportChoosing === category.id;
  const button = `<div class="nav"><button class="btn small show" data-choose-quotes="${category.id}" data-focus="choose-${category.id}" aria-expanded="${open}">Choose quotes</button></div>`;
  if (!open) return button;
  const { byId } = answersOf(ws);
  const { passages, more } = quoteCandidates(ws.project, category, (id) => byId.get(id)?.text ?? null, { inOrder: (ids) => inNumberOrder(ids, answersOf(ws)) });
  if (!passages.length) return ws.project.words`${button}<p class="small">No answers to quote: every passage with these codes is a quote already, or the codes have not been applied yet.</p>`;
  const items = passages.map((p) => {
    const answer = byId.get(p.answerId);
    const words = piecesText(quotePieces(piecesOfAnswer(ws.project.deid, answer.id, answer.personId, answer.text), p)).trim().split(/\s+/);
    const shown = words.length > SHOWN_WORDS ? `${words.slice(0, SHOWN_WORDS).join(' ')} …` : words.join(' ');
    const key = `${p.answerId}|${p.from}|${p.to}`;
    return `<li class="reportQuote"><blockquote>“${esc(shown)}”</blockquote>
      <div class="nav"><button class="btn small make" data-pick-quote="${esc(key)}" data-focus="pick-${esc(key)}">Use as quote</button>
      <button class="btn small go" data-open-answer="${esc(p.answerId)}">Open the answer</button></div></li>`;
  }).join('');
  return `${button}<p class="small">Use as quote keeps the whole passage. To quote fewer words, open the answer and select them.</p>
    <p class="small quoteReminder">${QUOTE_REMINDER}</p>
    <ul class="reportQuotes toChoose">${items}</ul>${more ? `<p class="small">${plural(more, 'more passage')} after these.</p>` : ''}`;
}

// light: without the steps not started (design round 51: a step's Help asks
// for its own sentences only).
export function draftFacts(ws, { light = false } = {}) {
  const { answers } = answersOf(ws);
  return {
    answers: answers.length,
    texts: answers.map((a) => ({ id: String(a.id), text: a.text })), // design round 64: meaning units and the residue
    students: new Set(answers.map((a) => a.personId)).size,
    shape: dataShape(answers), // design round 59: what the kind can claim on short survey answers
    modelId: ws.corpus.modelId ?? null,
    groupNames: groupNamesOf(ws),
    consent: ws.consent ?? null,
    toolOn: (id) => (ws.project.method ? toolOn(ws.project, id) : false),
    version: VERSION_NAME,
    wordsReplaced: light ? undefined : wordsReplaced(ws),
    notDone: light ? [] : stepsNotStarted(ws),
    leftOut: light ? [] : stepsLeftOut(ws),
    enough: light ? [] : stepsEnough(ws),
  };
}

function draftHtml(ws) {
  const sentences = methodDraft(ws.project, draftFacts(ws));
  const edited = ws.project.report.draft;
  const list = checklistOf(ws.project, sentences);
  return `<h3 id="draftTitle">Methods section draft</h3>
    <p class="small" id="draftHelp">Written from your audit trail; your edits are kept.</p>
    <label class="srOnly" for="draftText">Methods section draft</label>
    <textarea id="draftText" class="field draftText" data-focus="draftText" aria-describedby="draftHelp">${esc(edited ?? draftText(sentences))}</textarea>
    ${placesHtml(edited ?? draftText(sentences))}
    <p data-help="Methods section draft">Covers ${esc(list.name)}: ${list.covered.map((c) => `${c.n} ${esc(c.name.toLowerCase())}`).join('; ') || 'none yet'}.${list.missing.length ? ` Not yet: ${list.missing.map((c) => `${c.n} ${esc(c.name.toLowerCase())}`).join('; ')}.` : ''}</p>
    <div class="nav"><button class="btn small${draftFacts(ws).notDone.length ? '' : ' go'}" id="draftCopy" data-focus="draftCopy">Copy the draft</button>
    ${edited === null ? '' : '<button class="btn small" id="draftAgain" data-focus="draftAgain">Write it again from the audit trail</button>'}</div>`;
}

// Backlog 6.9 (report checklist, merged into the draft): how many parts in
// [brackets] are left for the person to write, and Find next selects the
// next one in the draft, as a find bar would.
function placesHtml(text) {
  const n = placesToWrite(text).length;
  return `<p class="sampleLine small" id="draftPlaces" role="status">${n ? `<span>${n} ${n === 1 ? 'part' : 'parts'} in [brackets] for you to write.</span> <button class="btn small" id="draftFind" data-focus="draftFind">Find next</button>` : '<span>No parts in [brackets] left to write.</span>'}</p>`;
}

// Plan 6, week 2: the framework matrix stands over the text and its side
// panel, in the step's whole width.
const matrixFirst = (ws) => mainOf(ws.project) === MAIN.MATRIX;

const productHeadHtml = (ws, switches) => `<div class="productHead"><h3 id="productTitle" tabindex="-1" data-focus="productTitle">${esc(productName(ws.project))}${codedFromHtml(ws)}</h3>${switches}</div>`;

// Read all stands under the names, or on top where there is no column of them.
const readAllHeadHtml = (ws) => (hasRoomForColumn() ? '' : `<div class="productHead">${showAllHtml(ws)}</div>`);

// What the results rest on stands under the text (backlog 7.8; 15.1): over it, a
// line of headings, counts and switches came before the writing.
function writingFootHtml(ws) {
  const from = codedFromHtml(ws).replace(/^[^·]*·\s*from/, '<span class="small codedFrom">Written from');
  return `<div class="writingFoot">${from}${countsSwitchHtml(ws)}${reportStateHtml(ws)}</div>`;
}

// The names, the text being written and its evidence, side by side. What the
// project still lacks comes after the text (backlog 7.8).
const withWritingSide = (ws, textHtml) => besideThemes(writingColumnHtml(ws), `<div class="report2">${textHtml}
      <aside class="side reportSide" id="reportSide" aria-label="Coded answers and memos">${writingSideHtml(ws, answersOf(ws))}</aside></div>`);

// The panel stays where the person had scrolled it while the page is drawn
// again, as long as it shows the same list for the same theme.
function panelPlace(body) {
  const listShown = () => $('#reportSide [data-list]', body)?.dataset.list;
  const [list, at] = [listShown(), $('#reportSide', body)?.scrollTop];
  return () => { if (at && listShown() === list) $('#reportSide', body).scrollTop = at; };
}

export function renderReportStep(body, ws) {
  const label = ws.routeNav.step?.label ?? 'Report';
  const context = contextOf(ws);
  const panelAt = panelPlace(body);
  body.innerHTML = withUncheckedCovered(ws, () => `<div class="reportStep">
    <h2 class="toolHead">${esc(label)}</h2>
    ${matrixFirst(ws) ? matrixHtml(ws, context) : ''}
    ${condensing(ws) && !writesHere(ws) ? condenseEmptyHtml(ws)
    : condensing(ws) ? `${readAllHeadHtml(ws)}${withWritingSide(ws, `<section class="reportProduct condense" aria-label="${esc(label)}">${condenseHtml(ws)}</section>`)}`
    : writesHere(ws) ? `${readAllHeadHtml(ws)}
      ${withWritingSide(ws, `<section class="reportProduct" aria-label="${esc(label)}">${productHtml(ws, context)}${writingFootHtml(ws)}</section>`)}
      <p data-help="Analysis">Under each of your ${esc(ws.project.method?.called ?? 'themes')}, write what it shows, with its quotes inside the text${ws.project.method?.id === 'ta' ? ' (Braun and Clarke 2006: extracts embedded in an analytic narrative)' : ''}. The panel beside shows what there is to write from. Press a sentence and it is quoted where your cursor was, after the sentence you are in. Press the next sentence of the same answer to quote both; words left out between two sentences are marked with […]. Press a quote in the text to see the whole answer and to change what is quoted. Use in the text copies a memo in as a paragraph you can edit, and the memo stays as written. Quotes stay linked to their answers, so placeholders from De-identify show in them. Findings as text, under Draft and exports, saves it all for Word.</p>`
    : `<section class="reportProduct" aria-labelledby="productTitle">${productHeadHtml(ws, mainOf(ws.project) === MAIN.TABLES ? '' : countsSwitchHtml(ws))}${reportStateHtml(ws)}${productHtml(ws, context)}</section>`}
</div>`);
  wireReport(body, ws);
  wireMatrix(body, ws, context, (make) => withUncheckedCovered(ws, make));
  if (writesHere(ws)) wireWriting(body, ws, answersOf(ws), (answerId) => openQuoted(ws, { answerId, from: 0 }));
  panelAt();
}

// Malterud's condensation before any code group exists (rule 0, show, don't
// tell): the shape of the step drawn empty, a condensate box beside an
// empty column of meaning units, and the step that makes code groups.
// Walk round 17: grey bars read as loading (the skeleton-screen
// convention), so the boxes are drawn as empty pages: ruled lines to write
// on, each named in the field's word (dashes mean the computer suggests).
function condenseEmptyHtml(ws) {
  const g = groupWords(ws.project.method);
  const lines = (n) => '<span class="ghostLine"></span>'.repeat(n);
  const slot = (n) => `<span class="ghostName">${esc(g.One)}</span><div class="ghostBox"><span class="ghostName">Condensate</span>${lines(n)}</div>`;
  return `${readyLineHtml(ws, `No ${g.many} yet.`)}
    <div class="report2 condenseEmpty" aria-hidden="true">
      <div class="reportProduct">${slot(3)}${slot(2)}</div>
      <div class="side reportSide"><span class="ghostName">Meaning units</span>${Array.from({ length: 4 }, () => `<div class="ghostUnit">${lines(2)}</div>`).join('')}</div>
    </div>`;
}

// Design round 35 (round 12, cause 4): the methods section draft and the
// exports belong to the project, not to the last step. They are one sheet,
// "Draft and exports", opened from the side list on every step (and from
// the Report step). draw() draws the sheet again after a change in it.
// The answers in it are as a reader sees what stands beside them.
function contextOf(ws) {
  const { answers: asInFile, numbers } = answersOf(ws);
  const answers = answersShown(ws, asInFile);
  const byId = new Map(answers.map((a) => [a.id, a]));
  return {
    questionLabel: (question) => ws.corpus.questionLabel(question), answers, asInFile, answersById: byId, numbers, groupNames: groupNamesOf(ws), fileName: ws.fileName ?? '',
    shownAnswer: (a) => piecesText(piecesOfAnswer(ws.project.deid, a.id, a.personId, a.text)),
    draftFacts: draftFacts(ws),
    vectors: ws.corpus.vectors ? () => answerVectors(answers, ws.corpus.vectors) : null,
  };
}

// Design round 64 (Q7): the analysis table shows where the kind judges
// parts of answers (meaning units), in every content analysis and the
// other kinds that code text.
export const showsTable = (ws) => Boolean(ws.project.method) && rulesFor(ws.project).judges === JUDGES.PART;

// Plan 5, week 5: on a coded project the exports stood under a draft and an
// analysis table of 1,114 rows, 16 laptop screens down. The sheet now shows
// one of its parts at a time, and opens on the exports, or on the part last
// open on this visit.
const OUTPUTS = Object.freeze({
  exports: { label: 'Exports', html: (ws, context) => `<section class="reportExports">${exportsHtml(ws, context)}</section>`, wire: wireExports },
  draft: { label: 'Methods section draft', html: (ws) => `<section class="reportDraft">${draftHtml(ws)}</section>`, wire: (box, ws, context, after) => wireDraft(box, ws, after) },
  table: {
    label: 'Analysis table',
    shown: showsTable,
    html: (ws, context) => `<section class="reportTable" id="analysisTable" aria-labelledby="tableHead">${withUncheckedCovered(ws, () => analysisTableHtml(ws, context))}</section>`,
    wire: wireAnalysisTable,
  },
});

const outputsOf = (ws) => Object.keys(OUTPUTS).filter((id) => OUTPUTS[id].shown?.(ws) ?? true);
const openOutput = (ws) => (outputsOf(ws).includes(ws.outputsPart) ? ws.outputsPart : 'exports');

function outputTabsHtml(ws, open) {
  const tab = (id) => `<button role="tab" id="output-${id}" class="${id === open ? 'on' : ''}" aria-selected="${id === open}" aria-controls="outputPart" data-output="${id}" data-focus="output-${id}">${OUTPUTS[id].label}</button>`;
  return `<div class="seg outputTabs" role="tablist" aria-label="Draft and exports" data-arrows>${outputsOf(ws).map(tab).join('')}</div>`;
}

export function renderOutputs(box, ws, draw) {
  const context = contextOf(ws);
  const open = openOutput(ws);
  const check = open === 'exports' ? openCheckHtml(ws, context) : '';
  box.innerHTML = check
    ? `<h2 tabindex="-1" data-focus="checkTitle">${esc(openCheckTitle(ws))}</h2>${check}`
    : `<h2 tabindex="-1">Draft and exports</h2>
    ${outputTabsHtml(ws, open)}
    <div id="outputPart" role="tabpanel" aria-labelledby="output-${open}">${OUTPUTS[open].html(ws, context)}</div>`;
  // The heading moves into the sheet's bar (sheetBar), outside this box.
  const sheet = box.parentElement ?? box;
  const after = (focus) => { draw(); if (focus) sheet.querySelector(`[data-focus="${CSS.escape(focus)}"]`)?.focus(); };
  for (const tab of $$('[data-output]', box)) {
    tab.onclick = () => { ws.outputsPart = tab.dataset.output; after(tab.dataset.focus); };
  }
  OUTPUTS[open].wire(box, ws, context, after);
}

function wireReport(body, ws) {
  const { project } = ws;
  wireCountsSwitch(body, ws);
  wireReadyLine(body, ws);
  // Expert review Q10: the question of the frequency tables, and whether
  // the quotes are open, kept while the step redraws.
  for (const product of $$('.reportProduct', body)) bindChoicePick(product, 'question', (value, focus) => { ws.variableQuestion = value; ws.focusNext(focus); ws.render(); });
  const optional = $('.quotesOptional', body);
  if (optional) optional.ontoggle = () => { ws.quotesOpen = optional.open; };
  const who = (quote) => ws.quoteWho?.(quote.answerId) ?? `answer ${quote.answerId}`;
  for (const button of $$('[data-out]', body)) {
    button.onclick = () => {
      const quote = project.quotes.byId(button.dataset.out);
      const category = project.categories.byId(button.dataset.from);
      const stays = Boolean(category) && project.removeQuoteFrom(category, quote.id, who(quote));
      if (!category) project.removeQuote(quote.id, who(quote));
      ws.focusNext(writesHere(ws) ? 'sideView-answers' : 'productTitle');
      ws.say(stays ? `Removed the quote from “${category.name}”. It is still in the report elsewhere.` : 'Removed the quote from the report. You can choose it again from the answer.');
      ws.changed();
    };
  }
  for (const b of body.querySelectorAll('[data-by-group]')) b.onclick = () => { ws.reportByGroup = b.dataset.byGroup === '1'; ws.focusNext(`byGroup-${b.dataset.byGroup}`); ws.render(); };
  const allCodes = $('#reportAllCodes', body);
  if (allCodes) allCodes.onclick = () => { ws.reportAllCodes = !ws.reportAllCodes; ws.focusNext('reportAllCodes'); ws.render(); };
  for (const button of $$('[data-choose-quotes]', body)) {
    button.onclick = () => {
      ws.reportChoosing = ws.reportChoosing === button.dataset.chooseQuotes ? null : button.dataset.chooseQuotes;
      ws.focusNext(button.dataset.focus);
      ws.render();
    };
  }
  for (const button of $$('[data-pick-quote]', body)) {
    button.onclick = () => {
      const [answerId, from, to] = button.dataset.pickQuote.split('|');
      const answer = answersOf(ws).byId.get(answerId);
      const place = { answerId, personId: answer.personId, from: Number(from), to: Number(to), theme: ws.reportChoosing };
      const words = wordsIn(piecesText(quotePieces(piecesOfAnswer(project.deid, answerId, answer.personId, answer.text), place)));
      project.chooseQuote(place, { who: ws.quoteWho?.(answerId) ?? `answer ${answerId}`, words });
      ws.focusNext(`choose-${ws.reportChoosing}`);
      ws.changed();
      ws.say(`Kept as a quote for the report (${project.quotes.size} so far).`);
    };
  }
  for (const button of $$('[data-open-answer]', body)) {
    button.onclick = () => openQuoted(ws, { answerId: button.dataset.openAnswer, from: 0 });
  }
  for (const button of $$('[data-open]', body)) {
    button.onclick = () => openQuoted(ws, project.quotes.byId(button.dataset.open));
  }
  $('#nameTheme', body)?.addEventListener('click', () => openLatentThemes(ws));
  for (const button of $$('.notCheckedTag', body)) {
    button.onclick = () => ws.routeNav.open(Number(button.dataset.step), ws);
  }
}

function wireDraft(body, ws, after) {
  const { project } = ws;
  const draft = $('#draftText', body);
  const wireFind = () => {
    const find = $('#draftFind', body);
    if (!find) return;
    find.onclick = () => {
      const places = placesToWrite(draft.value);
      if (!places.length) return;
      const next = places.find((p) => p.from >= draft.selectionEnd) ?? places[0];
      draft.focus();
      draft.setSelectionRange(next.from, next.to);
    };
  };
  wireFind();
  draft.oninput = () => {
    project.report.draft = draft.value;
    ws.save();
    // The count follows the writing; the line keeps its place.
    const line = $('#draftPlaces', body);
    const fresh = placesHtml(draft.value);
    if (line && line.outerHTML !== fresh) { line.outerHTML = fresh; wireFind(); }
    if (!$('#draftAgain', body)) $('#draftCopy', body).after(againButton(ws, after));
  };
  $('#draftCopy', body).onclick = async () => {
    try {
      await navigator.clipboard.writeText(draft.value);
      ws.say('The draft is copied. Paste it into your methods section.');
    } catch {
      draft.select();
      ws.say('Copying was blocked by the browser. The draft is selected: press Ctrl+C or Command+C.');
    }
  };
  $('#draftAgain', body)?.replaceWith(againButton(ws, after));
}

// Shown once the person has edited the draft.
function againButton(ws, after) {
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
    after('draftText');
  };
  return again;
}

// Opens the answer a quote is from, in this screen's reading step.
function openQuoted(ws, quote) {
  rememberWayBack(ws);
  globalThis.scrollTo?.(0, 0); // the way back is in the head of the step
  if (ws.indexById) { ws.go(ws.indexById.get(quote.answerId)); return; }
  const place = ws.corpus.units.filter((u) => u.answerId === quote.answerId);
  let at = 0;
  const paragraph = place.find((u) => { const end = at + u.text.length; const here = quote.from < end; at = end + 2; return here; }) ?? place[0];
  ws.openParagraph(paragraph.id);
}
