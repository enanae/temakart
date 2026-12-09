// The line at the top of every screen: what this page has sent out so far,
// measured live by NetworkWatch. On a phone it shrinks to one line, and the
// rest opens with the details button.
import { $, $$, LOCK_ICON, formatBytes } from './dom.js';
import { OFFLINE } from './version.js';

// What the page itself asks for after loading, exactly as it does.
const VERSION_CHECK = OFFLINE
  ? 'This offline copy never checks for a newer version; it only fetches its own files, from this computer.'
  : 'Every half hour, and when you come back to the tab, the page asks its own website whether a newer version is live; none of your data is sent with that question.';

const LABELS = {
  wide: ['How is this measured?', 'Hide how this is measured'],
  narrow: ['Details', 'Hide details'],
};

export function mountPrivacyStrip(container, watch) {
  container.innerHTML = `<span class="lock">${LOCK_ICON} <span class="wideOnly">Runs on your computer</span></span>
    <span><span class="wideOnly">Text sent out: </span><b id="sentBytes">0 bytes</b><span class="narrowOnly"> sent out</span></span>
    <span class="wideOnly">Other websites contacted: <b class="otherSites">0</b></span>
    <button class="btn small" id="howMeasured" aria-expanded="false" aria-controls="howText"><span class="wideOnly">${LABELS.wide[0]}</span><span class="narrowOnly">${LABELS.narrow[0]}</span></button>
    <div class="how" id="howText" hidden>
      <p class="narrowOnly">Runs on your computer. Other websites contacted: <b class="otherSites">0</b>.</p>
      <p>The page counts every upload it makes and every file it asks for from a website other than its own. The embedding model and all other files come from the same place as the app. Your file is read in memory and is never uploaded. ${VERSION_CHECK} The browser is also told to block any connection to another website.</p>
      <p><a href="data-flow.html" target="_blank" rel="noopener">Where your data goes</a>: what is kept where, how to delete it, and where red data may be analysed. For supervisors and data protection officers.</p>
    </div>`;
  watch.onChange(({ bytesSent, otherSiteRequests }) => {
    $('#sentBytes', container).textContent = formatBytes(bytesSent);
    for (const b of $$('.otherSites', container)) b.textContent = String(otherSiteRequests);
    container.classList.toggle('alert', bytesSent > 0 || otherSiteRequests > 0);
  });
  const button = $('#howMeasured', container);
  const text = $('#howText', container);
  const show = (open) => {
    text.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
    $('.wideOnly', button).textContent = LABELS.wide[Number(open)];
    $('.narrowOnly', button).textContent = LABELS.narrow[Number(open)];
  };
  button.onclick = () => show(text.hidden);
  // Design round 29: the details lie over the page, so a press elsewhere
  // or Escape closes them, as with any small sheet.
  document.addEventListener('pointerdown', (event) => { if (!text.hidden && !container.contains(event.target)) show(false); });
  container.addEventListener('keydown', (event) => { if (event.key === 'Escape' && !text.hidden) { show(false); button.focus(); } });
}
