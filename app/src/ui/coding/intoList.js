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

// Keeps what was pressed under the hand, though the screen above it or its list
// grows with the press. Called before the change; call what it returns after.
// within: a selector for the part around it that is to be seen as a whole.
export function keepUnderHand(find, within) {
  const was = find()?.getBoundingClientRect().top;
  const back = () => {
    const pressed = find();
    const list = pressed?.closest('.boundList');
    if (!list || was === undefined) return;
    list.scrollTop += pressed.getBoundingClientRect().top - was;
    const hidden = (pressed.closest(within) ?? pressed).getBoundingClientRect().bottom - list.getBoundingClientRect().bottom;
    if (hidden > 0) list.scrollTop += hidden;
  };
  return () => requestAnimationFrame(() => requestAnimationFrame(back));
}
