// Design round 67 (Lane D, dragging): one way to move a card on every board
// of cards in columns (Reviewing themes, the accounts board, memo piles).
// A card is picked up by dragging it, by pressing it, or with Space; the
// columns it can go to are outlined; it is put down by dropping it,
// pressing a column, or Enter after ← and → have named a column. Esc, or a
// press anywhere else, puts it back. WCAG 2.2, 2.5.7: dragging always has a
// way with single presses.
//
// Plan 2, D4: the gap between two places belongs to the nearer one, so a
// card let go a few pixels off its place still lands there (Fitts 1954:
// the target the hand aims at is as wide as the area that takes it). Before
// this, a drop in the 8-12 px gaps between tiles put the card back without
// a word on every board.
import { $$ } from './dom.js';

const CONTROLS = 'button, a, input, select, textarea, summary, label';
export const GAP_REACH = 16; // px around a place that still counts as the place: more than the widest gap (12 px), less than a tile's padding
const PICKED_UP = 'Picked up. Press where it should go, or its number, or the arrow keys then Enter. Esc puts it back.';
let current = null; // the board that has a card picked up

// A column's name as read out: its heading without the key hint in it.
export function headName(col) {
  const head = col.querySelector('h3')?.cloneNode(true);
  if (!head) return '';
  for (const key of head.querySelectorAll('kbd')) key.remove(); // also a key hint inside the heading's button ("1Working together" before)
  return head.textContent.trim();
}

// Moved with a key, the eye did not follow: the card travels from where it
// was (ui/motion.js). Dropped or pressed where it lands, it is only marked.
export const travelFrom = (how, card) => (how === 'key' ? card : null);

// The place nearest to the point, if the point is on it or within `reach`.
export function nearestPlace(places, x, y, reach = GAP_REACH) {
  let best = null;
  let bestDistance = reach;
  for (const place of places) {
    const r = place.getBoundingClientRect();
    const distance = Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom));
    if (distance <= bestDistance) { best = place; bestDistance = distance; }
  }
  return best;
}

// Drags over the gaps between places go to the nearer place. Only the
// holder's own empty area is a gap: a form or text beside the places (the
// "New category" field) never sends a card anywhere. options: places()
// (the places open now), over(place) and drop(place, event).
export function catchGaps(holders, { places, over, drop }) {
  const near = (event) => (holders.includes(event.target) ? nearestPlace(places(), event.clientX, event.clientY) : null);
  for (const holder of holders) {
    holder.addEventListener('dragover', (event) => {
      const place = near(event);
      if (!place) return;
      event.preventDefault();
      over(place);
    });
    holder.addEventListener('drop', (event) => {
      const place = near(event);
      if (!place) return;
      event.preventDefault();
      drop(place, event);
    });
  }
}

// The boxes that hold the places side by side (the tile grid, the row of piles).
export const holdersOf = (places) => [...new Set(places.map((place) => place.parentElement).filter(Boolean))];

// One listener for the page: a press outside the lifted card and its
// columns puts the card back.
let listening = false;
function listen() {
  if (listening || typeof document === 'undefined') return;
  listening = true;
  document.addEventListener('pointerdown', (event) => {
    if (current && !current.holds(event)) current.putBack();
  }, true);
}

