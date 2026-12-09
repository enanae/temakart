// Read and code: one whole answer at a time, without the student's group
// and without the computer's suggestions, given the reader's own codes.
// Keys: J next in mixed order, K back, D next most different, each shown
// on its button. K is Back here, as in every step (round 4, R10).
// The move buttons sit at the top of the answer, so they stay in place
// whatever the answer's length; on a phone they sit in a bar at the bottom.
import { misleadLine } from '../../core/computerHelp.js';
import { readyLineHtml } from './readyLine.js';
import { codeTint, codeTintWords } from '../highlight.js';
import { rulerHtml } from '../ruler.js';
import { HELP } from '../../core/project.js';
import { surpriseHtml, wireSurprise } from '../surprise.js';
import { changeHtml, wireChange, CHANGE_SCOPE } from './changeBar.js';
import { changeName } from '../../core/changes.js';
import { buildsAcrossQuestions } from '../../core/surveyFit.js';
import { codingWords, methodById, HELPS, groupWords, readsBeforeCoding, startsFromCodebook, codesWholeAnswers } from '../../core/methods.js';
import { $, $$, esc } from '../dom.js';
import { WIDE } from '../frameRail.js';
import { WAITS } from '../computerWait.js';
import { attachCodeSuggest, lookAlikePairs } from '../codeSuggest.js';
import { plural } from '../plural.js';
import { closenessLabel } from '../../core/closeness.js';
import { varietyWords } from '../../core/variety.js';
import { memoBlockHtml } from '../memoBlock.js';
import { shownHtml } from '../shownText.js';
import { whyState, whyCentre, whyHtml, sharedLine, wireWhy, renderInPlace } from './whyThese.js';
import { mapOn, wireViewSwitch, renderReadingMap } from '../../map/readingMap.js';
import { answerSource } from '../../map/mapSources.js';
import { closestSentence, sentenceRanges } from '../../core/closestSentence.js';
import { drawNearMap } from '../localMap.js';
import { quoteText } from '../../core/quotes.js';
import { isWholeSentences, partsDecorator, partsOf, placeWords, selectSentences, sentencesCovering, sentencesOf } from './parts.js';
import { MODES } from '../../core/familiarisation.js';
import { medianInterviewWords } from '../../core/overview.js';
import { UNNAMED, patternsOfRun } from '../../core/patterns.js';
import { SAMPLE } from '../../core/theoreticalSampling.js';
import { TheoryBook, SURPRISE_SCOPE } from '../../core/theories.js';
import { RELIABILITY, sampleProgress, bookChangesSinceTest } from '../../core/coders.js';
import { toolOn } from '../../core/route.js';
import { machineViewHtml, wireMachineView } from './machineView.js';
import { unitsHtml, notRelevantHtml, openNotRelevant, wireUnits, firstUnitField, condenses } from './meaningUnitsView.js';
import { openCodeForm, openUnit, unitButtonOf } from '../selectionBar.js';
import { usesVariables, variableOf, valueVariables, valueNumber, isOrdinal, appliesTo, valueOn } from '../../core/variables.js';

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
  const more = hidden ? `<li class="listMore"><button class="btn small" data-whole-list data-focus="wholeList">Show all ${plural(rows.length, 'answer')}</button></li>` : '';
  return `${items}${more}`;
}

// The same keys in every step: J moves on, K goes back, D opens the most
// different answer and S the next similar one (round 4, snag R10).
const KEYS = { j: 'nextInOrder', k: 'back', d: 'mostDifferent' };
const key = (letter) => `<kbd class="keyHint" aria-hidden="true">${letter}</kbd>`;

// "advantages" -> "Advantages"; ordinary files say "Question 3".
function promptName(ws, question) {
  const name = ws.corpus.questionName(question);
  return name ? name.charAt(0).toLocaleUpperCase() + name.slice(1) : '';
}

// Design round 64: Back says which student it returns to (Norman's
// knowledge in the world; WCAG 2.4.4), so no one has to remember it.
function backButton(ws) {
  const to = ws.trail.at(-1);
  const name = to === undefined ? null : ws.studentName(to);
  const label = name ? ` aria-label="Back to ${esc(name)}" title="Back to ${esc(name)} (K)"` : ''; // the name shows on wide screens; the title on hover elsewhere
  return `<button class="btn back" id="back" data-focus="back" aria-keyshortcuts="K"${label} ${name ? '' : 'disabled'}><span aria-hidden="true">←</span><span class="wideOnly"> ${name ? esc(name) : 'Back'}</span> ${key('K')}</button>`;
}

function metaLine(ws) {
  if (ws.groupsShownHere()) return esc(`${ws.studentName(ws.current)}${ws.groupsLine(ws.answer(ws.current))}`);
  const hidden = ws.hidden.length ? ` · ${ws.hidden.map((h) => h.toLocaleLowerCase()).join(' and ')} hidden while you code` : '';
  return `${esc(ws.studentName(ws.current))}${esc(hidden)}`;
}

// Backlog 1.10 (round 17 cause 3; design round "Done enough to move on",
// F): Mayring codes each answer against the selection criterion, so in
// his inductive kind the criterion stays in sight while coding, one line.
function criterionLine(ws) {
  if (ws.project.method?.kind !== 'mayringInductive') return '';
  const text = ws.project.selection?.criterion?.trim();
  return `<p class="small criterionLine"><b>Selection criterion:</b> ${text ? esc(text) : '<span class="soft">not written yet</span>'}</p>`;
}

function studentsWith(ws, code) {
  return new Set(ws.project.codes.answersWith(code).map((id) => ws.studentOf(id))).size;
}

// Pressing a code opens its small card under the codes, over the page, so
// nothing moves (epic A1, option C). Taking a code off takes two presses.
// Design round 30: a code applied from a computer suggestion keeps a
// dashed edge (the computer's mark) until the person moves on from the answer.
const chip = (ws, code) => {
  const tint = codeTint(ws.project.categories, code);
  const open = ws.peekCode === code;
  const suggested = ws.project.suggested.unseen(ws.answer(ws.current).id, code);
  return `<button class="code${open ? ' chosen' : ''}${suggested ? ' fromSuggestion' : ''}"${tint} data-peek="${esc(code)}" data-focus="chip-${esc(code)}" aria-expanded="${open}" aria-controls="peekCard">${esc(code)}${codeTintWords(ws.project.categories, code)}${suggested ? '<span class="srOnly">, applied from a suggestion</span>' : ''}</button>`;
};

