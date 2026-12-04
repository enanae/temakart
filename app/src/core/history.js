// The audit trail (internally "history"): one record of the decisions made in a project, so the
// method can be described and checked later (by the researcher, a
// supervisor or an examiner). Kept with the rest of the project in this
// browser only; nothing in it is sent anywhere.

export class ProjectHistory {
  // entries: [{ at: milliseconds since 1970, text, note?, flag?, about? }],
  // oldest first. note: the person's own why. flag: a plain note from the
  // app, such as a step the method's authors argue against; it never
  // blocks anything. about: 'method' for the method record (epic H6).
  constructor(entries = []) { this.entries = entries; }

  static fromJSON(list) { return new ProjectHistory(Array.isArray(list) ? list : []); }

  // note: an optional "why" the person wrote, kept with the entry.
  add(text, { note = '', flag = '', about = null, at = Date.now() } = {}) {
    const entry = { at, text };
    if (note.trim()) entry.note = note.trim();
    if (flag) entry.flag = flag;
    if (about) entry.about = about;
    this.entries.push(entry);
    return entry;
  }

  newestFirst() { return [...this.entries].reverse(); }

  // The entries about one thing, oldest first: about('method') is the
  // method record that a method section can be written from (D4).
  about(tag) { return this.entries.filter((e) => e.about === tag); }

  get size() { return this.entries.length; }

  toJSON() { return this.entries; }
}
