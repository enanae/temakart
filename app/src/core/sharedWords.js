// Finds the words two answers share, as evidence a person can check.
// Common little words and words used almost everywhere are left out, and
// rarer words come first, because they say more.

const STOP_WORDS = new Set(`og i jeg det at en er som på å for med til av ikke var de vi har om men så seg kan
den et du meg mitt min mine sin sitt sine fra eller når også bare noe hva der her da ble blir
være vært andre alle mye mer veldig litt jo ja nei hadde skulle kunne ville må fikk få hvor
man oss dem deg hun han dette disse slik sånn hele helt eg ikkje e æ mæ dæm itj ein eit
kva korleis berre nok dei vart vore eitt fordi etter under over inn ut opp ned mellom
like liksom kanskje egentlig faktisk gang ganger`.split(/\s+/));

const MIN_LENGTH = 4;
const MAX_SHARE = 0.08; // words in more than 8% of units are too common to count
const MAX_SHOWN = 3;

export function contentWords(text) {
  const words = text.toLowerCase().match(/\p{L}+/gu) ?? [];
  return new Set(words.filter((w) => w.length >= MIN_LENGTH && !STOP_WORDS.has(w)));
}

export class SharedWords {
  constructor(texts) {
    this.wordSets = texts.map(contentWords);
    this.documentCount = new Map();
    for (const words of this.wordSets) {
      for (const w of words) this.documentCount.set(w, (this.documentCount.get(w) ?? 0) + 1);
    }
    this.limit = texts.length * MAX_SHARE;
  }

  between(i, j) {
    const other = this.wordSets[j];
    return [...this.wordSets[i]]
      .filter((w) => other.has(w) && this.documentCount.get(w) <= this.limit)
      .sort((a, b) => this.documentCount.get(a) - this.documentCount.get(b))
      .slice(0, MAX_SHOWN);
  }
}
