// Epic C2: keywords for a group, by keyness. Each word used in one
// group is compared with the same word in all the other groups:
//
// - log-likelihood (G², Dunning 1993) says how unlikely the difference is
//   by chance. 3.84 is the usual cut-off (p < 0.05, one degree of freedom).
// - log ratio (Hardie 2014) says how big the difference is: log2 of the
//   word's share of all words in the group over its share in the others.
//   "Times more often" is 2 to that power.
//
// Words used by fewer students than the minimum are left out, so one
// talkative student cannot make a word typical. Placeholders from
// de-identification are never counted. It needs no embedding model.

export const CHANCE = 3.84;
export const MIN_STUDENTS = 3;
const ZERO = 0.5; // stands in for a count of 0 in the log ratio

const PLACEHOLDER = /\[[^\]\n]*\]/gu;
const WORD = /\p{L}[\p{L}\p{N}-]*/gu;
// Design round "Short answers and non-answers" (9 Dec): transcription
// marks are the transcriber's words, not the student's. Square brackets
// ("[uhørbart]") already go with the placeholders; one word in round
// brackets ("(ler)", "(pause)") goes too. Neither is counted.
const TRANSCRIPTION_MARK = /\(\p{L}+\)/gu;

// The words of one text, in small letters, without placeholders. head
// (wordList.js) counts a form under the head word the person chose.
// Design round 63: head(word, before) also gets the word before, which
// settles a form with two readings (lemmas.js); stop words, when given,
// leave before forms are joined, so "gikk" is not counted as "gå".
export function wordsOf(text, head = null, stopWords = null) {
  return wordPairsOf(text, head, stopWords).map((p) => p.head);
}

// The same words as { word (as written), head (counted under) }.
export function wordPairsOf(text, head = null, stopWords = null) {
  const words = (text.replace(PLACEHOLDER, ' ').replace(TRANSCRIPTION_MARK, ' ').match(WORD) ?? []).map((w) => w.toLocaleLowerCase('nb'));
  const pairs = [];
  words.forEach((word, i) => {
    if (stopWords?.has(word)) return;
    pairs.push({ word, head: head ? head(word, words[i - 1]) : word });
  });
  return pairs;
}

function logLikelihood(a, b, c, d) {
  const e1 = (c * (a + b)) / (c + d);
  const e2 = (d * (a + b)) / (c + d);
  const term = (o, e) => (o > 0 ? o * Math.log(o / e) : 0);
  return 2 * (term(a, e1) + term(b, e2));
}

// texts: [{ text, personId }], as they show in the project.
// groupOf(personId): the group's key. Returns the words typical of the
// target group, most typical first: [{ word, uses, others, students,
// timesMore, logRatio, logLikelihood }], and the word totals.
export function typicalWords(texts, groupOf, target, { minStudents = MIN_STUDENTS, head = null } = {}) {
  const inGroup = new Map();
  const inOthers = new Map();
  const studentsOf = new Map();
  let groupWords = 0;
  let otherWords = 0;
  for (const { text, personId } of texts) {
    const mine = groupOf(personId) === target;
    for (const word of wordsOf(text, head)) {
      if (mine) {
        groupWords += 1;
        inGroup.set(word, (inGroup.get(word) ?? 0) + 1);
        if (!studentsOf.has(word)) studentsOf.set(word, new Set());
        studentsOf.get(word).add(personId);
      } else {
        otherWords += 1;
        inOthers.set(word, (inOthers.get(word) ?? 0) + 1);
      }
    }
  }
  const words = [];
  if (!groupWords || !otherWords) return { words, groupWords, otherWords };
  for (const [word, a] of inGroup) {
    const students = studentsOf.get(word).size;
    if (students < minStudents) continue;
    const b = inOthers.get(word) ?? 0;
    if (a / groupWords <= b / otherWords) continue; // typical means more common here
    const ll = logLikelihood(a, b, groupWords, otherWords);
    if (ll < CHANCE) continue;
    const logRatio = Math.log2((a / groupWords) / ((b || ZERO) / otherWords));
    words.push({ word, uses: a, others: b, students, logRatio, timesMore: 2 ** logRatio, logLikelihood: ll });
  }
  words.sort((x, y) => y.logLikelihood - x.logLikelihood || x.word.localeCompare(y.word, 'nb'));
  return { words, groupWords, otherWords };
}