// Design round 7, option C (round 6, T1 and T12): codes on the whole
// answer are chips; each coded part is a numbered row with its place and
// codes, the number matching the one after its words. In Graneheim and
// Lundman's kind the row also holds the condensed meaning unit, so the
// table on screen is theirs: meaning unit, condensed meaning unit, code.
// Design round 48: in quantitative content analysis each variable is a
// row under the answer with its values as one radio group (Neuendorf's
// coding form). Values on the answer show there, not as chips.
function valueRows(ws) {
  if (formOn(ws) && wideBench()) return '';
  const answer = ws.answer(ws.current);
  // Design round 59: only the variables that apply to this answer's question.
  const variables = valueVariables(ws.project).filter((v) => appliesTo(v, answer.question));
  if (!variables.length) return '';
  const whole = ws.project.codes.wholeCodesOf(answer.id).map((c) => c.toLocaleLowerCase());
  const rows = variables.map((v) => {
    const values = v.codes.map((code) => {
      const on = whole.includes(code.toLocaleLowerCase());
      return `<button role="radio" class="${on ? 'on' : ''}" aria-checked="${on}" data-value="${esc(code)}" data-focus="value-${esc(v.id)}-${valueNumber(v, code)}"><span class="valueNo" aria-hidden="true">${valueNumber(v, code)}</span> ${esc(code)}</button>`;
    }).join('');
    // Design round 51: an ordinal variable reads lowest to highest.
    // The mark flows after the last value, also when the values wrap.
    const higher = isOrdinal(v) ? '<span class="small valueEnd" aria-hidden="true">→ higher</span>' : '';
    return `<div class="valueRow"><span class="valueName" id="var-${esc(v.id)}">${esc(v.name)}${isOrdinal(v) ? '<span class="srOnly"> (in order, lowest first)</span>' : ''}</span><div class="seg" role="radiogroup" data-arrows data-variable="${esc(v.id)}" aria-labelledby="var-${esc(v.id)}">${values}${higher}</div></div>`;
  }).join('');
  return `<div class="valueRows" role="group" aria-label="${esc(groupWords(ws.project.method).Many)}">${rows}</div>`;
}

// Design round 65 (9 Dec, laptop review after round 16): in quantitative
// content analysis the values under the answer made a block two windows
// tall that slid behind the code field (0 of 8 variables in view), while
// the side panel listed the same values a second time. The side panel's
// first view in this step is now the coding form (Neuendorf 2017; Riffe et
// al. 2019: the coding form beside the message): each variable a heading
// with its chosen value, its values one per line with a number and the
// students who have each. Pressing a value applies it; a number key applies
// it and moves to the next variable. Yes-or-no codes follow, as before.
const wideBench = () => !window.matchMedia('(max-width:900px)').matches;
const formOn = (ws) => usesVariables(ws.project.method) && formVariables(ws).length > 0;
function formVariables(ws) {
  const answer = ws.answer(ws.current);
  return valueVariables(ws.project).filter((v) => appliesTo(v, answer.question));
}

// Under the answer, one small button per variable with its value number (or
// a dash): which variables this answer still lacks, without scrolling the
// form (walk fix, from option C). Pressing one goes to it in the form.
function formSummary(ws) {
  if (!formOn(ws) || !wideBench()) return '';
  const answer = ws.answer(ws.current);
  const items = formVariables(ws).map((v) => {
    const chosen = valueOn(ws.project, answer.id, v);
    return `<button class="formJump${chosen ? ' set' : ''}" data-form-jump="${esc(v.id)}" style="--c:var(${esc(v.colour)})" aria-label="${esc(v.name)}: ${chosen ? esc(chosen) : 'no value'}">${esc(v.name)} <b>${chosen ? valueNumber(v, chosen) : '–'}</b></button>`;
  }).join('');
  return `<div class="formSummary" data-arrows role="group" aria-label="Values on this answer">${items}</div>`;
}

function codingForm(ws) {
  const answer = ws.answer(ws.current);
  const counts = new Map(ws.project.codes.countsByStudent((id) => ws.studentOf(id)).map((c) => [c.code.toLocaleLowerCase(), c.students]));
  const variables = formVariables(ws);
  const most = Math.max(1, ...counts.values());
  const vars = variables.map((v) => {
    const chosen = valueOn(ws.project, answer.id, v);
    const values = v.codes.map((code) => {
      const on = Boolean(chosen) && chosen.toLocaleLowerCase() === code.toLocaleLowerCase();
      const n = counts.get(code.toLocaleLowerCase()) ?? 0;
      return `<button role="radio" class="formValue${on ? ' on' : ''}" aria-checked="${on}" data-value="${esc(code)}" data-focus="value-${esc(v.id)}-${valueNumber(v, code)}"><span class="valueNo" aria-hidden="true">${valueNumber(v, code)}</span><span class="codeName">${esc(code)}</span>${rulerHtml(n, most, v.colour)}<span class="n" aria-label="${plural(n, 'student')}">${n}</span></button>`;
    }).join('');
    const now = chosen ? `<span class="formChosen">${valueNumber(v, chosen)} ${esc(chosen)}</span>` : '<span class="formChosen none">no value</span>';
    const order = isOrdinal(v) ? '<span class="srOnly"> (in order, lowest first)</span>' : '';
    return `<section class="formVar" style="--c:var(${esc(v.colour)})"><h3 class="formHead"><span id="var-${esc(v.id)}">${esc(v.name)}${order}</span>${now}</h3>
      <div class="formValues" role="radiogroup" data-arrows data-variable="${esc(v.id)}" aria-labelledby="var-${esc(v.id)}">${values}</div></section>`;
  }).join('');
  const inForm = new Set(variables.flatMap((v) => v.codes.map((c) => c.toLocaleLowerCase())));
  const loose = [...counts].filter(([code]) => !inForm.has(code) && !variableOf(ws.project, code));
  const named = (lower) => ws.project.codeNames().find((c) => c.toLocaleLowerCase() === lower) ?? lower;
  const yesNo = loose.length ? `<section class="formVar"><h3 class="formHead"><span>Yes-or-no codes</span></h3><ul class="codeRows" data-arrows aria-label="Yes-or-no codes">${loose.map(([lower, n]) => { const code = named(lower); return `<li><button class="codeRow" data-code-row="${esc(code)}" data-arrow-cell data-focus="codeRow-${esc(code)}"><span class="codeName">${esc(code)}</span>${rulerHtml(n, most)}<span class="n" aria-label="${plural(n, 'student')}">${n}</span></button></li>`; }).join('')}</ul></section>` : '';
  return `<div class="codingForm" role="group" aria-label="Coding form"><p class="small codesHead"><span class="srOnly">${esc(ws.studentName(ws.current))}, ${esc(promptName(ws, answer.question) || 'this answer')}: </span>${plural(variables.length, 'variable')} · students who have each value</p>${vars}${yesNo}</div>
    <button class="btn small" id="toBook" data-focus="toBook">Open the codebook</button>`;
}

