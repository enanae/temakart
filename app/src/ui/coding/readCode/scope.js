// Part of the coding screen (ui/coding/readCodeTab.js), split out by
// responsibility in plan 2's code-health day (Lane A, 9 Dec).
import { CHANGE_SCOPE } from '../changeBar.js';
import { changeName } from '../../../core/changes.js';
import { buildsAcrossQuestions } from '../../../core/surveyFit.js';
import { groupWords } from '../../../core/methods.js';
import { $, esc } from '../../dom.js';
import { WIDE } from '../../frameRail.js';
import { plural } from '../../plural.js';
import { shownHtml } from '../../shownText.js';
import { partsDecorator } from '../parts.js';
import { UNNAMED, patternsOfRun } from '../../../core/patterns.js';
import { SAMPLE } from '../../../core/theoreticalSampling.js';
import { UNCONDENSED } from '../../../core/meaningUnits.js';
import { UNCODED } from '../../../core/uncoded.js';
import { CHANGED_TODAY } from '../../../core/changedToday.js';
import { READ_AGAIN } from '../../../core/readAgain.js';
import { SCOPE_WORDS as AGAIN_WORDS, canReadAgain, isReadingAgain, readAgainHelp } from '../../readAgainMarks.js';
import { CODES_CHANGED, SCOPE_WORDS } from '../../codesChangedToday.js';
import { rulesFor } from '../../../core/kindRules.js';
import { SURPRISE_SCOPE, TheoryBook } from '../../../core/theories.js';
import { RELIABILITY, sampleProgress } from '../../../core/coders.js';
import { FINAL_TEST, atFinalTest } from '../../../core/finalTest.js';
import { searchButtonHtml } from './searchBeside.js';

// "advantages" -> "Advantages"; ordinary files say "Question 3".
export function promptName(ws, question) {
  const name = ws.corpus.questionName(question);
  return name ? name.charAt(0).toLocaleUpperCase() + name.slice(1) : '';
}

const condensesUnits = (project) => rulesFor(project).condense === 'on';

