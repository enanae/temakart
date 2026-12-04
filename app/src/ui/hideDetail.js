// Epic B2: Hide this detail. Selecting words in an answer, in any reading
// step, shows a button under the selection. It adds the words to the list
// in De-identify and shows them as a placeholder in every answer at once,
// for details no rule can find ("the only Sámi student in my class").
import { projectTexts } from '../core/deidentify.js';

const LONGEST = 80;
let workspace = null;
let button = null;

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
  return { words, rect: range.getBoundingClientRect() };
}

function place() {
  const found = workspace && selectedWords();
  button.hidden = !found;
  if (!found) return;
  button.style.left = `${Math.max(8, found.rect.left + window.scrollX)}px`;
  button.style.top = `${found.rect.bottom + window.scrollY + 6}px`;
  button.dataset.words = found.words;
}

function hide() {
  const { project } = workspace;
  const row = project.hideDetail(button.dataset.words, projectTexts(project, workspace.corpus.units));
  button.hidden = true;
  document.getSelection()?.removeAllRanges();
  workspace.say(`Hidden: it shows as ${project.deid.labelsOf(row.key)[0]} in every answer. You can undo it in De-identify.`);
  workspace.changed();
}

// Called by each workspace as it opens; the latest one gets the button.
export function wireHideDetail(ws) {
  workspace = ws;
  if (button) return;
  button = document.createElement('button');
  button.className = 'btn small make hideDetail';
  button.type = 'button';
  button.hidden = true;
  button.textContent = 'Hide this detail';
  button.addEventListener('mousedown', (event) => event.preventDefault()); // keep the selection
  button.addEventListener('click', hide);
  document.body.append(button);
  let timer = null;
  document.addEventListener('selectionchange', () => { clearTimeout(timer); timer = setTimeout(place, 120); });
}