function codeChips(ws) {
  const answer = ws.answer(ws.current);
  const whole = ws.project.codes.wholeCodesOf(answer.id).filter((code) => !variableOf(ws.project, code));
  const parts = partsOf(answer, ws.project.codes.segmentsOf(answer.id));
  if (!whole.length && !parts.length) return '<span class="small">No codes yet.</span>';
  // Design round 64: the condensed meaning units sit above the code field
  // (meaningUnitsView.js); a meaning unit with no code yet shows here too.
  const rows = parts.map((part, k) => {
    const n = k + 1;
    const codes = part.codes.length ? part.codes.map((code) => chip(ws, code)).join('') : `<span class="small">${part.unit ? 'No code yet' : ''}</span>`;
    return `<li class="partRow" data-part="${n}"><span class="partNo" aria-hidden="true">${n}</span><span class="srOnly">Part ${n}, </span><span class="small partWhere">${esc(placeWords(answer, [part]))}</span><span class="codes" data-arrows>${codes}</span></li>`;
  }).join('');
  return `${whole.length ? `<span class="codes" data-arrows>${whole.map((code) => chip(ws, code)).join('')}</span>` : ''}${parts.length ? `<ol class="partList" aria-label="Coded parts">${rows}</ol>` : ''}`;
}

function peekCard(ws) {
  const code = ws.peekCode;
  if (!code) return '';
  const { definition } = ws.project.codeCards.of(code);
  const answer = ws.answer(ws.current);
  const onWhole = ws.project.codes.onWhole(answer.id, code);
  return `<div class="peek" id="peekCard" role="dialog" aria-label="Codebook entry for ${esc(code)}">
    <div class="peekHead"><b>${esc(code)}</b><span class="small">${plural(studentsWith(ws, code), 'student')}</span></div>
    <p class="small">${definition ? esc(definition) : `No definition yet. Open ${ws.keepsCodebook() ? 'it in the codebook' : 'the code'} to write one.`}</p>
    ${segmentRows(ws, answer, code, !onWhole)}
    <div class="nav">${onWhole ? '<button class="btn small away" id="peekRemove" data-focus="peekOpen">Remove from this answer</button>' : ''}<button class="btn small go" id="peekCardOpen"${onWhole ? '' : ' data-focus="peekOpen"'}>${ws.keepsCodebook() ? 'Open in codebook' : 'Open the code'}</button><button class="btn small show" id="peekClose">${ws.closeSearchLabel()}</button></div>
  </div>`;
}

// The parts of this answer that have the code, each with its words as
// they show (placeholders and all) and its own Remove. (Condensing is on
// the part's row under the answer.)
function segmentRows(ws, answer, code, focusFirst) {
  const segments = ws.project.codes.segmentsOf(answer.id).filter((s) => s.codes.some((c) => c.toLocaleLowerCase() === code.toLocaleLowerCase()));
  if (!segments.length) return '';
  const rows = segments.map((s, k) => {
    const words = quoteText(ws.project.deid, { ...s, personId: answer.personId }, answer.text);
    const quoted = ws.project.quotes.ofAnswer(answer.id).some((q) => q.from === s.from && q.to === s.to);
    return `<li><q>${esc(words)}</q>
      <div class="nav"><button class="btn small make" data-quote-seg="${esc(s.id)}" data-focus="quote-${esc(s.id)}"${quoted ? ' disabled' : ''}>${quoted ? 'Kept as a quote' : 'Use as quote'}</button><button class="btn small away" data-uncode="${esc(s.id)}" data-focus="${focusFirst && k === 0 ? 'peekOpen' : `uncode-${esc(s.id)}`}">Remove from these words</button></div></li>`;
  }).join('');
  return `<p class="small">On ${segments.length === 1 ? 'these words' : `${segments.length} parts`} of the answer:</p><ul class="segList">${rows}</ul>`;
}

function answerMemos(ws) {
  const about = { kind: 'answer', ref: ws.answer(ws.current).id };
  return memoBlockHtml(about, ws.memosAbout(about), ws.memoWriting, { heading: 'Memos on this answer' });
}

// The same student's answers as page tabs on the answer, in file order,
// like pages in a binder. Pressing one opens that answer, as pressing a
// similar answer does (coding screen walk, 2026-12-06: the full texts of
// the student's other answers made the screen busy).
function tabLabel(ws, question) {
  if (ws.corpus.questionPrefix && /^\d+$/.test(String(question))) return `Q${question}`;
  const name = String(question ?? '');
  return name.length > 14 ? `${name.slice(0, 13)}…` : name;
}

// Design round 9: the moves can keep to one question. One small choice
// beside the moves; the overview's question list sets it too.
// Design round 31: the same choice reads one pattern named in Pattern
// detection, or the answers in the clusters left unnamed, so the clusters
// lead into close reading (Nelson 2020). One list, called "Read".
function questionScope(ws) {
  const questions = [...new Set(ws.answers.map((a) => a.question))];
  const { patterns, groups: run } = ws.project.computerTools;
  const sample = ws.project.codingSample;
  const first = ws.project.activeSample; // design round 42
  const check = sampleProgress(ws.project);
  const changes = ws.project.openChanges(); // design round 58
  const surprising = ws.project.theories.theories.filter((t) => ws.project.theories.surprisesFor(t.id).length); // expert review A6
  if (questions.length < 2 && !patterns.length && !sample && !check && !first && !changes.length && !surprising.length) return '';
  const chosen = ws.project.codingQuestion;
  const pattern = ws.project.codingPattern;
  const option = (value, label, selected) => `<option value="${esc(value)}"${selected ? ' selected' : ''}>${esc(label)}</option>`;
  const questionOptions = questions.length < 2 ? '' : questions.map((q) => option(`q:${q}`, `answers to ${promptName(ws, q) || tabLabel(ws, q)}`, pattern === null && q === chosen)).join('');
  const named = patterns.map((p) => option(`p:${p.id}`, `“${p.name}” · ${plural(p.answerIds.length, 'answer')}`, pattern === p.id));
  const unnamed = run && patternsOfRun(patterns, run).length ? [option(`p:${UNNAMED}`, 'Unnamed clusters', pattern === UNNAMED)] : [];
  const patternOptions = named.length ? `<optgroup label="Patterns">${[...named, ...unnamed].join('')}</optgroup>` : '';
  // Design round 39: the last theoretical sample, made in the saturation step.
  const sampleOption = sample ? `<optgroup label="Theoretical sampling">${option(`p:${SAMPLE}`, `for “${sample.name}” · ${plural(sample.ids.length, 'answer')}`, pattern === SAMPLE)}</optgroup>` : '';
  // Design round 42: while there is a first sample, "all answers" is its
  // answers, and the remaining answers are one choice away.
  const all = first ? `the first sample · ${plural(first.students.length, 'student')}${ws.sampleAnswers ? `, ${plural(ws.sampleAnswers().length, 'answer')}` : ''}` : 'all answers';
  // Design round 49: on a laptop the move sits at the foot of the bracket
  // in the list of steps, one door; the phone has no list, so it stays here.
  const remaining = first && !matchMedia(WIDE).matches ? option('remaining', 'the remaining answers', false) : '';
  // Design round 43: the reliability sample, with how far it is coded.
  const checkOption = check ? option(`p:${RELIABILITY}`, `the reliability sample · ${check.done} of ${check.size} read`, pattern === RELIABILITY) : '';
  // Design round 58: the answers a change reopened, as in the list of steps.
  const changeOptions = changes.length ? `<optgroup label="To look at again">${changes.map((c) => option(`p:${CHANGE_SCOPE}${c.id}`, `${changeName(c).replace(/^Since/, 'since')}${c.required ? ` · ${plural(c.ids.length, 'answer')}` : ''}`, pattern === `${CHANGE_SCOPE}${c.id}`)).join('')}</optgroup>` : '';
  const surpriseOptions = surprising.length ? `<optgroup label="Surprising for">${surprising.map((t) => option(`p:${TheoryBook.scopeOf(t.id)}`, `“${t.name}” · ${plural(ws.project.theories.surprisesFor(t.id).length, 'answer')}`, pattern === TheoryBook.scopeOf(t.id))).join('')}</optgroup>` : '';
  return `<label class="questionScope small">Read <select class="field small" id="questionScope" data-focus="questionScope">${option('', all, chosen === null && pattern === null)}${remaining}${checkOption}${questionOptions}${patternOptions}${sampleOption}${changeOptions}${surpriseOptions}</select></label>`;
}

