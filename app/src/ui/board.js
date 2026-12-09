// Design round 67 (Lane D, dragging): one way to move a card on every board
// of cards in columns (Reviewing themes, the accounts board, memo piles).
// A card is picked up by dragging it, by pressing it, or with Space; the
// columns it can go to are outlined; it is put down by dropping it,
// pressing a column, or Enter after ← and → have named a column. Esc, or a
// press anywhere else, puts it back. WCAG 2.2, 2.5.7: dragging always has a
// way with single presses.
import { $$ } from './dom.js';

const CONTROLS = 'button, a, input, select, textarea, summary, label';
let current = null; // the board that has a card picked up

// A column's name as read out: its heading without the key hint in it.
export const headName = (col) => [...(col.querySelector('h3')?.childNodes ?? [])].filter((n) => n.nodeName !== 'KBD').map((n) => n.textContent).join('').trim();

// One listener for the page: a press outside the lifted card and its
// columns puts the card back.
let listening = false;
function listen() {
  if (listening || typeof document === 'undefined') return;
  listening = true;
  document.addEventListener('pointerdown', (event) => {
    if (current && !current.holds(event.target)) current.putBack();
  }, true);
}

// options: cards (selector of movable cards), cols (selector of columns),
// colId(col), fromId(card), nameOf(col), put(card, colId, how) where how is
// 'hand' (dropped or pressed where it lands: only marked there) or 'key'
// (the eye did not follow: it travels), say(text).
export function wireBoard(body, options) {
  listen();
  const { cards, cols, colId, fromId, nameOf = headName, put, say } = options;
  let lifted = null;
  let aim = -1;
  const targets = () => $$(cols, body).filter((col) => colId(col) !== fromId(lifted));
  const clearAim = () => { for (const col of $$(cols, body)) col.classList.remove('dropHere'); };
  const board = {
    holds: (node) => Boolean(lifted && (lifted.contains(node) || targets().some((col) => col.contains(node)))),
    putBack() {
      if (!lifted) return;
      lifted.classList.remove('lifted');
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
    for (const col of targets()) col.classList.add('canTake');
  };
  const place = (col, how) => {
    const card = lifted;
    board.putBack();
    put(card, colId(col), how);
  };
  const aimAt = (step) => {
    const all = targets();
    if (!all.length) return;
    aim = aim < 0 ? (step > 0 ? 0 : all.length - 1) : (aim + step + all.length) % all.length;
    clearAim();
    all[aim].classList.add('dropHere');
    say(`${nameOf(all[aim])}: Enter puts it here.`);
  };

  for (const card of $$(cards, body)) {
    card.addEventListener('click', (event) => {
      if (event.target.closest(CONTROLS)) return;
      if (lifted === card) { board.putBack(); return; }
      const col = lifted && card.closest(cols);
      if (col && targets().includes(col)) { place(col, 'hand'); return; } // a press on a card in another column puts it there
      lift(card);
      say('Picked up. Press the column to put it in, or use ← and → then Enter. Esc puts it back.');
    });
    card.addEventListener('keydown', (event) => {
      if (event.target !== card || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === ' ') {
        event.preventDefault();
        if (lifted === card) { board.putBack(); say('Put back.'); return; }
        lift(card);
        say('Picked up. Press the column to put it in, or use ← and → then Enter. Esc puts it back.');
        return;
      }
      if (lifted !== card) return;
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') { event.preventDefault(); aimAt(event.key === 'ArrowRight' ? 1 : -1); return; }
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
  for (const col of $$(cols, body)) {
    const open = () => lifted && colId(col) !== fromId(lifted);
    col.addEventListener('click', (event) => {
      if (!open() || event.target.closest(CONTROLS) || event.target.closest(cards)) return;
      place(col, 'hand');
    });
    col.addEventListener('dragover', (event) => {
      if (!open()) return;
      event.preventDefault();
      if (!col.classList.contains('dropHere')) { clearAim(); col.classList.add('dropHere'); }
    });
    col.addEventListener('dragleave', (event) => { if (!col.contains(event.relatedTarget)) col.classList.remove('dropHere'); });
    col.addEventListener('drop', (event) => {
      event.preventDefault();
      if (open()) place(col, 'hand');
    });
  }
}
