// Codebook: every code with its card (epic A1, option B of the code card
// sketch, locked by Ane on 4 December 2026). The list on the left shows
// which codes are defined; the card on the right holds the name,
// definition, example and coding rule, and is where a code is renamed,
// merged or split. Each change goes to the audit trail.
import { FINAL_TEST } from '../../core/finalTest.js';
import { CHANGE } from '../../core/changes.js';
import { hlName } from '../highlight.js';
import { usesVariables, variableOf, valueNumber, answersWithTwoValues, isOrdinal, questionsOfVariable } from '../../core/variables.js';
import { $, $$, esc } from '../dom.js';
import { keepTyped } from '../typedFields.js';
import { afterPress } from '../afterPress.js';
import { attachCodeSuggest } from '../codeSuggest.js';
import { startOf, startsFromCodebook, groupWords, codebookName, exampleName } from '../../core/methods.js';
import { definesEachCode } from '../../core/kindRules.js';
import { plural } from '../plural.js';
import { waitingAttrs } from '../computerWait.js';
import { memoButtonHtml } from '../memoBlock.js';
import { shownHtml } from '../shownText.js';
import { partsDecorator } from './parts.js';
import { asksBeforeAdding, askBeforeAdding } from './newCodeQuestion.js';
import { selectionHtml, wireSelection } from './selectionRule.js';
import { researchQuestionHtml, wireResearchQuestion, guidelineDue, guidelineTableHtml, codeAgainHtml, wireGuidelineTable, wireBackToTable, BACK_TO_TABLE } from './guidelineRevision.js';
import { defines } from '../../core/overview.js';
import { codeCounts, codeCountWords, countWords } from './codeCount.js';
import { twoCodesHtml } from './codeAnswers.js';
import { wireMergeInto } from './mergeInto.js';
import { sortHtml, wireSort, inChosenOrder, openedClass, openedForReaders, openedWords } from './codeOrder.js';
import { appliedCounts } from './appliedInList.js';
import { canReadWithout } from './answersWithout.js';
import { answersUnderHtml, inKeptOrder, wireAnswersUnder, whatToLookFor, showsAnswersUnder, openedWhileCoding } from './answersUnderCode.js';

// Epic A4: "Bring in a codebook" opens a file picker; the file is read in
// this browser like the interview file, and only the codes, definitions,
// rules and matched example answers are kept. A REFI-QDA codebook (.qdc)
// from NVivo, ATLAS.ti, MAXQDA or QualCoder is read the same way.
export const BRING_IN = `<label class="btn small make fileBtn">Import a codebook
    <input type="file" id="codebookFile" data-focus="bringInBook" accept=".xlsx,.xls,.ods,.csv,.qdc" class="srOnly"></label>`;

// Epic F1: "Share the codebook" opens a panel that says what the file
// holds and saves it to the person's downloads.
// Removal and merge audit (9 Dec): where the route has a Second coder
// step, sharing the codebook happens there, in place, not one step away.
const finalStep = (ws) => (ws.isFinalTest ? ws.routeNav?.steps?.find((s) => s.tool === FINAL_TEST) : null);
const coderStep = (ws) => ws.routeNav?.steps?.find((s) => s.tool === 'intercoder') ?? null;
// Where the partner imports the file: the step that shared it.
const importStep = (ws) => finalStep(ws) ?? coderStep(ws);

function shareButton(ws) {
  const open = ws.bookPanel === 'share';
  return `<button class="btn small${open ? ' on' : ''}" id="shareBook" data-focus="panel-share" aria-expanded="${open}">Share the codebook</button>`;
}

function sharePanel(ws) {
  if (ws.bookPanel !== 'share') return '';
  const { codes, memos, quoting, ownDecided } = ws.shareSummary();
  const tick = quoting ? `<label class="toggle"><input type="checkbox" id="shareQuoting" data-focus="shareQuoting"${ws.shareQuoting ? ' checked' : ''}> Also put in the ${plural(quoting, 'memo')} that ${quoting === 1 ? 'quotes' : 'quote'} an answer</label>
    <p class="small">Left out unless you tick it. The file says which you chose.</p>` : '';
  return `<div class="bookForm sharePanel" role="group" aria-labelledby="shareTitle">
    <h3 id="shareTitle">A codebook file for a second coder</h3>
    <p>It holds your ${plural(codes, ...ws.project.codeNoun)} with their definitions and coding rules, the answer id of each example, your de-identification decisions${memos ? `, your method settings and ${plural(memos, 'memo')} on ${ws.project.codeNoun[1]}` : ' and your method settings'}. Names in it show as placeholders, also the ones not checked yet${ws.project.studiedWords.length ? '; your search terms go as you typed them' : ''}. It never holds the answers themselves, which ${ws.project.codeNoun[1]} you applied to which answers, or the embeddings of the answers.</p>
    ${tick}
    ${ownDecided ? `<p class="small">${plural(ownDecided, 'word or phrase', 'words or phrases')} you typed in yourself on the De-identify step cannot go in without the words themselves. Tell your partner which, so they can add them.</p>` : ''}
    <p data-help="Share with a second coder">Your partner opens the same data file in their own browser and imports this file on the ${esc(importStep(ws)?.label ?? 'Codebook')} step. A fingerprint of the data file goes with it, so their app can check that you both have the same file.</p>
    <div class="nav"><button class="btn small make" id="shareSave" data-focus="shareSave">Export the codebook</button><button class="btn small" id="shareCancel" data-focus="shareCancel">Cancel</button></div>
  </div>`;
}

