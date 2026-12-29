// Epic E1: the Saturation step. A small chart of new codes per 20 answers
// (the step size can be changed), in the order the answers were first
// coded, with a table version and a caption that names the kinds of
// saturation and the reading order used. It is evidence for an argument
// the researcher makes; the app never says that anything is saturated.
// Nothing of this shows on the coding screen (19-user walk, 4 December
// 2026: a counter there read as a signal to stop).
import { shareWords } from '../../core/share.js';
import { hlStyle } from '../highlight.js';
import { $, $$, esc } from '../dom.js';
import { keepTyped, usesTyped } from '../typedFields.js';
import { memoButtonHtml } from '../memoBlock.js';
import { keepInView } from '../bench.js';
import { plural } from '../plural.js';
import { newCodesCurve, categoryRows, CHANGE, STEP_SIZES, DEFAULT_STEP, STEADY, EARLY, notReadyToJudge } from '../../core/saturation.js';
import { WAYS, WAY_NAMES } from '../../core/readingWays.js';
import { groupWords, propertiesLabel } from '../../core/methods.js';
import { readyLineHtml, wireReadyLine } from './readyLine.js';
import { SAMPLE_SIZE, TOWARD } from '../../core/theoreticalSampling.js';

// The chart is drawn at the width of its box, so its text stays readable
// on a phone.
// Where each kind of grounded theory says how saturation is judged.
const SATURATION_SOURCE = { constructivist: 'Charmaz 2014', straussian: 'Strauss and Corbin 1998', classic: 'Glaser and Strauss 1967' };
const MIN_W = 300;
const MAX_W = 760;
const H = 200;
const PAD = { left: 34, right: 8, top: 18, bottom: 34 };

const range = (s) => `${s.from}–${s.to}`;

function sizeSwitch(step) {
  return `<div class="seg" role="group" data-arrows aria-label="Answers per bar">${STEP_SIZES.map((n) => `<button class="${n === step ? 'on' : ''}" data-size="${n}" data-focus="size-${n}" aria-pressed="${n === step}">${n}</button>`).join('')}</div>`;
}

// Bars, one per step, with the count over each. Drawn in a fixed
// coordinate space and scaled to the width of the box.
function chart(curve, W, chosen) {
  const most = Math.max(1, ...curve.steps.map((s) => s.codes.length));
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const slot = plotW / curve.steps.length;
  const barW = Math.min(48, slot * 0.7);
  const y = (n) => PAD.top + plotH - (n / most) * plotH;
  const labelEvery = Math.ceil(curve.steps.length / Math.max(2, Math.floor(plotW / 80)));
  const bars = curve.steps.map((s, i) => {
    const x = PAD.left + i * slot + (slot - barW) / 2;
    const n = s.codes.length;
    const label = i % labelEvery === 0 || i === curve.steps.length - 1 ? `<text class="satAxis" x="${x + barW / 2}" y="${H - PAD.bottom + 16}" text-anchor="middle">${range(s)}</text>` : '';
    const partial = s.to - s.from + 1 < curve.step ? ' partial' : '';
    const on = i === chosen;
    // One focus stop for the whole chart: arrow keys move between bars.
    const stop = i === (chosen ?? 0) ? 0 : -1;
    return `<g class="satStepHit${on ? ' on' : ''}" role="button" tabindex="${stop}" data-bar="${i}" data-focus="bar-${i}" aria-pressed="${on}"
        aria-label="Answers ${s.from} to ${s.to}: ${plural(n, 'new code')}">
      <rect class="satHit" x="${PAD.left + i * slot}" y="0" width="${slot}" height="${H - PAD.bottom}"></rect>
      <rect class="satBar${partial}" x="${x}" y="${y(n)}" width="${barW}" height="${Math.max(0, PAD.top + plotH - y(n))}" rx="3"></rect>
      <text class="satCount" x="${x + barW / 2}" y="${y(n) - 4}" text-anchor="middle">${n}</text></g>${label}`;
  }).join('');
  const base = PAD.top + plotH;
  return `<svg class="satChart" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="group" aria-label="New codes per ${curve.step} answers coded. Arrow keys move between the bars; Enter lists the answers that brought new codes.">
    <line class="satBase" x1="${PAD.left}" y1="${base}" x2="${W - PAD.right}" y2="${base}"></line>
    <text class="satAxis" x="${PAD.left - 6}" y="${base}" text-anchor="end">0</text>
    <text class="satAxis" x="${PAD.left - 6}" y="${y(most) + 4}" text-anchor="end">${most}</text>
    ${bars}
    <text class="satAxis" x="${PAD.left + plotW / 2}" y="${H - 2}" text-anchor="middle">Answers, in the order you first coded them</text>
  </svg>`;
}

