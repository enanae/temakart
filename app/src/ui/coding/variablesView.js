// Design round 48: Compare groups in quantitative content analysis. One
// variable (or yes-or-no code) at a time as a cross-tabulation by group,
// one question at a time so each student counts once, with Pearson's
// chi-square and Cramér's V under the table (Neuendorf 2017, ch. 8; Riffe,
// Lacy, Watson and Fico 2019, ch. 9). It replaces "Categories by group" and
// "Codes by group" in this method: one view, one counting rule.
import { $$, esc } from '../dom.js';
import { plural } from '../plural.js';
import { measures, crossTab, crossMeasures, testLine } from '../../core/variables.js';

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

// Design round 51: an ordinal variable is tested on ranks, one test set by
// its level of measurement in the codebook, not chosen here.
function rankTestHtml(tab) {
  if (!tab.test) return '<p class="small testLine">No test yet: it needs two groups with students in them, and students with different values.</p>';
  const name = tab.test.kind === 'mann' ? 'Mann-Whitney U test' : 'Kruskal-Wallis test';
  const warn = tab.test.smallest < 5 ? ` <span class="few">A group has fewer than 5 students: the p is only a rough guide.</span>` : '';
  return `<p class="testLine"><b>${name}</b> ${esc(testLine(tab.test))} · ${plural(tab.test.n, 'student')}. Values in order: the test uses the order.${warn}</p>
    <p data-help="${name}">The values are in order (ordinal, set in the codebook), so the test compares the groups on ranks: Mann-Whitney U for two groups, Kruskal-Wallis H for more (Siegel and Castellan 1988). It uses the order, which a chi-square test ignores. Effect size: r for two groups, ε² for more, both from 0 (no difference) to 1 (Tomczak and Tomczak 2014). The median row is the middle value in each group; two values when it falls between them. Test the variables you planned to test; each extra test adds a chance of a false finding.</p>`;
}

function testHtml(tab, unit = 'student') {
  if (!tab.once) return '<p class="small testLine">Choose one question for a test: across all questions a student can count in more than one row.</p>';
  if (tab.medians) return rankTestHtml(tab);
  if (!tab.test) return '<p class="small testLine">No test yet: it needs at least two values and two groups with students in them.</p>';
  const warn = tab.test.reliable ? `${tab.test.low ? `${plural(tab.test.low, 'cell')} of ${tab.test.cells} expected under 5.` : 'No cell expected under 5.'}`
    : `<span class="few">${tab.test.low} of ${tab.test.cells} cells expected under 5: too many for the test to be trusted. Merge values or groups, or report the counts only.</span>`;
  return `<p class="testLine"><b>Chi-square test</b> ${esc(testLine(tab.test))} · ${plural(tab.test.n, unit)}. ${warn}</p>
    <p data-help="Chi-square test">Pearson’s chi-square test of independence: whether the values are spread over the groups differently from what chance alone would produce. Cramér’s V is the strength of the difference, from 0 (none) to 1. With more than a fifth of the cells expected under 5 the test is not reliable (Cochran 1954). Test the variables you planned to test; each extra test adds a chance of a false finding. The answers file has a column per variable for SPSS or R.</p>`;
}

// Design round 50 (round 15: "which codes occur together" was not found in
// this method): the columns can be another code or variable instead of a
// group, so co-occurrence is counted in the step that counts. The button
// sits in the row of groups; the measure in the columns comes from the
// same list as the rows.
const shownOf = (ws) => {
  const list = measures(ws.project);
  return list.find((m) => m.id === ws.variableShown) ?? list[0];
};

export function againstOf(ws) {
  if (!ws.compareAgainst) return null;
  const shown = shownOf(ws);
  const list = measures(ws.project);
  return list.find((m) => m.id === ws.compareAgainst && m.id !== shown?.id) ?? list.find((m) => m.id !== shown?.id) ?? null;
}

const firstOther = (ws) => measures(ws.project).find((m) => m.id !== shownOf(ws)?.id)?.id ?? null;

export function againstButton(ws) {
  if (measures(ws.project).length < 2) return '';
  const on = Boolean(againstOf(ws));
  return `<button class="${on ? 'on' : ''}" data-against data-focus="against" aria-pressed="${on}">Another code (co-occurrence)</button>`;
}

function againstPick(ws, shown, against) {
  const others = measures(ws.project).filter((m) => m.id !== shown.id);
  return `<div class="seg" role="group" data-arrows aria-label="Columns: another code or variable">${others.map((m) => {
    const on = m.id === against.id;
    return `<button class="${on ? 'on' : ''}" aria-pressed="${on}" data-against-measure="${esc(m.id)}" data-focus="against-${esc(m.id)}">${esc(m.name)}${m.yesNo ? ' <span class="small">(code)</span>' : ''}</button>`;
  }).join('')}</div>`;
}