// Design round 59: in kinds that build themes across the questions, one
// line beside the Read list while it keeps to one question.
function acrossLine(ws) {
  const { project } = ws;
  if (project.codingQuestion === null || project.codingPattern !== null || !buildsAcrossQuestions(project.method)) return '';
  const n = new Set(ws.answers.map((a) => a.question)).size;
  return `<p class="small acrossLine">Your ${esc(groupWords(project.method).many)} are built across all ${n} questions.</p>`;
}

// The student's answers, in file order, as indexes; one entry when the
// student answered only once.
function studentPages(ws) {
  return [ws.current, ...ws.otherAnswers(ws.current)].sort((a, b) => a - b);
}

// On a narrow screen with a list of short answers there is no side panel,
// so the student's other answers stay as page tabs on the answer.
function pageTabs(ws) {
  const pages = studentPages(ws);
  if (pages.length < 2) return '';
  const tabs = pages.map((j) => {
    const { question } = ws.answer(j);
    const here = j === ws.current;
    const full = promptName(ws, question) || tabLabel(ws, question);
    return `<button class="pageTab" data-page="${j}" data-focus="page-${j}"${here ? ' aria-current="page"' : ''} title="${esc(full)}">${esc(tabLabel(ws, question))}</button>`;
  }).join('');
  return `<nav class="pageTabs" aria-label="This student's answers">${tabs}</nav>`;
}

// Design round 39 (7 Dec): the student's whole account beside the answer
// you code, so a code can be compared with what the same student says
// elsewhere (Charmaz 2014: compare within an account, then across). It
// replaced the page tabs over the answer: one home, and the answer column
// keeps only the answer, its codes and the field. Pressing an answer
// opens it; the one you code is marked and not a button.
function thisStudent(ws) {
  const rows = studentPages(ws).map((j) => {
    const answer = ws.answer(j);
    const prompt = promptName(ws, answer.question) || tabLabel(ws, answer.question);
    const codes = ws.project.codes.codesOf(answer.id);
    const codeLine = codes.length ? `<span class="small">Codes: ${codes.map((c) => `“${esc(c)}”`).join(', ')}</span>` : '';
    const body = `<span class="small prompt">${esc(prompt)}</span><span class="t">${shownHtml(ws.project, answer, partsDecorator(ws, answer, { open: null, sentences: false }))}</span>${codeLine}`;
    if (j === ws.current) return `<li class="studentAnswer here" aria-current="true"><span class="small"><b>Coding now</b></span>${body}</li>`;
    return `<li><button class="studentAnswer" data-page="${j}" data-focus="page-${j}">${body}</button></li>`;
  }).join('');
  return `<div class="sideHead"><h2>This student's answers</h2></div>
    <p data-help="This student">Every answer by this student, in the order of the file, with its codes. Compare what you code with what the same student says elsewhere (Charmaz 2014). Press an answer to open it.</p>
    <ol class="studentAnswers">${rows}</ol>`;
}

// Design round 32 (7 Dec, Ane: overwhelmed on arrival). The 12 most used
// codes were a wall of outlined chips that looked like buttons but did
// nothing, above the similar answers. Now every code is a row in one list,
// grouped under its category (with the category's colour), the count of
// students right-aligned, scrolling inside the panel. A row opens the
// code card, as a code under the answer does. The code field still
// suggests every code as you type.
function yourCodes(ws) {
  const counts = ws.project.codes.countsByStudent((id) => ws.studentOf(id));
  const book = ws.project.categories;
  const g = groupWords(ws.project.method);
  if (!counts.length) return `<p class="small">${esc(codingWords(ws.project.method, ws.routeNav?.step?.tool).hint)} Codes you add show here, with how many students have each.</p>`;
  const groups = new Map(book.categories.map((c) => [c.id, { category: c, items: [] }]));
  const loose = { category: null, items: [] };
  for (const item of counts) (groups.get(book.categoryOf(item.code)?.id) ?? loose).items.push(item);
  const most = Math.max(1, ...counts.map((c) => c.students));
  const row = ({ code, students }) => `<li><button class="codeRow" data-code-row="${esc(code)}" data-arrow-cell data-focus="codeRow-${esc(code)}"><span class="codeName">${esc(code)}</span>${rulerHtml(students, most, book.categoryOf(code)?.colour)}<span class="n" aria-label="${plural(students, 'student')}">${students}</span></button></li>`;
  const group = ({ category, items }) => !items.length ? '' : !book.categories.length ? items.map(row).join('') : `<li class="codeGroup"><span class="mineGroup small"${category ? ` style="--c:var(${esc(category.colour)})"` : ''}>${category ? esc(category.name) : `In no ${g.one} yet`} <span class="n">${plural(items.length, 'code')}</span></span><ul>${items.map(row).join('')}</ul></li>`;
  const head = `${plural(counts.length, 'code')}${book.categories.length ? ` in ${plural(book.categories.length, g.one, g.many)}` : ''} · students who have each`;
  return `<p class="small codesHead">${esc(head)}</p>${undefinedLine(ws, counts.map((c) => c.code))}${pairsHtml(ws, counts)}
    <ul class="codeRows" data-arrows aria-label="Your codes">${[...groups.values(), loose].map(group).join('')}</ul>
    <button class="btn small" id="toBook" data-focus="toBook">${toolOn(ws.project, 'codeCards') ? 'Open the codebook' : 'Your codes and notes'}</button>`;
}

