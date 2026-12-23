// A name inside an SVG box, on one line or two, broken between words.
// SVG text does not wrap by itself, and a name cut after 15 or 26 letters
// hid what sets two categories apart (round 24, version 1.3).
import { esc } from '../dom.js';

const LINES = 2;
const clip = (text, most) => (text.length > most ? `${text.slice(0, most - 1).trimEnd()}…` : text);

// The name as at most two lines of at most `most` letters.
export function nameLines(name, most) {
  const lines = [''];
  for (const word of name.trim().split(/\s+/)) {
    const longer = `${lines.at(-1)} ${word}`.trim();
    if (longer.length <= most || !lines.at(-1) || lines.length === LINES) lines[lines.length - 1] = longer;
    else lines.push(word);
  }
  return lines.map((line) => clip(line, most));
}

// The text element, centred on x and y.
export function nameTextHtml(lines, x, y, lineHeight) {
  const first = y + lineHeight * 0.3 - ((lines.length - 1) * lineHeight) / 2;
  const spans = lines.map((line, i) => `<tspan x="${x.toFixed(1)}" y="${(first + i * lineHeight).toFixed(1)}">${esc(line)}</tspan>`);
  return `<text>${spans.join('')}</text>`;
}