const percentOf = (n, total) => (total ? `<small>${Math.round((n / total) * 100)} %</small>` : '');

function togetherView(ws, measure, against, { pick, askQuestion, question, isRead }) {
  const tab = crossMeasures(ws.project, measure, against, { answers: ws.answers, isRead, question });
  const inQuestion = question !== null ? ` · ${esc(ws.corpus.questionName(question) || String(question))}` : '';
  const head = `<tr><th scope="col">${esc(measure.name)}${inQuestion}</th>${tab.columns.map((c) => `<th scope="col">${against.yesNo ? `${esc(c)}: ${esc(against.name)}` : esc(c)}</th>`).join('')}</tr>`;
  const rows = tab.rows.map((r) => `<tr><th scope="row">${measure.yesNo ? '' : `<span class="valueNo">${r.number}</span> `}${esc(r.label)}</th>${r.counts.map((n, k) => `<td>${n}${percentOf(n, tab.totals[k])}</td>`).join('')}</tr>`).join('');
  const foot = `<tr><th scope="row">Answers in the column</th>${tab.totals.map((n) => `<td>${n}</td>`).join('')}</tr>`;
  return `<div class="cmpTop"><div><h2>${esc(measure.name)} with ${esc(against.name)}</h2><span class="small">Answers read that have both, out of the answers in each column; % of the column</span></div></div>
    <div class="variablePick">${pick}${askQuestion}</div>
    <div class="variablePick"><span class="small">Columns</span>${againstPick(ws, measure, against)}</div>
    <div class="gridWrap"><table class="cmp crossTab"><caption class="srOnly">${esc(measure.name)} with ${esc(against.name)}: answers with both</caption><thead>${head}</thead><tbody>${rows}</tbody><tfoot>${foot}</tfoot></table></div>
    ${testHtml(tab, 'answer')}
    <p data-help="Another code (co-occurrence)">Code co-occurrence: how often two codes or variables are on the same answer, on the whole answer or any part of it. It shows where codes meet, not why. Every pair is in the sheet “Codes together” of the counts spreadsheet.</p>`;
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
  const against = againstOf(ws);
  if (against) return togetherView(ws, measure, against, { pick, askQuestion, question, isRead });
  const head = `<tr><th scope="col">${esc(measure.name)}${question !== null ? ` · ${esc(ws.corpus.questionName(question) || String(question))}` : ''}</th>${groups.map((g) => `<th scope="col">${g.values.map(esc).join('<br>')}</th>`).join('')}</tr>`;
  const rows = tab.rows.map((r) => `<tr><th scope="row">${measure.yesNo ? '' : `<span class="valueNo">${r.number}</span> `}${esc(r.label)}</th>${r.counts.map((n, k) => {
    const total = tab.totals[k];
    return `<td>${n}${total ? `<small>${Math.round((n / total) * 100)} %</small>` : ''}</td>`;
  }).join('')}</tr>`).join('');
  const median = tab.medians && tab.once ? `<tr><th scope="row">Median</th>${tab.medians.map((m) => `<td>${m ? m.map(esc).join(' to ') : ''}</td>`).join('')}</tr>` : '';
  const foot = `${median}<tr><th scope="row">${measure.yesNo ? 'Students read' : 'Students with a value'}</th>${tab.totals.map((n) => `<td>${n}</td>`).join('')}</tr>`;
  return `<div class="cmpTop"><div><h2>${esc(measure.name)} by group</h2><span class="small">${measure.ordinal ? 'Values in order, lowest first. ' : ''}Students${question === null && questions.length > 1 ? ' with each value in any answer' : ''}, out of those ${measure.yesNo ? 'read' : 'with a value'} in each group; % of the column</span></div></div>
    <div class="variablePick">${pick}${askQuestion}</div>
    <div class="gridWrap"><table class="cmp crossTab"><caption class="srOnly">${esc(measure.name)} by group: students per value</caption><thead>${head}</thead><tbody>${rows}</tbody><tfoot>${foot}</tfoot></table></div>
    ${testHtml(tab)}`;
}

export function wireVariables(body, ws) {
  for (const b of $$('[data-measure]', body)) b.onclick = () => { ws.variableShown = b.dataset.measure; ws.focusNext(b.dataset.focus); ws.render(); };
  for (const b of $$('[data-against]', body)) b.onclick = () => { ws.compareAgainst = againstOf(ws) ? null : firstOther(ws); ws.focusNext(b.dataset.focus); ws.render(); };
  for (const b of $$('[data-against-measure]', body)) b.onclick = () => { ws.compareAgainst = b.dataset.againstMeasure; ws.focusNext(b.dataset.focus); ws.render(); };
  for (const b of $$('[data-question]', body)) b.onclick = () => { ws.variableQuestion = b.dataset.question; ws.focusNext(b.dataset.focus); ws.render(); };
}
