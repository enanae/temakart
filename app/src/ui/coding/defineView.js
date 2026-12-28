// Names and definitions (Braun and Clarke's phase "Defining and naming
// themes"). On a laptop one theme is open at a time, chosen in the column of
// names (themeColumn.js), with its answers beside its definition and the other
// themes one press away, since a definition says where one theme ends and the
// next begins. In a narrower window every theme stands under the other.
import { heldBelow } from '../../core/categoryHolds.js';
import { groupWords } from '../../core/methods.js';
import { aboutCategory, isDescribed, writesDefinitions } from '../../core/themeTexts.js';
import { $, $$, esc } from '../dom.js';
import { hlName, hlStyle } from '../highlight.js';
import { markWritten } from '../frameRail.js';
import { plural } from '../plural.js';
import { besideThemes, hasRoomForColumn, refreshThemeColumn, themeColumnHtml, wireThemeColumn } from '../themeColumn.js';
import { aspectsHtml } from './categoryAspects.js';
import { codesIn, studentsNote } from './categorySize.js';
import { notYet } from './categoryViews.js';
import { themeAnswersHtml, wireThemeAnswers } from './codeAnswers.js';
import { themeDefinitionHtml } from './themeDefinition.js';

const allThemes = (ws) => ws.project.categories.ordered();
const openThemeOf = (ws) => ws.project.categories.byId(ws.themeInWork) ?? allThemes(ws)[0];

function defineThings(ws) {
  const { method, categories } = ws.project;
  return allThemes(ws).map((c) => {
    const done = isDescribed(method, c) ? 1 : 0;
    return { id: c.id, nameHtml: esc(c.name), colour: c.colour, depth: categories.depthOf(c), spoken: done ? 'defined' : 'not defined yet', share: [done, 1], left: 1 - done };
  });
}

// On a laptop the line under the step's title says it.
function definedWords(ws) {
  const things = defineThings(ws);
  const done = things.filter((t) => !t.left).length;
  return `${done} of ${plural(things.length, groupWords(ws.project.method).one)} defined.`;
}

function defineRow(ws, category) {
  const g = groupWords(ws.project.method);
  const codes = codesIn(ws, category);
  const holds = codes.length ? '' : esc(heldBelow(ws.project, category)) || ws.project.words('No codes yet');
  const facts = [holds, studentsNote(ws, category).replace(' · ', ''), ws.categoryQuestions?.(category)].filter(Boolean).join(' · ');
  return `<div class="defineRow" data-define="${category.id}" style="${hlStyle(category.colour)}">
    <div class="name"><input class="catName" value="${esc(category.name)}" data-rename="${category.id}" data-focus="rename-${category.id}" aria-label="${g.One}" autocomplete="off"></div>
    ${facts ? `<p class="small">${facts}</p>` : ''}
    ${writesDefinitions(ws.project.method) ? themeDefinitionHtml(ws, category) : aspectsHtml(ws, category, `What this ${g.one} is about, and where it ends`)}
    ${codes.length ? ws.project.words`<p class="small definedCodes">Codes: <span data-own>${codes.map(esc).join(', ')}</span></p>` : ''}
  </div>`;
}

// Each neighbour by its definition, or by its codes until it has one.
function neighbourHtml(ws, category) {
  const about = aboutCategory(ws.project.method, category);
  const codes = codesIn(ws, category);
  const text = about || (codes.length ? `${ws.project.words('Codes')}: ${codes.join(', ')}` : heldBelow(ws.project, category));
  return `<dt>${hlName(category)}</dt><dd class="small" data-own>${esc(text)}</dd>`;
}

function neighboursHtml(ws, open) {
  const others = allThemes(ws).filter((c) => c !== open);
  if (!others.length) return '';
  return `<details class="neighbours"${ws.neighboursOpen ? ' open' : ''}><summary class="btn small show">Compare with the other ${groupWords(ws.project.method).many}</summary><dl>${others.map((c) => neighbourHtml(ws, c)).join('')}</dl></details>`;
}

const answersPanel = (ws, category) => `<section class="focusView themeAnswers" id="themeAnswers" aria-label="${esc(`Answers of ${category.name}`)}">${themeAnswersHtml(ws, category)}</section>`;

export function defineHtml(ws) {
  const categories = allThemes(ws);
  const g = groupWords(ws.project.method);
  if (!categories.length) return notYet(ws, `Names and definitions are written for each of your ${g.many}.`);
  if (!hasRoomForColumn()) return `<p class="small" role="status" id="definedCount">${definedWords(ws)}</p><div class="defineList">${categories.map((c) => defineRow(ws, c)).join('')}</div>`;
  const open = openThemeOf(ws);
  const column = themeColumnHtml(defineThings(ws), { label: g.Many, marks: 'Defined', openId: open.id });
  return besideThemes(column, `<div class="defineSplit"><div class="defineList">${defineRow(ws, open)}${neighboursHtml(ws, open)}</div>${answersPanel(ws, open)}</div>`);
}

// After typing: the count and the open theme's mark, and nothing else.
export function showDefined(body, ws) {
  const count = $('#definedCount', body);
  if (count) count.textContent = definedWords(ws);
  refreshThemeColumn(body, defineThings(ws));
}

export function wireDefine(body, ws) {
  if (!$('.defineRow', body)) return;
  wireThemeColumn(body, (id, focus) => { ws.themeInWork = id; ws.focusNext(focus); ws.render(); });
  for (const fold of $$('.neighbours', body)) fold.ontoggle = () => { ws.neighboursOpen = fold.open; };
  for (const area of $$('.defineRow textarea', body)) area.addEventListener('change', () => markWritten(ws.container, ws));
  wireThemeAnswers(body, ws, openThemeOf(ws));
}
