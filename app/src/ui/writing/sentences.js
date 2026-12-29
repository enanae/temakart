// An answer drawn sentence by sentence, to press what is quoted (direct
// manipulation: Shneiderman 1983; 29 Dec 2026). Pressing a sentence takes it
// whole; selecting words with the mouse offers those words. The same drawing
// stands in the panel of coded answers and in a quote opened in the text.
import { $$, esc } from '../dom.js';
import { piecesHtml } from '../shownText.js';
import { piecesOfAnswer, quotePieces } from '../../core/quotes.js';
import { holds, sentencesIn, wholeWords } from '../../core/quotedParts.js';

// Each piece says where it stands in the answer (data-at), so selected words
// are found again without counting letters. A placeholder is one piece.
const pieceHtml = (piece) => `<span data-at="${piece.from}"${piece.label === undefined ? '' : ` data-end="${piece.to}"`}>${piecesHtml([piece])}</span>`;

// A sentence cut where a quoted stretch begins or ends: [{ from, to, held }].
function cutAt(sentence, held) {
  const edges = held.flatMap(({ from, to }) => [from, to]).filter((at) => at > sentence.from && at < sentence.to);
  const at = [sentence.from, ...new Set(edges.sort((a, b) => a - b)), sentence.to];
  return at.slice(1).map((to, i) => ({ from: at[i], to, held: holds(held, { from: at[i], to }) }));
}

function sentenceHtml(pieces, sentence, held, key) {
  const words = cutAt(sentence, held).map((part) => {
    const html = quotePieces(pieces, part).map(pieceHtml).join('');
    return part.held ? `<mark class="quoted">${html}</mark>` : html;
  }).join('');
  return `<span class="sentence" role="button" tabindex="-1" aria-pressed="${holds(held, sentence)}" data-from="${sentence.from}" data-to="${sentence.to}" data-focus="${key}-${sentence.from}">${words}</span>`;
}

// within: the coded part, or the whole answer. held: the quoted stretches.
export function sentencesHtml(ws, answer, { within, held = [], label, key }) {
  const pieces = piecesOfAnswer(ws.project.deid, answer.id, answer.personId, answer.text);
  const sentences = sentencesIn(answer.text, within);
  const gap = (i) => (i ? (answer.text.slice(sentences[i - 1].to, sentences[i].from).includes('\n') ? '<br>' : ' ') : '');
  return `<p class="sentences" role="group" aria-label="${esc(label)}" data-sentences="${esc(answer.id)}" data-own>${sentences.map((s, i) => gap(i) + sentenceHtml(pieces, s, held, key)).join('')}</p>`;
}

const offsetIn = (piece, node, offset, otherwise) => {
  if (!piece.contains(node)) return otherwise;
  if (piece.dataset.end) return otherwise;
  return Number(piece.dataset.at) + (node.nodeType === Node.TEXT_NODE ? offset : offset ? piece.textContent.length : 0);
};

// The words selected in one answer, as a place in it, or null.
function selectedPlace(box, text) {
  const selection = document.getSelection();
  if (!selection || selection.isCollapsed || !selection.rangeCount) return null;
  const range = selection.getRangeAt(0);
  if (!box.contains(range.startContainer) || !box.contains(range.endContainer)) return null;
  const pieces = $$('[data-at]', box).filter((piece) => range.intersectsNode(piece));
  if (!pieces.length) return null;
  const [first, last] = [pieces[0], pieces.at(-1)];
  const endOfLast = Number(last.dataset.end ?? Number(last.dataset.at) + last.textContent.length);
  return wholeWords(text, {
    from: offsetIn(first, range.startContainer, range.startOffset, Number(first.dataset.at)),
    to: offsetIn(last, range.endContainer, range.endOffset, endOfLast),
  });
}

// The button beside selected words. One for the page, for the box in use.
const wired = new WeakMap(); // box -> { text, words, wordsLabel }
let bar = null;

function wordsBar() {
  if (bar) return bar;
  bar = document.createElement('div');
  bar.className = 'selectionBar';
  bar.hidden = true;
  bar.innerHTML = '<button type="button" class="btn small make"></button>';
  bar.firstChild.onmousedown = (event) => event.preventDefault(); // keep the selection
  document.body.append(bar);
  document.addEventListener('selectionchange', offerWords);
  return bar;
}

const boxOfSelection = () => {
  const node = document.getSelection()?.anchorNode;
  return (node?.nodeType === Node.ELEMENT_NODE ? node : node?.parentElement)?.closest('[data-sentences]');
};

function offerWords() {
  const box = boxOfSelection();
  const use = box && wired.get(box);
  const place = use && selectedPlace(box, use.text);
  bar.hidden = !place;
  if (!place) return;
  bar.firstChild.textContent = use.wordsLabel;
  bar.firstChild.onclick = () => {
    bar.hidden = true;
    document.getSelection().removeAllRanges();
    use.words(place);
  };
  const rect = document.getSelection().getRangeAt(0).getBoundingClientRect();
  bar.style.left = `${Math.max(8, Math.min(rect.left, document.documentElement.clientWidth - bar.offsetWidth - 8)) + window.scrollX}px`;
  bar.style.top = `${Math.max(8, rect.top - bar.offsetHeight - 6) + window.scrollY}px`;
}

const isSelecting = () => document.getSelection()?.isCollapsed === false;

// One Tab stop for a list of answers; the arrow keys go from sentence to
// sentence, as in the app's other lists (arrowGroups.js).
function moveByKey(event, sentences) {
  const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
  const next = step && sentences[sentences.indexOf(event.target) + step];
  if (!next) return;
  event.preventDefault();
  for (const sentence of sentences) sentence.tabIndex = sentence === next ? 0 : -1;
  next.focus();
}

// textOf(answerId); press(answerId, { from, to }); words(answerId, place).
export function wireSentences(root, { textOf, press, words, wordsLabel }) {
  const sentences = $$('.sentence', root);
  if (!sentences.length) return;
  wordsBar();
  sentences[0].tabIndex = 0;
  for (const box of $$('[data-sentences]', root)) {
    const answerId = box.dataset.sentences;
    wired.set(box, { text: textOf(answerId), wordsLabel, words: (place) => words(answerId, place) });
    box.onclick = (event) => {
      const sentence = event.target.closest('.sentence');
      if (!sentence || isSelecting()) return;
      press(answerId, { from: Number(sentence.dataset.from), to: Number(sentence.dataset.to) });
    };
    box.onkeydown = (event) => {
      if (!event.target.matches('.sentence')) return;
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); event.target.click(); } else moveByKey(event, sentences);
    };
  }
}
