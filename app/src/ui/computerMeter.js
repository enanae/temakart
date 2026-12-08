// Design round 34 (round 12, cause 3): one still meter in the top bar,
// beside what the page has sent out, while the computer finds the similar
// answers. It is on every screen, so the work shows from Codebook or
// Report too; it leaves once the work is done. Pressing it opens the same
// details as the privacy line: the work runs on this computer.
import { $ } from './dom.js';
import { clock, howFar, shareOfModel, shareOfEmbedding, MODEL_SHARE } from './computerWait.js';

const READY_MS = 4000;
const KEPT = 'This file’s embeddings are kept in this browser as they are found, so after a reload the computer goes on from where it stopped.';
const NOT_KEPT = 'This file’s embeddings are not kept: after a reload they are found again. Tick “Remember this file on this computer” when you open it to keep them.'; // "Similar answers ready" shows this long, then the meter leaves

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
  // code. A verb says it is the computer's work; "ready in" (design round
  // 40) says what the time is for. A reload goes on from the share kept.
  const working = () => show(`Finding similar answers: ${howFar()}`, clock.share());
  const leave = (text) => {
    show(text, 1);
    leaving = setTimeout(() => { button.hidden = true; }, READY_MS);
  };
  // Design round 40: the details the meter opens say whether this file's
  // embeddings are kept, so a restart is never a surprise.
  const keptLine = () => {
    const how = $('#howText', privacy);
    let line = $('#keptLine', how);
    if (!line) { how.insertAdjacentHTML('beforeend', '<p id="keptLine"></p>'); line = $('#keptLine', how); }
    return line;
  };
  return {
    keeping(kept) { keptLine().textContent = kept ? KEPT : NOT_KEPT; },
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
