// Epic D0: the parts of a method's product besides its groups of codes
// with quotes: what separates the categories of description
// (phenomenography), the memo trail (grounded theory, reflexive thematic
// analysis), students per group and agreement between coders (coding
// reliability, quantitative content analysis), and the answers no code
// fits (directed content analysis), surprises per theory brought
// (abductive analysis), how categories relate (theoretical coding). Text the person wrote shows with its
// placeholders.
import { explanationsHtml } from './reportExplanations.js';
import { notSaturatedHtml } from './reportNotSaturated.js';
import { CHOICE_NAMES } from './coding/patternDecisionView.js';
import { relevanceOf, wholeUnit, UNIT_ROLES } from '../core/meaningUnits.js';
import { rareVariables, TOO_FEW } from '../core/reliabilityDraft.js';
import { quoteSourceHtml, studentLine } from './quoteSource.js';
import { shownId } from './besideAnswers.js';
import { esc } from './dom.js';
import { topRows, topRowsButton } from './topRows.js';
import { plural } from './plural.js';
import { groupStudents, smallGroupsWarning } from '../core/groups.js';
import { stripHtml, studentWidth, stripKeyHtml, groupReadHtml, UNREAD_CELL } from './groupStrip.js';
import { agreementRule, AGREEMENT } from '../core/kindRules.js';
import { segmentAgreementOf, agreementOf, themeAgreementOf, variableAgreementOf, lowestFirst, spreadWords, testedWhen } from '../core/coders.js';
import { atFinalTest, testsFinalCoding } from '../core/finalTest.js';
import { sameName } from '../core/names.js';
import { subjectsOf, byLine } from '../core/memos.js';
import { studentsReadForCoding } from '../core/readForCoding.js';
import { groupWords } from '../core/methods.js';
import { checkFit, placedRight } from '../core/patterns.js';
import { evidenceFor, relationLabel, theoryLabel } from '../core/evidence.js';

const day = (at) => new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
const NO_CODE_SHOWN = 3; // plan 2 B1: as many as the quotes beside the writing (Lane C agreed)