// Epic E2: the answers that brought the new codes of one step, so the
// person can check whether late codes are real or noise.
function stepList(ws, curve, chosen) {
  const s = curve.steps[chosen];
  if (!s) return '<div id="satStepList"></div>';
  const items = s.brought.map(({ answerId, codes }) => broughtItem(ws, answerId, codes, curve)).join('');
  const none = '<p class="small">No answer in this step brought a new code.</p>';
  return `<div class="satChanges" id="satStepList"><h4>Answers ${s.from} to ${s.to}: ${plural(s.codes.length, 'new code')}</h4>
    ${items ? `<ol>${items}</ol>` : none}</div>`;
}

function broughtItem(ws, answerId, codes, curve) {
  const named = codes.map((c) => `“${esc(c)}”`).join(', ');
  const at = curve.order.indexOf(answerId) + 1;
  const i = ws.indexById.get(answerId);
  if (i === undefined) return `<li><b>Answer ${at}:</b> ${named}, on an answer not in this file.</li>`;
  return `<li><b>Answer ${at}:</b> ${named}, in ${esc(ws.studentName(i).toLowerCase())}'s answer.${answerPeek(ws, i, answerId)}</li>`;
}

function table(curve, shown) {
  const rows = curve.steps.map((s) => `<tr><th scope="row">${range(s)}</th><td>${s.codes.length}</td><td>${s.codes.map(esc).join(', ') || '–'}</td></tr>`).join('');
  return `<div class="${shown ? 'satTable' : 'srOnly'}" id="satTable"><table>
    <caption class="srOnly">New codes per ${curve.step} answers, in the order the answers were first coded</caption>
    <tr><th scope="col">Answers</th><th scope="col">New codes</th><th scope="col">Which codes</th></tr>${rows}</table></div>`;
}

// Which reading order the counted answers came from.
function orderLine(project, curve) {
  const counts = project.readingWays.countOf(curve.order);
  const parts = [WAYS.VARIATION, WAYS.MIXED, WAYS.OTHER].filter((w) => counts[w]).map((w) => `${counts[w].toLocaleString('en-GB')} by ${WAY_NAMES[w]}`);
  if (counts.unknown) parts.push(`${counts.unknown.toLocaleString('en-GB')} in a way not recorded (the answer you started on, or read before this update)`);
  return `Reading order: of the ${plural(curve.answers, 'answer')} counted, you first opened ${parts.join('; ')}. Read by maximum variation, new codes tend to come early, so the bars fall sooner than in a random order.`;
}

// A last step with fewer answers than the others is drawn lighter, and
// said in words, so it is not read as a fall.
function partialNote(curve) {
  const last = curve.steps.at(-1);
  const size = last.to - last.from + 1;
  if (curve.steps.length < 2 || size >= curve.step) return '';
  return `<p class="small">The last bar is lighter: it covers ${plural(size, 'answer')}, not ${curve.step}.</p>`;
}

// ---- epic E3: a row per category ----
const SNIPPET = 140;
const rowKey = (row) => row.id ?? 'loose';
const atAnswer = (change, answers) => (change ? `answer ${change.place} of ${answers}` : '–');
const place = (change, answers) => (change ? `${change.place} of ${answers}` : '–');

function changeItem(ws, change, answers) {
  if (change.kind === CHANGE.PROPERTY) return `<li><b>At ${atAnswer(change, answers)}:</b> new property “${esc(change.property)}”.</li>`;
  if (change.kind === CHANGE.CARD) return `<li><b>At ${atAnswer(change, answers)}:</b> the codebook entry for “${esc(change.code)}” got a new definition or rule.</li>`;
  const i = ws.indexById.get(change.answerId);
  if (i === undefined) return `<li><b>At ${atAnswer(change, answers)}:</b> new code “${esc(change.code)}”, on an answer not in this file.</li>`;
  return `<li><b>At ${atAnswer(change, answers)}:</b> new code “${esc(change.code)}”, in ${esc(ws.studentName(i).toLowerCase())}'s answer.${answerPeek(ws, i, change.answerId)}</li>`;
}