// The share button and its panel, for the Second coder step.
export const shareHtml = (ws) => `<div class="nav">${shareButton(ws)}${BRING_IN}</div>${sharePanel(ws)}`;

// The route's name for the coding step.
const coding = (ws) => ws.routeNav.nameOf(['readCode'], 'the coding step');

export function bookReportHtml(ws) {
  const r = ws.bookReport;
  if (!r) return '';
  if (r.saved) return `<div class="notice" role="status"><span>Saved “${esc(r.saved)}” to your downloads. Send it to your partner, who imports it on the ${esc(importStep(ws)?.label ?? 'Codebook')} step.</span><button class="btn small" id="reportClose" data-focus="reportClose">Close</button></div>`;
  if (r.error) return `<div class="notice" role="alert"><span>The codebook could not be read: ${esc(r.error)}</span><button class="btn small" id="reportClose" data-focus="reportClose">Close</button></div>`;
  const parts = [r.codes || !r.terms ? `Imported ${plural(r.codes, ...ws.project.codeNoun)} from “${esc(r.fileName)}”${r.added ? `, ${r.added} of them new` : ''}.` : `From “${esc(r.fileName)}”:`];
  if (r.terms) parts.push(`${plural(r.terms, 'search term word')} added to your search terms.`);
  // An example is kept only when its words appear in exactly one answer.
  if (r.examplesFound) parts.push(`${plural(r.examplesFound, 'example')} matched to an answer in this file.`);
  if (r.examplesMissing) parts.push(`${plural(r.examplesMissing, 'example')} did not match exactly one answer in this file, so ${r.examplesMissing === 1 ? 'it was' : 'they were'} left out; you can choose one in the codebook entry.`);
  if (r.grouped) parts.push(`${plural(r.grouped, ...ws.project.codeNoun)} grouped into ${plural(r.categories, groupWords(ws.project.method).one, groupWords(ws.project.method).many)} from ${r.groupedFrom}.`);
  if (r.kept.length) parts.push(`Your own text was kept for the ${r.kept.map(esc).join(', ')}.`);
  if (r.deid?.applied) parts.push(`${plural(r.deid.applied, 'de-identification decision')} came with it and now show in your answers.`);
  if (r.deid?.kept) parts.push(`You had already decided about ${plural(r.deid.kept, 'word')} it covers, so your own decisions were kept.`);
  if (r.otherFile) parts.push('It was made with a different data file, or another version of it. Check with your partner that you both have the same file before you code.');
  if (r.sample) parts.push(`Its reliability sample came with it: the first ${r.sample} answers in the coding order, the same answers your partner codes.`);
  if (r.finalSample) parts.push(`The final test’s sample came with it: ${plural(r.finalSample, 'answer')} to code on the Reliability after coding (final) step.`);
  if (r.otherMethod) parts.push(`It was made for ${esc(r.otherMethod)}; your project uses another method.`);
  return `<div class="notice" role="status"><span>${parts.join(' ')}</span><button class="btn small" id="reportClose" data-focus="reportClose">Close</button></div>`;
}
const PANELS = {
  merge: 'Compare or merge',
  versions: 'Earlier versions',
};

const when = (time) => new Date(time).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

// A definition that only repeats the name does not count (core/overview.js).
function isDefined(ws, code) { return defines(code, ws.project.codeCards.of(code).definition); }

