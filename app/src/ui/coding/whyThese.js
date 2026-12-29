// Design round 50 (8 Dec 2026), decided after a double diamond and a
// 19-user walk: "Why these?" explains the similar answers where they are,
// instead of opening the Method sheet over them (explorable explanations,
// Victor 2011). Pressed, it shows:
// - one ruler of closeness, with the similar answers as numbered dots on a
//   common scale (Cleveland and McGill 1984), the same numbers as the list;
// - the rare words each similar answer shares with this one, marked in
//   its text (core/sharedWords.js), or "No words in common" when the
//   closeness comes from the embedding model alone;
// - a press on a dot centres the ruler and the list on that answer, so its
//   own similar answers come in; Back returns;
// - the shared words as buttons: pressing one leaves it out of a copy of
//   this answer, which the embedding model reads again on this computer,
//   and the dots move (a perturbation explanation, Ribeiro et al. 2016).
// How closeness is measured and where it goes wrong stay in the Method
// sheet, one press away under Help.
import { keepPlaces } from '../keepDraft.js';
import { $, $$, esc } from '../dom.js';

const MOST_WORDS = 8;
const CLOSE = 7; // per cent of the ruler: about one dot's width on a laptop panel
const ROW_TOP = 44;
const ROW_STEP = 24;

// Resets the explanation when the person moves to another answer.
export function whyState(ws) {
  if (ws.why?.answer !== ws.current) ws.why = { open: ws.why?.open ?? false, answer: ws.current, centre: null, out: new Set(), scores: null };
  return ws.why;
}

// The answer the list is about: the one being coded, or the one centred on.
export const whyCentre = (ws) => whyState(ws).centre ?? ws.current;

// Closeness on one scale: from a round tenth under the lowest to 1.
function rulerHtml(ws, list) {
  const why = whyState(ws);
  const scores = list.map(([j, s]) => (why.centre === null && why.scores ? why.scores.get(j) ?? s : s));
  const low = Math.min(0.5, Math.floor((Math.min(...scores) - 0.05) * 10) / 10);
  const at = (s) => ((s - low) / (1 - low)) * 100;
  const x = (s) => `${at(s).toFixed(1)}%`;
  // Dots closer than a dot's width stack upwards, so no number hides another.
  const rows = [];
  const placed = [];
  [...scores.keys()].sort((p, q) => scores[p] - scores[q]).forEach((k) => {
    let row = 0;
    while (placed.some((o) => o.row === row && Math.abs(o.at - at(scores[k])) < CLOSE)) row++;
    placed.push({ row, at: at(scores[k]) });
    rows[k] = Math.min(row, 2);
  });
  const ticks = [];
  for (let t = Math.ceil(low * 10) / 10; t <= 1.0001; t += 0.1) ticks.push(`<span class="whyTick" style="left:${x(t)}">${t.toFixed(1)}</span>`);
  const dots = list.map(([j], k) => `<button class="whyDot" style="left:${x(scores[k])};top:${ROW_TOP - rows[k] * ROW_STEP}px" data-centre="${j}" data-focus="whyDot-${k}" aria-label="${k + 1}: ${scores[k].toFixed(2)}, ${esc(ws.studentName(j))}. Centre on this answer">${k + 1}</button>`).join('');
  return `<div class="whyRuler" role="group" aria-label="Similarity to ${esc(ws.studentName(whyCentre(ws)))}, from ${low.toFixed(1)} to 1">${ticks.join('')}<i class="whyAxis"></i>${dots}</div>`;
}

// The words this answer shares with its similar answers, rarest first.
function sharedWithAll(ws, list) {
  const words = [];
  for (const [j] of list) for (const w of ws.sharedWords.between(ws.current, j)) if (!words.includes(w)) words.push(w);
  return words.slice(0, MOST_WORDS);
}

export function whyHtml(ws, list) {
  const why = whyState(ws);
  const centre = whyCentre(ws);
  const head = why.centre === null
    ? `<p class="small whyLine">Similarity to this answer. Press a number to centre on that answer.</p>`
    : `<p class="small whyLine">Similarity to ${esc(ws.studentName(centre))}, and its own similar answers. <button class="btn small" id="whyBack" data-focus="whyBack">Back to ${esc(ws.studentName(ws.current))}</button></p>`;
  const words = why.centre === null ? sharedWithAll(ws, list) : [];
  const leave = words.length ? `<div class="whyLeave" role="group" aria-labelledby="whyLeaveHead"><span class="small" id="whyLeaveHead">Leave a word out of this answer:</span>
    ${words.map((w) => `<button class="btn small${why.out.has(w) ? ' on' : ''}" data-leave="${esc(w)}" data-focus="leave-${esc(w)}" aria-pressed="${why.out.has(w)}">${esc(w)}</button>`).join('')}</div>` : '';
  return `<div class="whyThese" id="whyThese-panel">${head}${rulerHtml(ws, list)}${leave}</div>`;
}