// The start of an answer, with a button to open it in the coding step.
function answerPeek(ws, i, answerId) {
  const text = ws.answer(i).text;
  const snippet = text.length > SNIPPET ? `${text.slice(0, SNIPPET)}…` : text;
  return `<span class="satSnippet">${esc(snippet)}</span>
    <button class="btn small go" data-open-answer="${i}" data-focus="open-${esc(answerId)}">Open the answer</button>`;
}

const day = (at) => new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

// Grounded theory (design round 5, A): memos and the person's own
// judgement per category, beside the evidence.
// Week 6 (method teacher, inspection cause 6): saturation means new data
// no longer adds properties (Charmaz 2014, p. 213), so a category with no
// property yet has nothing to judge saturated; Mark saturated waits for
// its first property, and "No properties yet" stands in its place.
const noPropertyYet = (ws, row) => Boolean(propertiesLabel(ws.project.method)) && !row.properties;

// What stands in for "Mark saturated" while the evidence cannot support it.
function notYetLine(ws, row, answers) {
  if (noPropertyYet(ws, row)) return `<button class="btn small satNotYet" data-write-properties="${esc(row.id)}" data-focus="properties-${esc(row.id)}">No properties yet: write them</button>`;
  const not = notReadyToJudge(row, answers, { needsProperty: Boolean(propertiesLabel(ws.project.method)) });
  if (!not) return '';
  if (not.why === 'early') return `<span class="small satNotYet">${plural(not.answers, 'answer')} coded so far</span>`;
  return `<span class="small satNotYet">${not.since ? `Changed ${plural(not.since, 'answer')} ago` : 'Changed at the last answer'}</span>`;
}

function judgeCells(ws, row, answers) {
  if (!row.id) return '<td>–</td><td>–</td>';
  const about = { kind: 'category', ref: row.id };
  const memos = ws.memosAbout(about);
  const memoCell = memos.length ? memoButtonHtml([about], memos, { open: false }) : '0';
  const judged = ws.project.saturated[row.id];
  const judge = judged
    ? `<b>Saturated</b> <span class="small">(${day(judged.at)})</span> <button class="btn small" data-unjudge="${esc(row.id)}" data-focus="judge-${esc(row.id)}">Not yet</button>`
    : `<button class="btn small" data-sample="${esc(row.id)}" data-focus="sample-${esc(row.id)}">Theoretical sampling</button> ${noPropertyYet(ws, row) ? '' : `<button class="btn small decide" data-judge="${esc(row.id)}" data-focus="judge-${esc(row.id)}">Mark saturated</button> `}${notYetLine(ws, row, answers)}`;
  const missing = judged ? '' : ws.project.missingIn({ id: row.id });
  const notYet = missing ? `<p class="satMissing"><b>Not saturated yet</b> <span class="small">(${day(ws.project.notSaturated[row.id].at)})</span><span class="small" data-own>${esc(missing)}</span></p>` : '';
  return `<td>${memoCell}</td><td>${notYet}${judge}${judged ? '' : readForIt(ws, row)}</td>`;
}

// What was read for the category since it was sampled, and whether that added
// anything. Nobody has to say "nothing new" (3 of 4 simulated students looked
// for a place to): it is seen from what they wrote.
function readForIt(ws, row) {
  const { codingSample: sample, readAnswers } = ws.project;
  if (sample?.categoryId !== row.id) return '';
  const read = sample.again ? sample.reopened.length : sample.ids.filter((id) => readAnswers.has(id)).length;
  if (!read) return '';
  const added = row.changes.filter(({ at, kind }) => kind !== CHANGE.CARD && at > sample.at).length;
  return `<span class="small satRead">${sample.again ? `Opened ${read} of its ${sample.ids.length} answers again` : `Read ${read} of ${sample.ids.length} answers chosen for it`}: ${added ? plural(added, 'new code or property', 'new codes and properties') : 'no new code or property'}</span>`;
}

// Design round 44: where categories have properties, a column says when
// each last gained one (Charmaz 2014: saturated when new data no longer
// brings out new properties).
function rowHtml(ws, row, answers, on, judging, properties) {
  const last = Math.max(row.lastNew?.place ?? 0, row.lastCard?.place ?? 0, row.lastProperty?.place ?? 0);
  const depth = row.id ? ws.project.categories.depthOf(ws.project.categories.byId(row.id)) : 0;
  return `<tr><th scope="row"><button class="satRow${row.colour ? ' themeName' : ''}"${row.colour ? ` style="${hlStyle(row.colour)}"` : ''} data-row="${esc(rowKey(row))}" data-focus="row-${esc(rowKey(row))}" aria-pressed="${on}">${'– '.repeat(depth)}${esc(row.name)}</button></th>
    <td>${row.codes}</td><td>${place(row.lastNew, answers)}</td>${properties ? `<td>${row.id && !row.properties ? 'none yet' : place(row.lastProperty, answers)}</td>` : ''}<td>${place(row.lastCard, answers)}</td><td>${row.changes.length ? answers - last : '–'}</td>${judging ? judgeCells(ws, row, answers) : ''}</tr>`;
}

