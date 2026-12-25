// Read and code: one whole answer at a time, without the student's group
// and without the computer's suggestions, given the reader's own codes.
// Keys: J next in mixed order, K back, D next most different, each shown
// on its button. K is Back here, as in every step (round 4, R10).
// The move buttons sit at the top of the answer, so they stay in place
// whatever the answer's length; on a phone they sit in a bar at the bottom.
import { HELP } from '../../core/project.js';
import { surpriseHtml, wireSurprise } from '../surprise.js';
import { changeHtml, wireChange, CHANGE_SCOPE } from './changeBar.js';
import { codingWords, codesWholeAnswers } from '../../core/methods.js';
import { $, $$, esc } from '../dom.js';
import { keepAnswer } from '../keepDraft.js';
import { attachCodeSuggest } from '../codeSuggest.js';
import { plural } from '../plural.js';
import { shownHtml } from '../shownText.js';
import { whyState, whyCentre, wireWhy, renderInPlace } from './whyThese.js';
import { mapOn, wireViewSwitch, renderReadingMap } from '../../map/readingMap.js';
import { answerSource } from '../../map/mapSources.js';
import { partsDecorator } from './parts.js';
import { MODES } from '../../core/familiarisation.js';
import { medianInterviewWords } from '../../core/overview.js';
import { UNNAMED } from '../../core/patterns.js';
import { SAMPLE } from '../../core/theoreticalSampling.js';
import { SURPRISE_SCOPE } from '../../core/theories.js';
import { RELIABILITY, bookChangesSinceTest } from '../../core/coders.js';
import { agreementRule, AGREEMENT } from '../../core/kindRules.js';
import { FINAL_TEST, atLatestTest } from '../../core/finalTest.js';
import { asksBeforeAdding, askBeforeAdding } from './newCodeQuestion.js';
import { toolOn } from '../../core/route.js';
import { machineViewHtml, wireMachineView } from './machineView.js';
import { chosenUnitHtml, partUnitsHtml, unitCountsHtml, notRelevantHtml, openNotRelevant, wireUnits, condenses } from './meaningUnitsView.js';
import { openUnit, unitButtonOf } from '../selectionBar.js';
import { usesVariables, variableOf } from '../../core/variables.js';
import { key, partKey, wirePartLinks, wireParts } from './readCode/partsWiring.js';
import { acrossLine, pageTabs, placeScopeOnPhone, questionScope, studentPages, thisStudent } from './readCode/scope.js';
import { moreLinesHtml, scrollAnswerBox, wireAnswerBox } from './readCode/answerBox.js';
import { answerHead } from './readCode/answerHead.js';
import { codeWhatHtml, sentenceAfter, wireCodeWhat } from './readCode/chosenPart.js';
import { waitsForPart } from './readCode/unitFirst.js';
import { answerMemos, chip, codeChips, codingForm, formOn, formSummary, peekCard, valueRows } from './readCode/form.js';
import { wireGuidelineHere } from './readCode/guidelineHere.js';
import { yourCodes } from './readCode/yourCodes.js';
import { besideCode, closeBeside, codeBesideHtml, codeMeaning, openBeside, wireBeside } from './readCode/codeBeside.js';
import { WAITS, waitingAttrs } from '../computerWait.js';
import { wireRememberOffer } from '../rememberChoice.js';
import { bringDecisionsIntoView, codeToApply, drawNear, hasSentences, hiddenHelpHtml, showNearSentences, similarBox, varietyBar } from './readCode/similar.js';
// Design round 13 (3A): when the answers are short (the rule
// Familiarisation uses, under 100 words per student), the answer being
// coded sits in the list of every answer to its question, so reading
// and coding are one list. The other rows are plain buttons; long
// interviews keep one answer per screen.
function listMode(ws) {
  return ws.project.familiarisation.modeFor(medianInterviewWords(ws.answers)) === MODES.QUESTION;
}

// The answers to the current answer's question, by student number.
function questionRows(ws) {
  const { question } = ws.answer(ws.current);
  const rows = [];
  ws.answers.forEach((a, j) => { if (a.question === question) rows.push(j); });
  const number = (j) => Number(ws.numbers.get(ws.answers[j].id)) || 0;
  return rows.sort((x, y) => number(x) - number(y));
}

// What a plain row shows that can change: its codes and its marks.
function rowSig(ws, j) {
  const { id } = ws.answer(j);
  return `${[...ws.project.codes.codesOf(id)].join('|')}#${ws.project.codes.segmentsOf(id).length}`;
}

