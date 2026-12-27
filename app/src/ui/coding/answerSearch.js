// Searching the answers with a sentence of the person's own: one search,
// shown beside the answer being coded (readCode/searchBeside.js) and on the
// map (map/setPanel.js). Changing between List and Map keeps it. ws.search:
//   { kind: 'search', text, state, found, of, sample, near, far, error, code, shown }
// found: indexes, most similar first; of: how many answers were searched;
// near: index -> the sentence to underline; far: the answers may not mention
// it at all; code: the code applied on the map.
import { $, esc } from '../dom.js';
import { shownHtml } from '../shownText.js';
import { partsDecorator } from './parts.js';
import { sentenceRanges } from '../../core/closestSentence.js';
import { isFewWords, mayNotBeMentioned, mostSimilarRange, searchAnswers } from '../../core/answerSearch.js';

export const FOUND_PAGE = 10; // found answers shown at once
export const FOUND_AS = 'an answer found by a search';

// Searches the answers with the person's words. onChange: called when the
// search has started, and again when it is done or has failed, unless
// another search has replaced it.
export async function runSearch(ws, text, onChange) {
  const search = { kind: 'search', text, state: 'reading', found: [], of: 0, sample: Boolean(ws.project.activeSample), near: new Map(), far: false, error: null, code: ws.search?.code ?? null, shown: FOUND_PAGE };
  ws.search = search;
  onChange();
  try {
    const sentence = await ws.readOne(text, () => ws.say('Starting the embedding model for the search.'));
    const setAside = ws.nonAnswerIndexes();
    const mayFind = (i) => !setAside.has(i) && ws.inSample(ws.answers[i].personId);
    search.of = ws.answers.filter((_, i) => mayFind(i)).length;
    search.found = searchAnswers(ws.vectors, sentence, mayFind);
    const nearest = await nearestSentences(ws, search.found, sentence);
    search.near = new Map(nearest.filter(({ only }) => !only).map(({ i, range }) => [i, range]));
    search.far = mayNotBeMentioned(nearest.map(({ similarity }) => similarity), ws.modelInUse?.());
    search.state = 'ready';
    ws.project.history.add(`Searched the answers for “${text}”: the ${search.found.length} most similar were listed`);
    ws.save();
  } catch (error) {
    search.state = 'failed';
    search.error = error?.message ?? String(error);
  }
  if (ws.search === search) onChange();
}

// In each found answer, the sentence most similar to what was typed: the
// reason to check, underlined unless it is the answer's only one. Measured on the made-up interviews
// with their answer key (27 Dec 2026): it is the right sentence in 97 of
// 103 answers that fit, against 19 for the sentence sharing most words.
async function nearestSentences(ws, found, search) {
  return Promise.all(found.map(async (i) => {
    const { text } = ws.answers[i];
    const ranges = sentenceRanges(text);
    const vectors = await Promise.all(ranges.map(({ start, end }) => ws.readOne(text.slice(start, end))));
    return { i, only: ranges.length < 2, ...mostSimilarRange(ranges, vectors, search) };
  }));
}

// A found answer in full, with that sentence underlined.
export function foundTextHtml(ws, search, i) {
  const answer = ws.answers[i];
  return shownHtml(ws.project, answer, partsDecorator(ws, answer, { open: null, sentences: false, near: search.near.get(i) ?? null }));
}

export function searchFormHtml(text = '') {
  return `<form class="answerSearch" id="answerSearch" role="search" data-computer="answerSearch">
      <input class="field" id="answerSearchText" data-focus="answerSearchText" type="text" autocomplete="off" aria-label="Search the answers with a sentence" placeholder="Something an answer might say" value="${esc(text)}" data-sent="${esc(text)}">
      <button class="btn small" type="submit">Search</button>
    </form>`;
}

// What the search is doing, or what its list is and is not.
export function searchLineHtml(search, more = '') {
  if (search.state === 'reading') return '<p class="small" role="status">Searching the answers…</p>';
  if (search.state === 'failed') return `<p class="small" role="alert">The search stopped: ${esc(search.error)}. Press Search to try again.</p>`;
  if (!search.found.length) return '<p class="small">No answers to search.</p>';
  const from = search.sample ? ' in the first sample' : '';
  const hint = isFewWords(search.text) ? ' A full sentence finds more that fit.' : '';
  const underlined = search.near.size ? ', with the most similar sentence underlined' : '';
  const far = search.far ? '<b>No answer is very similar to what you typed. The answers may not mention it.</b> ' : '';
  return `<p class="small">${far}The ${search.found.length} of ${search.of.toLocaleString('en')} answers${from} most similar to what you typed${underlined}. Some will not fit, and others that fit may not be listed.${hint}${more}</p>`;
}

// The button for the next found answers, or nothing.
export function moreFoundHtml({ found, shown }) {
  const left = found.length - shown;
  return left > 0 ? `<button type="button" class="btn small show" id="moreFound" data-focus="moreFound">Show ${Math.min(FOUND_PAGE, left)} more</button>` : '';
}

// onSearch(text): the form was sent with something in it.
export function wireSearchForm(root, onSearch) {
  const form = $('#answerSearch', root);
  if (!form) return;
  form.onsubmit = (event) => {
    event.preventDefault();
    const text = $('#answerSearchText', form).value.trim();
    if (text) onSearch(text);
  };
}

export const foundWords = ({ found }) => `${found.length} ${found.length === 1 ? 'answer' : 'answers'} listed, most similar first.`;