// Click-through of round 16 fixes (8 Dec): the form a row's button opens
// sits in a row straight under it, so it appears where the person pressed
// (it opened under the whole table, out of view, from the first rows).
// Round 19 walk (real size): a category's changes open under its own row
// too, with the form, not under the whole table (they were 9 rows away);
// the row and Theoretical sampling were two disclosures for one category.
function formRow(ws, row, properties, open, answers, gt) {
  const form = !row.id ? '' : row.id === ws.saturationJudge ? judgeForm(ws) : row.id === ws.samplingCategory ? sampleForm(ws) : '';
  const changes = row === open ? changesList(ws, row, answers) : '';
  if (!form && !changes) return '';
  const columns = 5 + (properties ? 1 : 0) + (gt ? 2 : 0);
  return `<tr class="satFormRow"><td colspan="${columns}">${form}${changes}</td></tr>`;
}

// The memo that says why, under the row being judged.
function judgeForm(ws) {
  const category = ws.project.categories.byId(ws.saturationJudge);
  if (!category) return '';
  return `<form class="satJudge" id="satJudgeForm">
    <label for="satWhy"><b>Why do you judge “${esc(category.name)}” saturated?</b></label>
    <p class="small">For example: the last answers coded with it added no new properties, and your memos on it stopped changing. The memo is kept with today’s date.</p>
    <textarea class="field" id="satWhy" data-focus="satWhy" ${keepTyped(category.id)} rows="3">${esc(ws.satWhyDraft ?? '')}</textarea>
    <div class="nav"><button class="btn small decide" type="submit" data-focus="satWhySave">Mark saturated</button><button class="btn small" type="button" id="satWhyCancel" ${usesTyped('satWhy')}>Cancel</button></div>
    <p class="formError" id="satWhyError" role="alert"></p>
  </form>`;
}

// Design round 39: theoretical sampling for a category not yet saturated.
// The file is fixed, so this chooses which answers to read next: the
// closest to the category's coded answers, from every group or one
// (Glaser and Strauss 1967: minimise or maximise differences between
// groups). A memo says what the category still lacks (Charmaz 2014).
function groupOptions(ws, category) {
  if (!ws.hidden.length) return '';
  const codes = new Set(ws.project.categories.allCodes(category).map((c) => c.toLocaleLowerCase()));
  const has = new Set(ws.answers.filter((a) => ws.project.codes.codesOf(a.id).some((c) => codes.has(c.toLocaleLowerCase()))).map((a) => a.personId));
  const students = ws.students();
  return ws.hidden.map((by) => {
    const values = [...new Set(students.map((s) => s.groups[by] ?? ''))].filter(Boolean);
    const options = values.map((value) => {
      const inIt = students.filter((s) => s.groups[by] === value);
      const n = inIt.filter((s) => has.has(s.id)).length;
      return `<option value="${esc(JSON.stringify({ by, value }))}">${esc(value)} · ${n} of ${plural(inIt.length, 'student')} have it</option>`;
    }).join('');
    return `<optgroup label="${esc(by)}">${options}</optgroup>`;
  }).join('');
}