function rowHtml(ws, j) {
  const answer = ws.answer(j);
  const codes = [...ws.project.codes.codesOf(answer.id)];
  return `<li data-li="${j}" data-sig="${esc(rowSig(ws, j))}"><button class="listRow" data-row="${j}" data-focus="row-${j}"><span class="small rowWho">${esc(ws.studentName(j))}</span>
    <span class="rowText">${shownHtml(ws.project, answer, partsDecorator(ws, answer))}</span>${codes.length ? `<span class="rowCodes small">${codes.map((c) => esc(c)).join(' · ')}</span>` : ''}</button></li>`;
}

// Rows drawn after the open answer. Drawing all 100+ rows after every code
// made coding twice as slow on a weak phone (performance is a standing
// requirement); the rest are one press away.
// First-session study (6 Dec): the open answer comes first, so the answer
// and the code field are in view when the step opens; the rows before it
// pushed the field 1.4 laptop screens down.
const NEAR = 8;

function nearRows(ws, rows) {
  if (ws.wholeList) return { shown: rows, hidden: 0 };
  const at = Math.max(0, rows.indexOf(ws.current));
  const to = Math.min(rows.length, at + NEAR + 1);
  return { shown: rows.slice(at, to), hidden: rows.length - (to - at) };
}

function listItems(ws, rows, hereLi) {
  const { shown, hidden } = nearRows(ws, rows);
  const items = shown.map((j) => (j === ws.current ? hereLi : rowHtml(ws, j))).join('');
  const more = hidden ? `<li class="listMore"><button class="btn small show" data-whole-list data-focus="wholeList">Show all ${plural(rows.length, 'answer')}</button></li>` : '';
  return `${items}${more}`;
}

// The same keys in every step: J moves on, K goes back, D opens the most
// different answer and S the next similar one (round 4, snag R10).
const KEYS = { j: 'nextInOrder', k: 'back', d: 'mostDifferent' };
// Design round 64: Back says which student it returns to (Norman's
// knowledge in the world; WCAG 2.4.4), so no one has to remember it.
function backButton(ws) {
  const to = ws.trail.at(-1);
  const name = to === undefined ? null : ws.studentName(to);
  const label = name ? ` aria-label="Back to ${esc(name)}" title="Back to ${esc(name)} (K)"` : ''; // the name shows on wide screens; the title on hover elsewhere
  return `<button class="btn back" id="back" data-focus="back" aria-keyshortcuts="K"${label} ${name ? '' : 'disabled'}><span aria-hidden="true">←</span><span class="wideOnly"> ${name ? esc(name) : 'Back'}</span> ${key('K')}</button>`;
}

// Design round 32: one panel beside the answer, with two views a press
// apart: the similar answers and your codes. Methods where the computer
// helps while you read open on the similar answers; the others on your
// codes. The panel keeps the last view chosen while the project is open.
// Design round 55: machine-assisted coding is a third view on the step
// that codes all answers, once the tool is on (quantitative content
// analysis only).
// Design round 62 (round 16 cause 5): in quantitative content analysis the
// view is always beside the answers in "Code all answers", where it saves
// work; while the tool is off it shows what it needs and one button to turn
// it on (a setting lives where its effect shows, design round 23).
const machineOn = (ws) => usesVariables(ws.project.method) && ws.routeNav?.step?.tool === 'readCode'
  && (toolOn(ws.project, 'machineCoding') || ws.routeNav.step.label === 'Code all answers');

// Plan 4 week 4 (19-user walk, option A): where similar answers wait until
// they are asked for, pressing their tab asks for them. The next answer
// opens on your codes, with them hidden again. The reliability sample keeps
// its tab, which says why they are hidden.
const waitsToBeAsked = (ws) => !ws.similarVisible && !ws.sampleBlind;

// Plan 5, week 5 (coming back): while the similar answers are still being
// found, a project that has codes opens on them, not on an empty panel. It
// is settled once per visit, so the panel never changes view by itself.
const opensOnSimilar = (ws) => ws.project.help === HELP.WHILE && (ws.similarReady() || !ws.project.codes.names().length);

function sideView(ws) {
  const fallback = formOn(ws) ? 'codes' : (ws.sideOpening ??= opensOnSimilar(ws) ? 'similar' : 'codes');
  if (ws.sideView === 'student' && studentPages(ws).length < 2) return fallback;
  if (ws.sideView === 'machine') return fallback;
  const view = ws.sideView ?? fallback;
  return view === 'similar' && waitsToBeAsked(ws) ? 'codes' : view;
}

// Your codes (or the coding form), or the one pressed there.
function codesView(ws) {
  const code = besideCode(ws);
  const form = formOn(ws);
  if (code) return codeBesideHtml(ws, code, form ? 'Coding form' : ws.project.words('Your codes'));
  return form ? codingForm(ws) : yourCodes(ws);
}

