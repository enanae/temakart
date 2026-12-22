// Design round 34 (round 12, cause 3): one still meter in the top bar,
// beside what the page has sent out, while the computer finds the similar
// answers. It is on every screen, so the work shows from Codebook or
// Report too; it leaves once the work is done. Pressing it opens the same
// details as the privacy line: the work runs on this computer.
import { $, setText } from './dom.js';
import { clock, firstClock, howFar, shareOfModel, shareOfEmbedding, MODEL_SHARE } from './computerWait.js';

const READY_MS = 4000;
const KEPT = 'This file’s embeddings are kept in this browser as they are found, so after a reload the computer goes on from where it stopped.';
const NOT_KEPT = 'This file’s embeddings are not kept: after a reload they are found again. To keep them, tick “Remember this file on this computer” when you first open the file, or under Similar answers while they are being found.'; // "Similar answers ready" shows this long, then the meter leaves

// A screen waits when it holds a waiting line, where similar answers will
// appear. Six-week plan week 3: a tool greyed until they come (Most
// different, Close the search) no longer counts. It carries the same bar
// itself (workbench.css), and on coding screens where similar answers wait
// to be asked for, the top-bar meter read as the computer starting work
// nobody asked for (5 of 6 week 2 readers: "did I ask for similar answers?").
export const WAITING_HERE = '[data-meaning-status]';
// A line that waits only for the first sample counts to that (firstUnits.js).
const clockHere = (doc = document) => (doc.querySelector('[data-waits-first]') ? firstClock : clock);
export const waitsHere = (doc = document) => Boolean(doc.querySelector(WAITING_HERE));

export function computerMeter(privacy) {
  privacy.insertAdjacentHTML('afterbegin', `<button class="computerMeter" id="computerMeter" type="button" hidden aria-describedby="howText">
    <span class="meterBar" aria-hidden="true"><i></i></span><span class="meterWords"></span></button>`);
  const button = $('#computerMeter', privacy);
  const words = $('.meterWords', button);
  const bar = $('.meterBar i', button);
  let leaving = null;
  button.onclick = () => $('#howMeasured', privacy)?.click();
  // Design round 75 (backlog 1.4): the meter shows only on a screen where
  // something waits for the similar answers (a waiting line).
  // Elsewhere nothing waits, so nothing on screen should say "wait".
  let active = false;
  let drawn = null; // the share the greyed tools show
  const place = () => {
    const hide = !active || !waitsHere();
    if (button.hidden !== hide) button.hidden = hide; // hiding it again would count as a change to the page (setText, dom.js)
  };
  new MutationObserver(() => { if (active) place(); }).observe(document.body, { childList: true, subtree: true });
  const show = (text, share, ofAll) => {
    clearTimeout(leaving);
    active = true;
    place();
    setText(words, text);
    const width = `${Math.round(Math.min(1, share) * 100)}%`;
    if (bar.style.width !== width) bar.style.width = width;
    const found = Math.min(1, ofAll).toFixed(2);
    if (found === drawn) return; // a new share restyles the whole page, so once per percent
    drawn = found;
    // The same share on every greyed tool that waits (workbench.css).
    document.documentElement.style.setProperty('--found', found);
  };
  // Round 13: "Similar answers: 44%, about 3 min left" read as time left to
  // code. A verb says it is the computer's work; "ready in" (design round
  // 40) says what the time is for. A reload goes on from the share kept.
  const working = () => { const here = clockHere(); show(`Finding similar answers: ${howFar(here)}`, here.share(), clock.share()); };
  const note = (share, first = share) => { clock.note(share); firstClock.note(first); working(); };
  // "Similar answers ready" stays a moment where the meter was in sight,
  // though the waiting line it sat beside is gone by then.
  const leave = (text) => {
    const seen = !button.hidden;
    clearTimeout(leaving);
    active = false;
    drawn = null;
    words.textContent = text;
    bar.style.width = '100%';
    button.hidden = !seen;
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
    model(received, total) { note(shareOfModel(received, total)); },
    modelStarting() { note(MODEL_SHARE); },
    modelReady() {},
    embedded(done, total, batch, share, firstShare) { note(shareOfEmbedding(share), shareOfEmbedding(firstShare ?? share)); },
    // Remembered on this computer: nothing to wait for.
    recalled() { clearTimeout(leaving); active = false; button.hidden = true; },
    neighbours(done, total) { if (active && done >= total) leave('Similar answers ready'); },
    failed() { clearTimeout(leaving); active = false; button.hidden = true; }, // the places that wait say why
  };
}
