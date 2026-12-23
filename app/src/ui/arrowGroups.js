// Accessibility audit (6 Dec): a list of codes was one Tab stop per code,
// so 91 codes meant 91 presses of Tab to get past them, and a screen
// reader read them as loose buttons. A group marked data-arrows is one Tab
// stop: Tab enters on the chosen code (or the first), the arrow keys,
// Home and End move inside it, and Tab leaves (the WAI-ARIA "roving
// tabindex" pattern). The group itself carries role="group" and a label;
// a list (ul, ol) keeps its list role and carries only the label, so its
// items stay list items to a screen reader (laptop review after round 16).
// A table of results marks its cell buttons data-arrow-cell and gives the
// group data-columns, so up and down move by a row (screen limits, 6 Dec:
// Counts per code per group was 18 Tab stops for 3 codes).
// data-arrows="table": the buttons stand in the cells of a table with gaps
// (the framework matrix), so up and down go to the next button in the same
// column.
const ITEMS = ':scope > button, :scope > details > button, :scope > [data-arrow-item] > button, :scope > [data-arrow-item] > .nav > button, :scope [data-arrow-cell]';

function itemsOf(group) {
  return [...group.querySelectorAll(ITEMS)].filter((item) => !item.disabled && item.offsetParent !== null);
}

export function settleTabStops(group) {
  const items = itemsOf(group);
  if (!items.length) return;
  const stop = items.find((item) => item === document.activeElement)
    ?? items.find((item) => item.getAttribute('aria-pressed') === 'true' || item.getAttribute('aria-expanded') === 'true' || item.hasAttribute('aria-current'))
    ?? items[0];
  for (const item of items) item.tabIndex = item === stop ? 0 : -1;
}

const columnOf = (item) => item.closest('td')?.cellIndex;
function inColumn(items, at, step) {
  for (let i = at + step; i >= 0 && i < items.length; i += step) if (columnOf(items[i]) === columnOf(items[at])) return items[i];
  return items[at];
}

function onKey(event) {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const group = event.target.closest?.('[data-arrows]');
  if (!group || event.target.tagName !== 'BUTTON') return;
  const items = itemsOf(group);
  const at = items.indexOf(event.target);
  if (at < 0) return;
  let next = null;
  const row = Number(group.dataset.columns) || 1;
  const by = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: row, ArrowUp: -row }[event.key];
  const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
  if (group.dataset.arrows === 'table' && step) next = inColumn(items, at, step);
  else if (by !== undefined) next = items[Math.max(0, Math.min(items.length - 1, at + by))];
  else if (event.key === 'Home') next = items[0];
  else if (event.key === 'End') next = items[items.length - 1];
  if (!next) return;
  event.preventDefault();
  for (const item of items) item.tabIndex = item === next ? 0 : -1;
  next.focus();
}

// Once, at start: every group, now and after each render, gets its one
// Tab stop.
export function startArrowGroups(root = document.body) {
  const settleAll = () => { for (const group of root.querySelectorAll('[data-arrows]')) settleTabStops(group); };
  let queued = false;
  new MutationObserver(() => {
    if (queued) return;
    queued = true;
    // In a task of its own: asking which buttons are in view makes the browser
    // lay out the new screen, which on a slow laptop doubled the wait of the
    // press that drew it (version 1.3).
    setTimeout(() => { queued = false; settleAll(); });
  }).observe(root, { childList: true, subtree: true });
  document.addEventListener('keydown', onKey);
  document.addEventListener('focusin', (event) => {
    const group = event.target.closest?.('[data-arrows]');
    if (group) settleTabStops(group);
  });
  settleAll();
}
