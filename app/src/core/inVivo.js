// In vivo coding (Strauss 1987; Charmaz 2014; Saldaña 2021): the code is
// named with the participant's own words. NVivo and ATLAS.ti call the
// command "Code In Vivo": the selected words become the code's name and
// the code is applied to them. Tjora's stepwise-deductive induction starts
// from such close-to-the-text codes.

// Words long enough to read as a code name; a longer selection is cut at
// a word boundary and marked with an ellipsis.
export const LONGEST_NAME = 60;

// The code name for the selected words: one line, no quotation marks or
// punctuation at the edges, cut at a word boundary when long. Returns ''
// when nothing is left.
export function inVivoName(selected) {
  const words = String(selected ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^[\s"'“”‘’«»(\[{.,;:!?…–—-]+/u, '')
    .replace(/[\s"'“”‘’«»)\]}.,;:!?…–—-]+$/u, '');
  if (words.length <= LONGEST_NAME) return words;
  const cut = words.slice(0, LONGEST_NAME + 1);
  const end = cut.lastIndexOf(' ');
  return `${(end > 0 ? cut.slice(0, end) : cut.slice(0, LONGEST_NAME)).replace(/[\s.,;:!?–—-]+$/u, '')}…`;
}
