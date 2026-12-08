// Epic H9: models that are not offered, each with one line on why, so a
// technical user does not go looking for them (4 Dec walk, "what the walk
// adds").
import { esc } from '../dom.js';

export const NOT_OFFERED = Object.freeze([
  ['Sentiment analysis', 'Sentiment models are trained on reviews and social media, not on interview or survey answers, and they reduce what a student means to positive or negative. For Norwegian there is no small model that runs in a browser.'],
  ['Zero-shot classification', 'It sorts answers into categories you name in advance, so the computer would do the coding. The models that do it well are too large for most laptops.'],
  ['Very large embedding models', 'The models that score best on benchmarks need 2 GB of memory or more in a browser tab. On the laptops our users have, the tab would crash.'],
  ['Static embedding models (model2vec)', 'We measured potion-multilingual-128M on the made-up interviews (5 Dec 2026). It reads 100 times faster, but it mostly finds paragraphs that share words: once those are left out, it found a shared theme clearly less often than the full model (neighbour lift 2.84 against 3.92), and its file is 489 MB.'],
  // Method variants item 6 (8 Dec 2026): decided not a kind; the round is in
  // /mnt/project-files/design-sketches/cagt/.
  ['Computer-assisted grounded theory (Carlsen and Ralund 2022)', 'Its last step lets a model code the rest of the file from categories you made by hand. Here a model codes answers only in quantitative content analysis, after a codebook is fixed and tested (machine-assisted coding). Its first steps, reading first with the computer as an aid and making the categories yourself, are how the other grounded theory kinds already work.'],
  ['Local language models (chatbots)', 'A language model that writes summaries or codes would need several GB, and its output cannot be traced back to the answers the way a code or a cluster can.'],
]);

export function notOfferedHtml() {
  // Design round 23: read under Help.
  return `<div data-help="Not offered"><ul>${NOT_OFFERED.map(([name, why]) => `<li><b>${esc(name)}</b>: ${esc(why)}</li>`).join('')}</ul></div>`;
}
