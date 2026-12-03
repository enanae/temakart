// Remembers a person's themes and reading progress for one file, in this
// browser only. It stores unit ids and theme names, never interview text.
import { ThemeBook } from './themes.js';

const PREFIX = 'temakart:';

export async function fileKey(arrayBuffer) {
  const hash = await crypto.subtle.digest('SHA-256', arrayBuffer);
  return [...new Uint8Array(hash).slice(0, 12)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function loadSession(key) {
  try {
    const saved = JSON.parse(localStorage.getItem(PREFIX + key));
    if (saved) return { themes: ThemeBook.fromJSON(saved.themes), read: new Set(saved.read) };
  } catch { /* storage blocked or damaged: start fresh */ }
  return { themes: new ThemeBook(), read: new Set() };
}

export function saveSession(key, { themes, read }) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify({ themes: themes.toJSON(), read: [...read] }));
    return true;
  } catch {
    return false;
  }
}
