// The audit trail (internally "history"): one record of the decisions made in a project, so the
// method can be described and checked later (by the researcher, a
// supervisor or an examiner). Kept with the rest of the project in this
// browser only; nothing in it is sent anywhere.

export class ProjectHistory {
  // entries: [{ at: milliseconds since 1970, text }], oldest first.
  constructor(entries = []) { this.entries = entries; }

  static fromJSON(list) { return new ProjectHistory(Array.isArray(list) ? list : []); }

  // note: an optional "why" the person wrote, kept with the entry.
  add(text, { note = '', at = Date.now() } = {}) {
    const entry = { at, text };
    if (note.trim()) entry.note = note.trim();
    this.entries.push(entry);
    return entry;
  }

  newestFirst() { return [...this.entries].reverse(); }

  get size() { return this.entries.length; }

  toJSON() { return this.entries; }
}