function codeList(ws, shown) {
  // Design round 54: where each code came from, by position, in kinds
  // that start from a codebook (Hsieh and Shannon: supporting evidence and
  // new codes; Fereday and Muir-Cochrane: a priori and data-driven codes).
  const origin = startsFromCodebook(ws.project.method);
  const fromBook = (code) => ws.project.codeCards.of(code).fromCodebook;
  const counts = inKeptOrder(ws, inChosenOrder(ws, codeCounts(ws, ws.project.codeNames()), (item) => item.code));
  // Six-week plan week 3: the origin is said only where the list mixes
  // both kinds; at real size, 91 rows of “added from the answers” told
  // nothing apart. Code names are the person's own (data-own, screenLoad).
  const mixed = origin && counts.some(({ code }) => fromBook(code));
  const row = ({ code, count }) => {
    const on = code === shown;
    return `<button class="bookRow${on ? ' on' : ''}${openedClass(ws, code)}" data-book="${esc(code)}" data-focus="book-${esc(code)}" aria-pressed="${on}">
      <b data-own>${esc(code)}</b>${openedForReaders(ws, code)}<span class="small">${countWords(ws, count)}${mixed && !fromBook(code) && ws.project.categories.top.length ? ' · added from the answers' : ''}</span></button>`;
  };
  const rows = usesVariables(ws.project.method) ? variableRows(ws, counts, shown, row) : origin && !ws.project.categories.top.length ? originRows(counts, row, fromBook) : groupedRows(ws, counts, shown, row);
  const inPlace = openedWhileCoding(ws) && !ws.keepsCodebook(); // compared, not defined
  const undefinedCount = counts.filter(({ code }) => !isDefined(ws, code)).length;
  const note = undefinedCount && !definesEachCode(ws.project.method) ? `${plural(undefinedCount, ...ws.project.codeNoun)} without a definition. Mayring (2019) does not ask for one when categories are formed inductively.` : undefinedCount ? `${plural(undefinedCount, ...ws.project.codeNoun)} still ${undefinedCount === 1 ? 'needs' : 'need'} a definition. ${beforeCoding(ws) ? ws.project.words('Write them before you code: the definition decides which answers get the code.') : definesWhatFits(ws) ? ws.project.words('The definition decides which answers get the code.') : ws.keepsCodebook() && !isTemplate(ws.project.method) ? 'Defining them helps before you send the codebook to a second coder.' : ws.project.words('A definition also helps find answers close to the code.')}` : ws.project.words('Every code has a definition.');
  return `<div class="bookList pane" data-list-key="codes" data-arrows role="group" aria-labelledby="bookCount"><h2 id="bookCount">${showsAnswersUnder(ws) ? openedWords(ws, counts.map(({ code }) => code)) : plural(counts.length, ...ws.project.codeNoun)}</h2>${sortHtml(ws, counts.length)}${inPlace ? '' : `<p class="small" id="bookNote">${note}</p>`}${rows}</div>`;
}

// Plan 9 part 2: where the codes are written first and nothing is coded yet,
// the definitions come before the coding they decide (Mayring 2000, para. 15).
const beforeCoding = (ws) => startsFromCodebook(ws.project.method) && !ws.project.codes.byAnswer.size;

// Mayring: a missing definition is a gap in the coding itself, also after
// coding has begun (2014, step D4.1).
const definesWhatFits = ({ project }) => project.method?.kind === 'mayringDeductive';

// Method review F14: template analysis does not hold coding to agreement
// between coders (King 2012; Braun and Clarke 2021), so its codebook does
// not point towards a second coder and the coding rule is optional.
function isTemplate(method) {
  return method?.id === 'ta' && method.kind === 'codebook';
}

// Design round 54: before there are categories, the codebook's own codes
// first, then those added from the answers, under their own headings.
function originRows(counts, row, fromBook) {
  const book = counts.filter(({ code }) => fromBook(code));
  const data = counts.filter(({ code }) => !fromBook(code));
  if (!book.length || !data.length) return counts.map(row).join('');
  const part = (title, list) => (list.length ? `<h3 class="bookOrigin small">${title} · ${list.length}</h3>${list.map(row).join('')}` : '');
  return part('From your codebook', book) + part('Added from the answers', data);
}

// Re-entry walk (6 Dec): 91 codes in one flat list were five to seven
// screens. With categories, the list follows them, each a fold that opens
// on the code shown; codes in no category come last.
function groupedRows(ws, counts, shown, row) {
  const book = ws.project.categories;
  if (!book.top.length) return counts.map(row).join('');
  const inCategory = (category) => new Set(book.allCodes(category).map((c) => c.toLocaleLowerCase()));
  const fold = (name, list, colour = null) => {
    if (!list.length) return '';
    const open = list.some((c) => c.code === shown);
    return `<details class="bookGroup"${open ? ' open' : ''}><summary><b>${colour ? hlName({ colour: esc(colour), name }) : esc(name)}</b> <span class="small">${plural(list.length, ...ws.project.codeNoun)}</span></summary>${list.map(row).join('')}</details>`;
  };
  const placed = new Set();
  const groups = book.top.map((category) => {
    const names = inCategory(category);
    const list = counts.filter((c) => names.has(c.code.toLocaleLowerCase()));
    for (const c of list) placed.add(c.code);
    return fold(category.name, list, category.colour);
  });
  const loose = counts.filter((c) => !placed.has(c.code));
  return groups.join('') + fold(`In no ${groupWords(ws.project.method).one} yet`, loose);
}

// Design round 48: the codebook as a coding form, a fold per variable
// with its values in their number order, then the yes-or-no codes.
function variableRows(ws, counts, shown, row) {
  const book = ws.project.categories;
  const variables = book.ordered().filter((v) => v.codes.length);
  if (!variables.length) return counts.map(row).join('');
  const byName = new Map(counts.map((c) => [c.code.toLocaleLowerCase(), c]));
  const fold = (title, list, open, count, how = '') => `<details class="bookGroup"${open ? ' open' : ''}><summary><b>${esc(title)}</b> <span class="small">${plural(count, 'value')}${how ? `, ${how}` : ''}</span></summary>${list.join('')}</details>`;
  const html = variables.map((v) => {
    const list = v.codes.map((code) => (byName.has(code.toLocaleLowerCase()) ? row(byName.get(code.toLocaleLowerCase())).replace('<b data-own>', `<b data-own><span class="valueNo">${valueNumber(v, code)}</span> `) : '')).filter(Boolean);
    // Design round 51: an ordinal variable reads lowest to highest.
    if (isOrdinal(v) && list.length > 1) return fold(v.name, ['<span class="small valueEnd">lowest</span>', ...list, '<span class="small valueEnd">highest</span>'], true, list.length, 'in order');
    return fold(v.name, list, true, list.length);
  });
  const loose = counts.filter((c) => !variableOf(ws.project, c.code));
  return html.join('') + (loose.length ? `<details class="bookGroup" open><summary><b>Yes-or-no codes</b> <span class="small">${plural(loose.length, 'code')}</span></summary>${loose.map(row).join('')}</details>` : '');
}

