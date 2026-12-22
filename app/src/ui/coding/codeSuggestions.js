// Answers close to a code and not coded yet: the list behind Suggestions
// (flaggedTab.js) and behind the similar answers when they centre on a
// code (readCode/similar.js, week 2 of the six-week plan). One source, so
// both show the same answers in the same order.
import { fromSearch } from '../../core/suggestionSources.js';

// Where the Suggestions come from (core/suggestionSources.js): a search
// from the code's definition and its answers when it has a definition;
// else the answers close to a coded answer. { kind, items, state, error }.
// (Pattern confirmation checks patterns only, so no code sample here.)
// among(index): which answers may be suggested; every answer unless given.
export function suggestionsOf(ws, code, close, among = () => true) {
  const coded = ws.indexesWith(code);
  const notThis = ws.project.challengeOf(code).notThis.map((id) => ws.indexById.get(id)).filter((i) => i !== undefined);
  const decided = new Set([...coded, ...notThis]);
  const definition = ws.project.codeCards.of(code).definition.trim();
  if (!definition) return { kind: 'close', items: close.filter(({ index }) => among(index)), coded: coded.length };
  const search = ws.closeSearch;
  const current = search && search.code === code && search.definition === definition && search.coded === coded.length;
  if (!current) ws.findCloseToCode(code);
  const now = ws.closeSearch;
  if (now?.state !== 'ready') return { kind: 'search', items: [], state: now?.state ?? 'reading', error: now?.error, coded: coded.length };
  return { kind: 'search', items: fromSearch(ws.vectors, now.hits.filter(({ index }) => among(index)), coded, new Set([...decided, ...ws.nonAnswerIndexes()])), state: 'ready', coded: coded.length };
}


// How many similar answers show, beside an answer or centred on a code:
// one list, one length. Decided answers leave the list and the next closest come in, so
// it never reads as a queue to clear (fresh-eyes panel, 14 Dec), and the
// page does not grow past the answer being read.
export const SIMILAR_SHOWN = 5;

// The similar answers centred on the code ws.similarCode, or null when
// they centre on the answer being read. { code, source, items }.
export function codeNeighbours(ws) {
  const code = ws.similarCode;
  if (!code || !ws.hasMeaning || !ws.indexesWith(code).length) return null;
  const source = suggestionsOf(ws, code, ws.challenge(code).close, (i) => ws.inSample(ws.answers[i].personId));
  return { code, source, items: source.items.slice(0, SIMILAR_SHOWN) };
}
