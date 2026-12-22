// While the model works in the background, the working screen shows one
// line of status where the similar answers will appear. This object takes
// the same progress calls as the reading screen and keeps that line up to
// date in place, without re-drawing the tab (so focus and scrolling stay).
import { $$, esc, setText } from './dom.js';
import { clock, WAITS, shareOfModel, shareOfEmbedding, MODEL_SHARE } from './computerWait.js';

// Design round 25: one number for the whole wait, loading the model and
// finding the similar answers together, with no megabytes or seconds
// (both fresh-eyes readers in round 10 read those as stuck or sending).
// Design round 34: the time left joins it once the speed is known, in
// the same words as the meter in the top bar.
// Design round 40: the same line in every place that waits.
// Round 18 walk: the line repeated the top meter's "58%, ready in under a
// minute" (round 75 put the meter wherever something waits), so it now says
// only what waits; the meter says how far. Spoken lines keep the numbers.
const working = () => WAITS;

export class MeaningStatus {
  constructor(container) {
    this.container = container;
    this.text = working();
    this.error = null; // set when the similar answers could not be found
  }

  // Markup for a slot that this object keeps up to date.
  // first: it waits only for the paragraphs read first (core/firstUnits.js).
  slot(extraClass = '', { first = false } = {}) {
    return `<p class="small meaningStatus ${extraClass}" data-meaning-status${first ? ' data-waits-first' : ''}>${esc(this.text)}</p>`;
  }

  show(text) {
    this.text = text;
    for (const line of $$('[data-meaning-status]', this.container)) setText(line, text);
  }

  units() {}

  // The meter in the top bar notes each share on the clock first (it
  // listens from the start); noting again here is harmless.
  model(received, total) { clock.note(shareOfModel(received, total)); this.show(working()); }

  modelStarting() { clock.note(MODEL_SHARE); this.show(working()); }

  modelReady() {}

  embedded(done, total, batch, share) { clock.note(shareOfEmbedding(share)); this.show(working()); }

  recalled() { this.show('Using the similar answers remembered on this computer…'); }

  neighbours() {}

  failed(error) {
    this.error = error;
    this.show(`Similar answers could not be found: ${error.message}. None of your data was sent anywhere. Your work is saved; try reloading the page.`);
    this.onFailed?.();
  }
}