function sidePanel(ws) {
  const view = sideView(ws);
  const codes = ws.project.codes.countsByStudent((id) => ws.studentOf(id)).length;
  // While the panel shows your codes, the other tab carries the same thin bar
  // as the greyed tools until its answers are found, so you can see when.
  const finding = view !== 'similar' && !waitsToBeAsked(ws) && !ws.similarReady() && !ws.meaningStatus?.error;
  const similarAttrs = ` data-computer="similar"${finding ? ` title="${WAITS}"` : ''}`;
  const tab = (id, label) => `<button role="tab" id="side-${id}"${id === 'similar' ? similarAttrs : ''} class="${view === id ? 'on' : ''}" aria-selected="${view === id}" aria-controls="sidePanel" data-side="${id}" data-focus="side-${id}">${label}</button>`;
  const pages = studentPages(ws).length;
  const student = pages > 1 ? tab('student', `This student <span class="n">${pages}</span>`) : '';
  const form = formOn(ws);
  const shown = view === 'machine' ? machineViewHtml(ws) : view === 'student' ? thisStudent(ws) : view === 'similar' ? similarBox(ws, true) : codesView(ws);
  const tabs = form ? `${tab('codes', 'Coding form')}${tab('similar', 'Similar answers')}` : `${tab('similar', 'Similar answers')}${tab('codes', ws.project.words`Your codes <span class="n">${codes}</span>`)}`;
  return `<div class="seg sideTabs" role="tablist" aria-label="Beside the answer" data-arrows>${tabs}${student}</div>
    <div class="sidePanel" id="sidePanel" role="tabpanel" aria-labelledby="side-${view}">${shown}</div>${waitsToBeAsked(ws) ? hiddenHelpHtml(ws) : ''}`;
}

// Design round 54 (expert review Q4): on a coding step after the agreement
// test, a codebook changed since the test says so beside the work, in
// counts, with the way back to the test. Before the test, or on a step of
// the loop that revises the codebook, changes are expected and nothing shows.
// Nor where the method does not report agreement: Fereday and Muir-Cochrane
// (2006) add codes from the data after their test, with no new one.
function afterTest(ws) {
  const nav = ws.routeNav;
  const test = nav?.steps?.findIndex((s) => s.home?.tab === 'coders') ?? -1;
  return test >= 0 && nav.current > test;
}

function changedBookLine(ws) {
  if (!afterTest(ws) || agreementRule(ws.project.method).use !== AGREEMENT.ON) return '';
  const c = bookChangesSinceTest(atLatestTest(ws.project));
  if (!c || !c.total) return '';
  const parts = [c.added && plural(c.added, 'code') + ' added', c.removed && plural(c.removed, 'code') + ' removed', c.moved && plural(c.moved, 'code') + ' moved to another variable', c.defined && `${plural(c.defined, 'definition')} or ${c.defined === 1 ? 'rule' : 'rules'} changed`].filter(Boolean);
  return `<div class="changedBook" role="status"><p class="small"><b>Codebook changed since the agreement test:</b> ${parts.join(', ')}.</p>
    <p data-help="Codebook changed since the agreement test">The agreement scores describe the codebook as it was tested. Changed codes or definitions need a new test before they are applied to all answers (Krippendorff 2019; Neuendorf 2017).</p>
    <button class="btn small go" id="toTest" data-focus="toTest">Test again</button></div>`;
}

// Round 16 re-walk (8 Dec): machine-assisted coding is a second way to do
// the step's job, so it is a view of the step beside manual coding, in the
// line above the work where List and Map sit (press in place), not a fourth
// side tab: four tabs did not fit the side panel at 1366 px.
function machineSwitchHtml(ws) {
  const on = (machine) => (Boolean(ws.machineView) === machine ? 'on' : '');
  return `<div class="seg" role="group" data-arrows aria-label="Code the answers by">
      <button class="${on(false)}" data-machineview="hand" data-focus="view-hand" aria-pressed="${!ws.machineView}">Manual coding</button>
      <button class="${on(true)}" data-machineview="machine" data-focus="view-machine" aria-pressed="${Boolean(ws.machineView)}">Machine-assisted coding</button>
    </div>`;
}

function wireMachineSwitch(ws) {
  const slot = $('#viewSlot', ws.container);
  if (!slot) return;
  slot.querySelector('[data-machineview]')?.parentElement.remove();
  slot.insertAdjacentHTML('beforeend', machineSwitchHtml(ws));
  for (const button of $$('[data-machineview]', slot)) {
    button.onclick = () => {
      const machine = button.dataset.machineview === 'machine';
      if (Boolean(ws.machineView) === machine) return;
      ws.machineView = machine;
      ws.focusNext(machine ? 'view-machine' : 'view-hand');
      ws.render();
    };
  }
}