function sampleForm(ws) {
  const category = ws.project.categories.byId(ws.samplingCategory);
  if (!category) return '';
  const groups = groupOptions(ws, category);
  const where = groups ? `<label class="small" for="sampleWhere">Read answers from</label>
    <select class="field" id="sampleWhere" data-focus="sampleWhere"><option value="">all groups</option>${groups}</select>` : '';
  // What was typed and chosen survives a redraw (the similar answers can finish while the form is open).
  const left = ws.answers.some(({ id }) => !ws.project.readAnswers.has(id));
  const ready = ws.hasMeaning || !left ? '' : ' disabled';
  const coded = ws.answersOfCategory(category).length;
  const chooseAnswers = `<p class="small">Your file is fixed: you cannot ask new questions or new students. Here, theoretical sampling means choosing which answers to read next for this category (Corbin and Strauss 2015).</p>
    <p data-help="Theoretical sampling">Theoretical sampling looks for data that fills out a category, not for a representative sample (Glaser and Strauss 1967; Charmaz 2014). The answers you have not opened are ranked by how similar they are to the answers coded with the category, with the same search as “Find answers close to this code”. With “closest to it” you read the ${SAMPLE_SIZE} most similar ones, to fill the category out. With “at its edge” you read ${SAMPLE_SIZE} that are still somewhat similar, the least similar of them first, to see where it varies or stops holding. Reading one group where few students have it shows how far the category varies across groups. The coding step reads them from the Read list.</p>
    <fieldset class="sampleToward"><legend class="small">Read answers</legend>
      <label class="tickRow"><input type="radio" name="sampleToward" value="${TOWARD.CLOSE}" data-focus="towardClose"${ws.sampleDraft?.toward === TOWARD.EDGE ? '' : ' checked'}> closest to it, to fill it out</label>
      <label class="tickRow"><input type="radio" name="sampleToward" value="${TOWARD.EDGE}" data-focus="towardEdge"${ws.sampleDraft?.toward === TOWARD.EDGE ? ' checked' : ''}> at its edge, to see where it varies or does not hold</label>
    </fieldset>
    ${where}`;
  return `<form class="satJudge sampleForm" id="sampleForm" aria-labelledby="sampleTitle">
    <h3 id="sampleTitle">Theoretical sampling for “${esc(category.name)}”</h3>
    <label for="sampleMemo"><b>What is still missing in it?</b> <span class="small">(kept as a memo)</span></label>
    <textarea class="field" id="sampleMemo" data-focus="sampleMemo" ${keepTyped(category.id)} rows="2">${esc(ws.sampleDraft?.memo ?? ws.project.missingIn(category))}</textarea>
    ${left ? chooseAnswers : `<p class="small">Every answer has been opened, so none is new. You can read the ${plural(coded, 'answer')} coded with it again, now for what is missing.</p>`}
    <div class="nav"><button class="btn small decide" type="submit" data-focus="sampleGo"${ready}>${left ? 'Read these answers' : 'Read them again'}</button><button class="btn small" type="button" id="sampleSave" data-focus="sampleSave" ${usesTyped('sampleMemo')}>Save as not saturated yet</button><button class="btn small" type="button" id="sampleCancel" ${usesTyped('sampleMemo')}>Cancel</button></div>
    ${ready ? ws.meaningStatus.slot() : ''}
    <p class="formError" id="sampleError" role="alert"></p>
  </form>`;
}

function changesList(ws, row, answers) {
  if (!row) return '<div id="satChanges"></div>';
  const items = row.changes.length
    ? `<ol>${row.changes.map((c) => changeItem(ws, c, answers)).join('')}</ol>`
    : '<p class="small">No changes with a time yet: its codes were applied before the app kept coding times.</p>';
  return `<div class="satChanges" id="satChanges"><h4>What changed in “${esc(row.name)}”</h4>${items}</div>`;
}

// The rows use the method's own word for groups of codes.
const isGT = (ws) => ws.project.method?.id === 'gt';

