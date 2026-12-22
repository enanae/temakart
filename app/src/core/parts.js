// Plan 5, week 2 (large jobs start with a part people can finish): a long
// list of students, answers or codes in parts of ten, in the list's own
// order. The size is the app's, for pausing; no method's source names a
// part that is enough, so nothing here says that a part is.
export const PART_SIZE = 10;

// How far an item is, as the person left it.
export const ITEM = Object.freeze({ DONE: 'done', BEGUN: 'begun', LEFT: 'left' });

// [{ from, to }]: the first item of each part and the one after its last.
export function partsOf(length, size = PART_SIZE) {
  return Array.from({ length: Math.ceil(length / size) }, (_, k) => ({ from: k * size, to: Math.min(length, (k + 1) * size) }));
}

export const partWith = (index, size = PART_SIZE) => Math.max(0, Math.floor(index / size));

const doneIn = (states) => states.filter((state) => state === ITEM.DONE).length;

// The part to open when none was chosen: the first with anything left, so
// coming back continues where the work stopped.
export function firstPartLeft(states) {
  return partWith(states.findIndex((state) => state !== ITEM.DONE));
}

// The open part against the whole: { from, to, done, left, elsewhere }.
// left: not done in this part; elsewhere: not done in the others.
export function partProgress(states, at) {
  const { from, to } = partsOf(states.length)[at] ?? { from: 0, to: 0 };
  const done = doneIn(states.slice(from, to));
  const left = to - from - done;
  return { from, to, done, left, elsewhere: states.length - doneIn(states) - left };
}