// The line under a similar answer: what it shares with the centre.
export function sharedLine(ws, j) {
  const words = ws.sharedWords.between(whyCentre(ws), j);
  return `<span class="whyShared">${words.length ? `Shared: ${words.map(esc).join(', ')}` : 'No words in common'}</span>`;
}

// Marks the shared words in each similar answer's text, in the page
// (text nodes only, so the answer's own marks stay as they are).
function markShared(body, ws) {
  for (const card of $$('[data-go]', body)) {
    const words = ws.sharedWords.between(whyCentre(ws), Number(card.dataset.go));
    if (!words.length) continue;
    const pattern = new RegExp(`(?<![\\p{L}])(${words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(?![\\p{L}])`, 'giu');
    const walker = document.createTreeWalker($('.t', card) ?? card, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const node of nodes) {
      if (!pattern.test(node.data)) continue;
      pattern.lastIndex = 0;
      const span = document.createElement('span');
      span.innerHTML = esc(node.data).replace(pattern, '<mark class="sharedWord">$1</mark>');
      node.replaceWith(...span.childNodes);
    }
  }
}

// The answer without the left-out words, read again paragraph by
// paragraph and averaged, as the answer itself was.
async function readWithout(ws, text, out) {
  const gone = new RegExp(`(?<![\\p{L}])(${[...out].join('|')})(?![\\p{L}])`, 'giu');
  const paragraphs = text.split('\n\n').map((p) => p.replace(gone, '').replace(/\s{2,}/g, ' ').trim()).filter(Boolean);
  if (!paragraphs.length) return null;
  const vectors = [];
  for (const p of paragraphs) vectors.push(await ws.readOne(p, () => ws.say('Starting the embedding model to compare the answer again.')));
  const sum = new Float32Array(vectors[0].length);
  for (const v of vectors) v.forEach((x, d) => { sum[d] += x; });
  const length = Math.hypot(...sum) || 1;
  return sum.map((x) => x / length);
}

const dot = (a, b) => a.reduce((s, x, d) => s + x * b[d], 0);

// Draws the screen again and keeps the pressed control where it was on
// screen (press in place): on a phone the panel sits under the answer, and
// drawing again would otherwise leave the person far from what they pressed.
export function renderInPlace(ws, pressed) {
  const before = pressed?.getBoundingClientRect().top;
  const focus = pressed?.dataset.focus;
  keepPlaces(() => ws.render());
  const now = focus && document.querySelector(`#tabBody [data-focus="${CSS.escape(focus)}"]`);
  if (before !== undefined && now) window.scrollBy(0, now.getBoundingClientRect().top - before);
  const panel = document.getElementById('whyThese-panel');
  const top = panel?.getBoundingClientRect().top;
  if (top !== undefined && (top < 0 || top > innerHeight - 80)) panel.scrollIntoView({ block: 'nearest' });
}

export function wireWhy(body, ws, list) {
  markShared(body, ws);
  const why = whyState(ws);
  for (const button of $$('[data-centre]', body)) {
    button.onclick = () => {
      const j = Number(button.dataset.centre);
      why.centre = j === ws.current ? null : j;
      ws.focusNext(why.centre === null ? 'whyThese' : 'whyBack');
      renderInPlace(ws, button);
      ws.say(why.centre === null ? 'Back to this answer.' : `Centred on ${ws.studentName(j)}: its similar answers are shown.`);
    };
  }
  $('#whyBack', body)?.addEventListener('click', (event) => {
    why.centre = null;
    ws.focusNext('whyThese');
    renderInPlace(ws, event.currentTarget);
  });
  for (const button of $$('[data-leave]', body)) {
    button.onclick = async () => {
      const word = button.dataset.leave;
      if (why.out.has(word)) why.out.delete(word); else why.out.add(word);
      const answer = ws.current;
      if (!why.out.size) why.scores = null;
      else {
        if (!ws.readOne) return;
        const vector = await readWithout(ws, ws.answer(answer).text, why.out);
        if (ws.why !== why || why.answer !== answer) return; // moved on meanwhile
        why.scores = vector ? new Map(list.map(([j]) => [j, dot(vector, ws.vectorOf(j))])) : null;
      }
      ws.focusNext(`leave-${word}`);
      renderInPlace(ws, button);
      const first = list[0];
      const now = why.scores?.get(first[0]) ?? first[1];
      ws.say(why.out.size ? `Without “${[...why.out].join('”, “')}”: answer 1 is ${now.toFixed(2)}, was ${first[1].toFixed(2)}.` : 'All words back.');
    };
  }
}