function rowsSection(ws, answers) {
  const { rows } = categoryRows(ws.project);
  const gt = isGT(ws);
  const properties = Boolean(propertiesLabel(ws.project.method));
  const called = ws.project.method?.called ?? 'categories';
  const title = called.charAt(0).toUpperCase() + called.slice(1);
  // Design round 24: with no categories yet (only the row of codes not in
  // one), there is nothing to judge; say so, and offer the step that makes them.
  if (!rows.some((r) => r.id)) {
    const g = groupWords(ws.project.method);
    return gt ? readyLineHtml(ws, `Theoretical saturation is judged per ${g.one}. You have no ${g.many} yet.`) : '';
  }
  const open = rows.find((r) => rowKey(r) === ws.saturationRow) ?? null;
  const judged = rows.filter((r) => r.id && ws.project.saturated[r.id]).length;
  const heading = gt
    ? `<h2 id="satRowsTitle">Theoretical sampling and saturation: your ${esc(called)}</h2>
      <p data-help="Theoretical saturation">A category is saturated when new data no longer adds properties to it or new insights about it (Glaser and Strauss 1967; Charmaz 2014). That is your judgement: the table shows when each last changed and how many memos you wrote on it, and marking one saturated asks you to write why. Beside Mark saturated, the table says when fewer than ${EARLY} answers are coded in all, when a category changed less than ${STEADY} answers ago${properties ? ' or has no property yet' : ''}, as evidence against judging it saturated now; with no property yet, there is nothing to judge, so Mark saturated waits for the first one (Charmaz 2014). For a category not yet saturated, Theoretical sampling chooses which answers to read next for it.</p>
      <p class="small">${judged} of ${plural(rows.filter((r) => r.id).length, groupWords(ws.project.method).one, groupWords(ws.project.method).many)} judged saturated.</p>`
    : `<h3 id="satRowsTitle">${esc(title)}: when each last changed</h3>
      <p class="small">For theoretical saturation: whether your ${esc(called)} still gain codes or change meaning.</p>`;
  return `<section class="satRows" aria-labelledby="satRowsTitle">
    ${heading}
    <p data-help="When each last changed">A row changes when one of its codes is used for the first time, ${properties ? 'when it gets a new property, ' : ''}or when a codebook entry gets a new definition or rule. Moving a code from one to another has no time kept, so it is not shown here. Press a name to see its changes under it.</p>
    <div class="satTable"><table>
      <caption class="srOnly">${esc(title)}, with the answer at which each last changed, counted in the order the answers were first coded</caption>
      <tr><th scope="col">${esc(title)}</th><th scope="col">Codes</th><th scope="col">Last new code, at answer</th>${properties ? '<th scope="col">Last new property, at answer</th>' : ''}<th scope="col">Last codebook change, at answer</th><th scope="col">Answers coded since</th>${gt ? '<th scope="col">Memos</th><th scope="col">Your judgement</th>' : ''}</tr>
      ${rows.map((row) => rowHtml(ws, row, answers, row === open, gt, properties) + formRow(ws, row, properties, open, answers, gt)).join('')}</table></div></section>`;
}

// Lane A, A6 part 2 (direction A, small multiples): the three kinds of
// saturation side by side, each with a small picture of what shows it and
// its source, in place of a paragraph. The chart above is only the first.
const glyph = (body) => `<svg class="helpDrawing satGlyph" viewBox="0 0 44 28" width="44" height="28" aria-hidden="true">${body}</svg>`;
const SAT_KINDS = [
  [glyph('<rect x="2" y="4" width="8" height="22" class="hdBox"/><rect x="13" y="12" width="8" height="14" class="hdBox"/><rect x="24" y="20" width="8" height="6" class="hdBox"/><rect x="35" y="24" width="8" height="2" class="hdBox"/>'), 'Code saturation', 'new codes stop turning up: this chart', 'Hennink, Kaiser and Marconi 2017'],
  [glyph('<rect x="4" y="3" width="36" height="22" rx="3" class="hdBox"/><path d="M10 11h24M10 18h14" class="hdAxis"/><path d="M27 15l7 7" class="hdTick"/>'), 'Meaning saturation', 'your understanding of the codes stops growing: memos, definitions', 'Hennink, Kaiser and Marconi 2017'],
  [glyph('<circle cx="22" cy="14" r="9" class="hdBox"/><path d="M22 5V1M31 14h4M22 23v4M13 14H9" class="hdTick"/>'), 'Theoretical saturation (grounded theory)', 'categories stop gaining properties: Last new property', 'Glaser and Strauss 1967'],
];
const CAPTION = `<span class="srOnly">The chart is evidence for an argument, not a verdict.</span><ul class="satKinds">${SAT_KINDS.map(([pic, name, what, source]) => `<li>${pic}<span><b>${name}</b>: ${what}. <span class="small">${source}</span></span></li>`).join('')}</ul>
  <span class="small">Reflexive thematic analysis can use information power (Malterud et al. 2016) instead (Braun and Clarke 2021).</span>`;

// Press or Enter chooses a bar (again closes it); arrow keys, Home and End
// move between bars.
function wireBars(body, ws, step, count) {
  const choose = (i) => {
    const same = ws.saturationBar?.step === step && ws.saturationBar.i === i;
    ws.saturationBar = same ? null : { step, i };
    ws.focusNext(`bar-${i}`);
    ws.render();
  };
  for (const bar of $$('[data-bar]', body)) {
    const i = Number(bar.dataset.bar);
    bar.onclick = () => choose(i);
    bar.onkeydown = (event) => {
      const moves = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: count - 1 };
      if (event.key in moves) {
        event.preventDefault();
        event.stopPropagation();
        const to = Math.max(0, Math.min(count - 1, moves[event.key]));
        bar.setAttribute('tabindex', '-1');
        const next = $(`[data-bar="${to}"]`, body);
        next.setAttribute('tabindex', '0');
        next.focus();
      } else if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        event.stopPropagation();
        choose(i);
      }
    };
  }
}

