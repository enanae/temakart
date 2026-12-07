// Design round 34 (round 12, cause 3): one still meter in the top bar,
// beside what the page has sent out, while the computer finds the similar
// answers. It is on every screen, so the work shows from Codebook or
// Report too; it leaves once the work is done. Pressing it opens the same
// details as the privacy line: the work runs on this computer.
import { $ } from './dom.js';
import { clock, howFar, shareOfModel, shareOfEmbedding, MODEL_SHARE } from './computerWait.js';

const READY_MS = 4000; // "Similar answers ready" shows this long, then the meter leaves

export function computerMeter(privacy) {
  privacy.insertAdjacentHTML('afterbegin', `<button class="computerMeter" id="computerMeter" type="button" hidden aria-describedby="howText">
    <span class="meterBar" aria-hidden="true"><i></i></span><span class="meterWords"></span></button>`);
  const button = $('#computerMeter', privacy);
  const words = $('.meterWords', button);
  const bar = $('.meterBar i', button);
  let leaving = null;
  button.onclick = () => $('#howMeasured', privacy)?.click();
  const show = (text, share) => {
    clearTimeout(leaving);
    button.hidden = false;
    words.textContent = text;
    bar.style.width = `${Math.round(Math.min(1, share) * 100)}%`;
  };
  // Round 13: "Similar answers: 44%, about 3 min left" read as time left to
// code, and as a loss when a reload started it lower. A verb says it is
// the computer's work, being done (again).
  const working = () => show(`Finding similar answers: ${howFar()}`, clock.share());
  const leave = (text) => {
    show(text, 1);
    leaving = setTimeout(() => { button.hidden = true; }, READY_MS);
  };
  return {
    units() {},
    model(received, total) { clock.note(shareOfModel(received, total)); working(); },
    modelStarting() { clock.note(MODEL_SHARE); working(); },
    modelReady() {},
    embedded(done, total, batch, share) { clock.note(shareOfEmbedding(share)); working(); },
    // Remembered on this computer: nothing to wait for.
    recalled() { clearTimeout(leaving); button.hidden = true; },
    neighbours(done, total) { if (!button.hidden && done >= total) leave('Similar answers ready'); },
    failed() { clearTimeout(leaving); button.hidden = true; }, // the places that wait say why
  };
}
