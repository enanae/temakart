// How a word and its placeholder are written in De-identify: in its list
// (deidentifyStep.js) and under its field (deidentifyField.js).
import { esc } from './dom.js';

export const times = (n) => `${n} ${n === 1 ? 'time' : 'times'}`;

// The words around one use, with the word itself marked, or shown as its
// placeholder when it is replaced there.
export function contextAt(texts, { i, start, length }, shownWord) {
  const { text, where } = texts[i];
  const from = Math.max(0, start - 50);
  const to = Math.min(text.length, start + length + 50);
  const before = (from > 0 ? '…' : '') + text.slice(from, start);
  const after = text.slice(start + length, to) + (to < text.length ? '…' : '');
  const place = where === 'answer' ? '' : ` <span class="small">(in a ${esc(where)})</span>`;
  return `${esc(before)}${shownWord(text.slice(start, start + length))}${esc(after)}${place}`;
}

export const markedWord = (word) => `<mark class="deidWord">${esc(word)}</mark>`;
export const tag = (label) => `<span class="placeholder">${esc(label)}</span>`;

const LABELS_SHOWN = 3;
export function labelsHtml(rows, deid) {
  const labels = [...new Set(rows.flatMap((r) => deid.labelsOf(r.key)))].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  const more = labels.length > LABELS_SHOWN ? ' …' : '';
  return `${labels.slice(0, LABELS_SHOWN).map(tag).join(' ')}${more}${labels.length > 1 ? '<span class="small">, numbered for each student</span>' : ''}`;
}
