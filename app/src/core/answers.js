// The code-first way of working reads whole answers, not paragraphs: one
// answer is what a student wrote in one box. These helpers build answers
// from the paragraph units and give them blind student numbers.
import { dot } from './neighbours.js';

// units: paragraph units in file order. Returns answers in file order:
// [{ id, personId, question, background, text, unitIndexes }].
export function answersFromUnits(units) {
  const byId = new Map();
  units.forEach((unit, i) => {
    if (!byId.has(unit.answerId)) {
      byId.set(unit.answerId, { id: unit.answerId, personId: unit.personId, question: unit.question, background: unit.background, paragraphs: [], unitIndexes: [] });
    }
    const answer = byId.get(unit.answerId);
    answer.paragraphs.push(unit.text);
    answer.unitIndexes.push(i);
  });
  return [...byId.values()].map(({ paragraphs, ...answer }) => ({ ...answer, text: paragraphs.join('\n\n') }));
}

// Switching between reading paragraphs (while I read) and whole answers
// (after I have coded) keeps what was read and where the person was.
// units: paragraph units in file order, each with id and answerId.

// To whole answers: an answer counts as read once any paragraph of it was.
export function placeInAnswers(units, readUnitIds, currentUnitId) {
  const read = new Set(units.filter((u) => readUnitIds.has(u.id)).map((u) => u.answerId));
  const current = units.find((u) => u.id === currentUnitId)?.answerId ?? null;
  return { read, current };
}

// To paragraphs: every paragraph of a read answer counts as read, and the
// place is the first paragraph of the current answer.
export function placeInParagraphs(units, readAnswerIds, currentAnswerId) {
  const read = new Set(units.filter((u) => readAnswerIds.has(u.answerId)).map((u) => u.id));
  const current = units.find((u) => u.answerId === currentAnswerId)?.id ?? null;
  return { read, current };
}

// One vector per answer: the mean of its paragraphs' vectors, made unit
// length again, so the dot product stays the cosine.
export function answerVectors(answers, unitVectors) {
  return answers.map((answer) => {
    const sum = new Float32Array(unitVectors[answer.unitIndexes[0]].length);
    for (const i of answer.unitIndexes) unitVectors[i].forEach((v, d) => { sum[d] += v; });
    const length = Math.sqrt(dot(sum, sum)) || 1;
    return sum.map((v) => v / length);
  });
}

// FNV-1a, a small stable hash: the same id always gets the same number.
function hash(text) {
  let h = 0x811c9dc5;
  for (const char of text) {
    h ^= char.codePointAt(0);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

// A random draw that comes out the same each time for the same text. The hash
// alone gives ids that differ in one figure (R420, R427) numbers close to each
// other, so its first few answers are neighbours in the file; these last steps
// (MurmurHash3's finaliser) spread them out.
export function randomPlace(text) {
  let h = hash(text);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

// Numbers 001, 002 ... that say nothing about a student's group or place in
// the file, so faculty and year stay hidden while coding. Stable between
// visits, because the order comes from a hash of each student's id.
// A mixed reading order for coding first, so an answer's place in the file
// (often sorted by faculty and year) does not give its group away. The
// order is the same on every visit: it comes from a hash of each answer's
// id. (Ane, 2026-12-03, after the second live walk.) Returns indexes.
export function mixedOrder(answerIds) {
  return answerIds.map((id, i) => [hash(id), id, i])
    .sort((a, b) => a[0] - b[0] || a[1].localeCompare(b[1]))
    .map(([, , i]) => i);
}

export function blindNumbers(personIds) {
  const people = [...new Set(personIds)].sort((a, b) => hash(a) - hash(b) || a.localeCompare(b));
  const digits = Math.max(3, String(people.length).length);
  return new Map(people.map((id, k) => [id, String(k + 1).padStart(digits, '0')]));
}

// Answers in the order of the blind student numbers: random, and the same
// every time. byId: answer id -> answer; numbers: person id -> number.
export function inNumberOrder(ids, { byId, numbers }) {
  const number = (id) => Number(numbers.get(byId.get(id)?.personId) ?? Infinity);
  return [...ids].sort((a, b) => number(a) - number(b) || 0);
}
