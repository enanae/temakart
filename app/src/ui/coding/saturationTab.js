// Epic E1: the Saturation step. A small chart of new codes per 20 answers
// (the step size can be changed), in the order the answers were first
// coded, with a table version and a caption that names the kinds of
// saturation and the reading order used. It is evidence for an argument
// the researcher makes; the app never says that anything is saturated.
// Nothing of this shows on the coding screen (19-user walk, 4 December
// 2026: a counter there read as a signal to stop).
import { $, $$, esc } from '../dom.js';
import { plural } from '../plural.js';
import { newCodesCurve, STEP_SIZES, DEFAULT_STEP } from '../../core/saturation.js';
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
function chart(curve, W) {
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
    return `<rect class="satBar${partial}" x="${x}" y="${y(n)}" width="${barW}" height="${Math.max(0, PAD.top + plotH - y(n))}" rx="3"></rect>
      <text class="satCount" x="${x + barW / 2}" y="${y(n) - 4}" text-anchor="middle">${n}</text>${label}`;
  }).join('');
  const base = PAD.top + plotH;
  return `<svg class="satChart" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="New codes per ${curve.step} answers coded; the table version is under the chart.">
    <line class="satBase" x1="${PAD.left}" y1="${base}" x2="${W - PAD.right}" y2="${base}"></line>
    <text class="satAxis" x="${PAD.left - 6}" y="${base}" text-anchor="end">0</text>
    <text class="satAxis" x="${PAD.left - 6}" y="${y(most) + 4}" text-anchor="end">${most}</text>
    ${bars}
    <text class="satAxis" x="${PAD.left + plotW / 2}" y="${H - 2}" text-anchor="middle">Answers, in the order you first coded them</text>
  </svg>`;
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

const CAPTION = 'The chart is evidence for an argument, not a verdict. It shows code saturation: whether new codes still turn up (Hennink, Kaiser and Marconi 2017). Meaning saturation (whether your understanding of the codes still grows) and theoretical saturation in grounded theory (whether categories still gain new properties) need more than a count: your memos and how the categories change. Reflexive thematic analysis argues from information power instead of saturation (Malterud and others 2016; Braun and Clarke 2021).';

export function renderSaturationTab(body, ws) {
  const { project } = ws;
  const step = ws.saturationStep ?? DEFAULT_STEP;
  const curve = newCodesCurve(project, step);
  const head = `<h2>New codes per ${step} answers coded</h2><p class="small" id="satCaption">${CAPTION}</p>`;
  if (!curve.answers) {
    body.innerHTML = `<div class="box satStep">${head}<div class="empty"><p>The chart appears once you have coded answers in ${esc(ws.routeNav.nameOf(['readCode'], '“Read and code”'))}.</p></div></div>`;
    return;
  }
  const untimed = curve.untimed ? `<p class="small">${plural(curve.untimed, 'code')} on answers coded before the app kept coding times ${curve.untimed === 1 ? 'is' : 'are'} not counted.</p>` : '';
  const shown = Boolean(ws.saturationTable);
  const width = Math.max(MIN_W, Math.min(MAX_W, (body.clientWidth || MAX_W) - 34));
  body.innerHTML = `<div class="box satStep">${head}
    <div class="nav"><span class="small">Answers per step</span>${sizeSwitch(step)}
      <button class="btn small show" id="satTableToggle" data-focus="satTableToggle" aria-expanded="${shown}" aria-controls="satTable">${shown ? 'Hide the table' : 'Show as a table'}</button></div>
    ${chart(curve, width)}
    ${table(curve, shown)}
    ${partialNote(curve)}
    <p class="small">${orderLine(project, curve)}</p>
    ${untimed}
  </div>`;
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