// Expert review F11 (Nelson): Pattern refinement reads a named pattern.
// The first time it opens on all answers, it reads the first named pattern;
// with none named, one line says where patterns are named.
const refining = (ws) => ws.project.method?.kind === 'computational' && ws.routeNav?.steps?.[ws.routeNav.current]?.label === 'Pattern refinement';

function refineLine(ws) {
  if (!refining(ws) || ws.project.computerTools.patterns.length) return '';
  const at = ws.routeNav.steps.findIndex((s) => s.label === 'Pattern detection');
  return `<p class="small refineLine">No pattern is named yet, so this reads all answers. ${at >= 0 ? `<button class="btn small back" data-ready-step="${at}" id="toDetection" data-focus="toDetection">Name a pattern in Pattern detection</button>` : ''}</p>`;
}

export function renderReadCodeTab(body, ws) {
  if (refining(ws) && ws.project.codingPattern === null && !ws.refineOpened) {
    ws.refineOpened = true;
    const first = ws.project.computerTools.patterns[0];
    if (first) { ws.readPattern(first.id, `the pattern “${first.name}”`); return; }
  }
  const withMap = mapOn(ws);
  const machine = machineOn(ws);
  if (!machine) ws.machineView = false;
  if (machine && ws.machineView) {
    body.innerHTML = `<div class="pane machinePane">${machineViewHtml(ws)}</div>`;
    wireMachineView(body, ws);
    const slot = $('#viewSlot', ws.container);
    if (slot) slot.innerHTML = '';
    wireMachineSwitch(ws);
    return;
  }
  if (withMap && ws.mapView) { renderReadingMap(body, ws, answerSource(ws)); if (machine) wireMachineSwitch(ws); return; }
  const answer = ws.answer(ws.current);
  const parts = !codesWholeAnswers(ws.project.method);
  // One answer open on its own offers its sentences, under "Part of the
  // answer" (plan 5, week 3). In the list of short answers the whole answer
  // is the unit (design round 59), except where meaning units are condensed;
  // words can be selected everywhere.
  const inList = listMode(ws);
  const choosing = parts && (!inList || condenses(ws));
  const sentences = choosing && hasSentences(answer.text);
  // First-session study: no "Codes for this answer" block before the first code; the field says what to do.
  // Stillness sweep (8 Dec): the field comes before the answer's codes, so a code just added shows
  // under the field it was typed in and does not push the field from under the caret; the codes'
  // place is kept, unseen, before the first code, so a dock held at the window's foot (long answers)
  // does not lift the field either.
  // Round 15 (per-action check): the answer's codes and the field form one dock that stays in view at the
  // bottom of a long answer, so a code just added shows beside the field it was typed in.
  const coded = ws.project.codes.wholeCodesOf(answer.id).filter((code) => !variableOf(ws.project, code)).length + ws.project.codes.segmentsOf(answer.id).length > 0;
  // On a narrow screen the similar answers follow the row being coded;
  // beside the list they stay in view as it scrolls.
  const similarInRow = inList && window.matchMedia('(max-width:900px)').matches;
  const keyText = inList ? ws.project.words('Enter applies the code · Shift+Enter, or ↓ in an empty field, opens the next answer') : ws.project.words('Enter applies the code · Shift+Enter applies it and opens the next answer · Esc leaves the field');
  const moves = `<div class="readBar">
      <div class="nav moveBar">
        ${backButton(ws)}
        <button class="btn${ws.lastMove === 'different' ? '' : ' go'}" id="nextInOrder" data-focus="nextInOrder" aria-keyshortcuts="J" title="The next answer in a random order, the same on every visit">Next answer ${key('J')}</button>
        <button class="btn${ws.lastMove === 'different' ? ' go' : ''}" id="mostDifferent" data-computer="mostDifferent" data-focus="mostDifferent" aria-keyshortcuts="D" ${waitingAttrs(ws) || 'title="The unread answer least like the ones you have read, so you see the range early"'}>Next most different ${key('D')}</button>
      </div>
    </div>`;
  const reading = `${answerHead(ws, { inList })}
      ${similarInRow ? pageTabs(ws) : ''}
      <p class="quote" tabindex="-1" data-focus="quote"${sentences ? ' aria-describedby="partKeys"' : ''}>${shownHtml(ws.project, answer, partsDecorator(ws, answer, { sentences: choosing }))}</p>
      ${valueRows(ws)}
      ${formSummary(ws)}`;
  const form = ws.project.words`${parts && (!inList || sentences) ? codeWhatHtml(ws) : ''}${chosenUnitHtml(ws)}<form class="newTheme" id="newCode">
        <input class="field" id="codeField" data-focus="codeField" placeholder="${esc(codingWords(ws.project.method, ws.routeNav?.step?.tool).field)}" aria-label="Code for the whole answer" aria-describedby="codeError codeKeys" autocomplete="off" enterkeyhint="done">
        <button class="btn make" type="submit" data-focus="codeField">Apply code</button>
        <p class="formError" id="codeError" role="alert"></p>
      </form>`;
  const codesSlot = ws.project.words`<div class="codesSlot${coded ? '' : ' noCodes'}">
        <div class="small label" id="codesLabel">Codes for this answer</div>
        <div class="peekWrap"><div class="answerCodes" id="answerCodes" role="group" aria-labelledby="codesLabel">${codeChips(ws)}</div>${peekCard(ws)}</div>
      </div>`;
  const keyLine = `<p class="small keyLine" id="codeKeys">${keyText}${inList ? '' : '<span data-page-keys hidden> · Page Down scrolls the answer</span>'}</p>
      ${sentences ? ws.project.words`<p class="small" id="partKeys"><span class="keyLine">Keys in the answer: ↓ and ↑ choose a sentence, Shift+↓ takes more, C goes to the code field.</span></p>` : ''}`;
  // Design round A2 (the coding loop by hand, 9 Dec): one answer open on
  // its own reads in a part of one fixed height that scrolls inside, so
  // what follows it never moves between answers: the condensed field where
  // the method condenses, the field with Apply code, the moves, then the
  // answer's codes. Apply code and Next answer are one short
  // move apart, and the new answer appears just above the move that asked
  // for it. Memos on the answer follow the work.
  // An answer to look at again: its codes and the decision come before the
  // moves (plan 6, week 4).
  const change = changeHtml(ws, answer.id);
  // Abductive analysis: whether the answer surprises is the method's own
  // question, so it is in the window without scrolling (round 27).
  const surprise = surpriseHtml(ws.project, answer.id);
  const readHeight = condenses(ws) ? ' withUnits' : surprise ? ' withTheories' : '';
  const here = inList
    ? `${reading}
      <div class="codeDock">${form}${codesSlot}${partUnitsHtml(ws)}
      ${surprise}
      ${change}
      </div>
      ${notRelevantHtml(ws)}
      ${unitCountsHtml(ws)}
      ${keyLine}
      ${answerMemos(ws)}
      ${similarInRow ? similarBox(ws) : ''}`
    : `<div class="answerRead${readHeight}" tabindex="0" aria-label="The answer">${reading}</div>
      <div class="codeDock dockFoot">${moreLinesHtml}${form}${change ? `${codesSlot}${change}${moves}${surprise}` : `${moves}${surprise}${codesSlot}`}${partUnitsHtml(ws)}
      ${notRelevantHtml(ws)}
      ${unitCountsHtml(ws)}
      ${keyLine}</div>
      ${answerMemos(ws)}`;
  const rows = inList ? questionRows(ws) : [];
  const hereLi = `<li class="here" aria-current="true" data-li="${ws.current}">${here}</li>`;
  const work = inList
    ? `<ol class="answerList" aria-label="Answers to this question">${listItems(ws, rows, hereLi)}</ol>`
    : here;
  // Design round 32: one toolbar over the work with how you move. Which
  // answers you read is chosen at the top of the side panel (Ane, 7 Dec:
  // the main job, the answer and its codes, starts at the top of the work
  // column and nothing about choosing what to read sits above it). On a
  // phone the moves sit in the bottom bar and the Read list beside List
  // and Map, as before.
  const scopeHtml = questionScope(ws);
  const html = `<div class="read2 bench${inList ? ' listMode' : ''}">
    <div class="answer pane">
      ${inList ? moves : ''}
      ${work}
    </div>
    <div class="side pane" id="side">
      ${scopeHtml || refineLine(ws) ? `<div class="sideRead">${scopeHtml}${acrossLine(ws)}${refineLine(ws)}</div>` : ''}
      ${changedBookLine(ws)}
      ${similarInRow ? `${besideCode(ws) ? '' : ws.project.words('<h2>Your codes</h2>')}${codesView(ws)}` : sidePanel(ws)}
      ${varietyBar(ws)}
    </div>
  </div>`;
  body.innerHTML = html;
  wire(body, ws);
  if (inList) wireList(body, ws, rows);
  if (withMap) wireViewSwitch(ws);
  if (machine) wireMachineSwitch(ws);
  placeScopeOnPhone(body, ws);
}