// Design round "Coming back tidy" (9 Dec, walk chose A): look-alike codes
// in pairs above the list, each with Merge, into the code more students
// have (it keeps its definition; Undo in the top bar takes it back). Any two
// codes can still be merged from a code's entry ("Merge with another code").
// First hour measured a fourth time (9 Dec): about 30 pairs made a long
// column of Merge buttons that all three readers said pulled them away
// from coding. The closest few show; the rest behind "Show N more".
const PAIRS_SHOWN = 3;

function pairsHtml(ws, counts) {
  const students = new Map(counts.map((c) => [c.code, c.students]));
  const pairs = lookAlikePairs(counts.map((c) => c.code));
  if (!pairs.length) return '';
  // The person picks the name that stays: with even counts the first one
  // could be the misspelled one (Lane D, 9 Dec). The one more students
  // have comes first.
  const keep = (into, from) => `<button class="btn small pairKeep" data-merge-from="${esc(from)}" data-merge-into="${esc(into)}" data-arrow-cell data-focus="merge-${esc(from)}" aria-label="Merge “${esc(from)}” into “${esc(into)}”" title="${esc(into)}">${esc(into)}</button>`;
  const item = ([a, b]) => {
    const [first, second] = students.get(b) > students.get(a) ? [b, a] : [a, b];
    return `<li><span class="small pairInto">Merge into</span>${keep(first, second)}${keep(second, first)}</li>`;
  };
  const shown = pairs.slice(0, PAIRS_SHOWN);
  const rest = pairs.slice(PAIRS_SHOWN);
  const more = rest.length ? `<details class="morePairs"${ws.pairsOpen ? ' open' : ''}><summary class="btn small show">Show ${rest.length} more</summary><ul class="codePairs" data-arrows aria-label="More possible duplicates">${rest.map(item).join('')}</ul></details>` : '';
  return `<p class="small codesHead">Possible duplicates</p><ul class="codePairs" data-arrows aria-label="Possible duplicates">${shown.map(item).join('')}</ul>${more}`;
}

