// While the model works in the background, the working screen shows one
// line of status where the similar answers will appear. This object takes
// the same progress calls as the reading screen and keeps that line up to
// date in place, without re-drawing the tab (so focus and scrolling stay).
import { $$, esc, formatNumber, formatBytes } from './dom.js';

// Estimates seconds left from the pace so far. share: the part of the work
// done, from 0 to 1.
export function timeLeft(startedAt, share, now = performance.now()) {
  if (share <= 0) return null;
  const elapsed = (now - startedAt) / 1000;
  return Math.ceil((elapsed * (1 - share)) / share);
}

export class MeaningStatus {
  constructor(container) {
    this.container = container;
    this.text = 'Getting the language model ready on this computer…';
    this.started = 0;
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

  model(received, total) { this.show(`Loading the language model: ${formatBytes(received)} of ${formatBytes(total)}, from the app's own files.`); }

  modelStarting() { this.show('Starting the language model on this computer…'); }

  modelReady() { this.started = performance.now(); }

  embedded(done, total, batch, share) {
    const left = timeLeft(this.started, share);
    this.show(`Finding similar answers on this computer: ${formatNumber(done)} of ${formatNumber(total)} paragraphs${left === null ? '' : `, about ${left} s left`}.`);
  }

  recalled() { this.show('Using the similar answers remembered on this computer…'); }

  neighbours() {}

  failed(error) { this.show(`Similar answers could not be found: ${error.message}. Nothing was sent anywhere. Your themes are saved; try reloading the page.`); }
}