// code: mark the parts of the answer that have it (design round 6).
export function answerLine(ws, id, code = null, marks = {}) {
  const i = ws.indexById.get(id);
  if (i === undefined) return null;
  const answer = ws.answer(i);
  const decorate = code ? partsDecorator(ws, answer, { open: code, sentences: false, only: code, ...marks }) : undefined;
  return { i, html: shownHtml(ws.project, answer, decorate), who: ws.answerSourceHtml(i) };
}

function exampleBox(ws, code) {
  const example = answerLine(ws, ws.project.codeCards.of(code).example);
  const oneTicked = ws.answerTicks?.code === code && ws.answerTicks.ids.size === 1;
  const useTicked = showsAnswersUnder(ws) ? `<div class="nav"><button type="button" class="btn small" id="useTicked" data-focus="useTicked"${oneTicked ? '' : ' disabled'}>Use the ticked answer</button></div>` : '';
  if (!example) return `<div class="example small">No ${exampleName(ws.project.method)} yet.</div>${useTicked}`;
  return `<div class="example"><span class="t">${example.html}</span> <small>${example.who}</small></div>${useTicked}`;
}

// Design round 30: how many answers got the code without being opened, with a way to take them all back. The answers under the code
// say which ones nobody has opened since.
function suggestedLine(ws, code) {
  const all = ws.project.codes.answersWith(code);
  const from = ws.project.suggested.answersFrom(code, all);
  if (!from.length) return '';
  return `<div class="changeLine"><p class="small" tabindex="-1" data-focus="suggestedLine">${plural(all.length, 'answer')}, of which ${appliedCounts(ws, code, from)}</p>
    <div class="nav"><button class="btn small away" id="removeSuggested" data-focus="removeSuggested">${ws.project.words`Remove the code from ${from.length === 1 ? 'this answer' : `these ${from.length} answers`}`}</button></div></div>`;
}

// A2: when the definition or rule last changed, and which answers were
// coded before that. Design round 58: those answers are read again in the
// coding screen, as the item in the list of steps does (one home).
function changeLine(ws, code) {
  const change = ws.project.codeCards.lastChange(code);
  if (change === null || ws.project.codeCards.of(code).versions.length < 2) return ''; // the first definition is not a change
  const open = ws.project.openChanges().find((c) => c.what === CHANGE.DEFINITION && c.label === code);
  const earlier = ws.project.codeCards.earlier(code).length;
  const status = open ? `${plural(open.ids.length, 'answer')} coded before that` : 'every answer was coded or rechecked after that';
  const buttons = [
    open ? `<button class="btn small go" data-recheck data-focus="recheck">Look at ${plural(open.ids.length, 'answer')} again</button>` : '',
    earlier ? panelButton(ws, 'versions') : '',
  ].join('');
  return `<div class="changeLine"><p class="small" tabindex="-1" data-focus="recheckDone">Definition or rule last changed ${esc(when(change))} · ${status}</p>${buttons ? `<div class="nav">${buttons}</div>` : ''}</div>`;
}

function versionList(ws, code) {
  const none = '<span class="small">none</span>';
  const rows = ws.project.codeCards.earlier(code).map((v) => `<div class="version"><b class="small">${esc(when(v.at))}</b>
      <p><span class="small">Definition:</span> ${v.definition ? esc(v.definition) : none}</p>
      <p><span class="small">Coding rule:</span> ${v.rule ? esc(v.rule) : none}</p></div>`).join('');
  return `<div class="bookForm"><p class="small">Earlier versions, newest first.</p>${rows}</div>`;
}

// By name, since the person looks for a code they have in mind. Codes with
// similar answers came first for a while, and unsure readers merged sound
// codes because one stood on top (walk of 28 Dec 2026).
function mergeOptions(ws, code, chosen) {
  return codeCounts(ws, ws.project.codeNames().filter((name) => name !== code))
    .sort((a, b) => a.code.localeCompare(b.code))
    .map((other) => `<option value="${esc(other.code)}"${other.code === chosen ? ' selected' : ''}>${esc(other.code)} (${countWords(ws, other.count)})</option>`).join('');
}