// What a choice in the Read list is called in the audit trail.
export function scopeWords(value, label) {
  const name = label.split(' · ')[0];
  const fixed = { [READ_AGAIN]: AGAIN_WORDS, [RELIABILITY]: 'the reliability sample', [FINAL_TEST]: 'the final test’s sample', [SAMPLE]: `the theoretical sample ${name}`, [UNNAMED]: 'the unnamed clusters', [UNCONDENSED]: 'the answers with meaning units not condensed', [UNCODED]: 'the answers opened without a code', [CHANGED_TODAY]: SCOPE_WORDS };
  return fixed[value] ?? (value.startsWith(SURPRISE_SCOPE) ? `the answers surprising for ${name}` : `the pattern ${name}`);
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
export function questionScope(ws) {
  const questions = [...new Set(ws.answers.map((a) => a.question))];
  const { patterns, groups: run } = ws.project.computerTools;
  const sample = ws.project.codingSample;
  const first = ws.project.activeSample; // design round 42
  const check = sampleProgress(ws.project);
  const final = sampleProgress(atFinalTest(ws.project)); // plan 7
  const changes = ws.project.openChanges(); // design round 58
  const pattern = ws.project.codingPattern;
  const left = {
    uncondensed: condensesUnits(ws.project) ? ws.uncondensed().length : 0, // backlog 12.8: units passed without condensing them
    uncoded: ws.uncoded({ butNot: pattern === UNCODED ? null : ws.answers[ws.current]?.id }).length, // backlog 14.2
  };
  const again = canReadAgain(ws) || isReadingAgain(ws.project);
  left.changed = ws.changedToday()?.ids.length ?? 0;
  const surprising = ws.project.theories.theories.filter((t) => ws.project.theories.surprisesFor(t.id).length); // expert review A6
  if (questions.length < 2 && !patterns.length && !sample && !check && !final && !first && !changes.length && !surprising.length && !condensesUnits(ws.project) && !left.uncoded && !left.changed && !again) return '';
  const chosen = ws.project.codingQuestion;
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
  const checkOption = check ? option(`p:${RELIABILITY}`, `the reliability sample · ${check.done} of ${check.size} opened for coding`, pattern === RELIABILITY) : '';
  const finalOption = final ? option(`p:${FINAL_TEST}`, `the final test’s sample · ${final.done} of ${final.size} opened for coding`, pattern === FINAL_TEST) : '';
  const condenseOption = left.uncondensed ? option(`p:${UNCONDENSED}`, `meaning units not condensed · ${plural(left.uncondensed, 'answer')}`, pattern === UNCONDENSED) : '';
  const uncodedOption = left.uncoded ? option(`p:${UNCODED}`, `opened without a code · ${left.uncoded}`, pattern === UNCODED) : '';
  const changedOption = left.changed ? option(`p:${CHANGED_TODAY}`, `${CODES_CHANGED} · ${left.changed}`, pattern === CHANGED_TODAY) : '';
  const againOption = again ? option(`p:${READ_AGAIN}`, 'coded answers again, at random', pattern === READ_AGAIN) : '';
  // Design round 58: the answers a change reopened, as in the list of steps.
  const changeOptions = changes.length ? `<optgroup label="To look at again">${changes.map((c) => option(`p:${CHANGE_SCOPE}${c.id}`, `${changeName(c).replace(/^Since/, 'since')}${c.required ? ` · ${plural(c.ids.length, 'answer')}` : ''}`, pattern === `${CHANGE_SCOPE}${c.id}`)).join('')}</optgroup>` : '';
  const surpriseOptions = surprising.length ? `<optgroup label="Surprising for">${surprising.map((t) => option(`p:${TheoryBook.scopeOf(t.id)}`, `“${t.name}” · ${plural(ws.project.theories.surprisesFor(t.id).length, 'answer')}`, pattern === TheoryBook.scopeOf(t.id))).join('')}</optgroup>` : '';
  return `<label class="questionScope small">Read <select class="field small" id="questionScope" data-focus="questionScope">${option('', all, chosen === null && pattern === null)}${remaining}${checkOption}${finalOption}${questionOptions}${uncodedOption}${changedOption}${againOption}${condenseOption}${patternOptions}${sampleOption}${changeOptions}${surpriseOptions}</select></label>`;
}

// The top of the side panel: which answers to read, and the search of them.
export function sideReadHtml(ws) {
  const row = `${questionScope(ws)}${searchButtonHtml(ws)}`;
  const refine = refineLine(ws);
  if (!row && !refine) return '';
  return `<div class="sideRead"><div class="readRow">${row}</div>${acrossLine(ws)}${refine}${canReadAgain(ws) || isReadingAgain(ws.project) ? readAgainHelp(ws) : ''}</div>`;
}

// Expert review F11 (Nelson): Pattern refinement reads a named pattern.
// The first time it opens on all answers, it reads the first named pattern;
// with none named, one line says where patterns are named.
export const refining = (ws) => ws.project.method?.kind === 'computational' && ws.routeNav?.steps?.[ws.routeNav.current]?.label === 'Pattern refinement';

function refineLine(ws) {
  if (!refining(ws) || ws.project.computerTools.patterns.length) return '';
  const at = ws.routeNav.steps.findIndex((s) => s.label === 'Pattern detection');
  return `<p class="small refineLine">No pattern is named yet, so this reads all answers. ${at >= 0 ? `<button class="btn small back" data-ready-step="${at}" id="toDetection" data-focus="toDetection">Name a pattern in Pattern detection</button>` : ''}</p>`;
}

// Design round 59: in kinds that build themes across the questions, one
// line beside the Read list while it keeps to one question.
export function acrossLine(ws) {
  const { project } = ws;
  if (project.codingQuestion === null || project.codingPattern !== null || !buildsAcrossQuestions(project.method)) return '';
  const n = new Set(ws.answers.map((a) => a.question)).size;
  return `<p class="small acrossLine">Your ${esc(groupWords(project.method).many)} are built across all ${n} questions.</p>`;
}

// The student's answers, in file order, as indexes; one entry when the
// student answered only once.
export function studentPages(ws) {
  return [ws.current, ...ws.otherAnswers(ws.current)].sort((a, b) => a - b);
}

// On a narrow screen with a list of short answers there is no side panel,
// so the student's other answers stay as page tabs on the answer.
export function pageTabs(ws) {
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
export function thisStudent(ws) {
  const rows = studentPages(ws).map((j) => {
    const answer = ws.answer(j);
    const prompt = promptName(ws, answer.question) || tabLabel(ws, answer.question);
    const codes = ws.project.codes.codesOf(answer.id);
    const codeLine = codes.length ? `<span class="small">${ws.project.words('Codes')}: ${codes.map((c) => `“${esc(c)}”`).join(', ')}</span>` : '';
    const body = `<span class="small prompt">${esc(prompt)}</span><span class="t">${shownHtml(ws.project, answer, partsDecorator(ws, answer, { open: null, sentences: false }))}</span>${codeLine}`;
    if (j === ws.current) return `<li class="studentAnswer here" aria-current="true"><span class="small"><b>Coding now</b></span>${body}</li>`;
    return `<li><button class="studentAnswer" data-page="${j}" data-focus="page-${j}">${body}</button></li>`;
  }).join('');
  return `<div class="sideHead"><h2>This student's answers</h2></div>
    <p data-help="This student">Every answer by this student, in the order of the file, with its ${ws.project.codeNoun[1]}. Compare what you code with what the same student says elsewhere (Charmaz 2014). Press an answer to open it.</p>
    <ol class="studentAnswers">${rows}</ol>`;
}

// Design round 21: on a phone, the choice of which answers come next
// leaves the answer box for the row with List and Map, in place of the
// count of answers read (the Overview gives how far the step is), so the
// answer and its code field start higher. The row is drawn again on every
// render, so nothing is left behind on other steps. iPhone review 2: the
// list of short answers does the same, so the open answer starts higher
// when you come back to it.
const PHONE = '(max-width:600px)';
export function placeScopeOnPhone(body, ws) {
  const scope = $('.questionScope', body);
  const slot = $('#viewSlot', ws.container);
  if (!scope || !slot || !window.matchMedia(PHONE).matches) return;
  slot.append(scope);
  slot.classList.add('withScope');
}
