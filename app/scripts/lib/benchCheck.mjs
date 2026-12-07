// Design round 32 (Ane, 7 Dec 2026): "so many buttons and weird alignments
// and wraps, and controls falling outside my browser window". Runs in the
// page and names what is wrong with the screen's layout:
//   wrapped  a row of buttons that broke onto a second line
//   spilled  a control that sticks out of the box it sits in (a long code
//            name running into the next panel) or out of the window
//   cutOff   on a workbench that fits the window, a pane or toolbar that
//            ends below the window, or a page that still scrolls
// Rows held to one line: the toolbar over the answers, the moves, the
// step's own buttons and the two views beside the answer.
export function layoutProblems() {
  const ROWS = '.readBar, .moveBar, .stepMoves, .sideTabs';
  const CONTROLS = 'button, select, input:not([type=hidden]), textarea, .chip, .mineChip';
  const shown = (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden'
    && !el.closest('[hidden], .srOnly, details:not([open]) > :not(summary), .route');
  const name = (el) => `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''}${el.classList.length ? `.${[...el.classList].join('.')}` : ''}`;
  const label = (el) => (el.getAttribute('aria-label') || el.textContent || el.placeholder || '').trim().replace(/\s+/g, ' ').slice(0, 40);
  const work = document.querySelector('#tabBody') ?? document.body;

  const wrapped = [];
  for (const row of work.querySelectorAll(ROWS)) {
    if (!shown(row) || getComputedStyle(row).position === 'fixed') continue; // a phone's bottom bar has its own rules
    const kids = [...row.children].filter((k) => shown(k) && getComputedStyle(k).position !== 'fixed'); // a part pinned to the phone's bottom bar is not on the row
    const tops = kids.map((k) => k.getBoundingClientRect()).map((r) => r.top + r.height / 2);
    if (kids.length > 1 && Math.max(...tops) - Math.min(...tops) > 12) wrapped.push(name(row));
  }

  const spilled = [];
  for (const el of work.querySelectorAll(CONTROLS)) {
    if (!shown(el)) continue;
    const box = el.getBoundingClientRect();
    if (!box.width) continue;
    const slides = (node) => { for (let up = node.parentElement; up && up !== document.body; up = up.parentElement) if (['auto', 'scroll'].includes(getComputedStyle(up).overflowX)) return true; return false; };
    if (box.right > innerWidth + 1 && !slides(el)) { spilled.push(`${label(el)} (out of the window)`); continue; }
    if (el.tagName === 'BUTTON' && box.width >= 40 && el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflowX === 'visible') { spilled.push(`${label(el)} (its words run out of the button)`); continue; }
    // The nearest box around it: one with an edge, a fill or its own scrolling.
    let frame = el.parentElement;
    while (frame && frame !== work) {
      const s = getComputedStyle(frame);
      if (parseFloat(s.borderRightWidth) > 0 || s.overflowX !== 'visible' || (s.backgroundColor !== 'rgba(0, 0, 0, 0)' && s.backgroundColor !== 'transparent')) break;
      frame = frame.parentElement;
    }
    if (frame && frame !== work && getComputedStyle(frame).overflowX === 'visible' && box.right > frame.getBoundingClientRect().right + 1) spilled.push(`${label(el)} (out of ${name(frame)})`);
  }

  const cutOff = [];
  if (document.querySelector('.work.fit')) {
    if (document.documentElement.scrollHeight > innerHeight + 1) cutOff.push(`the page scrolls ${document.documentElement.scrollHeight - innerHeight} px`);
    for (const part of work.querySelectorAll('.bench > .pane, .readBar')) {
      if (shown(part) && part.getBoundingClientRect().bottom > innerHeight + 1) cutOff.push(`${name(part)} ends below the window`);
    }
  }
  return { wrapped, spilled: [...new Set(spilled)].slice(0, 5), cutOff };
}