// The code to merge with. Once it is chosen the answers of the two stand side
// by side, in the view the grouping step has for it: the panel that held them
// here was a narrow list with its buttons out of sight (whole-app walk,
// 29 Dec 2026).
function mergePanel(ws, code, other = null) {
  if (ws.project.codeNames().length < 2) return ws.project.words('<p class="small">There is no other code to merge with yet.</p>');
  return `<div class="bookForm" id="mergeForm">
    <label class="small label" for="mergeWith">Compare “${esc(code)}” with</label>
    <div class="nav"><select class="field" id="mergeWith" data-focus="mergeWith"><option value="">${ws.project.words('Choose a code')}</option>${mergeOptions(ws, code, other)}</select>
    <button type="button" class="btn small" id="mergeCancel" data-focus="mergeCancel">Cancel</button></div>
    <p data-help="Merge">The ${ws.project.codeNoun[0]} you merge into keeps its own definition and rule. Its empty fields are filled from the other one, and the audit trail says what was not kept.</p>
  </div>`;
}

const heldAgainst = (ws, code) => (ws.bookPanel === 'merge' ? ws.mergeChosen(code) : null);

// The open code: its answers and its entry, or the two codes compared.
function openCodeHtml(ws, code) {
  const other = heldAgainst(ws, code);
  if (other) return twoCodesHtml(ws, [code, other], { above: mergePanel(ws, code, other), className: ' pane', withAnswers: showsAnswersUnder(ws) });
  return `${showsAnswersUnder(ws) ? answersUnderHtml(ws, code) : ''}${card(ws, code)}`;
}

function panelBody(ws, code) {
  switch (ws.bookPanel) {
    case 'merge': return mergePanel(ws, code);
    case 'versions': return versionList(ws, code);
    default: return '';
  }
}

function panelButton(ws, panel) {
  const label = ws.project.words(PANELS[panel]);
  const open = ws.bookPanel === panel;
  // Look and feel review (6 Dec): the eye means show or hide. Merge opens a
  // small form whose own button does the change, so it is a plain button;
  // the change inside keeps its colour.
  const style = panel === 'merge' ? 'plain' : 'show showHide';
  return `<button class="btn small ${style}${open ? ' on' : ''}" data-panel="${panel}" data-focus="panel-${panel}" aria-expanded="${open}">${esc(label)}</button>`;
}

// Design round 48: in quantitative content analysis the line is a field:
// the variable this code is a value of, or empty for a yes-or-no code.
function variableLine(ws, code) {
  const variable = variableOf(ws.project, code);
  const both = variable ? answersWithTwoValues(ws.project, variable) : 0;
  return `<form class="cardField variableForm" id="variableForm">
    <label for="variableField"><span>Variable</span></label>
    <div class="nav"><input class="field" id="variableField" data-focus="variableField" ${keepTyped(code)} value="${esc(variable?.name ?? '')}" placeholder="Empty: a yes-or-no code" autocomplete="off" aria-describedby="variableNote">
    <button class="btn small make" type="submit" data-focus="variableField">Set</button></div>
    <p class="small" id="variableNote">${variable ? `Value ${valueNumber(variable, code)}${isOrdinal(variable) ? `, ${placeWord(variable, code)}` : ''}; an answer has one value of it.` : 'Present or absent on each answer. Name a variable to make it one of its values.'}${both ? ` <span class="few">${plural(both, 'answer')} coded before ${both === 1 ? 'has' : 'have'} two values of it: code ${both === 1 ? 'it' : 'them'} again.</span>` : ''} ${codeCountWords(ws, code)}.</p>
  </form>${variable ? `${levelLine(variable, code)}${appliesLine(ws, variable)}` : ''}`;
}

// Design round 51: the level of measurement belongs to the variable
// (Stevens 1946; Neuendorf 2017, ch. 5). It is set beside the value's own
// variable field, and the list of values on the left redraws in order at
// once. In order, the value can move up or down; the two values swap
// numbers.
function placeWord(variable, code) {
  const at = variable.codes.findIndex((c) => c.toLocaleLowerCase() === code.toLocaleLowerCase());
  if (at === 0) return 'the lowest';
  if (at === variable.codes.length - 1) return 'the highest';
  return `place ${at + 1} of ${variable.codes.length}, lowest first`;
}

function levelLine(variable, code) {
  const ordinal = isOrdinal(variable);
  const at = variable.codes.findIndex((c) => c.toLocaleLowerCase() === code.toLocaleLowerCase());
  const level = (on, value, label) => `<button type="button" class="${on ? 'on' : ''}" aria-pressed="${on}" data-level="${value}" data-focus="level-${value}">${label}</button>`;
  const move = ordinal && variable.codes.length > 1 ? `<div class="nav valueMove">
      <button type="button" class="btn small" data-move-value="-1" data-focus="moveValue-up" ${at === 0 ? 'disabled' : ''} aria-label="Move “${esc(code)}” up (lower)">Move up</button>
      <button type="button" class="btn small" data-move-value="1" data-focus="moveValue-down" ${at === variable.codes.length - 1 ? 'disabled' : ''} aria-label="Move “${esc(code)}” down (higher)">Move down</button></div>` : '';
  return `<div class="cardField levelField"><span id="levelTitle">Level of measurement of “${esc(variable.name)}”</span>
    <div class="seg" role="group" data-arrows aria-labelledby="levelTitle">${level(!ordinal, 'nominal', 'Values in no order (nominal)')}${level(ordinal, 'ordinal', 'Values in order (ordinal)')}</div>
    ${move}
    <p class="small">Numbers stay with their values, so files you exported keep their meaning.${ordinal ? ' Moving a value swaps its number with its neighbour’s.' : ''}</p>
    <p data-help="Level of measurement">Nominal: the values are kinds, with no order. Ordinal: the values are ranked, lowest first (Stevens 1946). An ordinal variable gets a rank test across groups (Mann-Whitney U or Kruskal-Wallis), weighted kappa and Krippendorff’s alpha with the ordinal metric, and is marked ordinal in the SPSS file. Set it before coding, as part of the codebook (Neuendorf 2017).</p></div>`;
}

