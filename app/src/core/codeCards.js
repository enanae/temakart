// Code cards: what each code means, following Mayring's coding agenda
// (definition, example, rule for borderline cases). Every field is optional;
// the code's name lives in the code book. The example is an answer id, so a
// card never holds interview text.
import { sameName } from './names.js';

export const CARD_FIELDS = Object.freeze(['definition', 'example', 'rule']);
export const CARD_FIELD_NAMES = Object.freeze({ definition: 'definition', example: 'example', rule: 'coding rule' });

const emptyCard = () => ({ definition: '', example: null, rule: '' });

export class CodeCards {
  // byCode: { code: { definition, example, rule } }
  constructor(byCode = {}) {
    this.byCode = Object.fromEntries(Object.entries(byCode).map(([code, card]) => [code, { ...emptyCard(), ...card }]));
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
    if (!CARD_FIELDS.includes(field)) throw new Error(`A code card has no field “${field}”.`);
    const clean = typeof value === 'string' ? value.trim() : value;
    const card = this.of(code);
    if (card[field] === clean) return false;
    this.byCode[this.keyOf(code) ?? code] = { ...card, [field]: clean };
    this.dropIfEmpty(code);
    return true;
  }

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
    if (!card.definition && !card.example && !card.rule) this.remove(code);
  }

  toJSON() { return this.byCode; }
}
