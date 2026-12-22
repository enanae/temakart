// Small helpers for building the page. Text from files is always escaped.
export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

// Writes a text only when it changed. Writing the same words again still
// counts as a change to the page, and everything that watches the page for
// changes (lists, key groups, the main move) then measures it again: once
// per batch of embeddings, that took half the wait on a slow laptop.
export function setText(element, text) {
  if (element.textContent !== text) element.textContent = text;
}

export function esc(value) {
  return String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function cssVar(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

export const formatNumber = (n) => n.toLocaleString('en-GB');

export function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} bytes`;
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 ** 2).toFixed(0)} MB`;
}

export const LOCK_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';

// Scrolls a row that scrolls sideways (such as the tabs on a phone) so the
// chosen item is fully in view. The page itself does not move.
export function keepInRow(row, item) {
  if (!row || !item || row.scrollWidth <= row.clientWidth) return;
  const box = row.getBoundingClientRect();
  const at = item.getBoundingClientRect();
  if (at.left < box.left) row.scrollLeft -= box.left - at.left + 16;
  else if (at.right > box.right) row.scrollLeft += at.right - box.right + 16;
}
