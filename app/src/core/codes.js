// Codes: short labels a researcher gives answers while reading on her own,
// before any grouping. An answer can have several codes. Codes are kept by
// answer id, so a saved code book never holds interview text.
//
// Design round 6 (6 December 2026, A2): a code can also go on part of an
// answer, a coded segment (CAQDAS term; a meaning unit in Graneheim and
// Lundman, a line in Charmaz's line-by-line coding, a use of a search term
// in summative analysis). A segment is kept as where it starts and ends in
// the answer's text, never as the words, as quotes are. An answer has a
// code when the whole answer or any part of it has it, so every count of
// answers and students stays the same.

import { sameName } from './names.js';

const has = (codes, code) => codes.some((c) => sameName(c, code));

export class CodeBook {
  // byAnswer: { answerId: [code, ...] }, the codes on whole answers.
  // segments: { list: [{ id, answerId, from, to, codes, unit }], next }.
  // unit: true for a meaning unit the person made (design round 64), which
  // stays without a code.
  constructor(byAnswer = {}, segments = {}) {
    this.whole = new Map(Object.entries(byAnswer).map(([id, codes]) => [id, [...codes]]));
    this.segments = (segments.list ?? []).map((s) => ({ ...s, codes: [...s.codes] }));
    this.next = segments.next ?? this.segments.length + 1;
    this.union = null; // byAnswer, worked out again after each change
    this.partsByAnswer = null; // answerId -> segments in text order, likewise
    // Design round 64: whether a segment with no code left stays. The
    // project widens it to segments with a condensed meaning unit or a
    // relevance mark (meaningUnits.keepsWithoutCode).
    this.keepUncoded = (segment) => Boolean(segment.unit);
  }

  static fromJSON(json, segments) { return new CodeBook(json ?? {}, segments ?? {}); }

  changed() { this.union = null; this.partsByAnswer = null; }

  // Every answer's codes, whole answer first, then its segments' codes in
  // text order: Map answerId -> [code, ...].
  get byAnswer() {
    if (this.union) return this.union;
    const union = new Map([...this.whole].map(([id, codes]) => [id, [...codes]]));
    for (const segment of this.segmentsInOrder()) {
      const codes = union.get(segment.answerId) ?? [];
      for (const code of segment.codes) if (!has(codes, code)) codes.push(code);
      if (codes.length) union.set(segment.answerId, codes);
    }
    this.union = union;
    return union;
  }

  segmentsInOrder() {
    return [...this.segments].sort((a, b) => (a.answerId < b.answerId ? -1 : a.answerId > b.answerId ? 1 : a.from - b.from || a.to - b.to));
  }

  codesOf(answerId) { return this.byAnswer.get(answerId) ?? []; }

  // Codes on the whole answer only.
  wholeCodesOf(answerId) { return this.whole.get(answerId) ?? []; }

  segmentsOf(answerId) {
    if (!this.partsByAnswer) {
      this.partsByAnswer = new Map();
      for (const s of this.segmentsInOrder()) this.partsByAnswer.set(s.answerId, [...(this.partsByAnswer.get(s.answerId) ?? []), s]);
    }
    return this.partsByAnswer.get(answerId) ?? [];
  }

  segmentById(id) { return this.segments.find((s) => s.id === id) ?? null; }

  // Segments with the code, in answer and text order.
  segmentsWith(code) { return this.segmentsInOrder().filter((s) => has(s.codes, code)); }

  // The answer's first coded segment with the code; null when there is none.
  segmentWith(answerId, code) { return this.segmentsOf(answerId).find((s) => has(s.codes, code)) ?? null; }

  // Whether the whole answer has the code (not only part of it).
  onWhole(answerId, code) { return has(this.wholeCodesOf(answerId), code); }

  // All codes, in the spelling first used.
  names() {
    const names = [];
    for (const codes of this.byAnswer.values()) {
      for (const code of codes) if (!names.some((n) => sameName(n, code))) names.push(code);
    }
    return names;
  }

  // An existing code with the same name, whatever its capitals, is reused.
  stored(name) {
    const typed = name.trim();
    if (!typed) throw new Error('Type a code first.');
    return this.names().find((n) => sameName(n, typed)) ?? typed;
  }

  // Codes the whole answer. Returns the code as stored, or null when the
  // whole answer already has it.
  add(answerId, name) {
    const code = this.stored(name);
    const codes = this.wholeCodesOf(answerId);
    if (has(codes, code)) return null;
    this.whole.set(answerId, [...codes, code]);
    this.changed();
    return code;
  }

  // Codes part of an answer: characters from..to of its text. The same
  // stretch twice is one segment with both codes. Returns { code, segment },
  // code null when that stretch already had it.
  addToSegment(answerId, from, to, name) {
    if (!(to > from)) throw new Error('Choose the words to code first.');
    const code = this.stored(name);
    let segment = this.segments.find((s) => s.answerId === answerId && s.from === from && s.to === to);
    if (!segment) {
      segment = { id: `s${this.next++}`, answerId, from, to, codes: [] };
      this.segments.push(segment);
    }
    if (has(segment.codes, code)) return { code: null, segment };
    segment.codes.push(code);
    this.changed();
    return { code, segment };
  }

  // Design round 64: a meaning unit made by hand (M), with no code yet; the
  // same stretch twice is one unit. Returns the segment.
  addUnit(answerId, from, to) {
    if (!(to > from)) throw new Error('Choose the words of the meaning unit first.');
    let segment = this.segments.find((s) => s.answerId === answerId && s.from === from && s.to === to);
    if (!segment) {
      segment = { id: `s${this.next++}`, answerId, from, to, codes: [] };
      this.segments.push(segment);
    }
    segment.unit = true;
    this.changed();
    return segment;
  }

