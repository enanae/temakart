// The app's style sheet as the browser gets it: styles.css with each of
// its own parts (src/styles/*.css) put in where it imports them, in order.
// Code health C (13 Dec) split one 2,550-line file into area files; tests
// that look for a rule read the whole sheet, wherever the rule now lives.
import { readFileSync } from 'node:fs';

const SRC = new URL('../../src/', import.meta.url);

export function allCss() {
  const root = readFileSync(new URL('styles.css', SRC), 'utf8');
  return root.replace(/@import "\.\/(styles\/[\w-]+\.css)";/g, (_, part) => readFileSync(new URL(part, SRC), 'utf8'));
}
