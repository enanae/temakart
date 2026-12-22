// Design round 34 (round 12, cause 3): the computer's work is visible
// while you wait. One estimate of how far finding the similar answers has
// got, and how long is left, shared by the meter in the top bar and the
// line in every place that waits for it (ui/meaningStatus.js).

// Loading the model counts as the first fifth of the work (design round 25).
export const MODEL_SHARE = 0.2;
// The speed is known once the embedding part has run this long and moved.
const MIN_MS = 4000;

const clamp = (share) => Math.min(1, Math.max(0, share));
export const percent = (share) => `${Math.floor(clamp(share) * 100)}%`;

// The first part of the embedding runs slower than the rest (the runtime
// warms up), so the speed is measured from after it. Backlog 1.9: measured
// on 1,198 to 1,398 made-up paragraphs, starting after 3% of the embedding
// the time left was within 24% of the true time from the first estimate on.
const WARM_UP = 0.03 * (1 - MODEL_SHARE);

// Samples of { at, share } from the embedding part only: loading the model
// runs at another speed (the network), so it says nothing about the rest.
export function waitClock(now = () => performance.now()) {
  let start = null; // the first share of the embedding part
  let first = null; // where the speed is measured from, after the warm-up
  let last = null;
  let minutes = null; // the whole minutes last said, 1 = under a minute
  return {
    note(share) {
      const at = now();
      if (last && share < last.share) { start = null; first = null; minutes = null; } // a new run started
      last = { at, share };
      if (share > MODEL_SHARE && !start) start = last;
      if (start && !first && share >= start.share + WARM_UP) first = last;
    },
    // Milliseconds left, or null while the speed is not known yet.
    msLeft() {
      if (!first || !last || last.at - first.at < MIN_MS || last.share <= first.share) return null;
      const rate = (last.share - first.share) / (last.at - first.at);
      return (1 - last.share) / rate;
    },
    // Round 17 walk cause 2: the wait said "about 2 min", "under a
    // minute", then "about 4 min". The whole minutes said only go down, or
    // up by more than one (the speed really changed); going up by one is
    // the minute's rounding, not news.
    minutesLeft() {
      const ms = this.msLeft();
      if (ms === null || !Number.isFinite(ms)) return null;
      const now = minutesOf(ms);
      if (minutes === null || now < minutes || now > minutes + 1) minutes = now;
      return minutes;
    },
    share: () => last?.share ?? 0,
  };
}

// "ready in about 3 min", "ready in under a minute", or null.
// Design round 40: "about 4 min left" was read as time left for coding;
// "ready in" says it is the similar answers that will be ready.
export function leftWords(ms) {
  if (ms === null || !Number.isFinite(ms)) return null;
  return minuteWords(minutesOf(ms));
}
const minutesOf = (ms) => Math.max(1, Math.ceil(ms / 60000));
const minuteWords = (minutes) => (minutes === null ? null : minutes > 1 ? `ready in about ${minutes} min` : 'ready in under a minute');

// The one clock for this page: the similar answers are found once per file.
export const clock = waitClock();
// The same, to the paragraphs read first (the first sample, plan 4 week 5).
export const firstClock = waitClock();

// "37%" until the speed is known, then "37%, ready in about 2 min".
export function howFar(c = clock) {
  const left = minuteWords(c.minutesLeft());
  return `${percent(c.share())}${left ? `, ${left}` : ''}`;
}

export const shareOfModel = (received, total) => (total ? (MODEL_SHARE * received) / total : 0);
export const shareOfEmbedding = (share) => MODEL_SHARE + (1 - MODEL_SHARE) * share;

// Design round 40: the one line every place that waits for the similar
// answers shows (there were eight sentences in nine places).
export const WAITS = 'Waits for the similar answers';
export const waitingWords = (c = clock) => `${WAITS}: ${howFar(c)}`;

// Round 13: a tool that waits for the similar answers shows, greyed, while
// they are found, instead of being missing (two users could not find it).
// It leaves only if they cannot be found. Round 20 (cause 2): every tool
// that needs them waits this way, so none opens an empty list in place of
// the answer. The greyed button carries the meter's bar (workbench.css).
export function waitingAttrs(ws) {
  if (ws.hasMeaning) return '';
  if (ws.meaningStatus?.error) return 'disabled hidden';
  return `disabled title="${WAITS}"`;
}
