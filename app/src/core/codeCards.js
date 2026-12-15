// Code cards: what each code means, following Mayring's coding agenda
// (definition, example, rule for borderline cases). Every field is optional;
// the code's name lives in the code book. The example is an answer id, so a
// card never holds interview text.
import { sameName } from './names.js';

// source (method review, 8 Dec, D13): where a code set in advance comes
// from (a theory, an earlier study, the interview guide).
export const CARD_FIELDS = Object.freeze(['definition', 'example', 'rule', 'source']);
export const CARD_FIELD_NAMES = Object.freeze({ definition: 'definition', example: 'example', rule: 'coding rule', source: 'source' });

// versions: the definition and rule as they were each time the person
// finished changing them, oldest first (epic A2, codebook versions).
// fromCodebook: the code came from a codebook file, so it is listed even
// before any answer has it (epic A4).
// origin: where a code started when it came from a computer suggestion
// (epic H8, "Make a code from this"), in words; empty otherwise.
// Plan 4, week 3 (Krippendorff 2019; Neuendorf 2017: the codebook is fixed
// before the reliability test): a code added to the codebook while coding
// all answers, after the test, keeps this origin, so the test step can say
// which codes it does not cover.
export const AFTER_TEST = 'added while coding all answers, after the reliability test';
export const codesAfterTest = (project) => project.codeNames().filter((code) => project.codeCards.of(code).origin === AFTER_TEST);
const emptyCard = () => ({ definition: '', example: null, rule: '', source: '', versions: [], fromCodebook: false, origin: '' });
const VERSIONED = ['definition', 'rule'];

export class CodeCards {
  // byCode: { code: { definition, example, rule } }
  constructor(byCode = {}) {
    this.byCode = Object.fromEntries(Object.entries(byCode).map(([code, card]) => [code, { ...emptyCard(), ...card, versions: [...(card.versions ?? [])] }]));
  }

  static fromJSON(json) { return new CodeCards(json ?? {}); }

  keyOf(code) { return Object.keys(this.byCode).find((k) => sameName(k, code)) ?? null; }

  // The card for a code; an empty one when nothing has been written yet.
  of(code) {
    const key = this.keyOf(code);
    return key ? this.byCode[key] : emptyCard();
  }

  // Returns true when the field changed.
  set(code, field, value) {
    if (!CARD_FIELDS.includes(field) && field !== 'fromCodebook' && field !== 'origin') throw new Error(`A codebook entry has no field “${field}”.`);
    const clean = typeof value === 'string' ? value.trim() : value;
    const card = this.of(code);
    if (card[field] === clean) return false;
    this.byCode[this.keyOf(code) ?? code] = { ...card, [field]: clean };
    this.dropIfEmpty(code);
    return true;
  }

  // Keeps the definition and rule as one version, when they differ from the
  // last version kept. Returns true when a version was added.
  commit(code, at = Date.now()) {
    const card = this.of(code);
    const last = card.versions.at(-1) ?? { definition: '', rule: '' };
    if (VERSIONED.every((f) => card[f] === last[f])) return false;
    this.byCode[this.keyOf(code) ?? code] = { ...card, versions: [...card.versions, { at, definition: card.definition, rule: card.rule }] };
    return true;
  }

  // When the definition or rule last changed, or null if never.
  lastChange(code) { return this.of(code).versions.at(-1)?.at ?? null; }

  // Earlier versions, newest first, without the one in use now.
  earlier(code) { return this.of(code).versions.slice(0, -1).reverse(); }

  rename(code, name) {
    const key = this.keyOf(code);
    if (!key) return;
    const card = this.byCode[key];
    delete this.byCode[key];
    this.byCode[name] = card;
  }

  // The merged code keeps its own fields and takes the other's where its
  // own are empty. Returns the fields of `from` that were not kept, so the
  // person can be told.
  merge(from, into) {
    const source = this.of(from);
    const target = this.of(into);
    const lost = CARD_FIELDS.filter((f) => source[f] && target[f] && source[f] !== target[f]);
    for (const field of CARD_FIELDS) if (!target[field] && source[field]) this.set(into, field, source[field]);
    this.remove(from);
    return lost;
  }

  // Clears the example when that answer no longer has the code.
  forgetExample(code, answerIds) {
    if (answerIds.includes(this.of(code).example)) this.set(code, 'example', null);
  }

  remove(code) {
    const key = this.keyOf(code);
    if (key) delete this.byCode[key];
  }

  dropIfEmpty(code) {
    const card = this.of(code);
    if (!card.definition && !card.example && !card.rule && !card.source && !card.versions.length && !card.fromCodebook && !card.origin) this.remove(code);
  }

  // Codes listed by a codebook file, in its order.
  listed() { return Object.keys(this.byCode).filter((k) => this.byCode[k].fromCodebook); }

  toJSON() { return this.byCode; }
}
