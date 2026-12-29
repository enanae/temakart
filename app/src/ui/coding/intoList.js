// Scrolls the list that holds a row, not the page, so that the row is in
// view; once the lists have their height (bench.js, on the next frame).
// find: the row, looked up when it can be measured. below: how far under the
// top of the list it starts, in px; without it, a row
// at the edge, where a heading that stays can cover it, goes to the middle.
export function bringIntoList(find, { below = null } = {}) {
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const row = find();
    const list = row?.closest('.boundList');
    if (!list) return;
    const [r, l] = [row.getBoundingClientRect(), list.getBoundingClientRect()];
    if (below !== null) list.scrollTop += r.top - l.top - below;
    else if (r.top < l.top + r.height || r.bottom > l.bottom - r.height) list.scrollTop += r.top - l.top - (l.height - r.height) / 2;
  }));
}
