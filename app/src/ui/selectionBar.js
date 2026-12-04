// The app's own small bar for words selected in an answer, in any reading
// step: Concordance, every use of the word in context (epic C1), and Hide
// this detail (epic B2). On a
// phone or tablet, tapping a word selects it and opens the same bar, since
// the system's own selection menu would cover it. U on an answer opens
// the concordance and asks for the word.
import { projectTexts } from '../core/deidentify.js';
import { openUses } from './concordancePanel.js';

const LONGEST = 80;
let workspace = null;
let bar = null;

// The words selected inside one answer's text, or null.
function selectedWords() {
  const selection = document.getSelection();
  if (!selection || selection.isCollapsed || !selection.rangeCount) return null;
  const range = selection.getRangeAt(0);
  const box = (node) => (node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement)?.closest('.deidText');
  const text = box(range.startContainer);
  if (!text || text !== box(range.endContainer)) return null;
  if (range.cloneContents().querySelector('.placeholder')) return null;
  const words = selection.toString().trim();
  if (!words || words.length > LONGEST || words.includes('\n')) return null;
  return { words, rect: range.getBoundingClientRect(), answer: text.closest('[tabindex], button') };
}

function place() {
  const found = workspace && selectedWords();
  bar.hidden = !found;
  if (!found) return;
  bar.style.left = `${Math.max(8, Math.min(found.rect.left + window.scrollX, window.scrollX + document.documentElement.clientWidth - bar.offsetWidth - 8))}px`;
  bar.style.top = `${found.rect.bottom + window.scrollY + 6}px`;
  bar.dataset.words = found.words;
  bar.returnTo = found.answer;
}

function hideDetail() {
  const { project } = workspace;
  const row = project.hideDetail(bar.dataset.words, projectTexts(project, workspace.corpus.units));
  bar.hidden = true;
  document.getSelection()?.removeAllRanges();
  workspace.say(`Hidden: it shows as ${project.deid.labelsOf(row.key)[0]} in every answer. You can undo it in De-identify.`);
  workspace.changed();
}

function showUses() {
  bar.hidden = true;
  const words = bar.dataset.words;
  document.getSelection()?.removeAllRanges();
  openUses(workspace, words, bar.returnTo ?? document.querySelector('.quote'));
}

// A tap on a touch screen selects the word under the finger.
function selectWordAt(event) {
  if (event.pointerType !== 'touch' || !event.target.closest?.('.deidText')) return;
  const caret = document.caretRangeFromPoint?.(event.clientX, event.clientY);
  const node = caret?.startContainer;
  if (!node || node.nodeType !== Node.TEXT_NODE) return;
  const text = node.textContent;
  let start = caret.startOffset;
  let end = start;
  while (start > 0 && /[\p{L}\p{N}-]/u.test(text[start - 1])) start -= 1;
  while (end < text.length && /[\p{L}\p{N}-]/u.test(text[end])) end += 1;
  if (start === end) return;
  const range = document.createRange();
  range.setStart(node, start);
  range.setEnd(node, end);
  const selection = document.getSelection();
  selection.removeAllRanges();
  selection.addRange(range);
}

function onKey(event) {
  if (event.key.toLowerCase() !== 'u' || event.metaKey || event.ctrlKey || event.altKey) return;
  if (event.target.closest('input, select, textarea, .kwicPanel')) return;
  const answer = document.querySelector('.quote');
  if (!workspace || !answer) return;
  event.preventDefault();
  openUses(workspace, '', answer);
}

function button(label, className, onClick) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = `btn small ${className}`;
  b.textContent = label;
  b.addEventListener('mousedown', (event) => event.preventDefault()); // keep the selection
  b.addEventListener('click', onClick);
  return b;
}

// Called by each workspace as it opens; the latest one gets the bar.
export function wireSelectionBar(ws) {
  workspace = ws;
  if (bar) return;
  bar = document.createElement('div');
  bar.className = 'selectionBar';
  bar.hidden = true;
  const concordance = button('Concordance', 'show', showUses);
  concordance.title = 'Every use of this word, with the words around it';
  bar.append(concordance, button('Hide this detail', 'make', hideDetail));
  document.body.append(bar);
  let timer = null;
  document.addEventListener('selectionchange', () => { clearTimeout(timer); timer = setTimeout(place, 120); });
  document.addEventListener('pointerup', selectWordAt);
  document.addEventListener('keydown', onKey);
}
