// The search beside the answer being coded (design round of 27 Dec 2026,
// second part; 19-user walk: the button beside Read, found alone by 16 of
// 17). The list stays while its answers are opened one after another, and
// they are coded in the one code field. Once the open answer, itself found,
// has codes, the ones that fit can be pressed under the others in the
// list, as under similar answers (codesToApply.js).
import { $, $$, esc } from '../../dom.js';
import { registerOtherwise } from '../../palette.js';
import { keepAnswer, keepPlaces } from '../../keepDraft.js';
import { waitingAttrs } from '../../computerWait.js';
import { FOUND_AS, FOUND_PAGE, foundTextHtml, foundWords, moreFoundHtml, runSearch, searchFormHtml, searchLineHtml, wireSearchForm } from '../answerSearch.js';
import { codesOnHtml, codesToApplyHtml, wireCodesToApply } from './codesToApply.js';
import { key } from './partsWiring.js';

// Not while the reliability sample is coded: it is coded from the codebook alone.
const canSearch = (ws) => Boolean(ws.readOne) && !ws.sampleBlind;

export const searchOpen = (ws) => Boolean(ws.searchOpen) && ws.hasMeaning && canSearch(ws);

export function searchButtonHtml(ws) {
  if (!canSearch(ws)) return '';
  const open = searchOpen(ws);
  return `<button type="button" class="btn small show${open ? ' on' : ''}" id="searchOpen" data-search-open data-computer="answerSearch" data-focus="searchOpen" aria-expanded="${open}" aria-controls="sidePanel" aria-keyshortcuts="/" ${waitingAttrs(ws)}>Search the answers ${key('/')}</button>`;
}

export function searchBesideHtml(ws) {
  const { search } = ws;
  if (!search) return `<section class="searchBeside" aria-label="Search the answers">${searchFormHtml()}</section>`;
  const list = search.state === 'ready' && search.found.length
    ? `<div class="foundAnswers" data-least-room="240" data-list-key="${esc(search.text)}"><ol>${search.found.slice(0, search.shown).map((i, k) => rowHtml(ws, i, k)).join('')}</ol>${moreFoundHtml(search)}</div>`
    : '';
  return `<section class="searchBeside" aria-label="Search the answers">${searchFormHtml(search.text)}${searchLineHtml(search, ' Press one to open it.')}${list}</section>`;
}

function rowHtml(ws, i, k) {
  const found = ws.search.found.includes(ws.current) && i !== ws.current;
  const text = `<span class="t">${foundTextHtml(ws, ws.search, i)}</span><span class="small"><span class="nearNo" aria-hidden="true">${k + 1}</span>${ws.answerSourceHtml(i)}</span>`;
  if (i === ws.current) return `<li class="studentAnswer here" aria-current="true"><span class="small"><b>Coding now</b></span>${text}</li>`;
  const row = (found && codesToApplyHtml(ws, i, `foundApply-${k}`)) || codesOnHtml(ws, i);
  return `<li><button type="button" class="studentAnswer" data-found="${i}" data-focus="found-${k}">${text}</button>${row}</li>`;
}

export function wireSearchBeside(body, ws) {
  const draw = (focus) => {
    ws.focusNext(focus);
    keepAnswer(() => ws.render());
  };
  $('#searchOpen', body)?.addEventListener('click', () => {
    ws.searchOpen = !searchOpen(ws);
    draw(ws.searchOpen ? 'answerSearchText' : 'searchOpen');
  });
  const search = (text) => runSearch(ws, text, () => {
    if (ws.tab !== 'code' || ws.mapView || !searchOpen(ws)) return;
    const typing = document.activeElement?.closest?.('.answer input, .answer textarea'); // gone back to coding meanwhile
    draw(typing?.dataset.focus ?? 'answerSearchText');
    if (ws.search.state === 'ready') ws.say(foundWords(ws.search));
  });
  // A sentence typed in the search of steps and codes, which holds no
  // answers, can be searched for here (blind comparison, 27 Dec 2026).
  registerOtherwise((text) => {
    const button = $('#searchOpen');
    if (!button || !ws.hasMeaning) return null;
    return { name: `Search the answers for “${text}”`, run: () => { ws.searchOpen = true; search(text); } };
  });
  if (!searchOpen(ws)) return;
  wireSearchForm($('.searchBeside', body), search);
  for (const row of $$('[data-found]', body)) {
    row.onclick = () => {
      ws.focusNext('codeField');
      ws.go(Number(row.dataset.found), { fromSimilar: true });
    };
  }
  wireCodesToApply(body, ws, () => FOUND_AS, { change: keepPlaces });
  $('#moreFound', body)?.addEventListener('click', () => {
    const from = ws.search.shown;
    ws.search.shown = from + FOUND_PAGE;
    draw(`found-${from}`);
  });
}
