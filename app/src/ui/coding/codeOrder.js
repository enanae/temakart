// How a long list of codes is sorted, and which codes were opened (backlog
// 17.2 and 17.3, 28 Dec 2026). Sorted by number of students, two codes that
// say the same stood far apart, and three simulated users found the second
// one only if they remembered it: 5 of 15 pairs. Sorted by similarity they
// stand side by side (near is similar: Lakoff and Johnson; Bertin's
// reorderable matrix). No pair is pointed out as the same: a list that did
// so made unsure readers merge sound codes. The order is asked for and does
// not change by itself (Charmaz 2014: the analyst chooses what to compare).
import { $$, esc } from '../dom.js';
import { bySimilarity } from '../../core/similarCodes.js';
import { usesVariables } from '../../core/variables.js';
import { countUnit } from './codeCount.js';
import { plural } from '../plural.js';
import { bringIntoList } from './intoList.js';
import { WAITS } from '../computerWait.js';

export const SORT = Object.freeze({ COUNT: 'count', SIMILAR: 'similar' });
const LONG_LIST = 10; // a shorter list is read whole

const codedIndexes = (ws, code) => ws.indexesWith(code);
const ready = (ws) => Boolean(ws.readOne) && ws.project.codeNames().every((code) => codedIndexes(ws, code).every((i) => ws.vectorOf(i) !== undefined));

// Values of a variable have an order of their own.
const canSort = (ws, count) => count >= LONG_LIST && !usesVariables(ws.project.method) && !ws.sampleBlind && !ws.meaningStatus?.error;

const progress = (share) => `Comparing codes… ${Math.floor(share * 100)}%`;

export function sortHtml(ws, count) {
  if (!canSort(ws, count)) return '';
  const similar = Boolean(ws.similarCodes);
  const waits = !ready(ws);
  const button = (value, on, label, attrs = '') => `<button type="button" class="${on ? 'on' : ''}" data-sort-codes="${value}" data-focus="sortCodes-${value}" aria-pressed="${on}"${attrs}>${label}</button>`;
  return `<div class="sortCodes"><span class="small" id="sortCodesLabel">Sort by</span>
    <div class="seg" role="group" data-arrows aria-labelledby="sortCodesLabel">${button(SORT.COUNT, !similar, `Most ${countUnit(ws)}s`)}${button(SORT.SIMILAR, similar, esc(ws.project.words('Similar codes')), waits ? ` disabled title="${WAITS}"` : '')}</div></div>`;
}

export function wireSort(body, ws) {
  for (const button of $$('[data-sort-codes]', body)) button.onclick = () => sortCodes(ws, button);
}

async function sortCodes(ws, button) {
  if (button.dataset.sortCodes === SORT.COUNT) { ws.similarCodes = null; showSorted(ws, SORT.COUNT); return; }
  if (ws.sortingCodes) return;
  ws.sortingCodes = true;
  try {
    ws.similarCodes = await similarOrder(ws, (share) => { if (button.isConnected) button.textContent = progress(share); });
  } catch {
    ws.say(ws.project.words('Could not compare the codes. Press Similar codes to try again.'));
  } finally {
    ws.sortingCodes = false;
  }
  if (button.isConnected) showSorted(ws, SORT.SIMILAR); // unless the person went on meanwhile
}

function showSorted(ws, sort) {
  ws.codeOrder = null; // the order kept while codes are gone through
  ws.focusNext(`sortCodes-${sort}`);
  ws.render();
  // The code read last stays in view, now with its neighbours beside it.
  if (ws.codeRead) bringIntoList(() => $$('.loose [data-drag]', ws.container).find((chip) => chip.dataset.drag === ws.codeRead));
}

// Every code's name is embedded once, for as long as the file is open.
async function similarOrder(ws, onProgress) {
  const known = (ws.codeNameEmbeddings ??= new Map());
  const names = ws.project.codeNames();
  for (const [done, name] of names.entries()) {
    if (known.has(name)) continue;
    onProgress(done / names.length);
    known.set(name, await ws.readOne(name));
  }
  return bySimilarity(names.map((name) => ({ name, words: known.get(name), answers: codedIndexes(ws, name).map((i) => ws.vectorOf(i)) })));
}

// items: the codes, most used first; nameOf: an item's code. Codes made since
// the order was asked for come last, so that nothing moves by itself.
export function inChosenOrder(ws, items, nameOf = (code) => code) {
  if (!ws.similarCodes) return items;
  const place = new Map(ws.similarCodes.map((name, k) => [name, k]));
  const at = (item) => place.get(nameOf(item)) ?? place.size;
  return [...items].sort((a, b) => at(a) - at(b));
}

// ---- opened ----
// Opened is not the same as judged, so it gets the mark an opened message has
// (regular weight), not a tick.
export const openedClass = (ws, code) => (ws.project.isCodeOpened(code) ? ' opened' : '');
export const openedForReaders = (ws, code) => (ws.project.isCodeOpened(code) ? '<span class="srOnly">, opened</span>' : '');
// What is left has its unit, since the list gets shorter as codes are merged
// and grouped ("9 of 107 opened" was read as progress that ran backwards).
export function openedWords(ws, codes) {
  const left = codes.filter((code) => !ws.project.isCodeOpened(code)).length;
  return `${plural(codes.length, ...ws.project.codeNoun)}, ${left === codes.length ? 'none opened' : left ? `${left} not opened` : 'all opened'}`;
}