// Design round 59: the questions a variable applies to (an open-ended
// survey asks a different thing in each box). Every question by default.
function appliesLine(ws, variable) {
  const questions = [...new Set(ws.answers.map((a) => a.question))].filter((q) => q !== undefined && q !== null && q !== '');
  if (questions.length < 2) return '';
  const chosen = questionsOfVariable(variable);
  const button = (q) => {
    const on = !chosen || chosen.includes(String(q));
    return `<label class="toggle small" title="${esc(ws.corpus.questionName(q))}"><input type="checkbox" data-applies="${esc(String(q))}" data-focus="applies-${esc(String(q))}"${on ? ' checked' : ''}> ${esc(ws.corpus.questionShort(q))}</label>`;
  };
  return `<fieldset class="cardField appliesField"><legend>Questions “${esc(variable.name)}” applies to</legend>
    <div class="tickRow">${questions.map(button).join('')}</div>
    <p data-help="Questions a variable applies to">A variable is coded only on answers to the questions it applies to: its values show on those answers, and its table and agreement count only them (Neuendorf 2017).</p></fieldset>`;
}

function categoryLine(ws, code) {
  if (usesVariables(ws.project.method)) return variableLine(ws, code);
  const category = ws.project.categories.categoryOf(code);
  const where = category ? `in the ${groupWords(ws.project.method).one} ${hlName(category)}` : `not in a ${groupWords(ws.project.method).one} yet`;
  return `<p class="small">${codeCountWords(ws, code)} · ${where}</p>`;
}

// Epic H8: a code started from a computer suggestion says so on its card.
const originLine = (origin) => (origin ? `<p class="small cardOrigin">Started from a computer suggestion: ${esc(origin)}</p>` : '');

// Where the answers without the code stand beside those with it, they are the
// one place to look for more (29 Dec 2026).
const searchFromEntry = (ws, code) => (showsAnswersUnder(ws) && canReadWithout(ws, code) ? '' : `<div class="cardActs nav"><button class="btn small" id="bookClose" data-focus="bookClose" ${waitingAttrs(ws)}>${ws.closeSearchLabel()}</button></div>`);

function card(ws, code) {
  const { definition, rule, source } = ws.project.codeCards.of(code);
  return ws.project.words`<div class="codeCard pane">
    <label class="cardField"><span>Name</span>
      <input class="field" id="cardCodeField" data-focus="cardCodeField" value="${esc(code)}" autocomplete="off" aria-describedby="nameError"></label>
    <p class="formError" id="nameError" role="alert"></p>
    <div class="nav">${panelButton(ws, 'merge')}${memoButtonHtml([{ kind: 'code', ref: code }], ws.memosAbout({ kind: 'code', ref: code }))}</div>
    ${ws.bookPanel === 'merge' ? panelBody(ws, code) : ''}
    ${originLine(ws.project.codeCards.of(code).origin)}
    <label class="cardField"><span>${definesEachCode(ws.project.method) ? 'Definition' : 'Definition (optional)'}</span>
      <textarea class="field" data-card="definition" data-focus="card-definition" rows="3" placeholder="What does this code mean? When does an answer get it?">${esc(definition)}</textarea></label>
    <div class="cardField"><span>${exampleName(ws.project.method) === 'example' ? 'Example' : 'Anchor example'}</span>${exampleBox(ws, code)}</div>
    ${ws.keepsCodebook() || rule ? `<label class="cardField"><span>${isTemplate(ws.project.method) || !definesEachCode(ws.project.method) ? 'Coding rule (optional)' : 'Coding rule'}</span>
      <textarea class="field" data-card="rule" data-focus="card-rule" rows="2" placeholder="For borderline answers: when does it count, and when not?">${esc(rule)}</textarea></label>` : ''}
    ${codingWordsGroup(ws) !== 'inductive' || source ? `<label class="cardField"><span>Source</span>
      <input class="field" data-card="source" data-focus="card-source" value="${esc(source)}" placeholder="Where it comes from: a theory, an earlier study, the interview guide" autocomplete="off"></label>` : ''}
    ${changeLine(ws, code)}
    ${suggestedLine(ws, code)}
    ${['versions'].includes(ws.bookPanel) ? panelBody(ws, code) : ''}
    ${searchFromEntry(ws, code)}
    ${categoryLine(ws, code)}
  </div>`;
}

