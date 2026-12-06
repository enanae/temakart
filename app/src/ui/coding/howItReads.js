// Design round 13 (direction 4 of the shape check, Ane approved 6 Dec):
// the one place that explains how the computer reads the answers. It is a
// folded section of the project overview, so every method has it, and the
// "Why these?" button beside similar answers opens it. It shows the answer
// you were on turning into numbers, what closeness means, and where the
// embedding model goes wrong, measured. It replaces the separate
// "How is closeness measured?" note.
import { $, esc } from '../dom.js';
import { plural } from '../plural.js';
import { shownHtml } from '../shownText.js';
import { partsDecorator } from './parts.js';
import { closenessLabel, SIMILAR, VERY_SIMILAR } from '../../core/closeness.js';
import { MISSES, MEASURED_WITH, neverSimilar } from '../../core/howItReads.js';

const BARS = 48;
let openNext = false;

// Asks the overview to draw this section open, once (from "Why these?").
export function openHowItReadsNext() { openNext = true; }

// "Why these?" and the codebook's "How?" open the explanation on the
// Project overview, scrolled into view: it sits below the steps, so
// without the scroll the overview's top was all that showed (route check).
export function showHowItReads(ws) {
  openHowItReadsNext();
  ws.showTab('home', 'howReads');
  document.getElementById('howReads')?.scrollIntoView({ block: 'start' });
}

function barsHtml(vector) {
  const part = [...vector.slice(0, BARS)];
  const top = Math.max(...part.map(Math.abs)) || 1;
  return `<div class="readBars" aria-hidden="true">${part.map((v) => `<i class="${v < 0 ? 'neg' : ''}" style="height:${Math.max(6, Math.round((Math.abs(v) / top) * 100))}%"></i>`).join('')}</div>`;
}

function exampleHtml(ws, modelName) {
  const i = ws.current;
  const answer = ws.answer(i);
  const paragraphs = answer.text.split('\n\n').length;
  const vector = ws.hasMeaning ? ws.vectors[i] : null;
  const numbers = vector
    ? `${barsHtml(vector)}<p class="small">The first ${BARS} of the ${vector.length} numbers for this answer. No single number means anything on its own. Together they act like a direction, pointing towards what the answer is about.</p>`
    : '<p class="small">The numbers appear here once the file has been read.</p>';
  return `<div class="readStep"><h4>1. The answer you were on</h4>
      <p class="small">${esc(ws.studentName(i))}</p>
      <p class="quote readQuote">${shownHtml(ws.project, answer, partsDecorator(ws, answer, { sentences: false }))}</p>
      <p class="small">Read as ${plural(paragraphs, 'paragraph')}. ${esc(modelName)}, on this computer, turns each paragraph into a list of numbers (an embedding). The answer’s numbers are the average of its paragraphs’.</p>
      ${numbers}</div>`;
}

function closenessHtml(ws) {
  const how = `Closeness is the cosine similarity: how much two answers’ numbers point the same way, from 0 (nothing in common) to 1 (the same). ${VERY_SIMILAR.toFixed(2)} and above is “Very similar”, ${SIMILAR.toFixed(2)} to ${VERY_SIMILAR.toFixed(2)} “Similar”, below that “Loosely similar”. An answer’s similar answers are the five closest answers from other students.`;
  if (!ws.hasMeaning || !ws.similarVisible) {
    return `<div class="readStep"><h4>2. Closeness</h4><p class="small">${how}</p>
      ${ws.hasMeaning ? '<p class="small">Similar answers are hidden while you code, so none are shown for this answer.</p>' : ''}</div>`;
  }
  const rows = ws.similarTo(ws.current).map(([j, s]) => `<li><b>${s.toFixed(2)}</b><span class="readMeter${s < VERY_SIMILAR ? ' loose' : ''}"><i style="width:${Math.max(0, s) * 100}%"></i></span><span class="small">${closenessLabel(s)} · ${esc(ws.studentName(j))}</span></li>`).join('');
  return `<div class="readStep"><h4>2. Closeness to its similar answers</h4><ul class="readNear">${rows}</ul><p class="small">${how}</p></div>`;
}

function neverHtml(ws) {
  if (!ws.hasMeaning) return '';
  return `<div class="readStep"><h4>3. Answers similar answers never lead to</h4>
    <p class="small">Some answers are not among any other answer’s five closest, so a reader who only follows similar answers never meets them. Counting them compares every answer with every other, which takes a moment on a slow computer.</p>
    <p id="neverCount" role="status"><button class="btn small show" id="countNever" data-focus="countNever">Count them</button></p></div>`;
}

function missesHtml(modelName) {
  const rows = MISSES.map((m) => `<tr><td lang="no">${esc(m.a)} / ${esc(m.b)}</td><td class="num">${m.score.toFixed(2)}</td><td>${m.works ? 'Works' : '<b>Misses</b>'} · ${esc(m.what)}</td></tr>`).join('');
  const other = modelName === MEASURED_WITH ? '' : ` Your project uses ${esc(modelName)}, which scores them differently.`;
  return `<div class="readStep readWide"><h4>4. Where it goes wrong, measured</h4>
    <p class="small">Sentence pairs run through ${esc(MEASURED_WITH)}.${other}</p>
    <div class="gridScroll"><table class="readMisses"><thead><tr><th scope="col">Sentence pair</th><th scope="col" class="num">Closeness</th><th scope="col">What it shows</th></tr></thead><tbody>${rows}</tbody></table></div></div>`;
}

export function howItReadsHtml(ws) {
  if (openNext) ws.howReadsOpen = true;
  openNext = false;
  const open = ws.howReadsOpen;
  const modelName = ws.project.computerTools?.model?.id ?? MEASURED_WITH;
  return `<details class="box howReads" id="howReads"${open ? ' open' : ''}>
    <summary data-focus="howReads"><h3>How the computer reads your answers</h3>
      <span class="small">Each answer becomes a list of numbers; answers whose numbers point the same way count as similar. What that catches and what it misses.</span></summary>
    <div class="readSteps">${exampleHtml(ws, modelName)}${closenessHtml(ws)}${neverHtml(ws)}${missesHtml(modelName)}</div>
    <p><button class="btn small show" id="howModel" data-focus="howModel">Embedding model and settings</button></p>
  </details>`;
}

export function wireHowItReads(body, ws) {
  const section = $('#howReads', body);
  if (section) section.ontoggle = () => { ws.howReadsOpen = section.open; };
  // Design round 23: the model is chosen where it is explained (one home).
  const model = $('#howModel', body);
  if (model) model.onclick = () => ws.method?.computerTools?.();
  const button = $('#countNever', body);
  if (!button) return;
  button.onclick = () => {
    const status = $('#neverCount', body);
    status.textContent = 'Counting…';
    setTimeout(() => {
      const never = neverSimilar(ws.vectors, ws.answers.map((a) => a.personId)).length;
      status.innerHTML = `<b>${esc(never.toLocaleString('en-GB'))} of ${esc(ws.answers.length.toLocaleString('en-GB'))}</b> answers are never among another answer’s five similar answers.`;
    }, 30);
  };
}