function separatesHtml(ws) {
  const { categories, deid } = ws.project;
  const own = (text) => esc(deid.shown(text, null));
  const levels = categories.levels();
  const space = levels.length ? `<ul class="reportList">${[...levels].reverse().map(({ level, categories: here }) => `<li>Level ${level}: ${here.map((c) => `<b>${own(c.name)}</b>${c.difference?.trim() ? `, seen as ${own(c.difference)}` : ''}${c.structural?.trim() ? `; in focus: ${own(c.structural)}` : ''}`).join(' · ')}${here[0].added?.trim() && level > 1 ? `<br><span class="small">Adds: ${own(here[0].added)}</span>` : ''}</li>`).join('')}</ul>` : '';
  const pairs = Object.entries(categories.pairs).filter(([, text]) => text?.trim()).map(([key, text]) => {
    const [a, b] = key.split('|').map((id) => categories.byId(id));
    return a && b ? `<li><b>${own(a.name)}</b> and <b>${own(b.name)}</b>: ${own(text)}</li>` : '';
  }).join('');
  // Design round 45: the dimensions of variation, as in the step.
  const order = categories.outcomeOrder();
  const dims = categories.dimensions.length && order.length ? `<p class="small">Dimensions of variation (Åkerlind 2005):</p><div class="satTable" tabindex="0" role="region" aria-label="Dimensions of variation"><table><thead><tr><th scope="col">Dimension</th>${order.map((c, k) => `<th scope="col">${k + 1} ${own(c.name)}</th>`).join('')}</tr></thead><tbody>${categories.dimensions.map((d) => `<tr><th scope="row">${own(d.name)}</th>${order.map((c) => `<td>${own(d.cells[c.id] ?? '')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : '';
  return `<section class="reportCat" aria-labelledby="extraSeparates"><h4 id="extraSeparates">Outcome space, most inclusive first</h4>
    ${space}${dims}${pairs ? `<p class="small">What separates two categories, written earlier:</p><ul class="reportList">${pairs}</ul>` : ''}${space || pairs ? '' : '<p class="small">Nothing written yet. Order the categories of description in the outcome space.</p>'}</section>`;
}

function memoAbout(ws, memo) {
  return subjectsOf(memo).map((one) => oneAbout(ws, one)).join(' and ');
}

function oneAbout(ws, { kind, ref }) {
  const own = (text) => esc(ws.project.deid.shown(text, null));
  if (kind === 'code') return `the code “${own(ref)}”`;
  if (kind === 'category') return `“${own(ws.project.categories.byId(ref)?.name ?? 'a category since removed')}”`;
  if (kind === 'answer') return 'an answer';
  if (kind === 'interview') return 'a student’s answers';
  return 'the project';
}

// Memos in the order sorted in theoretical sorting, if the person sorted
// them; otherwise by date.
function memosHtml(ws) {
  const { relations } = ws.project;
  const sorted = relations.memoOrder.length > 0 || Object.keys(relations.memoPiles).length > 0;
  // Expert review GT16: sorted memos are read pile by pile.
  const memos = sorted ? relations.piles(ws.project.memos.memos, ws.project.categories).flatMap((p) => p.memos) : ws.project.memos.memos;
  const items = memos.map((m) => `<li><p class="small">${day(m.at)}${esc(byLine(m))} · on ${memoAbout(ws, m)}${m.discussed ? ' · discussed with a colleague' : ''}</p><p data-own>${esc(ws.project.deid.shown(m.text, null))}</p></li>`).join('');
  return `<section class="reportCat" aria-labelledby="extraMemos"><h4 id="extraMemos">${sorted ? 'Memos in sorted order' : 'Memos by date'}</h4>
    <p class="small">${plural(memos.length, 'memo')}, ${sorted ? 'in the order you sorted them (theoretical sorting)' : 'oldest first'}.</p>${sorted ? '' : '<p data-help="Memos">Oldest first, so the dates show how the thinking moved.</p>'}
    ${items ? `<ol class="reportList memoTrail">${items}</ol>` : ''}</section>`;
}

// Students with each category (or code, where the method counts codes),
// out of the students with an answer opened for coding in each group: the same table and strips as
// Compare groups (design round 14).
function countsHtml(ws, context) {
  const { project } = ws;
  if (!context.groupNames.length) return '';
  const read = studentsReadForCoding(project, context.answers);
  const people = [...new Map(context.answers.map((a) => [a.personId, a])).values()];
  const groups = groupStudents(people.map((a) => ({ id: a.personId, groups: a.background ?? {} })), context.groupNames);
  // A category counts the codes in the categories under it too, as on the board.
  const byCode = project.method?.called === 'codes';
  const things = byCode
    ? project.codes.names().map((code) => ({ name: code, colour: '--lblue', codes: [code] }))
    : project.categories.categories.map((c) => ({ name: c.name, colour: c.colour, codes: project.categories.allCodes(c) }));
  const withIt = (thing) => new Set(context.answers.filter((a) => project.codes.codesOf(a.id)
    .some((code) => thing.codes.some((c) => sameName(c, code)))).map((a) => a.personId));
  const unit = studentWidth(Math.max(...groups.map((g) => g.students.length)));
  // As in Compare groups: how many were read in each group, and the same
  // warning when that is few (round 14).
  const readIn = (g) => g.students.filter((id) => read.has(id)).length;
  const head = groups.map((g) => `<th scope="col">${esc(g.label)}${groupReadHtml(readIn(g), g.students.length)}</th>`).join('');
  const small = smallGroupsWarning(groups, read);
  // Round 19 walk: by code, the 10 codes the most read students have, then
  // Show all (topRows.js); categories are few and keep their order.
  const holders = new Map(things.map((thing) => [thing, withIt(thing)]));
  const listed = byCode
    ? topRows(things, (thing) => [...holders.get(thing)].filter((id) => read.has(id)).length, Boolean(ws.reportAllCodes))
    : { rows: things, cut: false };
  const more = listed.cut || (byCode && ws.reportAllCodes) ? topRowsButton('reportAllCodes', things.length, Boolean(ws.reportAllCodes)) : '';
  const rows = listed.rows.map((thing) => {
    const has = holders.get(thing);
    return `<tr><th scope="row">${esc(project.deid.shown(thing.name, null))}</th>${groups.map((g) => {
      const seen = g.students.filter((id) => read.has(id));
      const count = seen.filter((id) => has.has(id)).length;
      return `<td>${seen.length ? `${count} of ${seen.length}` : UNREAD_CELL}${stripHtml({ count, read: seen.length, size: g.students.length }, unit, thing.colour)}</td>`;
    }).join('')}</tr>`;
  }).join('');
  const g = groupWords(project.method);
  const word = byCode ? 'code' : g.one;
  if (!rows) return ''; // design round 25: an empty table is left out
  // Round 19 walk (real size, 18 programmes): the table opens on all
  // students, one column; By group shows the groups, as Compare groups does.
  const byGroup = Boolean(ws.reportByGroup);
  const switchHtml = `<div class="seg" role="group" data-arrows aria-label="Count over"><button class="${byGroup ? '' : 'on'}" data-by-group="0" data-focus="byGroup-0" aria-pressed="${!byGroup}">All students</button><button class="${byGroup ? 'on' : ''}" data-by-group="1" data-focus="byGroup-1" aria-pressed="${byGroup}">By group</button></div>`;
  if (!byGroup) {
    const all = people.filter((a) => read.has(a.personId)).length;
    const allRows = listed.rows.map((thing) => {
      const count = [...holders.get(thing)].filter((id) => read.has(id)).length;
      return `<tr><th scope="row">${esc(project.deid.shown(thing.name, null))}</th><td>${count} of ${all}${stripHtml({ count, read: all, size: people.length }, studentWidth(people.length), thing.colour)}</td></tr>`;
    }).join('');
    return `<section class="reportCat" aria-labelledby="extraCounts"><h4 id="extraCounts">Students with each ${word}</h4>${switchHtml}
    <div class="satTable groupTable" tabindex="0" role="region" aria-label="Students with each ${word}"><table><caption class="small">Students with the ${word}, out of the ${plural(all, 'student')} with an answer opened for coding</caption>
    <thead><tr><th scope="col"><span class="srOnly">${byCode ? 'Code' : g.One}</span></th><th scope="col">All students</th></tr></thead><tbody>${allRows}</tbody></table></div>${more}</section>`;
  }
  return `<section class="reportCat" aria-labelledby="extraCounts"><h4 id="extraCounts">Students per group</h4>${switchHtml}
    <div class="satTable groupTable" tabindex="0" role="region" aria-label="Students per group"><table><caption class="small">Students with the ${word}, out of the students with an answer opened for coding in each group</caption>
    <thead><tr><th scope="col"><span class="srOnly">${byCode ? 'Code' : g.One}</span></th>${head}</tr></thead><tbody>${rows}</tbody></table></div>${more}${stripKeyHtml()}${small ? `<p class="small">${small}</p>` : ''}</section>`;
}

// Design round 7: the same by coded segment, when either coder coded a part.
function segmentSentence(ws, context) {
  const r = segmentAgreementOf(ws.project, (id) => context.answersById.get(id)?.text.length);
  if (!r || r.again) return '';
  const o = r.overall;
  const alpha = ` Krippendorff’s alpha on the text (unitized): ${o.alpha === null ? 'cannot be computed' : o.alpha.toFixed(3)}.`;
  return `<p>By coded segment, two segments with the same code matching when they share at least ${Math.round(r.overlap * 100)}% of their text: ${o.matched} matched, ${o.onlyMine} only yours, ${o.onlyTheirs} only your partner’s${o.agreement === null ? '' : `, ${Math.round(o.agreement * 100)}% agreement`}.${alpha}</p>`;
}

// Expert review Q6 and Q10: by variable, lowest alpha first, as a table,
// with no score over all codes (Krippendorff 2019). test: which test it was,
// where the method has two.
function variableAgreementHtml(project, test) {
  const n = (x) => (x === null || x === undefined ? 'cannot be computed' : x.toFixed(3));
  const rare = rareVariables(project);
  const rows = lowestFirst(variableAgreementOf(project)).map((v) => `<tr><th scope="row">${esc(project.deid.shown(v.name, null))}${v.ordinal ? ' <span class="small">(ordinal)</span>' : v.yesNo ? ' <span class="small">(code outside the variables)</span>' : ''}</th><td>${v.answers}</td><td>${v.agreement === null ? '' : `${(100 * v.agreement).toFixed(1)}`}</td><td>${n(v.kappa)}</td><td>${n(v.alpha)}${rare.includes(v.name) ? ' (too few)' : ''}</td></tr>`).join('');
  if (!rows) return '';
  return `<table class="freqTable"><caption>${test ? `${test}: ` : ''}${project.coders.partner.self ? 'Intracoder' : 'Intercoder'} agreement by variable, lowest alpha first</caption>
      <thead><tr><th scope="col">Variable</th><th scope="col">Answers</th><th scope="col">% agreement</th><th scope="col">Kappa</th><th scope="col">Alpha</th></tr></thead><tbody>${rows}</tbody></table>${rare.length ? `<p class="small">${TOO_FEW}</p>` : ''}`;
}

const times = (n) => (n === 1 ? 'once' : `${n.toLocaleString('en-GB')} times`);

// Coding reliability: the themes are settled before the test, so agreement is
// said for each of them too.
function themeAgreementHtml(project) {
  const themes = themeAgreementOf(project);
  if (!themes.length) return '';
  const rows = themes.map((t) => `<tr><th scope="row" data-own>${esc(project.deid.shown(t.code, null))}</th><td>${t.both + t.onlyMine + t.onlyTheirs}</td><td>${t.alpha === null ? 'too few to judge' : t.alpha.toFixed(2)}</td></tr>`).join('');
  return `<table class="small"><thead><tr><th scope="col">Theme</th><th scope="col">Answers</th><th scope="col">Krippendorff’s alpha</th></tr></thead><tbody>${rows}</tbody></table>`;
}

function codeAgreementHtml(ws) {
  const a = agreementOf(ws.project);
  const totals = a.codes.reduce((t, c) => ({ both: t.both + c.both, mine: t.mine + c.onlyMine, theirs: t.theirs + c.onlyTheirs }), { both: 0, mine: 0, theirs: 0 });
  const { project } = ws;
  const spread = spreadWords(a.codes, project.codeNoun);
  const alpha = agreementRule(project.method).use === AGREEMENT.OFF ? '' : ` Krippendorff’s alpha over all ${project.codeNoun[1]}: ${a.overall === null ? 'cannot be computed' : a.overall.toFixed(3)}${spread ? `; ${spread}` : ''}.`;
  const counts = project.coders.partner.self
    ? `On the ${plural(a.answers, 'answer')} you coded twice, a code was applied both times ${times(totals.both)}, only the first time ${times(totals.theirs)} and only the second time ${times(totals.mine)}.`
    : `On the ${plural(a.answers, 'answer')} both coders coded, a code was applied by both ${times(totals.both)}, by you alone ${times(totals.mine)} and by your partner alone ${times(totals.theirs)}.`;
  return `<p>${esc(project.deid.shown(counts + alpha, null))}</p>${alpha ? `<p>${esc(testedWhen(project, ws.answers.length))}</p>` : ''}${themeAgreementHtml(project)}`;
}

function agreementHtml(ws, context) {
  const final = atFinalTest(ws.project);
  // Plan 7: the final test's levels are the ones to report (Lombard,
  // Snyder-Duch and Bracken 2002), so its table comes first.
  const second = final.coders.partner ? variableAgreementHtml(final, 'Final test') : '';
  let first = '';
  if (ws.project.coders.partner) first = `${variableAgreementHtml(ws.project, testsFinalCoding(ws.project.method) ? 'Pilot test' : '') || codeAgreementHtml(ws)}${segmentSentence(ws, context)}`;
  // Recoding one's own answers shows stability, not agreement between coders
  // (Krippendorff 2019), so the heading claims no second coder.
  const compared = [ws.project.coders.partner, final.coders.partner].filter(Boolean);
  const alone = compared.every((partner) => partner.self);
  const body = `${second}${first}` || '<p class="small">Shows here once two codings of the sample are compared.</p>';
  return `<section class="reportCat" aria-labelledby="extraAgreement"><h4 id="extraAgreement">${alone ? 'Reliability' : 'Agreement between coders'}</h4>${body}</section>`;
}

function noCodeHtml(ws, context) {
  const { project } = ws;
  // Answers judged not relevant are left out of the analysis: that no code
  // fits them is not what was found (as residueOf counts them).
  const uncoded = context.answers.filter((a) => project.readAnswers.has(a.id) && !project.codes.codesOf(a.id).length);
  const leftOut = (a) => relevanceOf(project.judgements, wholeUnit(a.id))?.role === UNIT_ROLES.NOT_RELEVANT;
  const left = uncoded.filter((a) => !leftOut(a));
  const outside = uncoded.length - left.length;
  const shown = left.slice(0, NO_CODE_SHOWN).map((a) => `<li class="reportQuote"><blockquote data-own>${esc(context.shownAnswer(a))}</blockquote>
    ${quoteSourceHtml(studentLine(context.numbers.get(a.personId), shownId(ws, a.personId), ws.corpus.questionLabel(a.question)), `data-open-answer="${esc(a.id)}" data-focus="noCode-${esc(a.id)}"`)}</li>`).join('');
  return `<section class="reportCat" aria-labelledby="extraNoCode"><h4 id="extraNoCode">Answers no code fits</h4>
    <p class="small">${plural(left.length, 'answer')} without a code${left.length > NO_CODE_SHOWN ? `, ${NO_CODE_SHOWN} shown; the answers file has all` : ''}.${outside ? ` ${plural(outside, 'more answer')} marked not relevant.` : ''}</p>
    ${shown ? `<ul class="reportQuotes">${shown}</ul>` : ''}</section>`;
}

// Story B2: the answers that go against a theory or relation, as quotes.
function evidenceQuotesHtml(ws, context, answers, key) {
  if (!answers.length) return '';
  return `<ul class="reportQuotes">${answers.map((a) => `<li class="reportQuote"><blockquote data-own>${esc(context.shownAnswer(a))}</blockquote>
      ${quoteSourceHtml(studentLine(context.numbers.get(a.personId), shownId(ws, a.personId), ws.corpus.questionLabel(a.question)), `data-open-answer="${esc(a.id)}" data-focus="against-${key}-${esc(a.id)}"`)}</li>`).join('')}</ul>`;
}

// Abductive analysis: each theory brought, what it predicts, and the
// answers marked surprising for it, where new theory starts. All of them are
// beside the explanations, in their step.
const SURPRISES_SHOWN = 3;
function surprisesHtml(ws, context) {
  const book = ws.project.theories;
  if (!book.size) return `<section class="reportCat" aria-labelledby="extraSurprises"><h4 id="extraSurprises">Surprises for the theories you bring</h4>
    <p class="small">No theories written yet. Add them in the step “Theories you bring”.</p></section>`;
  const fitting = (theory) => evidenceFor(ws.project, theoryLabel(theory.id)).supports.length; // story B2
  const theories = book.theories.map((theory) => {
    const answers = book.surprisesFor(theory.id).map((id) => context.answersById.get(id)).filter(Boolean);
    const items = answers.slice(0, SURPRISES_SHOWN).map((a) => `<li class="reportQuote"><blockquote data-own>${esc(context.shownAnswer(a))}</blockquote>
      ${quoteSourceHtml(studentLine(context.numbers.get(a.personId), shownId(ws, a.personId), ws.corpus.questionLabel(a.question)), `data-open-answer="${esc(a.id)}" data-focus="surprise-${theory.id}-${esc(a.id)}"`)}
      ${book.whyOf(a.id, theory.id) ? `<p class="small">Why it does not fit: <span data-own>${esc(ws.project.deid.shown(book.whyOf(a.id, theory.id), null))}</span></p>` : ''}</li>`).join('');
    return `<h5 data-own>${esc(theory.name)}</h5>
      ${theory.predicts ? `<p class="small">Predicts: <span data-own>${esc(ws.project.deid.shown(theory.predicts, null))}</span></p>` : ''}
      <p class="small">${answers.length ? plural(answers.length, 'answer') + ' marked surprising' : 'No answer marked surprising yet'}${answers.length > SURPRISES_SHOWN ? `, ${SURPRISES_SHOWN} shown (all are in the step “Possible explanations”)` : ''}${fitting(theory) ? `; ${plural(fitting(theory), 'answer')} marked as fitting it` : ''}</p>
      ${items ? `<ul class="reportQuotes">${items}</ul>` : ''}`;
  }).join('');
  return `<section class="reportCat" aria-labelledby="extraSurprises"><h4 id="extraSurprises">Surprises for the theories you bring</h4>${theories}</section>`;
}

// Theoretical or axial coding: the core category and each relation.
// Story B2: beside each relation, how many answers support it and the
// answers that contradict it (negative cases for the relation).
function relationsHtml(ws, context) {
  const { relations } = ws.project;
  const name = (thing) => oneAbout(ws, thing);
  const core = relations.core ? `<p><b>Core category:</b> ${name(relations.core)}</p>` : '';
  const items = relations.relations.map((r) => {
    const { supports, contradicts } = evidenceFor(ws.project, relationLabel(r.id));
    const against = contradicts.map((id) => context?.answersById.get(id)).filter(Boolean);
    const tally = supports.length || contradicts.length ? `<p class="small">${plural(supports.length, 'answer')} ${supports.length === 1 ? 'supports' : 'support'} it; ${plural(contradicts.length, 'answer')} ${contradicts.length === 1 ? 'contradicts' : 'contradict'} it.</p>` : '<p class="small">No answer marked as supporting it yet.</p>';
    return `<li><span data-own>${name(r.from)} <b>${esc(r.words)}</b> ${name(r.to)}</span>${tally}${evidenceQuotesHtml(ws, context, against, `rel-${r.id}`)}</li>`;
  }).join('');
  return `<section class="reportCat" aria-labelledby="extraRelations"><h4 id="extraRelations">How the ${groupWords(ws.project.method).many} relate</h4>
    ${core}${items ? `<ul class="reportList">${items}</ul>` : '<p class="small">No relations written yet.</p><p data-help="Relations">Relations are written in the step that compares two categories or codes and relates them.</p>'}</section>`;
}

// Method review H11: codes brought from theory that no answer has.
function unusedHtml(ws) {
  const { project } = ws;
  const unused = project.codeNames().filter((code) => project.codeCards.of(code).fromCodebook && !project.codes.answersWith(code).length);
  return `<section class="reportCat" aria-labelledby="extraUnused"><h4 id="extraUnused">Theory codes not found in the data</h4>
    ${unused.length ? `<ul class="reportList">${unused.map((code) => `<li>${esc(code)}</li>`).join('')}</ul>` : '<p class="small">Every code in your codebook was applied.</p>'}</section>`;
}

// Expert review F10 (Nelson 2020): each named pattern with the data it was
// found in: its size, how many of its answers were read, its most typical
// answers, and the blind check in Pattern confirmation.
const PATTERN_QUOTES = 2;
const testLine = ({ test, decision }) => (!test ? (decision ? ' Computational test: not run.' : '') : test.pass
  ? ` The computer finds it from the coding (alpha ${test.alpha.toFixed(2)}), in ${test.inPattern} of ${test.left} answers not opened for coding.`
  : ` The computer cannot find it from the coding (alpha ${test.alpha === null ? 'not computable' : test.alpha.toFixed(2)}).`);
const decisionLine = ({ decision }) => (decision ? `<p class="small"><b>${CHOICE_NAMES[decision.choice]}</b>${decision.why ? `: <span data-own>${esc(decision.why)}</span>` : ''}</p>` : '');
function patternsHtml(ws, context) {
  const patterns = (ws.project.computerTools?.patterns ?? []).filter((p) => p.answerIds.some((id) => context.answersById.has(id)));
  const head = '<h4 id="extraPatterns">Patterns and how they held</h4>';
  if (!patterns.length) return `<section class="reportCat" aria-labelledby="extraPatterns">${head}<p class="small">No pattern named yet. Name clusters in the step “Pattern detection”.</p></section>`;
  const items = patterns.map((p) => {
    const answers = p.answerIds.map((id) => context.answersById.get(id)).filter(Boolean);
    const read = answers.filter((a) => ws.project.readAnswers.has(a.id)).length;
    const fit = checkFit(p);
    const decided = fit.inside.of + fit.outside.of;
    const bar = p.bar ? `; ${placedRight(fit)} of ${decided} placed right, ${placedRight(fit) >= p.bar.placed ? 'at or above' : 'below'} the ${p.bar.placed} set before the first answer` : '';
    const check = decided ? `Blind check: fits ${fit.inside.fits} of ${fit.inside.of} in the cluster, ${fit.outside.fits} of ${fit.outside.of} outside${bar}.` : 'Not checked in Pattern confirmation yet.';
    const quotes = answers.slice(0, PATTERN_QUOTES).map((a) => `<li class="reportQuote"><blockquote data-own>${esc(context.shownAnswer(a))}</blockquote>
      ${quoteSourceHtml(studentLine(context.numbers.get(a.personId), shownId(ws, a.personId), ws.corpus.questionLabel(a.question)), `data-open-answer="${esc(a.id)}" data-focus="pattern-${esc(p.id)}-${esc(a.id)}"`)}</li>`).join('');
    return `<h5>${esc(p.name)}</h5>
      <p class="small">${plural(answers.length, 'answer')}, ${read} opened for coding. ${check}${testLine(p)}</p>
      ${decisionLine(p)}
      ${quotes ? `<ul class="reportQuotes">${quotes}</ul>` : ''}`;
  }).join('');
  return `<section class="reportCat" aria-labelledby="extraPatterns">${head}${items}</section>`;
}

const PARTS = { patterns: patternsHtml, unused: unusedHtml, relations: relationsHtml, notSaturated: notSaturatedHtml, separates: separatesHtml, memos: memosHtml, counts: countsHtml, agreement: agreementHtml, noCode: noCodeHtml, surprises: surprisesHtml, explanations: (ws, context) => explanationsHtml(ws, context, (...quotes) => evidenceQuotesHtml(ws, ...quotes)) };

export const extrasHtml = (ws, extras, context) => extras.map((part) => PARTS[part](ws, context)).join('');
