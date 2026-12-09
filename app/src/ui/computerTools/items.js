// What the Computer tools work on, for the unit of analysis chosen (epic
// H7): whole answers or paragraphs, with their embeddings, their text as it
// shows (de-identification placeholders in place of hidden words), and a
// line saying who and which question, with blind student numbers.
import { answersFromUnits, answerVectors, blindNumbers } from '../../core/answers.js';
import { answerMapRequest, paragraphMapRequest } from '../../map/wholeMap.js';
import { COMPUTER_UNITS } from '../../core/computerTools.js';

// Returns { unit, items: [{ id, answerId, personId, text, question }],
// vectors (or null before the file is read), mapRequest, meta(i) }.
export function itemsFor(corpus, project, unit) {
  const { deid } = project;
  const numbers = blindNumbers(corpus.units.map((u) => u.personId));
  if (unit === COMPUTER_UNITS.PARAGRAPH) {
    const items = corpus.units.map((u) => ({ id: u.id, answerId: u.answerId, personId: u.personId, question: u.question, text: deid.shown(u.text, u.personId, u.id), unit: u }));
    return {
      unit: 'paragraph',
      items,
      vectors: corpus.vectors ?? null,
      mapRequest: corpus.vectors ? paragraphMapRequest(corpus) : null,
      meta: (i) => meta(corpus, numbers, items[i]),
    };
  }
  const answers = answersFromUnits(corpus.units);
  const items = answers.map((a) => ({
    id: a.id,
    answerId: a.id,
    personId: a.personId,
    question: a.question,
    text: a.unitIndexes.map((i) => deid.shown(corpus.units[i].text, a.personId, corpus.units[i].id)).join('\n\n'),
    unit: a,
  }));
  const vectors = corpus.vectors ? answerVectors(answers, corpus.vectors) : null;
  return {
    unit: 'answer',
    items,
    vectors,
    mapRequest: vectors ? answerMapRequest(corpus, answers, vectors) : null,
    meta: (i) => meta(corpus, numbers, items[i]),
  };
}

const meta = (corpus, numbers, item) => [`Student ${numbers.get(item.personId)}`, corpus.questionName(item.question)].filter(Boolean).join(' · ');

// Design round 31: a run can keep to the answers to one question (null for
// all). The items keep their order; fullIndex maps back to the whole list,
// for the map of all answers. left: answer ids the run left out as
// non-answers (design round "Short answers and non-answers", 9 Dec); a
// kept run passes its own, so its numbers keep pointing at the same items.
export function itemsOfQuestion(what, question, left = []) {
  const all = question === null || question === undefined;
  const out = new Set(left);
  if (all && !out.size) return { ...what, fullIndex: null };
  const fullIndex = [];
  what.items.forEach((item, i) => { if ((all || item.question === question) && !out.has(item.answerId)) fullIndex.push(i); });
  return {
    ...what,
    items: fullIndex.map((i) => what.items[i]),
    vectors: what.vectors ? fullIndex.map((i) => what.vectors[i]) : null,
    meta: (i) => what.meta(fullIndex[i]),
    fullIndex,
  };
}
