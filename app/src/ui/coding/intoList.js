// Scrolls the list that holds a row, not the page, so that the row is in
// view; once the lists have their height (bench.js, on the next frame).
// find: the row, looked up when it can be measured.
export function bringIntoList(find) {
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const row = find();
    const list = row?.closest('.boundList');
    if (!list) return;
    const [r, l] = [row.getBoundingClientRect(), list.getBoundingClientRect()];
    if (r.top < l.top || r.bottom > l.bottom - r.height) list.scrollTop += r.top - l.top - (l.height - r.height) / 2;
  }));
}
