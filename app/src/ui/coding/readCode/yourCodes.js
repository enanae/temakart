// Part of the coding screen (ui/coding/readCodeTab.js), split out by
// responsibility in plan 2's code-health day (Lane A, 9 Dec).
import { rulerHtml } from '../../ruler.js';
import { codingWords, groupWords } from '../../../core/methods.js';
import { $, esc } from '../../dom.js';
import { lookAlikePairs } from '../../codeSuggest.js';
import { plural } from '../../plural.js';
import { toolOn } from '../../../core/route.js';
import { codebookCounts } from '../../../core/overview.js';
import { codeCounts, countsAnswers, countUnit, countWords } from '../codeCount.js';

// "111 codes, 96 in 10 categories": the codes in the categories below add
// up to the number said (method teachers, plan 5, week 4).
function groupedWords(codes, grouped, categories) {
  if (!grouped) return '';
  return grouped === codes ? ` in ${categories}` : `, ${grouped} in ${categories}`;
}

// Design round 32 (7 Dec, Ane: overwhelmed on arrival). The 12 most used
// codes were a wall of outlined chips that looked like buttons but did
// nothing, above the similar answers. Now every code is a row in one list,
// grouped under its category (with the category's colour), the count of
// students right-aligned, scrolling inside the panel. A row opens the
// code card, as a code under the answer does. The code field still
// suggests every code as you type.
export function yourCodes(ws) {
  const counts = codeCounts(ws);
  const book = ws.project.categories;
  const g = groupWords(ws.project.method);
  if (!counts.length) return `<p class="small">${esc(codingWords(ws.project.method, ws.routeNav?.step?.tool).hint)} ${ws.project.words('Codes')} you add show here, with how many ${countUnit(ws)}s have each.</p>`;
  const groups = new Map(book.categories.map((c) => [c.id, { category: c, items: [] }]));
  const loose = { category: null, items: [] };
  for (const item of counts) (groups.get(book.categoryOf(item.code)?.id) ?? loose).items.push(item);
  const most = Math.max(1, ...counts.map((c) => c.count));
  // Code and category names are the person's own words (data-own, as in
  // the codebook): the screen's word limits count the app's words.
  const row = ({ code, count }) => `<li><button class="codeRow" data-code-row="${esc(code)}" data-arrow-cell data-focus="codeRow-${esc(code)}"><span class="codeName" data-own>${esc(code)}</span>${rulerHtml(count, most, book.categoryOf(code)?.colour)}<span class="n" aria-label="${countWords(ws, count)}">${count}</span></button></li>`;
  const group = ({ category, items }) => !items.length ? '' : !book.categories.length ? items.map(row).join('') : `<li class="codeGroup"><span class="mineGroup small"${category ? ` style="--c:var(${esc(category.colour)})"` : ''}>${category ? `<span data-own>${esc(category.name)}</span>` : `In no ${g.one} yet`} <span class="n">${plural(items.length, ...ws.project.codeNoun)}</span></span><ul>${items.map(row).join('')}</ul></li>`;
  const head = `${plural(counts.length, ...ws.project.codeNoun)}${groupedWords(counts.length, counts.length - loose.items.length, plural(book.categories.length, g.one, g.many))} · ${countsAnswers(ws) ? 'answers with each' : 'students who have each'}`;
  return `<p class="small codesHead">${esc(head)}</p>${undefinedLine(ws)}${pairsHtml(ws, counts)}
    <ul class="codeRows" data-arrows aria-label="${ws.project.words('Your codes')}">${[...groups.values(), loose].map(group).join('')}</ul>
    ${bookButtonHtml(ws)}`;
}

// One name per place (round 77, terminology.md): "codebook" only where the
// method keeps one (Braun and Clarke: reflexive thematic analysis has none).
export const bookButtonHtml = (ws) => `<button class="btn small" id="toBook" data-focus="toBook">${toolOn(ws.project, 'codeCards') ? 'Open the codebook' : ws.project.words('Your codes and notes')}</button>`;

// Design round "Coming back tidy" (9 Dec, walk chose A): look-alike codes
// in pairs above the list, each with Merge, into the code more students
// have (it keeps its definition; Undo in the top bar takes it back). Any two
// codes can still be merged from a code's entry ("Merge with another code").
// First hour measured a fourth time (9 Dec): about 30 pairs made a long
// column of Merge buttons that all three readers said pulled them away
// from coding. The closest few show; the rest behind "Show N more".
const PAIRS_SHOWN = 3;

function pairsHtml(ws, counts) {
  const uses = new Map(counts.map((c) => [c.code, c.count]));
  // Two codes set in advance are two concepts of the theory, however alike
  // their names (perspective making and perspective taking).
  const setInAdvance = (code) => ws.project.codeCards.of(code).fromCodebook;
  const pairs = lookAlikePairs(counts.map((c) => c.code)).filter((pair) => !pair.every(setInAdvance));
  if (!pairs.length) return '';
  // The person picks the name that stays: with even counts the first one
  // could be the misspelled one (Lane D, 9 Dec). The one more students
  // have comes first.
  const keep = (into, from) => `<button class="btn small pairKeep" data-merge-from="${esc(from)}" data-merge-into="${esc(into)}" data-arrow-cell data-focus="merge-${esc(from)}" aria-label="Merge “${esc(from)}” into “${esc(into)}”" title="${esc(into)}">${esc(into)}</button>`;
  const item = ([a, b]) => {
    const [first, second] = uses.get(b) > uses.get(a) ? [b, a] : [a, b];
    return `<li><span class="small pairInto">Merge into</span>${keep(first, second)}${keep(second, first)}</li>`;
  };
  const shown = pairs.slice(0, PAIRS_SHOWN);
  const rest = pairs.slice(PAIRS_SHOWN);
  const more = rest.length ? `<details class="morePairs"${ws.pairsOpen ? ' open' : ''}><summary class="btn small show">Show ${rest.length} more</summary><ul class="codePairs" data-arrows aria-label="More possible duplicates">${rest.map(item).join('')}</ul></details>` : '';
  return `<p class="small codesHead">Possible duplicates</p><ul class="codePairs" data-arrows aria-label="Possible duplicates">${shown.map(item).join('')}</ul>${more}`;
}

// Design round 56 (method review D11): in directed content analysis the
// codebook's definitions are what the coding is held to, so the codes
// coded without one are counted on the ruler, where coding happens.
// Counted as the codebook step, the Overview and the report count them.
function undefinedLine(ws) {
  if (ws.project.method?.id !== 'dca') return '';
  const { codes, undefinedCodes: without } = codebookCounts(ws.project);
  if (!without) return '';
  return `<p class="small undefinedCodes"><span>${without} of ${plural(codes, ...ws.project.codeNoun)} without a definition</span>${rulerHtml(without, codes, '--red')}</p>`;
}
