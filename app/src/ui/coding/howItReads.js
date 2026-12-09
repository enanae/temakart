// Design round 13 (direction 4 of the shape check, Ane approved 6 Dec):
// the one place that explains how similar answers are found. Design round
// 29 (7 Dec): it moved from the project overview into the Method panel's
// Computational tools, beside where each tool can mislead, so computer help
// has one home; "Why these?" beside similar answers opens it there. It shows the answer
// you were on turning into numbers, what closeness means, and where the
// embedding model goes wrong, measured. It replaces the separate
// "How is closeness measured?" note. Design round 50: "Why these?" now
// explains the similar answers in place (whyThese.js), so the 48 bars of
// numbers and the per-answer closeness list left this section.
import { $, esc } from '../dom.js';
import { plural } from '../plural.js';
import { shownHtml } from '../shownText.js';
import { partsDecorator } from './parts.js';
import { SIMILAR, VERY_SIMILAR } from '../../core/closeness.js';
import { MISSES, MEASURED_WITH, neverSimilar } from '../../core/howItReads.js';

let openNext = false;

// Asks the overview to draw this section open, once (from "Why these?").
export function openHowItReadsNext() { openNext = true; }

// "Why these?" and the codebook's "How?" open the explanation in the
// Method panel, scrolled into view.
export function showHowItReads(ws) {
  openHowItReadsNext();
  ws.projectBar?.open('method', 'howReads');
  document.getElementById('howReads')?.scrollIntoView({ block: 'start' });
}

function exampleHtml(ws, modelName) {
  const i = ws.current;
  const answer = ws.answer(i);
  const paragraphs = answer.text.split('\n\n').length;
  return `<div class="readStep"><h4>1. The answer you were on</h4>
      <p class="small">${esc(ws.studentName(i))}</p>
      <p class="quote readQuote">${shownHtml(ws.project, answer, partsDecorator(ws, answer, { sentences: false }))}</p>
      <p class="small">Split into ${plural(paragraphs, 'paragraph')}. ${esc(modelName)}, on this computer, turns each paragraph into a list of numbers (an embedding). The answer’s numbers are the average of its paragraphs’. No single number means anything on its own; together they act like a direction, pointing towards what the answer is about.</p></div>`;
}

function closenessHtml() {
  const how = `Similarity is measured as cosine similarity: how much two answers’ numbers point the same way, from 0 (nothing in common) to 1 (the same). ${VERY_SIMILAR.toFixed(2)} and above is “Very similar”, ${SIMILAR.toFixed(2)} to ${VERY_SIMILAR.toFixed(2)} “Similar”, below that “Loosely similar”. An answer’s similar answers are the five closest answers from other students. “Why these?” beside them shows each one’s similarity and the words it shares.`;
  return `<div class="readStep"><h4>2. Similarity</h4><p class="small">${how}</p></div>`;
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
    <div class="gridScroll"><table class="readMisses"><thead><tr><th scope="col">Sentence pair</th><th scope="col" class="num">Similarity</th><th scope="col">What it shows</th></tr></thead><tbody>${rows}</tbody></table></div></div>`;
}

export function howItReadsHtml(ws) {
  if (openNext) ws.howReadsOpen = true;
  openNext = false;
  const open = ws.howReadsOpen;
  const modelName = ws.project.computerTools?.model?.id ?? MEASURED_WITH;
  return `<details class="box howReads" id="howReads"${open ? ' open' : ''}>
    <summary data-focus="howReads"><h4>How similar answers are found</h4>
      <span class="small">Each answer becomes a list of numbers; answers whose numbers point the same way count as similar. What that catches and what it misses, measured.</span></summary>
    <div class="readSteps">${exampleHtml(ws, modelName)}${closenessHtml()}${neverHtml(ws)}${missesHtml(modelName)}</div>
  </details>`;
}

export function wireHowItReads(body, ws) {
  const section = $('#howReads', body);
  if (section) section.ontoggle = () => { ws.howReadsOpen = section.open; };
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