  // Takes a meaning unit away with its codes. Returns the segment or null.
  removeSegment(segmentId) {
    const segment = this.segmentById(segmentId);
    if (!segment) return null;
    this.segments = this.segments.filter((s) => s !== segment);
    this.changed();
    return segment;
  }

  // Takes a code off one segment; a segment with no codes left goes,
  // unless it is a meaning unit kept without a code (keepUncoded).
  removeFromSegment(segmentId, code) {
    const segment = this.segmentById(segmentId);
    if (!segment) return null;
    segment.codes = segment.codes.filter((c) => !sameName(c, code));
    this.dropUncoded();
    this.changed();
    return segment;
  }

  dropUncoded() {
    this.segments = this.segments.filter((s) => s.codes.length || this.keepUncoded(s));
  }

  // Takes the code off the answer: off the whole answer and every part.
  remove(answerId, code) {
    const left = this.wholeCodesOf(answerId).filter((c) => !sameName(c, code));
    if (left.length) this.whole.set(answerId, left); else this.whole.delete(answerId);
    for (const segment of this.segments.filter((s) => s.answerId === answerId)) {
      segment.codes = segment.codes.filter((c) => !sameName(c, code));
    }
    this.dropUncoded();
    this.changed();
  }

  // Takes the code off the whole answer only; its parts keep it.
  removeWhole(answerId, code) {
    const left = this.wholeCodesOf(answerId).filter((c) => !sameName(c, code));
    if (left.length) this.whole.set(answerId, left); else this.whole.delete(answerId);
    this.changed();
  }

  // Whether the answer still has the code anywhere.
  hasCode(answerId, code) { return has(this.codesOf(answerId), code); }

  // The code as stored, or null when no answer has it.
  find(name) { return this.names().find((n) => sameName(n, name)) ?? null; }

  // Gives every answer with `code` the new name instead. The name may only
  // differ in capitals; a name another code has needs merge().
  rename(code, name) {
    const typed = name.trim();
    if (!typed) throw new Error('Type a name for the code first.');
    const other = this.find(typed);
    if (other && !sameName(other, code)) throw new Error(`There is already a code called “${other}”. Merge the two codes instead.`);
    this.replace(code, typed, this.answersWith(code));
    return typed;
  }

  // Every answer with `from` gets `into` instead. Returns how many answers
  // changed.
  merge(from, into) {
    if (sameName(from, into)) throw new Error('Choose another code to merge with.');
    const ids = this.answersWith(from);
    this.replace(from, this.find(into) ?? into.trim(), ids);
    return ids.length;
  }

  // Moves the chosen answers from `code` to `to`, which may be new.
  move(code, to, answerIds) {
    const { name, ids } = this.checkedMove(code, to, answerIds);
    this.replace(code, name, ids);
    return ids;
  }

  // The name as stored, and the chosen answers that have `code`.
  checkedMove(code, to, answerIds) {
    const typed = to.trim();
    if (!typed) throw new Error('Type a name for the new code first.');
    if (sameName(code, typed)) throw new Error('Choose a different name for the new code.');
    const with_ = new Set(this.answersWith(code));
    const ids = answerIds.filter((id) => with_.has(id));
    if (!ids.length) throw new Error('Choose at least one answer to move.');
    return { name: this.find(typed) ?? typed, ids };
  }

  // Adds `to`, which may be new, beside `code` on the chosen answers: on the
  // whole answer and on each part that has `code`, which stays. Returns the
  // answers that did not have it yet.
  addBeside(code, to, answerIds) {
    const { name, ids } = this.checkedMove(code, to, answerIds);
    const added = ids.filter((id) => !this.hasCode(id, name));
    const chosen = new Set(ids);
    const beside = (codes) => (has(codes, code) && !has(codes, name) ? [...codes, name] : codes);
    for (const id of ids) if (this.whole.has(id)) this.whole.set(id, beside(this.whole.get(id)));
    for (const segment of this.segments) if (chosen.has(segment.answerId)) segment.codes = beside(segment.codes);
    this.changed();
    return added;
  }

  // In each answer, on the whole answer and on each segment, `code`
  // becomes `name`, kept in place and never twice.
  replace(code, name, answerIds) {
    const swap = (codes) => {
      const at = codes.findIndex((c) => sameName(c, code));
      if (at < 0) return codes;
      const next = [...codes];
      if (codes.some((c, k) => k !== at && sameName(c, name))) next.splice(at, 1);
      else next[at] = name;
      return next;
    };
    const ids = new Set(answerIds);
    for (const id of ids) if (this.whole.has(id)) this.whole.set(id, swap(this.whole.get(id)));
    for (const segment of this.segments) if (ids.has(segment.answerId)) segment.codes = swap(segment.codes);
    this.changed();
  }

  answersWith(code) {
    return [...this.byAnswer].filter(([, codes]) => has(codes, code)).map(([id]) => id);
  }

  // How many students have each code, most first. studentOf(answerId).
  countsByStudent(studentOf) {
    return this.names()
      .map((code) => ({ code, students: new Set(this.answersWith(code).map(studentOf)).size }))
      .sort((a, b) => b.students - a.students || a.code.localeCompare(b.code));
  }

  // Every answer's codes, whole and parts together, as a plain object.
  perAnswer() { return Object.fromEntries([...this.byAnswer].map(([id, codes]) => [id, [...codes]])); }

  // The codes on whole answers, in the shape saved since the first version.
  toJSON() { return Object.fromEntries(this.whole); }

  segmentsJSON() { return { list: this.segments.map((s) => ({ ...s, codes: [...s.codes] })), next: this.next }; }
}
