// One model for every method (design round 57, redone with experts from all
// method families). A judgement puts a unit of the data under a label:
//   unit   { answer } a whole answer, { answer, segment } part of one, or
//          { student } a whole student's answers taken together, or
//          { question } every answer to one question (Fereday's summary)
//   label  the id of a code, category, theme, level or pattern
//   role   what the judgement says about the unit, e.g. 'fits'
//   value  optional: a text, a level or an option
//   by     who made it ('you', a coder's name, or 'computer')
//   at     when, as an ISO string
// Counts, matrices and tables are worked out from judgements, never stored.
// The records that grew for one method each move in here store by store.

// DOES_NOT_FIT (design round 61): a unit read and judged not to belong
// under the label; one unit never holds both.
export const ROLES = Object.freeze({ FITS: 'fits', SUMMARY: 'summary', BORDERLINE: 'borderline', DOES_NOT_FIT: 'does not fit' });

const sameUnit = (a, b) => a.answer === b.answer && a.segment === b.segment && a.student === b.student && a.question === b.question;

function unitOf({ answer, segment, student, question } = {}) {
  const unit = {};
  if (question != null) unit.question = String(question);
  if (answer != null) unit.answer = String(answer);
  if (segment != null) unit.segment = String(segment);
  if (student != null) unit.student = String(student);
  return unit;
}

function judgementOf({ unit, label, role, value, by, at }) {
  const judgement = { unit: unitOf(unit), label: String(label), role: role ?? null };
  if (value != null) judgement.value = value;
  if (by != null) judgement.by = by;
  if (at != null) judgement.at = at;
  return judgement;
}

export class JudgementBook {
  constructor(list = []) {
    this.list = list.map(judgementOf);
  }

  // Adds a judgement unless the same unit already has it; returns true if added.
  add({ unit, label, role = null, value, by = 'you', at = new Date().toISOString() }) {
    if (this.find(unit, label, role)) return false;
    this.list.push(judgementOf({ unit, label, role, value, by, at }));
    return true;
  }

  find(unit, label, role = null) {
    const u = unitOf(unit);
    return this.list.find((j) => j.label === String(label) && j.role === role && sameUnit(j.unit, u)) ?? null;
  }

  remove(unit, label, role = null) {
    const found = this.find(unit, label, role);
    if (found) this.list.splice(this.list.indexOf(found), 1);
    return Boolean(found);
  }

  where({ label, role } = {}) {
    return this.list.filter((j) => (label == null || j.label === String(label)) && (role === undefined || j.role === role));
  }

  // The answers judged with this role under this label, in the order judged.
  answersWith(label, role) {
    return this.where({ label, role }).map((j) => j.unit.answer).filter((id) => id != null);
  }

  get size() {
    return this.list.length;
  }

  toJSON() {
    return this.list.map((j) => ({ ...j, unit: { ...j.unit } }));
  }

  // Saved projects from before the one model kept reviewing as
  // review: { categoryId: [answerIds that fit] }; they become judgements.
  static fromJSON(list = [], { review = {} } = {}) {
    const book = new JudgementBook(Array.isArray(list) ? list : []);
    for (const [label, ids] of Object.entries(review ?? {})) {
      for (const answer of ids ?? []) book.add({ unit: { answer }, label, role: ROLES.FITS, by: 'you', at: null });
    }
    return book;
  }
}
