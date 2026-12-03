// The line at the top of every screen: what this page has sent out so far,
// measured live by NetworkWatch.
import { $, LOCK_ICON, formatBytes } from './dom.js';

export function mountPrivacyStrip(container, watch) {
  container.innerHTML = `<span class="lock">${LOCK_ICON} Runs on your computer</span>
    <span>Text sent out: <b id="sentBytes">0 bytes</b></span>
    <span>Other websites contacted: <b id="otherSites">0</b></span>
    <button class="btn ghost small" id="howMeasured" aria-expanded="false">How is this measured?</button>
    <p class="how" id="howText" hidden>The page counts every upload it makes and every file it asks for from a website other than its own. The language model and all other files come from the same place as the app. Your file is read in memory and is never uploaded.</p>`;
  watch.onChange(({ bytesSent, otherSiteRequests }) => {
    $('#sentBytes', container).textContent = formatBytes(bytesSent);
    $('#otherSites', container).textContent = String(otherSiteRequests);
    container.classList.toggle('alert', bytesSent > 0 || otherSiteRequests > 0);
  });
  $('#howMeasured', container).onclick = (event) => {
    const text = $('#howText', container);
    text.hidden = !text.hidden;
    event.currentTarget.setAttribute('aria-expanded', String(!text.hidden));
  };
}