// options: cards (selector of movable cards), cols (selector of columns),
// colId(col), fromId(card), nameOf(col), put(card, colId, how) where how is
// 'hand' (dropped or pressed where it lands: only marked there) or 'key'
// (the eye did not follow: it travels, see travelFrom), say(text). nameButton:
// the button that fills a column and opens it; while a card is held, a press
// on it puts the card there instead.
export function wireBoard(body, options) {
  listen();
  const { cards, cols, colId, fromId, nameOf = headName, nameButton = null, put, say } = options;
  let lifted = null;
  let aim = -1;
  const all = $$(cols, body);
  const holders = holdersOf(all); // while a card is held, the places stay in sight (styles.css .holding)
  const canTake = (col) => Boolean(lifted) && colId(col) !== fromId(lifted);
  const targets = () => $$(cols, body).filter(canTake);
  const clearAim = () => { for (const col of $$(cols, body)) col.classList.remove('dropHere'); };
  const aimHere = (col) => { if (!col.classList.contains('dropHere')) { clearAim(); col.classList.add('dropHere'); } };
  const pressedPlace = (event) => event.target.closest?.(cols) ?? (holders.includes(event.target) ? nearestPlace(targets(), event.clientX, event.clientY) : null);
  const board = {
    holds: (event) => Boolean(lifted && (lifted.contains(event.target) || targets().includes(pressedPlace(event)))),
    putBack() {
      if (!lifted) return;
      lifted.classList.remove('lifted');
      for (const holder of holders) holder.classList.remove('holding');
      for (const col of $$(cols, body)) col.classList.remove('canTake', 'dropHere');
      lifted = null;
      aim = -1;
      if (current === board) current = null;
    },
  };
  const lift = (card) => {
    current?.putBack();
    lifted = card;
    current = board;
    card.classList.add('lifted');
    for (const holder of holders) holder.classList.add('holding');
    for (const col of targets()) col.classList.add('canTake');
  };
  const place = (col, how) => {
    const card = lifted;
    board.putBack();
    put(card, colId(col), how);
  };
  const showAim = (all) => {
    clearAim();
    all[aim].classList.add('dropHere');
    say(`${nameOf(all[aim])}: Enter puts it here.`);
  };
  const aimAt = (step) => {
    const all = targets();
    if (!all.length) return;
    aim = aim < 0 ? (step > 0 ? 0 : all.length - 1) : (aim + step + all.length) % all.length;
    showAim(all);
  };
  // Plan 2, D4 leftover (fresh eyes): ↓ and ↑ go to the row below or above
  // in a grid of tiles, to the place nearest straight down or up.
  const aimRow = (down) => {
    const all = targets();
    if (!all.length) return;
    if (aim < 0) { aim = down ? 0 : all.length - 1; showAim(all); return; }
    const from = all[aim].getBoundingClientRect();
    const centre = from.left + from.width / 2;
    let best = -1;
    let bestScore = Infinity;
    all.forEach((col, k) => {
      const r = col.getBoundingClientRect();
      const rowStep = down ? r.top - from.bottom : from.top - r.bottom;
      if (rowStep < -1) return; // not below (or above)
      const score = rowStep * 1000 + Math.abs(r.left + r.width / 2 - centre);
      if (score < bestScore) { best = k; bestScore = score; }
    });
    if (best < 0) return; // already on the last (or first) row
    aim = best;
    showAim(all);
  };

  for (const card of $$(cards, body)) {
    card.addEventListener('click', (event) => {
      if (event.target.closest(CONTROLS)) return;
      if (lifted === card) { board.putBack(); return; }
      const col = lifted && card.closest(cols);
      if (col && canTake(col)) { place(col, 'hand'); return; } // a press on a card in another column puts it there
      lift(card);
      say(PICKED_UP);
    });
    card.addEventListener('keydown', (event) => {
      if (event.target !== card || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === ' ') {
        event.preventDefault();
        if (lifted === card) { board.putBack(); say('Put back.'); return; }
        lift(card);
        say(PICKED_UP);
        return;
      }
      if (lifted !== card) return;
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') { event.preventDefault(); aimAt(event.key === 'ArrowRight' ? 1 : -1); return; }
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); event.stopPropagation(); aimRow(event.key === 'ArrowDown'); return; }
      if (event.key === 'Enter' && aim >= 0) { event.preventDefault(); place(targets()[aim], 'key'); return; }
      if (event.key === 'Escape') { event.preventDefault(); board.putBack(); say('Put back.'); }
    });
    card.addEventListener('dragstart', (event) => {
      event.dataTransfer?.setData('text/plain', fromId(card));
      if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
      lift(card);
    });
    card.addEventListener('dragend', () => board.putBack());
  }
  for (const col of all) {
    if (nameButton) col.addEventListener('click', (event) => {
      if (!canTake(col) || !event.target.closest(nameButton)) return;
      event.preventDefault();
      event.stopPropagation(); // before the button opens the column
      place(col, 'hand');
    }, true);
    col.addEventListener('click', (event) => {
      if (!canTake(col) || event.target.closest(CONTROLS) || event.target.closest(cards)) return;
      place(col, 'hand');
    });
    col.addEventListener('dragover', (event) => {
      if (!canTake(col)) return;
      event.preventDefault();
      aimHere(col);
    });
    col.addEventListener('dragleave', (event) => { if (!col.contains(event.relatedTarget)) col.classList.remove('dropHere'); });
    col.addEventListener('drop', (event) => {
      event.preventDefault();
      if (canTake(col)) place(col, 'hand');
    });
  }
  catchGaps(holders, { places: targets, over: aimHere, drop: (col) => place(col, 'hand') });
  // A press in the gap beside a column, with a card picked up, puts it there too.
  for (const holder of holders) {
    holder.addEventListener('click', (event) => {
      if (!lifted || event.target !== holder) return;
      const col = nearestPlace(targets(), event.clientX, event.clientY);
      if (col) place(col, 'hand');
    });
  }
}
