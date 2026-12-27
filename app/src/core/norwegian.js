// Whether a file's answers are in Norwegian, so that they can be read with
// the model made for it (embed/modelChoice.js). Small words, counted over the
// whole file: single answers can be too short to tell, and a few answers in
// another language change nothing.

// Words that Norwegian, Bokmål or Nynorsk, uses all the time and Danish and
// Swedish spell in another way or do not have.
const NORWEGIAN_WORDS = new Set('å seg meg deg noe noen hva mye etter eg ikkje ein eit kva mykje frå noko nokon'.split(' '));
const DANISH_AND_SWEDISH_WORDS = new Set('af sig mig dig ud noget nogen hvad meget efter att och jag inte från något någon vad mycket är för'.split(' '));
const SHARED_WORDS = new Set('og i at det er som en til på ikke jeg man kan de den med om vi har'.split(' '));
const LEAST_SHARE = 0.1; // of all words, small words that Norwegian uses

const shareOf = (words, set) => words.filter((word) => set.has(word)).length / words.length;

export function isNorwegian(texts) {
  const words = texts.join(' ').toLocaleLowerCase('nb').match(/\p{L}+/gu) ?? [];
  if (!words.length) return false;
  const norwegian = shareOf(words, NORWEGIAN_WORDS);
  return norwegian + shareOf(words, SHARED_WORDS) >= LEAST_SHARE && norwegian > shareOf(words, DANISH_AND_SWEDISH_WORDS);
}
