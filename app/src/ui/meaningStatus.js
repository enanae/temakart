// While the model works in the background, the working screen shows one
// line of status where the similar answers will appear. This object takes
// the same progress calls as the reading screen and keeps that line up to
// date in place, without re-drawing the tab (so focus and scrolling stay).
import { $$, esc } from './dom.js';

// Design round 25: one number for the whole wait, loading the model and
// finding the similar answers together, with no megabytes or seconds
// (both fresh-eyes readers in round 10 read those as stuck or sending).
// Loading the model counts as the first fifth of the work.
const MODEL_SHARE = 0.2;
const percent = (share) => `${Math.floor(Math.min(1, Math.max(0, share)) * 100)}%`;
const working = (share) => `Finding similar answers on this computer: ${percent(share)}`;

export class MeaningStatus {
  constructor(container) {
    this.container = container;
    this.text = working(0);
    this.error = null; // set when the similar answers could not be found
  }

  // Markup for a slot that this object keeps up to date.
  slot(extraClass = '') {
    return `<p class="small meaningStatus ${extraClass}" data-meaning-status>${esc(this.text)}</p>`;
  }

  show(text) {
    this.text = text;
    for (const line of $$('[data-meaning-status]', this.container)) line.textContent = text;
  }

  units() {}

  model(received, total) { this.show(working(total ? (MODEL_SHARE * received) / total : 0)); }

  modelStarting() { this.show(working(MODEL_SHARE)); }

  modelReady() {}

  embedded(done, total, batch, share) { this.show(working(MODEL_SHARE + (1 - MODEL_SHARE) * share)); }

  recalled() { this.show('Using the similar answers remembered on this computer…'); }

  neighbours() {}

  failed(error) {
    this.error = error;
    this.show(`Similar answers could not be found: ${error.message}. Nothing was sent anywhere. Your themes are saved; try reloading the page.`);
    this.onFailed?.();
  }
}