// Epic K3: a deductive or combined method writes codes into the codebook
// before coding, from theory or a framework.
function defineHtml(ws) {
  if (codingWordsGroup(ws) === 'inductive') return '';
  return `<form class="newTheme defineCode" id="defineCode">
    <input class="field" id="defineField" data-focus="defineField" ${keepTyped()} placeholder="${ws.project.words('A code set in advance')}" aria-label="${ws.project.words`New code for the ${codebookName(ws.project.method)}`}" aria-describedby="defineError" autocomplete="off">
    <button class="btn small make" type="submit" data-focus="defineField">Add ${ws.project.codeNoun[0]}</button>
    <p class="formError" id="defineError" role="alert"></p></form>`;
}

const codingWordsGroup = (ws) => startOf(ws.project.method);

function wireDefine(body, ws) {
  const form = $('#defineCode', body);
  if (!form) return;
  const field = $('#defineField', body);
  const line = $('#defineError', body);
  const add = (name) => {
    try {
      const code = ws.project.defineCode(name);
      ws.say(ws.project.words`Code “${code}” added to the codebook.`);
      ws.changed();
      ws.chooseBookCode(code);
      $('#defineField', ws.container)?.focus(); // ready for the next code
    } catch (error) {
      line.textContent = error.message;
      field.focus();
    }
  };
  form.onsubmit = (event) => {
    event.preventDefault();
    if (asksBeforeAdding(ws, field.value)) askBeforeAdding(ws, line, field.value, { add, back: () => { field.value = ''; field.focus(); } });
    else add(field.value);
  };
  field.oninput = () => { line.textContent = ''; };
}

// The step is called Coding guideline, his word, so a second heading would
// only give it another name.
const codebookHeading = (ws) => (definesWhatFits(ws) ? '' : '<h2 class="toolHead">Codebook</h2>');

// Mayring's guideline while it is revised: every category in one table.
function renderGuidelineRevision(body, ws) {
  body.innerHTML = `${bookReportHtml(ws)}${researchQuestionHtml(ws)}${guidelineTableHtml(ws)}${defineHtml(ws)}${codeAgainHtml(ws)}`;
  $('#reportClose', body)?.addEventListener('click', () => ws.closeBookReport());
  wireResearchQuestion(body, ws);
  wireGuidelineTable(body, ws);
  wireDefine(body, ws);
}

const BACK_TO_CODING = '<span aria-hidden="true">←</span> Back to coding';
const BACK_TO_GROUPING = '<span aria-hidden="true">←</span> Back to grouping';

export function renderCodebookTab(body, ws) {
  const code = ws.shownCode();
  const revising = Boolean(code) && guidelineDue(ws);
  if (revising && !ws.entryOpen) { renderGuidelineRevision(body, ws); return; }
  if (!code) {
    // Round 4, R11: a codebook from theory starts here, so it does not send
    // the person to the coding step first.
    const fromTheory = codingWordsGroup(ws) !== 'inductive';
    const how = fromTheory
      ? ws.project.words('Write the codes from your theory or framework in the field above, one at a time, then write what each one means.')
      : ws.project.words`Codes you add in ${coding(ws)} show here, where you can write what each one means.`;
    body.innerHTML = `${bookReportHtml(ws)}${selectionHtml(ws)}${researchQuestionHtml(ws)}${defineHtml(ws)}<div class="empty">${codebookHeading(ws)}<p>${ws.project.words('No codes yet.')} ${how} If you have a codebook as a spreadsheet, with the columns Code, Definition, Example and Coding rule, you can import it.</p>
      <div class="nav">${fromTheory ? '' : `<button class="btn small go" id="toCode" data-focus="toCode">Go to ${coding(ws)}</button>`}${BRING_IN}</div></div>`;
    $('#toCode', body)?.addEventListener('click', () => ws.showTab('code', 'quote'));
    wireBringIn(body, ws);
    wireDefine(body, ws);
    wireSelection(body, ws);
    wireResearchQuestion(body, ws);
    return;
  }
  const whileCoding = openedWhileCoding(ws);
  if (showsAnswersUnder(ws)) ws.project.openedCodes.add(code);
  const back = ws.openedFromGrouping || whileCoding ? `<button class="btn small back" id="backToCoding" data-focus="backToCoding">${ws.openedFromGrouping ? BACK_TO_GROUPING : BACK_TO_CODING}</button>` : '';
  const head = ws.keepsCodebook()
    ? `<div class="nav">${back}${revising ? BACK_TO_TABLE : codebookHeading(ws)}${whatToLookFor(ws)}</div><div class="nav">${BRING_IN}${coderStep(ws) ? '' : shareButton(ws)}</div>`
    : ws.project.words`<div class="nav">${back}<h2 class="toolHead">Your codes</h2>${whatToLookFor(ws)}<p data-help="Your codes">Read the answers with one code together. To split a code, press the sentences that share an idea of their own (keys: ← and → on a ticked answer), or tick whole answers, and move them to a new code. Show similar answers first puts the answers with the most similar sentences at the top; it finds only some of them, and others there will not fit. An answer with two ideas can keep both codes. “Without this code” lists answers that may say it too. Merge two codes when their answers say the same: sorted by similar codes, codes with similar names and answers stand side by side, and they can still say different things. A code on one answer is not a mistake. Codes keep changing as you code more answers (Charmaz 2014; King 2012; Braun and Clarke 2021).</p></div>`;
  body.innerHTML = `${bookReportHtml(ws)}<div class="cmpTop">${head}</div>
    ${sharePanel(ws)}${selectionHtml(ws)}${revising ? '' : `<div class="bookFields">${researchQuestionHtml(ws)}${whileCoding && !ws.keepsCodebook() ? '' : defineHtml(ws)}</div>`}
    <div class="book bench${showsAnswersUnder(ws) ? ' withAnswers' : ''}">${codeList(ws, code)}${openCodeHtml(ws, code)}</div>`;
  $('#backToCoding', body)?.addEventListener('click', () => (ws.openedFromGrouping ? ws.backToGrouping() : ws.showTab('code', 'quote')));
  wireBringIn(body, ws);
  wireShare(body, ws);
  for (const row of $$('[data-book]', body)) row.onclick = () => ws.chooseBookCode(row.dataset.book);
  wireMerge(body, ws, code);
  if (!heldAgainst(ws, code)) {
    wireEntry(body, ws, code);
    wireAnswersUnder(body, ws, code);
  }
  wireSort(body, ws);
  wireDefine(body, ws);
  wireSelection(body, ws);
  wireResearchQuestion(body, ws);
  wireBackToTable(body, ws);
}

