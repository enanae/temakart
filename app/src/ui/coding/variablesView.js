// Design round 48: Compare groups in quantitative content analysis. One
// variable (or yes-or-no code) at a time as a cross-tabulation by group,
// one question at a time so each student counts once, with Pearson's
// chi-square and Cramér's V under the table (Neuendorf 2017, ch. 8; Riffe,
// Lacy, Watson and Fico 2019, ch. 9). It replaces "Categories by group" and
// "Codes by group" in this method: one view, one counting rule.
import { $$, esc } from '../dom.js';
import { choicePickHtml, bindChoicePick } from '../choicePick.js';
import { plural } from '../plural.js';
import { measures, crossTab, crossMeasures, testLine } from '../../core/variables.js';
import { holm, wilson } from '../../core/hypotheses.js';
import { groupStudents } from '../../core/groups.js';
import { rulerHtml } from '../ruler.js';

export const ALL = 'all';
// Guidelines 9 Dec, cause E: the step opens on every variable at once.
export const OVERVIEW = 'overview';

export function questionsOf(ws) {
  return [...new Set(ws.answers.map((a) => a.question).filter((q) => q !== undefined && q !== null && q !== ''))];
}

// The question shown: the one chosen, else the first; null for all.
export function questionOf(ws) {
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

// Design round 53: a table's test is shown when a hypothesis planned it,
// or when the person asked for it, labelled exploratory (Tukey 1977); every
// other table describes, with 95 % intervals in its cells. With more than
// one planned test the p-value is adjusted for them (Holm 1979).
const comparisonOf = (ws, measure, against, question) => ({ measure: measure.id, by: against ? null : ws.compareBy, against: against?.id ?? null, question });

function plannedP(ws, h, list, isRead) {
  const measure = list.find((m) => m.id === h.measure);
  if (!measure) return null;
  if (h.against) {
    const against = list.find((m) => m.id === h.against);
    return against ? crossMeasures(ws.project, measure, against, { answers: ws.answers, isRead, question: h.question }).test?.p ?? null : null;
  }
  const groups = groupStudents(ws.students(), h.by ?? []);
  return crossTab(ws.project, measure, { answers: ws.answers, groups, isRead, question: h.question }).test?.p ?? null;
}

const pText = (p) => (p < 0.001 ? 'p < .001' : `p = ${p.toFixed(3).replace(/^0\./, '.')}`);

function holmLine(ws, h, isRead) {
  const book = ws.project.hypotheses;
  if (book.size < 2) return '';
  const list = measures(ws.project);
  const family = book.hypotheses.map((x) => ({ x, p: plannedP(ws, x, list, isRead) })).filter((f) => f.p !== null);
  const at = family.findIndex((f) => f.x.id === h.id);
  if (at < 0 || family.length < 2) return '';
  const adjusted = holm(family.map((f) => f.p));
  return ` Holm-adjusted for ${family.length} planned tests: <b>${pText(adjusted[at])}</b>.`;
}

function verdictHtml(ws, tab, comparison, unit, words, isRead) {
  const book = ws.project.hypotheses;
  const h = book.planned(comparison);
  if (h) return `<p class="testLabel planned"><b>H${h.number}, planned.</b>${tab.test ? holmLine(ws, h, isRead) : ''}</p>${testHtml(tab, unit)}`;
  if (book.isExploratory(comparison)) return `<p class="testLabel exploratory" data-focus="explore" tabindex="-1"><b>Exploratory test, not planned.</b></p>${testHtml(tab, unit)}`;
  if (!tab.once) return testHtml(tab, unit);
  return `<div class="nav testLabel"><button class="btn small" data-explore="${esc(words)}" data-focus="explore">Test anyway (exploratory)</button>
    <span class="small">${book.describeOnly ? 'Describe only' : 'Not in your hypotheses'}: shares with 95 % intervals.</span></div>
    <p data-help="Test anyway (exploratory)">A test you did not plan before coding all answers is exploratory: worth reporting, but as a lead, not as a finding (Tukey 1977). It is labelled so here, in the audit trail and in the methods section draft. The bar in each cell is the 95 % interval of the share (Wilson 1927): the range the share among all students like these would likely fall in.</p>`;
}

// A share's 95 % interval as a bar under the percentage, so the eye
// compares the ranges along one scale (Cleveland and McGill 1984).
function ciHtml(n, total) {
  const ci = wilson(n, total);
  if (!ci) return '';
  const [lo, hi] = ci.map((x) => Math.round(x * 100));
  return `<span class="ci" aria-hidden="true"><i style="left:${lo}%;width:${Math.max(1, hi - lo)}%"></i><b style="left:${Math.round((100 * n) / total)}%"></b></span><span class="srOnly">95 % interval ${lo} to ${hi} %</span>`;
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
  return choicePickHtml({ label: 'Columns: another code or variable', attr: 'against-measure', focusPrefix: 'against', items: others.map((m) => ({ value: m.id, text: m.name, note: m.yesNo ? 'code' : '', on: m.id === against.id })) });
}

// One question at a time, or all (design round 59).
export function questionPickHtml(ws, questions, question) {
  if (questions.length < 2) return '';
  return choicePickHtml({ label: 'Question', attr: 'question', items: [{ value: ALL, text: 'All questions', on: question === null }, ...questions.map((q) => ({ value: String(q), text: ws.corpus.questionName(q) || String(q), on: String(q) === String(question) }))] });
}

const percentOf = (n, total) => (total ? `<small>${Math.round((n / total) * 100)} %</small>` : '');

function togetherView(ws, measure, against, { pick, askQuestion, question, isRead }) {
  const tab = crossMeasures(ws.project, measure, against, { answers: ws.answers, isRead, question });
  const inQuestion = question !== null ? ` · ${esc(ws.corpus.questionName(question) || String(question))}` : '';
  const head = `<tr><th scope="col">${esc(measure.name)}${inQuestion}</th>${tab.columns.map((c) => `<th scope="col">${against.yesNo ? `${esc(c)}: ${esc(against.name)}` : esc(c)}</th>`).join('')}</tr>`;
  const rows = tab.rows.map((r) => `<tr><th scope="row">${measure.yesNo ? '' : `<span class="valueNo">${r.number}</span> `}${esc(r.label)}</th>${r.counts.map((n, k) => `<td>${n}${percentOf(n, tab.totals[k])}</td>`).join('')}</tr>`).join('');
  const foot = `<tr><th scope="row">Answers in the column</th>${tab.totals.map((n) => `<td>${n}</td>`).join('')}</tr>`;
  return `${backHtml()}<div class="cmpTop"><div><h2>${esc(measure.name)} with ${esc(against.name)}</h2><span class="small">Answers read that have both, out of the answers in each column; % of the column</span></div></div>
    <div class="variablePick">${pick}${askQuestion}</div>
    <div class="variablePick"><span class="small">Columns</span>${againstPick(ws, measure, against)}</div>
    <div class="gridWrap" tabindex="0" role="region" aria-label="${esc(measure.name)} with ${esc(against.name)}"><table class="cmp crossTab"><caption class="srOnly">${esc(measure.name)} with ${esc(against.name)}: answers with both</caption><thead>${head}</thead><tbody>${rows}</tbody><tfoot>${foot}</tfoot></table></div>
    ${verdictHtml(ws, tab, comparisonOf(ws, measure, against, question), 'answer', `${measure.name} with ${against.name}${inQuestion ? ` in ${ws.corpus.questionName(question) || String(question)}` : ''}`, isRead)}
    <p data-help="Another code (co-occurrence)">Code co-occurrence: how often two codes or variables are on the same answer, on the whole answer or any part of it. It shows where codes meet, not why. Every pair is in the sheet “Codes together” of the counts spreadsheet.</p>`;
}

// Guidelines 9 Dec, cause E (design round E1, 12 of 19): overview first,
// details on demand (Shneiderman 1996). Every variable's values by group in
// one table, one bar per cell on the same 0 to 100 % scale (Cleveland and
// McGill 1984), no tests: describing every variable by group is the first
// table of a content analysis (Neuendorf 2017, ch. 8); a test belongs to the
// table a hypothesis planned, opened from here.
const backHtml = () => '<button class="btn small varBack" data-variable-overview data-focus="overview">‹ All variables</button>';

function shareCell(n, total) {
  if (!total) return '<td class="none"><span class="srOnly">no students</span></td>';
  const percent = Math.round((n / total) * 100);
  return `<td title="${n} of ${total} (${percent} %)">${rulerHtml(n, total)}<span class="srOnly">${n} of ${total}, ${percent} %</span></td>`;
}

function overviewHtml(ws, groups, list) {
  const questions = questionsOf(ws);
  const question = questionOf(ws);
  const isRead = (id) => ws.project.readAnswers?.has(id) || ws.project.codes.codesOf(id).length > 0;
  const open = (m) => `<button class="varOpen" data-open-measure="${esc(m.id)}" data-focus="measure-${esc(m.id)}">${esc(m.name)} ›</button>`;
  const body = list.map((m) => {
    const tab = crossTab(ws.project, m, { answers: ws.answers, groups, isRead, question });
    if (m.yesNo) return `<tbody><tr class="varRow"><th scope="row">${open(m)}</th>${tab.rows[0].counts.map((n, k) => shareCell(n, tab.totals[k])).join('')}</tr></tbody>`;
    const rows = tab.rows.map((r) => `<tr><th scope="row" class="varValue">${esc(r.label)}</th>${r.counts.map((n, k) => shareCell(n, tab.totals[k])).join('')}</tr>`).join('');
    return `<tbody><tr class="varRow"><th scope="rowgroup" colspan="${groups.length + 1}">${open(m)}</th></tr>${rows}</tbody>`;
  }).join('');
  const inQuestion = question !== null ? ` · ${esc(ws.corpus.questionName(question) || String(question))}` : '';
  const head = `<tr><th scope="col">Variable${inQuestion}</th>${groups.map((g) => `<th scope="col">${g.values.map(esc).join('<br>')}</th>`).join('')}</tr>`;
  const askQuestion = questionPickHtml(ws, questions, question);
  return `<div class="cmpTop"><div><h2>All variables by group</h2><span class="small">Students with each value, out of those read in each group, on one scale from 0 to 100 %. Press a variable for its table and test.</span></div></div>
    ${askQuestion ? `<div class="variablePick">${askQuestion}</div>` : ''}
    <div class="gridWrap varOverviewWrap" tabindex="0" role="region" aria-label="All variables by group"><table class="cmp crossTab varOverview"><caption class="srOnly">All variables by group: share of students with each value</caption><thead>${head}</thead>${body}</table></div>
    <p data-help="All variables by group">Every variable and code by group in one table: the first look at the data in a content analysis (Neuendorf 2017). Each bar is the share of the group’s students read who have that value; the count is in the bar’s tooltip. There are no tests here. Open a variable to see its counts, 95 % intervals and the test your hypotheses planned.</p>`;
}

export function variablesView(ws, groups) {
  const list = measures(ws.project);
  if (!list.length) return '<p class="small">Codes and variables are counted by group here. You have none yet.</p>';
  if ((!ws.variableShown || ws.variableShown === OVERVIEW) && !ws.compareAgainst) return overviewHtml(ws, groups, list);
  const measure = list.find((m) => m.id === ws.variableShown) ?? list[0];
  const questions = questionsOf(ws);
  const question = questionOf(ws);
  const isRead = (id) => ws.project.readAnswers?.has(id) || ws.project.codes.codesOf(id).length > 0;
  const tab = crossTab(ws.project, measure, { answers: ws.answers, groups, isRead, question });
  const pick = choicePickHtml({ label: 'Variable', attr: 'measure', items: list.map((m) => ({ value: m.id, text: m.name, note: m.yesNo ? 'code' : '', on: m === measure })) });
  const askQuestion = questionPickHtml(ws, questions, question);
  const against = againstOf(ws);
  if (against) return togetherView(ws, measure, against, { pick, askQuestion, question, isRead });
  const head = `<tr><th scope="col">${esc(measure.name)}${question !== null ? ` · ${esc(ws.corpus.questionName(question) || String(question))}` : ''}</th>${groups.map((g) => `<th scope="col">${g.values.map(esc).join('<br>')}</th>`).join('')}</tr>`;
  const rows = tab.rows.map((r, i) => `<tr><th scope="row">${measure.yesNo ? '' : `<span class="valueNo">${r.number}</span> `}${esc(r.label)}</th>${r.counts.map((n, k) => {
    const total = tab.totals[k];
    const ci = measure.yesNo && i > 0 ? '' : ciHtml(n, total); // "Without it" is the rest of "With it"
    return `<td>${n}${total ? `<small>${Math.round((n / total) * 100)} %</small>${ci}` : ''}</td>`;
  }).join('')}</tr>`).join('');
  const median = tab.medians && tab.once ? `<tr><th scope="row">Median</th>${tab.medians.map((m) => `<td>${m ? m.map(esc).join(' to ') : ''}</td>`).join('')}</tr>` : '';
  // Design round 54 (expert review Q2): students read with no value of the
  // variable, under the total they are left out of.
  const empty = tab.noValue?.some((n) => n > 0)
    ? `<tr class="noValueRow"><th scope="row">No value <span class="small">(not in the % or the test)</span></th>${tab.noValue.map((n) => `<td>${n}</td>`).join('')}</tr>` : '';
  const foot = `${median}<tr><th scope="row">${measure.yesNo ? 'Students read' : 'Students with a value'}</th>${tab.totals.map((n) => `<td>${n}</td>`).join('')}</tr>${empty}`;
  return `${backHtml()}<div class="cmpTop"><div><h2>${esc(measure.name)} by group</h2><span class="small">${measure.ordinal ? 'Values in order, lowest first. ' : ''}Students${question === null && questions.length > 1 ? ' with each value in any answer' : ''}, out of those ${measure.yesNo ? 'read' : 'with a value'} in each group; % of the column</span></div></div>
    <div class="variablePick">${pick}${askQuestion}</div>
    <div class="gridWrap" tabindex="0" role="region" aria-label="${esc(measure.name)} by group"><table class="cmp crossTab"><caption class="srOnly">${esc(measure.name)} by group: students per value</caption><thead>${head}</thead><tbody>${rows}</tbody><tfoot>${foot}</tfoot></table></div>
    ${verdictHtml(ws, tab, comparisonOf(ws, measure, null, question), 'student', `${measure.name} by ${ws.compareBy.join(' and ')}${question !== null ? ` in ${ws.corpus.questionName(question) || String(question)}` : ''}`, isRead)}`;
}

export function wireVariables(body, ws) {
  for (const b of $$('[data-open-measure]', body)) b.onclick = () => { ws.variableShown = b.dataset.openMeasure; ws.focusNext('overview'); ws.render(); };
  for (const b of $$('[data-variable-overview]', body)) b.onclick = () => { const from = ws.variableShown; ws.variableShown = OVERVIEW; ws.compareAgainst = null; ws.focusNext(`measure-${from}`); ws.render(); };
  bindChoicePick(body, 'measure', (value, focus) => { ws.variableShown = value; ws.focusNext(focus); ws.render(); });
  for (const b of $$('[data-against]', body)) b.onclick = () => { ws.compareAgainst = againstOf(ws) ? null : firstOther(ws); ws.focusNext(b.dataset.focus); ws.render(); };
  bindChoicePick(body, 'against-measure', (value, focus) => { ws.compareAgainst = value; ws.focusNext(focus); ws.render(); });
  for (const b of $$('[data-explore]', body)) b.onclick = () => {
    const list = measures(ws.project);
    const measure = list.find((m) => m.id === ws.variableShown) ?? list[0];
    ws.project.testExploratory(comparisonOf(ws, measure, againstOf(ws), questionOf(ws)), b.dataset.explore);
    ws.focusNext('explore');
    ws.changed();
  };
  bindChoicePick(body, 'question', (value, focus) => { ws.variableQuestion = value; ws.focusNext(focus); ws.render(); });
}
