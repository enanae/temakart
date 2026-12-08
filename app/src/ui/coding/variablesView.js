// Design round 48: Compare groups in quantitative content analysis. One
// variable (or yes-or-no code) at a time as a cross-tabulation by group,
// one question at a time so each student counts once, with Pearson's
// chi-square and Cramér's V under the table (Neuendorf 2017, ch. 8; Riffe,
// Lacy, Watson and Fico 2019, ch. 9). It replaces "Categories by group" and
// "Codes by group" in this method: one view, one counting rule.
import { $$, esc } from '../dom.js';
import { plural } from '../plural.js';
import { measures, crossTab, testLine } from '../../core/variables.js';

const ALL = 'all';

function questionsOf(ws) {
  return [...new Set(ws.answers.map((a) => a.question).filter((q) => q !== undefined && q !== null && q !== ''))];
}

// The question shown: the one chosen, else the first; null for all.
function questionOf(ws) {
  const questions = questionsOf(ws);
  if (questions.length < 2) return null;
  if (ws.variableQuestion === ALL) return null;
  return questions.find((q) => String(q) === String(ws.variableQuestion)) ?? questions[0];
}

function testHtml(tab) {
  if (!tab.once) return '<p class="small testLine">Choose one question for a test: across all questions a student can count in more than one row.</p>';
  if (!tab.test) return '<p class="small testLine">No test yet: it needs at least two values and two groups with students in them.</p>';
  const warn = tab.test.reliable ? `${tab.test.low ? `${plural(tab.test.low, 'cell')} of ${tab.test.cells} expected under 5.` : 'No cell expected under 5.'}`
    : `<span class="few">${tab.test.low} of ${tab.test.cells} cells expected under 5: too many for the test to be trusted. Merge values or groups, or report the counts only.</span>`;
  return `<p class="testLine"><b>Chi-square test</b> ${esc(testLine(tab.test))} · ${tab.test.n} students. ${warn}</p>
    <p data-help="Chi-square test">Pearson’s chi-square test of independence: whether the values are spread over the groups differently from what chance alone would produce. Cramér’s V is the strength of the difference, from 0 (none) to 1. With more than a fifth of the cells expected under 5 the test is not reliable (Cochran 1954). Test the variables you planned to test; each extra test adds a chance of a false finding. The answers file has a column per variable for SPSS or R.</p>`;
}

export function variablesView(ws, groups) {
  const list = measures(ws.project);
  if (!list.length) return '<p class="small">Codes and variables are counted by group here. You have none yet.</p>';
  const measure = list.find((m) => m.id === ws.variableShown) ?? list[0];
  const questions = questionsOf(ws);
  const question = questionOf(ws);
  const isRead = (id) => ws.project.readAnswers?.has(id) || ws.project.codes.codesOf(id).length > 0;
  const tab = crossTab(ws.project, measure, { answers: ws.answers, groups, isRead, question });
  const pick = `<div class="seg" role="group" data-arrows aria-label="Variable">${list.map((m) => {
    const on = m === measure;
    return `<button class="${on ? 'on' : ''}" aria-pressed="${on}" data-measure="${esc(m.id)}" data-focus="measure-${esc(m.id)}">${esc(m.name)}${m.yesNo ? ' <span class="small">(code)</span>' : ''}</button>`;
  }).join('')}</div>`;
  const askQuestion = questions.length > 1 ? `<div class="seg" role="group" data-arrows aria-label="Question"><button class="${question === null ? 'on' : ''}" aria-pressed="${question === null}" data-question="${ALL}" data-focus="question-all">All questions</button>${questions.map((q) => {
    const on = String(q) === String(question);
    return `<button class="${on ? 'on' : ''}" aria-pressed="${on}" data-question="${esc(String(q))}" data-focus="question-${esc(String(q))}">${esc(ws.corpus.questionName(q) || String(q))}</button>`;
  }).join('')}</div>` : '';
  const head = `<tr><th scope="col">${esc(measure.name)}${question !== null ? ` · ${esc(ws.corpus.questionName(question) || String(question))}` : ''}</th>${groups.map((g) => `<th scope="col">${g.values.map(esc).join('<br>')}</th>`).join('')}</tr>`;
  const rows = tab.rows.map((r) => `<tr><th scope="row">${measure.yesNo ? '' : `<span class="valueNo">${r.number}</span> `}${esc(r.label)}</th>${r.counts.map((n, k) => {
    const total = tab.totals[k];
    return `<td>${n}${total ? `<small>${Math.round((n / total) * 100)} %</small>` : ''}</td>`;
  }).join('')}</tr>`).join('');
  const foot = `<tr><th scope="row">${measure.yesNo ? 'Students read' : 'Students with a value'}</th>${tab.totals.map((n) => `<td>${n}</td>`).join('')}</tr>`;
  return `<div class="cmpTop"><div><h2>${esc(measure.name)} by group</h2><span class="small">Students${question === null && questions.length > 1 ? ' with each value in any answer' : ''}, out of those ${measure.yesNo ? 'read' : 'with a value'} in each group; % of the column</span></div></div>
    <div class="variablePick">${pick}${askQuestion}</div>
    <div class="gridWrap"><table class="cmp crossTab"><caption class="srOnly">${esc(measure.name)} by group: students per value</caption><thead>${head}</thead><tbody>${rows}</tbody><tfoot>${foot}</tfoot></table></div>
    ${testHtml(tab)}`;
}

export function wireVariables(body, ws) {
  for (const b of $$('[data-measure]', body)) b.onclick = () => { ws.variableShown = b.dataset.measure; ws.focusNext(b.dataset.focus); ws.render(); };
  for (const b of $$('[data-question]', body)) b.onclick = () => { ws.variableQuestion = b.dataset.question; ws.focusNext(b.dataset.focus); ws.render(); };
}