export function wireBringIn(body, ws) {
  const input = $('#codebookFile', body);
  if (!input) return; // no codebook file where the method keeps no codebook
  input.onchange = async () => {
    const [file] = input.files;
    if (file) ws.bringInCodebook(file.name, await file.arrayBuffer());
  };
  $('#reportClose', body)?.addEventListener('click', () => ws.closeBookReport());
}

export function wireShare(body, ws) {
  $('#shareBook', body)?.addEventListener('click', () => ws.showBookPanel('share', 'shareSave'));
  $('#shareCancel', body)?.addEventListener('click', () => ws.showBookPanel('share', 'panel-share'));
  $('#shareQuoting', body)?.addEventListener('change', (event) => { ws.shareQuoting = event.target.checked; });
  $('#shareSave', body)?.addEventListener('click', () => ws.shareCodebook());
}

function wireMerge(body, ws, code) {
  $('#mergeWith', body)?.addEventListener('change', (event) => ws.chooseMerge(code, event.target.value));
  $('#mergeCancel', body)?.addEventListener('click', () => ws.cancelMerge());
  $('#keepBoth', body)?.addEventListener('click', () => ws.keepBothFromEntry(code, heldAgainst(ws, code)));
  wireMergeInto(body, ws);
}

function wireEntry(body, ws, code) {
  for (const button of $$('[data-panel]', body)) {
    const panel = button.dataset.panel;
    const firstFocus = { merge: 'mergeWith', versions: 'panel-versions' }[panel];
    button.onclick = () => {
      ws.showBookPanel(panel, firstFocus);
    };
  }
  // Design round 30: answers close to the code are found on the Suggestions tab (one door).
  $('#bookClose', body)?.addEventListener('click', () => ws.openSuggestions(code));
  $('#removeSuggested', body)?.addEventListener('click', () => ws.removeSuggested(code));

  if ($('#variableField', body)) attachCodeSuggest($('#variableField', body), () => ws.project.categories.ordered().map((c) => c.name));
  $('#variableForm', body)?.addEventListener('submit', (event) => {
    event.preventDefault();
    ws.setVariable(code, $('#variableField', body).value);
  });
  for (const button of $$('[data-level]', body)) button.onclick = () => ws.setLevel(code, button.dataset.level === 'ordinal', button.dataset.focus);
  for (const box of $$('[data-applies]', body)) box.onchange = () => ws.setVariableQuestion(code, box.dataset.applies, box.checked, box.dataset.focus);
  for (const button of $$('[data-move-value]', body)) button.onclick = () => ws.moveValue(code, Number(button.dataset.moveValue), button.dataset.focus);
  const name = $('#cardCodeField', body);
  name.onchange = afterPress(() => {
    const error = ws.renameCodeTo(code, name.value);
    if (!error) return;
    if (!name.isConnected) { ws.say(error); return; } // the press opened another code
    $('#nameError', body).textContent = error;
    name.value = code;
    name.focus();
  });
  name.onkeydown = (event) => {
    if (event.key === 'Enter') { event.preventDefault(); name.blur(); }
    if (event.key === 'Escape') { name.value = code; name.blur(); }
  };

  for (const area of $$('[data-card]', body)) {
    area.oninput = () => ws.draftCard(code, area.dataset.card, area.value);
    area.onchange = () => ws.noteCard(code, area.dataset.card);
  }

  const recheck = $('[data-recheck]', body);
  if (recheck) recheck.onclick = () => {
    const open = ws.project.openChanges().find((c) => c.what === CHANGE.DEFINITION && c.label === code);
    if (open) ws.readChange(open);
  };
}