function wireJudging(body, ws) {
  const { project } = ws;
  const book = project.categories;
  for (const button of $$('[data-judge]', body)) button.onclick = () => { ws.saturationJudge = button.dataset.judge; ws.samplingCategory = null; ws.satWhyDraft = null; ws.focusNext('satWhy'); ws.render(); };
  for (const button of $$('[data-unjudge]', body)) button.onclick = () => {
    const category = book.byId(button.dataset.unjudge);
    project.unmarkSaturated(category);
    ws.focusNext(button.dataset.focus);
    ws.changed();
    ws.say(`“${category.name}” is no longer judged saturated.`);
  };
  for (const button of $$('[data-sample]', body)) button.onclick = () => {
    const id = button.dataset.sample;
    ws.samplingCategory = ws.samplingCategory === id ? null : id;
    ws.saturationRow = null;
    ws.sampleDraft = null;
    ws.saturationJudge = null;
    ws.focusNext(ws.samplingCategory ? 'sampleMemo' : `sample-${id}`);
    ws.render();
  };
  $('#satWhy', body)?.addEventListener('input', (event) => { ws.satWhyDraft = event.target.value; });
  const toward = () => $('[name="sampleToward"]:checked', body)?.value ?? TOWARD.CLOSE;
  const draft = () => ({ memo: $('#sampleMemo', body)?.value ?? '', where: $('#sampleWhere', body)?.value ?? '', toward: toward() });
  for (const radio of $$('[name="sampleToward"]', body)) radio.addEventListener('change', () => { ws.sampleDraft = draft(); });
  $('#sampleMemo', body)?.addEventListener('input', () => { ws.sampleDraft = draft(); });
  $('#sampleWhere', body)?.addEventListener('change', () => { ws.sampleDraft = draft(); });
  if ($('#sampleWhere', body) && ws.sampleDraft?.where) $('#sampleWhere', body).value = ws.sampleDraft.where;
  $('#sampleCancel', body)?.addEventListener('click', () => { const id = ws.samplingCategory; ws.samplingCategory = null; ws.sampleDraft = null; ws.focusNext(`sample-${id}`); ws.render(); });
  $('#sampleForm', body)?.addEventListener('submit', (event) => {
    event.preventDefault();
    const category = book.byId(ws.samplingCategory);
    const where = $('#sampleWhere', body)?.value;
    const group = where ? JSON.parse(where) : null;
    if (ws.answers.every(({ id }) => project.readAnswers.has(id))) { const { memo } = draft(); ws.sampleDraft = null; ws.samplingCategory = null; ws.readAgainFor(category, { memo }); return; }
    const n = ws.sampleFor(category, { group, memo: $('#sampleMemo', body).value, toward: toward() });
    if (n) ws.sampleDraft = null;
    if (!n) { $('#sampleError', body).textContent = 'No answers left to read for it there: every answer in that group has been read or coded with it.'; return; }
    ws.samplingCategory = null;
  });
  $('#sampleSave', body)?.addEventListener('click', () => {
    const category = book.byId(ws.samplingCategory);
    const { memo } = draft();
    if (!memo.trim()) { $('#sampleError', body).textContent = 'Write what is still missing first.'; $('#sampleMemo', body).focus(); return; }
    project.judgeNotSaturated(category, memo);
    ws.sampleDraft = null;
    ws.samplingCategory = null;
    ws.focusNext(`sample-${category.id}`);
    ws.changed();
    ws.say(`“${category.name}” judged not saturated yet.`);
  });
  for (const button of $$('[data-write-properties]', body)) button.onclick = () => ws.writeProperties(book.byId(button.dataset.writeProperties));
  $('#satWhyCancel', body)?.addEventListener('click', () => { const id = ws.saturationJudge; ws.saturationJudge = null; ws.focusNext(`judge-${id}`); ws.render(); });
  $('#satJudgeForm', body)?.addEventListener('submit', (event) => {
    event.preventDefault();
    const why = $('#satWhy', body).value;
    if (!why.trim()) { $('#satWhyError', body).textContent = 'Write why first: the judgement is yours, and the memo is your evidence.'; $('#satWhy', body).focus(); return; }
    const category = book.byId(ws.saturationJudge);
    project.markSaturated(category, why);
    ws.satWhyDraft = null;
    ws.saturationJudge = null;
    ws.focusNext(`judge-${category.id}`);
    ws.changed();
    ws.say(`“${category.name}” judged saturated; your memo is kept.`);
  });
}

