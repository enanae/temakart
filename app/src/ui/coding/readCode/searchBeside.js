// The search beside the answer being coded (design round of 27 Dec 2026,
// second part; 19-user walk: the button beside Read, found alone by 16 of
// 17). The list stays while its answers are opened one after another, and
// they are coded in the one code field. Once the open answer, itself found,
// has a code, the others can get the same code in the list, as similar
// answers can.
import { $, $$, esc } from '../../dom.js';
import { registerOtherwise } from '../../palette.js';
import { keepAnswer } from '../../keepDraft.js';
import { waitingAttrs } from '../../computerWait.js';
import { FOUND_AS, FOUND_PAGE, foundTextHtml, foundWords, moreFoundHtml, runSearch, searchFormHtml, searchLineHtml, wireSearchForm } from '../answerSearch.js';
import { codeToApply } from './similar.js';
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
  const codes = ws.project.codes.codesOf(ws.answers[i].id);
  const codeLine = codes.length ? `<span class="small">${ws.project.words('Codes')}: ${codes.map((c) => `“${esc(c)}”`).join(', ')}</span>` : '';
  const text = `<span class="t">${foundTextHtml(ws, ws.search, i)}</span><span class="small"><span class="nearNo" aria-hidden="true">${k + 1}</span>${esc(ws.studentName(i))}</span>${codeLine}`;
  if (i === ws.current) return `<li class="studentAnswer here" aria-current="true"><span class="small"><b>Coding now</b></span>${text}</li>`;
  return `<li><button type="button" class="studentAnswer" data-found="${i}" data-focus="found-${k}">${text}</button>${applyHtml(ws, i, k)}</li>`;
}

function applyHtml(ws, i, k) {
  const code = ws.search.found.includes(ws.current) ? codeToApply(ws) : null;
  if (!code || ws.project.codes.hasCode(ws.answers[i].id, code)) return '';
  return ws.project.words`<button type="button" class="btn small apply" data-found-apply="${i}" data-focus="foundApply-${k}">Apply code “${esc(code)}”</button>`;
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
  // The next answer takes the cursor, not its button: it is read before it is coded.
  for (const button of $$('[data-found-apply]', body)) {
    button.onclick = () => {
      const rows = $$('[data-found]', body);
      const next = rows[rows.indexOf($('[data-found]', button.closest('li'))) + 1] ?? $('#answerSearchText', body);
      const code = codeToApply(ws);
      keepAnswer(() => ws.applyCode(Number(button.dataset.foundApply), code, next.dataset.focus, FOUND_AS));
      ws.say(`Coded “${code}”.`);
    };
  }
  $('#moreFound', body)?.addEventListener('click', () => {
    const from = ws.search.shown;
    ws.search.shown = from + FOUND_PAGE;
    draw(`found-${from}`);
  });
}