// The list's own keys: ↓ ↑ move between rows, Enter or a press opens a
// row for coding with the field ready; ↓ in an empty code field and
// Shift+Enter open the next answer in the list.
function wireList(body, ws, rows) {
  const at = rows.indexOf(ws.current);
  const open = (j) => { if (j === undefined) return; ws.focusNext('codeField'); ws.go(j); };
  ws.nextInList = () => open(rows[at + 1]);
  for (const more of $$('[data-whole-list]', body)) {
    more.onclick = () => { ws.wholeList = true; ws.focusNext('codeField'); ws.render(); };
  }
  for (const row of $$('.listRow', body)) {
    row.onclick = () => open(Number(row.dataset.row));
    row.onkeydown = (event) => {
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
      event.preventDefault();
      event.stopPropagation();
      const all = $$('.listRow, .answerList .here .quote', body);
      all[all.indexOf(row) + (event.key === 'ArrowDown' ? 1 : -1)]?.focus();
    };
  }
  const field = $('#codeField', body);
  field.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown' && !field.value && !event.shiftKey) { event.preventDefault(); ws.nextInList(); }
  });
}

function wire(body, ws) {
  const actions = {
    back: () => ws.back(),
    mostDifferent: () => ws.goMostDifferent(),
    nextInOrder: () => ws.goNextInMixedOrder(),
  };
  // 8 Dec (Ane): after pressing Next answer the next job is typing a code,
  // so the code field takes the cursor, not the button again. The J, K and
  // D keys call the actions directly and keep their own focus, so a
  // keyboard user can press them again; a touch screen keeps its keyboard down.
  // Design round 64: where the kind condenses, the cursor lands in the
  // condensed meaning unit field first, in the method's order.
  const toCodeField = () => {
    if (!$('#codeField', body) || !matchMedia('(pointer: fine)').matches) return;
    ws.focusNext(condenses(ws) ? 'condensed-whole' : 'codeField');
  };
  for (const [id, act] of Object.entries(actions)) $(`#${id}`, body).onclick = () => {
    toCodeField();
    act();
    if (waitsForPart(ws)) $('.quote', ws.container)?.focus({ preventScroll: true }); // ↓ chooses its first sentence
  };
  $('#toDetection', body)?.addEventListener('click', (event) => ws.routeNav.open(Number(event.currentTarget.dataset.readyStep), ws)); // F11
  const scope = $('#questionScope', body);
  if (scope) {
    scope.onchange = () => {
      ws.focusNext('questionScope');
      if (scope.value === 'remaining') { ws.codeRemaining(); return; } // design round 42
      if (scope.value.startsWith(`p:${CHANGE_SCOPE}`)) {
        const change = ws.project.openChanges().find((c) => `p:${CHANGE_SCOPE}${c.id}` === scope.value);
        if (change) ws.readChange(change);
        return;
      }
      if (scope.value.startsWith('p:')) {
        ws.readPattern(scope.value.slice(2), scope.value === `p:${RELIABILITY}` ? 'the reliability sample' : scope.value === `p:${FINAL_TEST}` ? 'the final test’s sample' : scope.value === `p:${SAMPLE}` ? `the theoretical sample ${scope.selectedOptions[0].textContent.split(' · ')[0]}` : scope.value === `p:${UNNAMED}` ? 'the unnamed clusters' : scope.value.startsWith(`p:${SURPRISE_SCOPE}`) ? `the answers surprising for ${scope.selectedOptions[0].textContent.split(' · ')[0]}` : `the pattern ${scope.selectedOptions[0].textContent.split(' · ')[0]}`);
        return;
      }
      const value = scope.value.slice(2);
      const question = scope.value === '' ? null : ws.answers.find((a) => String(a.question) === value)?.question ?? null;
      ws.codeQuestion(question);
    };
  }

  const field = $('#codeField', body);
  attachCodeSuggest(field, () => ws.project.codeNames(), ws.project.words('Codes you have'), (code) => codeMeaning(ws, code));
  // Returns whether the code was added.
  const add = (draw = true) => {
    if (outsideFixedCodebook()) return false;
    if (waitsForPart(ws)) {
      $('#codeError', body).textContent = 'Click a sentence or select the words first, or choose Whole answer.';
      return false;
    }
    const part = ws.chosen;
    try {
      const { code, added } = part ? ws.codePart(part, field.value, { draw, focus: 'codeField' }) : ws.addCode(field.value, { draw });
      const already = part ? `These words already have “${code}”.` : `This answer already has “${code}”.`;
      ws.say(added ? `Coded “${code}”${part ? ' in the part you chose' : ''}.` : already);
      if (!added) { $('#codeError', body).textContent = already; field.focus(); }
      return added;
    } catch (error) {
      $('#codeError', body).textContent = error.message;
      field.focus();
      return false;
    }
  };
  // In quantitative content analysis a name that is not in the codebook is
  // asked about before it is added (newCodeQuestion.js).
  function outsideFixedCodebook() {
    if (!asksBeforeAdding(ws, field.value)) return false;
    askBeforeAdding(ws, $('#codeError', body), field.value, {
      add: (name) => {
        const { code } = ws.addCode(name);
        ws.say(`Added “${code}” to the codebook and coded this answer with it.`);
      },
      back: () => { field.value = ''; field.focus(); field.dispatchEvent(new Event('input', { bubbles: true })); },
    });
    return true;
  }
  ws.askAboutCodebook = outsideFixedCodebook; // asked again after the computer redraws
  $('#newCode', body).onsubmit = (event) => {
    event.preventDefault();
    add();
  };
  field.oninput = () => { $('#codeError', body).textContent = ''; };
  // Esc leaves the field for the answer, so the move keys work again.
  wireAnswerBox(body);
  field.onkeydown = (event) => {
    if (scrollAnswerBox(event, body)) return;
    if (event.key === 'Escape') $('.quote', body).focus({ preventScroll: true });
    if (event.key === 'Enter' && event.shiftKey) {
      event.preventDefault();
      const part = ws.chosen;
      if (!add(false)) return;
      ws.focusNext('codeField'); // the next answer opens with the field ready
      if (part) { ws.chosen = sentenceAfter(ws, part); ws.changed(); return; }
      if (listMode(ws)) ws.nextInList?.();
      else ws.goNextInMixedOrder();
    }
  };

  wireSurprise(body, ws, () => ({ answerId: ws.answer(ws.current).id, label: ws.studentName(ws.current) }));
  wireChange(body, ws);
  for (const chip of $$('[data-peek]', body)) chip.onclick = () => ws.peek(chip.dataset.peek);
  for (const b of $$('[data-value]', body)) b.onclick = () => ws.pressValue(b.dataset.value, b.dataset.focus);
  for (const b of $$('[data-form-jump]', body)) b.onclick = () => {
    const group = $(`.codingForm [data-variable="${CSS.escape(b.dataset.formJump)}"]`, body);
    const target = group?.querySelector('[aria-checked="true"]') ?? group?.querySelector('[data-value]');
    target?.closest('.formVar')?.scrollIntoView({ block: 'nearest' });
    target?.focus({ preventScroll: true });
  };
  // A value's number on the keyboard, in its variable's row.
  for (const group of $$('[data-variable]', body)) {
    group.addEventListener('keydown', (event) => {
      const n = Number(event.key);
      const button = n ? $$('[data-value]', group)[n - 1] : null;
      if (!button) return;
      event.preventDefault();
      event.stopPropagation();
      // Design round 65: in the coding form a number key moves on to the
      // next variable, as a keyboard coder expects (walk: Tarjei, keyboard-first).
      const next = group.closest('.codingForm') ? group.closest('.formVar')?.nextElementSibling?.querySelector('[data-variable] [data-value]') : null;
      ws.pressValue(button.dataset.value, next?.dataset.focus ?? button.dataset.focus);
      if (next) requestAnimationFrame(() => requestAnimationFrame(() => document.activeElement?.closest('.formVar')?.scrollIntoView({ block: 'nearest' })));
    });
  }
  wireGuidelineHere(body, ws);
  $('#peekRemove', body)?.addEventListener('click', () => ws.removeCode(ws.peekCode));
  $('#peekCardOpen', body)?.addEventListener('click', () => ws.openCard(ws.peekCode));
  $('#peekClose', body)?.addEventListener('click', () => ws.openSuggestions(ws.peekCode));
  for (const b of $$('[data-uncode]', body)) b.onclick = () => ws.uncodePart(b.dataset.uncode, ws.peekCode);
  for (const b of $$('[data-quote-seg]', body)) b.onclick = () => ws.quotePart(b.dataset.quoteSeg);
  wireUnits(body, ws, () => { toCodeField(); actions.nextInOrder(); });
  wirePartLinks(body);
  wireParts(body, ws);
  for (const card of $$('[data-go]', body)) {
    const fromSimilar = card.hasAttribute('data-from-similar');
    card.onclick = () => { if (fromSimilar) ws.focusNext('codeField'); ws.go(Number(card.dataset.go), { fromSimilar }); };
  }
  for (const b of $$('[data-centre]', body)) b.onclick = () => { if (b.getAttribute('aria-pressed') !== 'true') ws.centreSimilarOn(b.dataset.centre || null); };
  for (const b of $$('[data-near-apply]', body)) b.onclick = () => ws.decideNear(Number(b.dataset.nearApply), true);
  for (const b of $$('[data-near-not]', body)) b.onclick = () => ws.decideNear(Number(b.dataset.nearNot), false);
  for (const b of $$('[data-apply]', body)) {
    const j = Number(b.dataset.apply);
    b.onclick = () => ws.applyCode(j, codeToApply(ws), b.dataset.focus.replace('apply-', 'similar-'), ws.nearFoundAs(j, 'a similar answer'));
  }
  const cardOf = (j) => $(`[data-near-full="${j}"]`, body);
  const showInFull = (j) => {
    const card = cardOf(j);
    ws.toggleNearInFull(j);
    ws.focusNext(card.dataset.focus);
    renderInPlace(ws, card);
    bringDecisionsIntoView(j);
  };
  for (const card of $$('[data-near-full]', body)) card.onclick = () => showInFull(Number(card.dataset.nearFull));
  drawNear(body, ws, (j) => (cardOf(j) ? showInFull(j) : ws.go(j, { fromSimilar: true })));
  for (const tab of $$('[data-page]', body)) tab.onclick = () => ws.go(Number(tab.dataset.page));
  // The answer being coded is in view in the student's list (design round 39).
  const here = $('.studentAnswer.here', body);
  const pane = here?.closest('.pane');
  if (here && pane) {
    const off = here.getBoundingClientRect().top - pane.getBoundingClientRect().top;
    if (off > pane.clientHeight - 80) pane.scrollTop += off - 120;
  }
  showNearSentences(body);
  $('#toBook', body)?.addEventListener('click', () => ws.openStepWithTab('codebook'));
  // Plan 7: once coding is under way, the next test is the one on the final
  // coding, where the method has it.
  $('#toTest', body)?.addEventListener('click', () => ws.openStepWithTab(ws.stepIndexWithTab('finalTest') >= 0 ? 'finalTest' : 'coders'));
  wireMachineView(body, ws);
  for (const b of $$('[data-code-row]', body)) b.onclick = () => openBeside(ws, b.dataset.codeRow);
  wireBeside(body, ws);
  for (const b of $$('[data-merge-from]', body)) b.onclick = () => ws.mergeCode(b.dataset.mergeFrom, b.dataset.mergeInto, { inList: true });
  $('.morePairs', body)?.addEventListener('toggle', (event) => { ws.pairsOpen = event.currentTarget.open; });
  for (const b of $$('[data-side]', body)) {
    b.onclick = () => {
      if (sideView(ws) === b.dataset.side) { if (b.dataset.side === 'codes' && besideCode(ws)) closeBeside(ws); return; }
      ws.sideView = b.dataset.side;
      if (b.dataset.side === 'similar' && waitsToBeAsked(ws)) { ws.openSimilarHere('side-similar'); return; }
      ws.focusNext(`side-${b.dataset.side}`);
      keepAnswer(() => ws.render());
    };
  }
  wireRememberOffer(body, ws.corpus.keepChoice);
  $('#openHere', body)?.addEventListener('click', () => ws.openSimilarHere());
  $('#openForGood', body)?.addEventListener('click', () => ws.openSimilarForGood());
  $('#sealAgain', body)?.addEventListener('click', () => ws.sealSimilar());
  $('#whyThese', body)?.addEventListener('click', (event) => {
    const why = whyState(ws);
    why.open = !why.open;
    if (!why.open) Object.assign(why, { centre: null, out: new Set(), scores: null });
    ws.focusNext('whyThese');
    renderInPlace(ws, event.currentTarget);
    ws.say(why.open ? 'Similarity and shared words shown.' : 'Similarity and shared words hidden.');
  });
  if (ws.similarReady() && whyState(ws).open && $('#whyThese-panel', body)) wireWhy(body, ws, ws.similarTo(whyCentre(ws)));

  document.onkeydown = (event) => {
    if (event.key === 'Escape' && ws.peekCode) { event.preventDefault(); ws.closePeek(); return; }
    if (event.key === 'Escape' && $('#besideTitle', body) && !event.target.closest('input, select, textarea')) { event.preventDefault(); closeBeside(ws); return; }
    if (event.target.closest('input, select, textarea') || event.metaKey || event.ctrlKey || event.altKey) return;
    if (partKey(event, body, ws)) return;
    // Design round 64: M makes the selection a meaning unit (or marks it
    // relevant); N opens the Not relevant reasons.
    const lower = event.key.toLowerCase();
    if (lower === 'm' && unitButtonOf(ws.project)) { event.preventDefault(); if (!openUnit()) ws.say('Choose a sentence with ↓ or select words first.'); return; }
    if (lower === 'n' && openNotRelevant(ws)) { event.preventDefault(); return; }
    const action = KEYS[event.key.toLowerCase()];
    if (!action) return;
    event.preventDefault();
    // Design round 64: a held key moves one answer, not thirty a second,
    // so only answers the person saw count as read.
    if (event.repeat) return;
    const button = $(`#${action}`, body);
    if (!button.disabled) button.focus({ preventScroll: true });
    actions[action]();
  };
}
