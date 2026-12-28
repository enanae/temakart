// Text a person has typed and not used yet, such as a code not applied or a
// category not made. It is kept in this browser with each letter, beside the
// saved work and not in it: it is no change to undo, and it goes to no file.
//
// 28 Dec 2026: such text stood only in the drawn field, and the screen is
// always drawn from the saved project. So it was gone when the step was left,
// and all of it when the tab was closed.
const PREFIX = 'temakart-typed:'; // not "temakart:", which names saved work

export const TYPED = Object.freeze({
  CODES: 'codes', // answer id -> { text, from, to }: from and to where a part of the answer is chosen
  UNITS: 'units', // answer id -> { text }: a condensed meaning unit typed before its part was chosen
  FIELDS: 'fields', // place of the field (ui/typedFields.js) -> { text }
});

function read(key) {
  try {
    return JSON.parse(localStorage.getItem(PREFIX + key)) ?? {};
  } catch {
    return {}; // storage blocked or damaged
  }
}

export class TypedText {
  // key: the one the saved work is filed under (core/session.js).
  constructor(key) {
    this.key = key;
    const saved = read(key);
    this.kinds = new Map(Object.values(TYPED).map((kind) => [kind, new Map(Object.entries(saved[kind] ?? {}))]));
  }

  textOf(kind, place) { return this.entryOf(kind, place)?.text ?? ''; }

  entryOf(kind, place) { return this.kinds.get(kind).get(String(place)); }

  // [[place, entry]], in the order they were begun.
  entries(kind) { return [...this.kinds.get(kind)]; }

  // An emptied field keeps nothing.
  keep(kind, place, text, more = {}) {
    if (!text.trim()) { this.forget(kind, place); return; }
    this.kinds.get(kind).set(String(place), { text, ...more });
    this.save();
  }

  forget(kind, place) {
    if (this.kinds.get(kind).delete(String(place))) this.save();
  }

  save() {
    const all = Object.fromEntries([...this.kinds].filter(([, kept]) => kept.size).map(([kind, kept]) => [kind, Object.fromEntries(kept)]));
    try {
      if (Object.keys(all).length) localStorage.setItem(PREFIX + this.key, JSON.stringify(all));
      else localStorage.removeItem(PREFIX + this.key);
    } catch { /* storage full or blocked: kept until the tab is closed */ }
  }
}

export const removeTypedText = (key) => localStorage.removeItem(PREFIX + key);

export const typedTextLength = (key) => localStorage.getItem(PREFIX + key)?.length ?? 0;
