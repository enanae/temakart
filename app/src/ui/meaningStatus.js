// While the model works in the background, the working screen shows one
// line of status where the similar answers will appear. This object takes
// the same progress calls as the reading screen and keeps that line up to
// date in place, without re-drawing the tab (so focus and scrolling stay).
import { $$, esc, formatBytes } from './dom.js';

// Estimates seconds left from the pace so far. share: the part of the work
// done, from 0 to 1.
export function timeLeft(startedAt, share, now = performance.now()) {
  if (!(share > 0)) return null; // also catches NaN
  const elapsed = (now - startedAt) / 1000;
  return Math.ceil((elapsed * (1 - share)) / share);
}

export class MeaningStatus {
  constructor(container) {
    this.container = container;
    this.text = 'Getting the embedding model ready on this computer…';
    this.baseline = null; // { at, share } of the first progress this object saw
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

  model(received, total) { this.show(`Loading the embedding model: ${formatBytes(received)} of ${formatBytes(total)}, from the app's own files.`); }

  modelStarting() { this.show('Starting the embedding model on this computer…'); }

  modelReady() { this.baseline = { at: performance.now(), share: 0 }; }

  // This object may join part-way through (Start reading now), so the pace
  // is measured from the first progress it saw.
  embedded(done, total, batch, share) {
    this.baseline ??= { at: performance.now(), share };
    const left = timeLeft(this.baseline.at, (share - this.baseline.share) / (1 - this.baseline.share), performance.now());
    this.show(`Finding similar answers on this computer: ${Math.floor(share * 100)}% done${left === null ? '' : `, about ${left} s left`}.`);
  }

  recalled() { this.show('Using the similar answers remembered on this computer…'); }

  neighbours() {}

  failed(error) {
    this.error = error;
    this.show(`Similar answers could not be found: ${error.message}. Nothing was sent anywhere. Your themes are saved; try reloading the page.`);
    this.onFailed?.();
  }
}