// A form opens under its row, and coming from the answers read for a category
// the row itself can be far down: both are brought into view, once.
function bringIntoView(body, ws) {
  const opened = ws.samplingCategory ?? ws.saturationJudge ?? ws.saturationRow ?? ws.judgeRow ?? null;
  if (opened === ws.saturationInView) return;
  ws.saturationInView = opened;
  const row = opened && $(`[data-row="${CSS.escape(opened)}"]`, body)?.closest('tr');
  const target = row && (row.nextElementSibling?.matches('.satFormRow') ? row.nextElementSibling : row);
  if (target) requestAnimationFrame(() => target.isConnected && keepInView(target, 'nearest'));
}

export function renderSaturationTab(body, ws) {
  const { project } = ws;
  const step = ws.saturationStep ?? DEFAULT_STEP;
  const curve = newCodesCurve(project, step);
  // Grounded theory leads with the categories; the curve is code
  // saturation, evidence beside them (design round 5).
  const gt = isGT(ws);
  // Design round 33 (round 12 walk): the chart names what it measures,
  // and how much of the material it covers, so a curve that falls after a
  // few per cent of the answers does not read as saturation reached.
  const total = ws.answers?.length ?? 0;
  const cover = curve.answers && total ? `After ${curve.answers.toLocaleString('en-GB')} of ${total.toLocaleString('en-GB')} answers (${shareWords(curve.answers, total)}). ` : '';
  const head = `<h${gt ? 3 : 2}>${gt ? 'New codes' : 'Code saturation: new codes'} per ${step} answers coded</h${gt ? 3 : 2}>${gt ? `<p class="small">Code counts, not theoretical saturation: that is judged by the properties of categories, above (${esc(SATURATION_SOURCE[ws.project.method.kind] ?? SATURATION_SOURCE.classic)}).</p>` : ''}<p class="small" id="satCaption">${cover}Evidence for an argument, not a verdict. Press a bar to see the answers that brought its new codes.</p><div data-help="Saturation curve (new codes)">${CAPTION}</div>`;
  if (!curve.answers) {
    body.innerHTML = `<div class="box satStep">${head}<div class="empty"><p>The chart appears once you have coded answers in ${esc(ws.routeNav.nameOf(['readCode'], '“Read and code”'))}.</p></div></div>`;
    return;
  }
  const untimed = curve.untimed ? `<p class="small">${plural(curve.untimed, 'code')} on answers coded before the app kept coding times ${curve.untimed === 1 ? 'is' : 'are'} not counted.</p>` : '';
  const shown = Boolean(ws.saturationTable);
  const chosen = ws.saturationBar?.step === step ? ws.saturationBar.i : null;
  const width = Math.max(MIN_W, Math.min(MAX_W, (body.clientWidth || MAX_W) - 34));
  body.innerHTML = `<div class="box satStep">${gt ? rowsSection(ws, curve.answers) : ''}${head}
    <div class="nav"><span class="small">Answers per bar</span>${sizeSwitch(step)}
      <button class="btn small show showHide" id="satTableToggle" data-focus="satTableToggle" aria-expanded="${shown}" aria-controls="satTable">${shown ? 'Hide the table' : 'Show as a table'}</button></div>
    <div>${chart(curve, width, chosen)}${table(curve, shown)}</div>
    ${partialNote(curve)}
    <p data-help="Saturation curve (new codes)">${orderLine(project, curve)}</p>
    ${untimed}
    ${stepList(ws, curve, chosen)}
    ${gt ? '' : rowsSection(ws, curve.answers)}
  </div>`;
  wireJudging(body, ws);
  bringIntoView(body, ws);
  wireReadyLine(body, ws);
  for (const button of $$('[data-row]', body)) {
    button.onclick = () => {
      ws.saturationRow = ws.saturationRow === button.dataset.row ? null : button.dataset.row;
      ws.render();
    };
  }
  for (const button of $$('[data-open-answer]', body)) button.onclick = () => ws.go(Number(button.dataset.openAnswer));
  wireBars(body, ws, step, curve.steps.length);
  for (const button of $$('[data-size]', body)) {
    button.onclick = () => {
      ws.saturationStep = Number(button.dataset.size);
      ws.render();
    };
  }
  $('#satTableToggle', body).onclick = () => {
    ws.saturationTable = !shown;
    ws.render();
  };
}
