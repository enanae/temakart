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

// Samples of { at, share } from the embedding part only: loading the model
// runs at another speed (the network), so it says nothing about the rest.
export function waitClock(now = () => performance.now()) {
  let first = null;
  let last = null;
  return {
    note(share) {
      const at = now();
      if (last && share < last.share) first = null; // a new run started
      last = { at, share };
      if (share > MODEL_SHARE && !first) first = last;
    },
    // Milliseconds left, or null while the speed is not known yet.
    msLeft() {
      if (!first || !last || last.at - first.at < MIN_MS || last.share <= first.share) return null;
      const rate = (last.share - first.share) / (last.at - first.at);
      return (1 - last.share) / rate;
    },
    share: () => last?.share ?? 0,
  };
}

// "ready in about 3 min", "ready in under a minute", or null.
// Design round 40: "about 4 min left" was read as time left for coding;
// "ready in" says it is the similar answers that will be ready.
export function leftWords(ms) {
  if (ms === null || !Number.isFinite(ms)) return null;
  if (ms < 60000) return 'ready in under a minute';
  return `ready in about ${Math.ceil(ms / 60000)} min`;
}

// The one clock for this page: the similar answers are found once per file.
export const clock = waitClock();

// "37%" until the speed is known, then "37%, ready in about 2 min".
export function howFar(c = clock) {
  const left = leftWords(c.msLeft());
  return `${percent(c.share())}${left ? `, ${left}` : ''}`;
}

export const shareOfModel = (received, total) => (total ? (MODEL_SHARE * received) / total : 0);
export const shareOfEmbedding = (share) => MODEL_SHARE + (1 - MODEL_SHARE) * share;

// Design round 40: the one line every place that waits for the similar
// answers shows (there were eight sentences in nine places).
export const WAITS = 'Waits for the similar answers';
export const waitingWords = (c = clock) => `${WAITS}: ${howFar(c)}`;
