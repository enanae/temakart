// Epic E1: the Saturation step. A small chart of new codes per 20 answers
// (the step size can be changed), in the order the answers were first
// coded, with a table version and a caption that names the kinds of
// saturation and the reading order used. It is evidence for an argument
// the researcher makes; the app never says that anything is saturated.
// Nothing of this shows on the coding screen (19-user walk, 4 December
// 2026: a counter there read as a signal to stop).
import { $, $$, esc } from '../dom.js';
import { plural } from '../plural.js';
import { newCodesCurve, categoryRows, CHANGE, STEP_SIZES, DEFAULT_STEP } from '../../core/saturation.js';
import { WAYS, WAY_NAMES } from '../../core/readingWays.js';

// The chart is drawn at the width of its box, so its text stays readable
// on a phone.
const MIN_W = 300;
const MAX_W = 760;
const H = 200;
const PAD = { left: 34, right: 8, top: 18, bottom: 34 };

const range = (s) => `${s.from}–${s.to}`;

function sizeSwitch(step) {
  return `<div class="seg" role="group" aria-label="Answers per step">${STEP_SIZES.map((n) => `<button class="${n === step ? 'on' : ''}" data-size="${n}" data-focus="size-${n}" aria-pressed="${n === step}">${n}</button>`).join('')}</div>`;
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
  if (counts.unknown) parts.push(`${counts.unknown.toLocaleString('en-GB')} with no way kept (the answer you started on, or read before this update)`);
  return `Reading order: of the ${plural(curve.answers, 'answer')} counted, you first reached ${parts.join('; ')}. Read by maximum variation, new codes tend to come early, so the bars fall sooner than in a random order.`;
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

function rowHtml(row, answers, on) {
  const last = Math.max(row.lastNew?.place ?? 0, row.lastCard?.place ?? 0);
  const swatch = row.colour ? `<span class="swatch" style="background:var(${row.colour})" aria-hidden="true"></span>` : '';
  return `<tr><th scope="row"><button class="satRow" data-row="${esc(rowKey(row))}" data-focus="row-${esc(rowKey(row))}" aria-expanded="${on}" aria-controls="satChanges">${swatch}${esc(row.name)}</button></th>
    <td>${row.codes}</td><td>${place(row.lastNew, answers)}</td><td>${place(row.lastCard, answers)}</td><td>${row.changes.length ? answers - last : '–'}</td></tr>`;
}

function changesList(ws, row, answers) {
  if (!row) return '<div id="satChanges"></div>';
  const items = row.changes.length
    ? `<ol>${row.changes.map((c) => changeItem(ws, c, answers)).join('')}</ol>`
    : '<p class="small">No changes with a time yet: its codes were given before the app kept coding times.</p>';
  return `<div class="satChanges" id="satChanges"><h4>What changed in “${esc(row.name)}”</h4>${items}</div>`;
}

// The rows use the method's own word for groups of codes.
function rowsSection(ws, answers) {
  const { rows } = categoryRows(ws.project);
  if (!rows.length) return '';
  const called = ws.project.method?.called ?? 'categories';
  const title = called.charAt(0).toUpperCase() + called.slice(1);
  const open = rows.find((r) => rowKey(r) === ws.saturationRow) ?? null;
  return `<section class="satRows" aria-labelledby="satRowsTitle">
    <h3 id="satRowsTitle">${esc(title)}: when each last changed</h3>
    <p class="small">For theoretical saturation: whether your ${esc(called)} still gain codes or change meaning. A row changes when one of its codes is used for the first time, or when a codebook entry gets a new definition or rule. Moving a code from one to another has no time kept, so it is not shown here. Press a name to see its changes.</p>
    <div class="satTable"><table>
      <caption class="srOnly">${esc(title)}, with the answer at which each last changed, counted in the order the answers were first coded</caption>
      <tr><th scope="col">${esc(title)}</th><th scope="col">Codes</th><th scope="col">Last new code, at answer</th><th scope="col">Last codebook change, at answer</th><th scope="col">Answers coded since</th></tr>
      ${rows.map((row) => rowHtml(row, answers, row === open)).join('')}</table></div>
    ${changesList(ws, open, answers)}</section>`;
}

const CAPTION = 'The chart is evidence for an argument, not a verdict. It shows code saturation: whether new codes still turn up (Hennink, Kaiser and Marconi 2017). Meaning saturation (whether your understanding of the codes still grows) and theoretical saturation in grounded theory (whether categories still gain new properties) need more than a count: your memos and how the categories change. Reflexive thematic analysis argues from information power instead of saturation (Malterud and others 2016; Braun and Clarke 2021).';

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

export function renderSaturationTab(body, ws) {
  const { project } = ws;
  const step = ws.saturationStep ?? DEFAULT_STEP;
  const curve = newCodesCurve(project, step);
  const head = `<h2>New codes per ${step} answers coded</h2><p class="small" id="satCaption">${CAPTION} Press a bar to see the answers that brought its new codes.</p>`;
  if (!curve.answers) {
    body.innerHTML = `<div class="box satStep">${head}<div class="empty"><p>The chart appears once you have coded answers in ${esc(ws.routeNav.nameOf(['readCode'], '“Read and code”'))}.</p></div></div>`;
    return;
  }
  const untimed = curve.untimed ? `<p class="small">${plural(curve.untimed, 'code')} on answers coded before the app kept coding times ${curve.untimed === 1 ? 'is' : 'are'} not counted.</p>` : '';
  const shown = Boolean(ws.saturationTable);
  const chosen = ws.saturationBar?.step === step ? ws.saturationBar.i : null;
  const width = Math.max(MIN_W, Math.min(MAX_W, (body.clientWidth || MAX_W) - 34));
  body.innerHTML = `<div class="box satStep">${head}
    <div class="nav"><span class="small">Answers per step</span>${sizeSwitch(step)}
      <button class="btn small show" id="satTableToggle" data-focus="satTableToggle" aria-expanded="${shown}" aria-controls="satTable">${shown ? 'Hide the table' : 'Show as a table'}</button></div>
    <div>${chart(curve, width, chosen)}${table(curve, shown)}</div>
    ${partialNote(curve)}
    <p class="small">${orderLine(project, curve)}</p>
    ${untimed}
    ${stepList(ws, curve, chosen)}
    ${rowsSection(ws, curve.answers)}
  </div>`;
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