// Design round 56 (method review D11): in directed content analysis the
// codebook's definitions are what the coding is held to, so the codes
// coded without one are counted on the ruler, where coding happens.
function undefinedLine(ws, codes) {
  if (ws.project.method?.id !== 'dca') return '';
  const without = codes.filter((code) => !ws.project.codeCards.of(code)?.definition?.trim()).length;
  if (!without) return '';
  return `<p class="small undefinedCodes"><span>${without} of ${plural(codes.length, 'code')} without a definition</span>${rulerHtml(without, codes.length, '--red')}</p>`;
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

function sideView(ws) {
  const fallback = formOn(ws) ? 'codes' : ws.project.help === HELP.WHILE ? 'similar' : 'codes';
  if (ws.sideView === 'student' && studentPages(ws).length < 2) return fallback;
  if (ws.sideView === 'machine') return fallback;
  return ws.sideView ?? fallback;
}

function sidePanel(ws) {
  const view = sideView(ws);
  const codes = ws.project.codes.countsByStudent((id) => ws.studentOf(id)).length;
  const tab = (id, label) => `<button role="tab" id="side-${id}" class="${view === id ? 'on' : ''}" aria-selected="${view === id}" aria-controls="sidePanel" data-side="${id}" data-focus="side-${id}">${label}</button>`;
  const pages = studentPages(ws).length;
  const student = pages > 1 ? tab('student', `This student <span class="n">${pages}</span>`) : '';
  const form = formOn(ws);
  const shown = view === 'machine' ? machineViewHtml(ws) : view === 'student' ? thisStudent(ws) : view === 'similar' ? similarBox(ws, true) : form ? codingForm(ws) : yourCodes(ws);
  const tabs = form ? `${tab('codes', 'Coding form')}${tab('similar', 'Similar answers')}` : `${tab('similar', 'Similar answers')}${tab('codes', `Your codes <span class="n">${codes}</span>`)}`;
  return `<div class="seg sideTabs" role="tablist" aria-label="Beside the answer" data-arrows>${tabs}${student}</div>
    <div class="sidePanel" id="sidePanel" role="tabpanel" aria-labelledby="side-${view}">${shown}</div>`;
}

function varietyBar(ws) {
  // Design round 10 (cause K5) and 25: the coverage line comes when it can
  // be used; until then nothing shows here.
  if (!ws.hasMeaning) return '';
  const likeSeen = ws.variety.likeSeen();
  const words = varietyWords(likeSeen, ws.project.readAnswers.size);
  // The bar shows how much of the range is covered, never a score.
  // Second look (9 Dec, cause F; walk: keep the bar, drop the sentence):
  // the bar says it; the words stay for a screen reader.
  return `<div class="variety"><span class="small"><b>Coverage of the variation</b><span class="srOnly">: ${esc(words)}</span></span>
    <div class="bar" aria-hidden="true"><i style="width:${Math.round(likeSeen * 100)}%"></i></div>
    <p class="small">“Most different” (D) reads by maximum variation: you see the full range early.</p></div>`;
}


// Round 5, S16: "code blind" belongs to methods that read answers first; a
// method that starts from words just keeps similar answers out of the way.
function hiddenWhy(ws) {
  const fromWords = methodById(ws.project.method?.id)?.help === HELPS.WORDS;
  return fromWords ? 'Similar answers are kept out of the way until you ask for them.' : 'Similar answers are hidden while you code blind, so your own view forms before the computer\'s.';
}

// A similar answer as it shows in the project (placeholders and all),
// with the sentence closest to the answer being coded underlined and its
// coded segments marked. A one-sentence answer is shown whole, with no
// underline: there is no sentence to pick out (short answers, round 11).
function nearHtml(ws, item, here) {
  const near = hasSentences(item.text) ? closestSentence(item.text, here) : null;
  const decorate = partsDecorator(ws, item, { open: null, sentences: false, near });
  return shownHtml(ws.project, item, decorate);
}

// True when a text has two or more sentences, so picking one out means
// something. Many survey answers are one sentence or a few words.
function hasSentences(text) {
  return sentenceRanges(text).length > 1;
}

// Design round 25: computer help is silent until it is asked for. While
// the similar answers are hidden (coding blind), the column has one plain
// button, and nothing about the computer; once asked for, or where the
// method shows them while reading, the shared ready line says how far the
// computer is until they are ready.
function similarBox(ws, inPanel = false) {
  if (ws.sampleBlind) {
    return `<div class="sealed"><p class="small">Hidden while you code the reliability sample, so that you and your partner both code from the codebook alone.</p>
      <p data-help="Similar answers">Coders in a reliability test work under the same conditions, from the written codebook (Neuendorf 2017). Similar answers come back once the sample is coded and compared.</p></div>`;
  }
  if (!ws.similarVisible) {
    return `<div class="sealed"><button class="btn small show showHide" id="openHere" data-focus="openHere">Show similar answers</button>
      <p data-help="Similar answers">${hiddenWhy(ws)} Showing them is always allowed and is written in the audit trail. “Show similar answers” shows them for this answer; “Show from now on”, beside them, keeps them shown.</p></div>`;
  }
  if (!ws.hasMeaning) return readyLineHtml(ws, '', { waiting: true });
  // Design round 50: "Why these?" explains them in place (whyThese.js);
  // centred on a similar answer, the list is that answer's own.
  const why = whyState(ws);
  const list = ws.similarTo(why.open ? whyCentre(ws) : ws.current);
  const here = ws.answer(why.open ? whyCentre(ws) : ws.current).text;
  const apply = codeToApply(ws);
  const cards = list.map(([j, similarity], k) => `<div class="nearCard" data-arrow-item><button class="card plain" data-go="${j}" data-focus="similar-${k}">
      <span class="t clip">${nearHtml(ws, ws.answer(j), here)}</span><small><span class="nearNo" aria-hidden="true">${k + 1}</span>${why.open ? similarity.toFixed(2) : closenessLabel(similarity)} · ${esc(ws.studentName(j))}${why.open ? ` · ${sharedLine(ws, j)}` : ''}</small></button>${applyHtml(ws, apply, j, k)}</div>`).join('');
  const blind = ws.project.help !== HELP.WHILE;
  const seal = !blind ? '' : ws.project.similarOpen
    ? '<button class="btn small show showHide" id="sealAgain" data-focus="sealAgain">Hide again</button>'
    : '<button class="btn small show showHide" id="openForGood" data-focus="openForGood">Show from now on</button>';
  const whyButton = `<button class="btn small show${why.open ? ' on' : ''}" id="whyThese" data-focus="whyThese" aria-pressed="${why.open}">Why these?</button>`;
  // Design round 51: the one place where the computer's similar answers meet
  // the person's coding, so its "Can mislead" line is said here.
  const note = `<p class="small nearNote" data-computer="similar">${list.some(([j]) => hasSentences(ws.answer(j).text)) ? 'Underlined: the sentence with most words in common. ' : ''}Press one to open it.</p><p class="small misleadLine">${esc(misleadLine('similar'))}</p>`;
  // Design round 32: in the panel the tab names the view, so the note and
  // its buttons share the space beside the picture; no row of its own.
  const top = inPanel
    ? `<div class="nearTop"><div class="sideHead inPanel">${note}<div class="nav">${whyButton}${seal}</div></div>`
    : `<div class="sideHead"><h2>Similar answers</h2>${whyButton}${seal}</div>
    <div class="nearTop">${note}`;
  return `<div class="similarOpen">${top}<p data-help="Similar answers">Press a similar answer to open it${apply ? `, or apply code “${esc(apply)}” to it` : ''}. Closer to the middle of the picture is more similar. “Why these?” shows how close each one is and the words it shares.${startsFromCodebook(ws.project.method) ? ' Read them for answers that do not fit your codes too, not only for ones that confirm them (Hsieh and Shannon 2005).' : ''}</p><div class="nearMap" id="nearMap"></div></div>
    ${why.open ? whyHtml(ws, list) : ''}
    <div class="cards" data-arrows role="group" aria-label="Similar answers">${cards}</div></div>`;
}

// Shape check (6 Dec 2026), "make a theme of answers I have confirmed":
// the code applied last to this answer can be applied to a similar answer
// in place, without opening it ("Apply code", as in ATLAS.ti).
// Design round 56: not where coding is the researcher's own reading
// (readsBeforeCoding): a similar answer is opened and read instead.
function codeToApply(ws) {
  if (readsBeforeCoding(ws.project.method)) return null;
  const codes = ws.project.codes.codesOf(ws.answer(ws.current).id);
  return codes.length ? codes[codes.length - 1] : null;
}

function applyHtml(ws, code, j, k) {
  if (!code) return '';
  const has = ws.project.codes.hasCode(ws.answer(j).id, code);
  return `<button class="btn small apply" data-apply="${j}" data-focus="apply-${k}" title="${has ? `Coded “${esc(code)}”` : `Apply code “${esc(code)}”`}"${has ? ' disabled' : ''}>${has ? `Coded “${esc(code)}”` : `Apply code “${esc(code)}”`}</button>`;
}

// The small map beside the similar answers: this answer in the middle,
// each similar answer numbered as in the list, as far out as it differs.
function drawNear(body, ws) {
  const box = $('#nearMap', body);
  if (!box) return;
  const centre = whyState(ws).open ? whyCentre(ws) : ws.current;
  drawNearMap(box, {
    centre: ws.vectors[centre],
    near: ws.similarTo(centre).map(([j]) => ({ i: j, vector: ws.vectors[j] })),
    onPick: (j) => ws.go(j),
  });
}

// Design round 54 (expert review Q4): on a coding step after the agreement
// test, a codebook changed since the test says so beside the work, in
// counts, with the way back to the test. Before the test, or on a step of
// the loop that revises the codebook, changes are expected and nothing shows.
function afterTest(ws) {
  const nav = ws.routeNav;
  const test = nav?.steps?.findIndex((s) => s.home?.tab === 'coders') ?? -1;
  return test >= 0 && nav.current > test;
}

function changedBookLine(ws) {
  if (!afterTest(ws)) return '';
  const c = bookChangesSinceTest(ws.project);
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
  const prompt = promptName(ws, answer.question);
  const parts = !codesWholeAnswers(ws.project.method);
  // Design round 59: on short survey answers the whole answer is the unit;
  // sentences are not offered to click, but words can still be selected.
  const choosing = parts && !ws.isSurveyFile();
  const sentences = choosing && hasSentences(answer.text);
  const inList = listMode(ws);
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
  const keyText = inList ? 'Enter adds · Shift+Enter, or ↓ in an empty field, opens the next answer' : 'Enter adds · Shift+Enter adds and opens the next answer · Esc leaves the field';
  const here = `<div class="meta">${metaLine(ws)}</div>${criterionLine(ws)}
      ${similarInRow ? pageTabs(ws) : ''}
      ${prompt && !inList ? `<div><span class="prompt">${esc(prompt)}</span></div>` : ''}
      <p class="quote" tabindex="-1" data-focus="quote"${sentences ? ' aria-describedby="partKeys"' : ''}>${shownHtml(ws.project, answer, partsDecorator(ws, answer, { sentences: choosing }))}</p>
      ${valueRows(ws)}
      ${formSummary(ws)}
      ${unitsHtml(ws)}
      <div class="codeDock">
      <form class="newTheme" id="newCode">
        <input class="field" id="codeField" data-focus="codeField" placeholder="${esc(codingWords(ws.project.method, ws.routeNav?.step?.tool).field)}" aria-label="Code for the whole answer" aria-describedby="codeError codeKeys" autocomplete="off" enterkeyhint="done">
        <button class="btn make" type="submit" data-focus="codeField">Add code</button>
        <p class="formError" id="codeError" role="alert"></p>
      </form>
      <div class="codesSlot${coded ? '' : ' noCodes'}">
        <div class="small label" id="codesLabel">Codes for this answer</div>
        <div class="peekWrap"><div class="answerCodes" id="answerCodes" role="group" aria-labelledby="codesLabel">${codeChips(ws)}</div>${peekCard(ws)}</div>
      </div>
      ${surpriseHtml(ws.project, answer.id)}
      ${changeHtml(ws, answer.id)}
      </div>
      ${notRelevantHtml(ws)}
      <p class="small keyLine" id="codeKeys">${keyText}</p>
      ${sentences ? '<p class="small" id="partKeys">Click a sentence or select words to code part of it.<span class="keyLine"> Keys: ↓ ↑, Shift+↓, C.</span></p>' : ''}
      ${answerMemos(ws)}
      ${similarInRow ? similarBox(ws) : ''}`;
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
  const moves = `<div class="readBar">
      <div class="nav moveBar">
        ${backButton(ws)}
        <button class="btn${ws.lastMove === 'different' ? '' : ' go'}" id="nextInOrder" data-focus="nextInOrder" aria-keyshortcuts="J" title="The next answer in a random order, the same on every visit">Next answer ${key('J')}</button>
        <button class="btn${ws.lastMove === 'different' ? ' go' : ''}" id="mostDifferent" data-focus="mostDifferent" aria-keyshortcuts="D" ${mostDifferentState(ws)}>Most different ${key('D')}</button>
      </div>
    </div>`;
  const html = `<div class="read2 bench${inList ? ' listMode' : ''}">
    <div class="answer pane">
      ${moves}
      ${work}
    </div>
    <div class="side pane" id="side">
      ${scopeHtml || refineLine(ws) ? `<div class="sideRead">${scopeHtml}${acrossLine(ws)}${refineLine(ws)}</div>` : ''}
      ${changedBookLine(ws)}
      ${similarInRow ? `<h2>Your codes</h2>${yourCodes(ws)}` : sidePanel(ws)}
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

// Design round 21: on a phone, the choice of which answers come next
// leaves the answer box for the row with List and Map, in place of the
// count of answers read (the Overview gives how far the step is), so the
// answer and its code field start higher. The row is drawn again on every
// render, so nothing is left behind on other steps. iPhone review 2: the
// list of short answers does the same, so the open answer starts higher
// when you come back to it.
const PHONE = '(max-width:600px)';
function placeScopeOnPhone(body, ws) {
  const scope = $('.questionScope', body);
  const slot = $('#viewSlot', ws.container);
  if (!scope || !slot || !window.matchMedia(PHONE).matches) return;
  slot.append(scope);
  slot.classList.add('withScope');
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

// Choosing sentences (design round 6, A2). A click on a sentence chooses
// it, Shift+click chooses up to it; a drag still selects any words. On a
// touch screen a tap selects one word, as before (selectionBar.js), and the
// bar offers Whole sentence.
function choose(body, ws, s, extend, from = null) {
  const anchor = from ?? (extend && ws.part ? ws.part.anchor : s);
  if (selectSentences(body, anchor, s)) ws.part = { anchor, end: s };
}

function wireParts(body, ws) {
  // Expert review Q11: the whole answer is the unit; nothing to choose.
  if (codesWholeAnswers(ws.project.method)) { ws.partTools = null; return; }
  const quote = $('.quote', body);
  const answer = ws.answer(ws.current);
  const count = sentencesOf(answer).length;
  // What the selection bar asks of this screen.
  ws.partTools = {
    answerId: answer.id,
    isWhole: (place) => isWholeSentences(answer, place.from, place.to),
    widen: (place) => {
      const range = sentencesCovering(answer, place.from, place.to);
      if (range) choose(body, ws, range[1], false, range[0]);
    },
    // After Shift+Enter: the sentence after the one just coded.
    next: () => {
      const end = ws.part?.end ?? -1;
      if (end + 1 >= count) { ws.say('That was the last sentence of this answer.'); return; }
      choose(body, ws, end + 1, false);
      ws.say(`Sentence ${end + 2} of ${count} chosen. Press C to code.`);
    },
  };
  let pointer = 'mouse';
  quote.addEventListener('pointerdown', (event) => { pointer = event.pointerType; });
  quote.addEventListener('click', (event) => {
    if (pointer === 'touch') return;
    const sentence = event.target.closest('[data-s]');
    if (!sentence) return;
    const selection = document.getSelection();
    // A drag over words is the person's own selection: leave it.
    if (!event.shiftKey && selection && !selection.isCollapsed) return;
    choose(body, ws, Number(sentence.dataset.s), event.shiftKey);
  });
}

// Keys on the answer: ↓ ↑ choose the next or previous sentence, Shift
// takes more, C opens the code field for what is chosen. Returns whether
// the key was used.
function partKey(event, body, ws) {
  if (!event.target.closest?.('.quote')) return false;
  const count = sentencesOf(ws.answer(ws.current)).length;
  const key = event.key;
  if (key === 'ArrowDown' || key === 'ArrowUp') {
    event.preventDefault();
    const step = key === 'ArrowDown' ? 1 : -1;
    const from = ws.part ? ws.part.end : (step > 0 ? -1 : count);
    const s = Math.max(0, Math.min(count - 1, from + step));
    choose(body, ws, s, event.shiftKey);
    // Short survey answers offer no sentences to choose (design round 59).
    if (!ws.part) { ws.say('Select words in the answer to choose part of it.'); return true; }
    const n = ws.part.anchor === ws.part.end ? `Sentence ${s + 1} of ${count} chosen.` : `Sentences ${Math.min(ws.part.anchor, s) + 1} to ${Math.max(ws.part.anchor, s) + 1} of ${count} chosen.`;
    ws.say(`${n} Press C to code.`);
    return true;
  }
  if (key.toLowerCase() === 'c' && !event.shiftKey) {
    event.preventDefault();
    if (!openCodeForm()) ws.say('Choose a sentence with ↓ or select words first.');
    return true;
  }
  if (key === 'Escape' && ws.part) {
    ws.part = null;
    document.getSelection()?.removeAllRanges();
    return true;
  }
  return false;
}

// Each similar answer is cut to a few lines; scroll its text so the
// underlined sentence is in sight.
function showNearSentences(body) {
  for (const clip of $$('.clip', body)) {
    const near = $('.near', clip);
    if (near) clip.scrollTop = Math.max(0, near.offsetTop - 2);
  }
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
  for (const [id, act] of Object.entries(actions)) $(`#${id}`, body).onclick = () => { toCodeField(); act(); };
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
        ws.readPattern(scope.value.slice(2), scope.value === `p:${RELIABILITY}` ? 'the reliability sample' : scope.value === `p:${SAMPLE}` ? `the theoretical sample ${scope.selectedOptions[0].textContent.split(' · ')[0]}` : scope.value === `p:${UNNAMED}` ? 'the unnamed clusters' : scope.value.startsWith(`p:${SURPRISE_SCOPE}`) ? `the answers surprising for ${scope.selectedOptions[0].textContent.split(' · ')[0]}` : `the pattern ${scope.selectedOptions[0].textContent.split(' · ')[0]}`);
        return;
      }
      const value = scope.value.slice(2);
      const question = scope.value === '' ? null : ws.answers.find((a) => String(a.question) === value)?.question ?? null;
      ws.codeQuestion(question);
    };
  }

  const field = $('#codeField', body);
  attachCodeSuggest(field, () => ws.project.codeNames());
  // Returns whether the code was added.
  const add = (draw = true) => {
    try {
      const { code, added } = ws.addCode(field.value, { draw });
      ws.say(added ? `Code “${code}” added.` : `This answer already has “${code}”.`);
      if (!added) { $('#codeError', body).textContent = `This answer already has “${code}”.`; field.focus(); }
      return added;
    } catch (error) {
      $('#codeError', body).textContent = error.message;
      field.focus();
      return false;
    }
  };
  $('#newCode', body).onsubmit = (event) => {
    event.preventDefault();
    add();
  };
  field.oninput = () => { $('#codeError', body).textContent = ''; };
  // Esc leaves the field for the answer, so the move keys work again.
  field.onkeydown = (event) => {
    if (event.key === 'Escape') $('.quote', body).focus({ preventScroll: true });
    if (event.key === 'Enter' && event.shiftKey) {
      event.preventDefault();
      if (!add(false)) return;
      ws.focusNext('codeField'); // the next answer opens with the field ready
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
  $('#peekRemove', body)?.addEventListener('click', () => ws.removeCode(ws.peekCode));
  $('#peekCardOpen', body)?.addEventListener('click', () => ws.openCard(ws.peekCode));
  $('#peekClose', body)?.addEventListener('click', () => ws.openSuggestions(ws.peekCode));
  for (const b of $$('[data-uncode]', body)) b.onclick = () => ws.uncodePart(b.dataset.uncode, ws.peekCode);
  for (const b of $$('[data-quote-seg]', body)) b.onclick = () => ws.quotePart(b.dataset.quoteSeg);
  wireUnits(body, ws, () => { toCodeField(); actions.nextInOrder(); });
  wirePartLinks(body);
  wireParts(body, ws);
  for (const card of $$('[data-go]', body)) card.onclick = () => ws.go(Number(card.dataset.go));
  for (const b of $$('[data-apply]', body)) b.onclick = () => ws.applyCode(Number(b.dataset.apply), codeToApply(ws), b.dataset.focus.replace('apply-', 'similar-'));
  drawNear(body, ws);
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
  $('#toTest', body)?.addEventListener('click', () => ws.openStepWithTab('coders'));
  wireMachineView(body, ws);
  for (const b of $$('[data-code-row]', body)) b.onclick = () => ws.openCard(b.dataset.codeRow);
  for (const b of $$('[data-merge-from]', body)) b.onclick = () => ws.mergeCode(b.dataset.mergeFrom, b.dataset.mergeInto, { inList: true });
  $('.morePairs', body)?.addEventListener('toggle', (event) => { ws.pairsOpen = event.currentTarget.open; });
  for (const b of $$('[data-side]', body)) {
    b.onclick = () => {
      if (sideView(ws) === b.dataset.side) return;
      ws.sideView = b.dataset.side;
      ws.focusNext(`side-${b.dataset.side}`);
      ws.render();
    };
  }
  $('#openHere', body)?.addEventListener('click', () => ws.openSimilarHere());
  $('#openForGood', body)?.addEventListener('click', () => ws.openSimilarForGood());
  $('#sealAgain', body)?.addEventListener('click', () => ws.sealSimilar());
  $('#whyThese', body)?.addEventListener('click', (event) => {
    const why = whyState(ws);
    why.open = !why.open;
    if (!why.open) Object.assign(why, { centre: null, out: new Set(), scores: null });
    ws.focusNext('whyThese');
    renderInPlace(ws, event.currentTarget);
    ws.say(why.open ? 'Closeness and shared words shown.' : 'Closeness and shared words hidden.');
  });
  if (ws.hasMeaning && whyState(ws).open && $('#whyThese-panel', body)) wireWhy(body, ws, ws.similarTo(whyCentre(ws)));

  document.onkeydown = (event) => {
    if (event.key === 'Escape' && ws.peekCode) { event.preventDefault(); ws.closePeek(); return; }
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

// Pointing at a coded part, or its number, underlines its row under the
// answer, and pointing at a row marks its words, so it is always clear
// which code is where (design round 7, common fix).
function wirePartLinks(body) {
  const list = $('.partList', body);
  if (!list) return;
  const light = (numbers, on) => {
    for (const n of numbers) {
      for (const el of $$(`.partRow[data-part="${n}"], .partNo[data-part="${n}"]`, body)) el.classList.toggle('hot', on);
      for (const mark of $$('mark[data-parts]', body)) if (mark.dataset.parts.split(' ').includes(n)) mark.classList.toggle('hot', on);
    }
  };
  const numbersAt = (target) => {
    const at = target.closest?.('mark[data-parts], .partNo[data-part], .partRow');
    if (!at) return [];
    return (at.dataset.parts ?? at.dataset.part).split(' ');
  };
  for (const box of [$('.quote', body), list]) {
    box.addEventListener('pointerover', (event) => light(numbersAt(event.target), true));
    box.addEventListener('pointerout', (event) => light(numbersAt(event.target), false));
    box.addEventListener('focusin', (event) => light(numbersAt(event.target), true));
    box.addEventListener('focusout', (event) => light(numbersAt(event.target), false));
  }
}

// Round 13: a tool that waits for the similar answers shows, greyed, while
// they are found, instead of being missing (two users could not find it).
// It leaves only if they cannot be found.
function mostDifferentState(ws) {
  if (ws.hasMeaning) return '';
  if (ws.meaningStatus?.error) return 'disabled hidden';
  return `disabled title="${WAITS}"`;
}
