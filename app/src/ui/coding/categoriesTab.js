// Codes to categories: loose codes on the left (above, on a phone),
// categories in highlighter colours on the right. Codes move by dragging or with the "Move to" list
// on each code. Each category says what makes it different. A second view,
// the map, draws a line between two categories only where the person has
// written what separates them; the same pairs are listed under it.
import { $, $$, esc } from '../dom.js';
import { plural } from '../plural.js';
import { MAX_LEVELS } from '../../core/categories.js';
import { groupWords, levelName, propertiesLabel } from '../../core/methods.js';
import { toolOn } from '../../core/route.js';
import { memoBlockHtml } from '../memoBlock.js';
import { readyLineHtml, wireReadyLine } from './readyLine.js';

function codeCount(ws, code) {
  return new Set(ws.project.codes.answersWith(code).map((id) => ws.studentOf(id))).size;
}

// One "Move to" line, under the codes of the box holding the chosen code,
// as in the mockup. Choosing a code (click, or Enter on it) shows the line.
function moveLine(ws, here) {
  // Design round 28: loose codes are picked several at a time; a code in a
  // category is chosen on its own, as before.
  const picked = here ? [] : ws.pickedCodes();
  const code = here ? ws.chosenCode : picked[0];
  if (!code) return '';
  const holder = ws.project.categories.categoryOf(code);
  if ((holder?.id ?? null) !== here) return '';
  const book = ws.project.categories;
  const options = book.ordered()
    .filter((c) => c.id !== here)
    .map((c) => `<option value="${c.id}">${indent(book, c)}${esc(c.name)}</option>`);
  if (here) options.unshift(`<option value="loose">Codes in no ${groupWords(ws.project.method).one} yet</option>`);
  if (!options.length) return '';
  const what = picked.length > 1 ? `these ${picked.length} codes` : `“${esc(code)}”`;
  return `<label class="small moveLine"><span class="moveWhat">Move ${what} to</span> <select class="moveTo" id="moveTo" data-focus="moveTo"><option value="">Choose…</option>${options.join('')}</select></label>`;
}

// Options show their level by a dash per level, so the tree reads in a list.
const indent = (book, category) => '– '.repeat(book.depthOf(category));

// The level name in the method's words (main category, subtheme), shown
// once the tree of this category has more than one level.
function levelOf(ws, category) {
  const book = ws.project.categories;
  return levelName(ws.project.method, book.heightOf(book.topOf(category)), book.depthOf(category));
}

// Design round 5, option A: "Group under" on each category, like codes in
// focused coding. Only the places that keep the levels within the limit.
function groupUnderHtml(ws, category) {
  const book = ws.project.categories;
  const places = book.placesFor(category);
  if (!places.length && !category.parent) return '';
  return `<label class="small groupLabel"><span>Group under</span>
    <select class="field small" data-parent="${category.id}" data-focus="parent-${category.id}" aria-label="Group “${esc(category.name)}” under">
      <option value=""${category.parent ? '' : ' selected'}>(top level)</option>
      ${places.map((c) => `<option value="${c.id}"${category.parent === c.id ? ' selected' : ''}>${indent(book, c)}${esc(c.name)}</option>`).join('')}
    </select></label>`;
}

function codeItem(ws, code) {
  const chosen = ws.chosenCode === code || ws.pickedCodes().includes(code);
  return `<button class="code${chosen ? ' chosen' : ''}" draggable="true" data-drag="${esc(code)}" data-focus="code-${esc(code)}" aria-pressed="${chosen}">${esc(code)} <span class="count" aria-label="${plural(codeCount(ws, code), 'student')}">${codeCount(ws, code)}</span></button>`;
}

function looseBox(ws) {
  // Most students first, then by name, so the big codes are easy to find.
  // Round 6 (T11): in grounded theory, once focused codes are chosen,
  // categories are built from them (Charmaz 2014); the initial codes
  // grouped under a focused code travel with it.
  const { focused } = ws.project;
  const byFocus = ws.project.method?.id === 'gt' && focused?.chosen.length;
  const names = ws.project.codes.names();
  const left = byFocus ? names.filter((code) => focused.isFocused(code)) : names;
  const loose = ws.project.categories.loose(left)
    .map((code) => [code, codeCount(ws, code)])
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([code]) => code);
  const book = ws.project.categories;
  const under = book.ordered().filter((c) => book.depthOf(c) + 1 < MAX_LEVELS);
  // The new-category field sits above the codes, so it stays in view however
  // many codes there are (Ane, 2026-12-04).
  const g = groupWords(ws.project.method);
  const picked = ws.pickedCodes();
  return `<div class="loose pane" data-drop="loose">
    <h2>Codes in no ${g.one} yet</h2>
    <span class="small">${byFocus ? `Your focused codes not in a ${g.one} yet. The other ${plural(names.length - left.length, 'initial code')} are left out here; choose more focused codes in Focused coding.` : ''}${loose.length ? ` Press the codes that belong together, then name their ${g.one}.` : ''}</span>
    <p data-help="">The number beside a code is how many students have it. Press codes to choose them, then name a new ${g.one} for them or move them into one you have. You can also drag a code.</p>
    <form class="newTheme" id="newCategory">
      <input class="field" id="categoryField" data-focus="categoryField" placeholder="New ${g.one}, in your own words" aria-label="New ${g.one}" aria-describedby="categoryError" autocomplete="off">
      ${under.length ? `<label class="small groupLabel"><span>Group under</span><select class="field small" id="newCategoryParent" data-focus="newCategoryParent">
        <option value="">(top level)</option>${under.map((c) => `<option value="${c.id}"${ws.newCategoryParent === c.id ? ' selected' : ''}>${indent(book, c)}${esc(c.name)}</option>`).join('')}</select></label>` : ''}
      <button class="btn small make" type="submit" data-focus="categoryField">New ${g.one}${picked.length ? ` with ${plural(picked.length, 'code')}` : ''}</button>
      <p class="formError" id="categoryError" role="alert"></p>
    </form>
    <div class="moveSlot">${moveLine(ws, null)}</div>
    <div class="codes" data-arrows role="group" aria-label="Codes in no ${g.one} yet">${loose.map((code) => codeItem(ws, code)).join('') || (ws.project.codes.names().length ? `<span class="small">None. Every code is in a ${g.one}.</span>` : `<span class="small">No codes yet. Codes you apply while coding show up here.</span>`)}</div>
  </div>`;
}

// Phenomenography: a category of description has a referential aspect
// (what it is seen as) and a structural aspect (what is discerned and in
// focus) (Marton and Booth 1997). The referential aspect uses the same
// field as "What makes it different" in other methods.
const isPhen = (ws) => ws.project.method?.id === 'phen';

// Design round 44, option A: in grounded theory the same box is the
// category's definition, and under it its properties, each with its
// dimension as a range. A blank row at the end takes the next property.
function propertiesHtml(ws, category) {
  const label = propertiesLabel(ws.project.method);
  const book = ws.project.categories;
  const row = (p) => `<div class="propRow" role="group" aria-label="Property “${esc(p.name)}”">
      <input class="field small" value="${esc(p.name)}" data-prop="${p.id}" data-prop-field="name" data-cat="${category.id}" data-focus="prop-${p.id}-name" aria-label="Property" autocomplete="off">
      <input class="field small" value="${esc(p.from)}" data-prop="${p.id}" data-prop-field="from" data-cat="${category.id}" data-focus="prop-${p.id}-from" placeholder="from" aria-label="Range of “${esc(p.name)}” from" autocomplete="off">
      <input class="field small" value="${esc(p.to)}" data-prop="${p.id}" data-prop-field="to" data-cat="${category.id}" data-focus="prop-${p.id}-to" placeholder="to" aria-label="Range of “${esc(p.name)}” to" autocomplete="off">
      <button class="btn small away" data-prop-remove="${p.id}" data-cat="${category.id}" data-focus="prop-${p.id}-remove" aria-label="Remove the property “${esc(p.name)}”">Remove</button>
    </div>`;
  const properties = book.propertiesOf(category);
  return `<div class="props" role="group" aria-labelledby="props-${category.id}"><b id="props-${category.id}">${label}</b>
      <div class="propRow propHead small" aria-hidden="true"><span>Property</span><span>Range from</span><span>to</span><span></span></div>
      ${properties.map(row).join('')}
      <div class="propRow propNew"><input class="field small" data-prop-new="${category.id}" data-focus="prop-new-${category.id}" placeholder="New property" aria-label="New property of “${esc(category.name)}”" aria-describedby="propError-${category.id}" autocomplete="off"></div>
      <p class="formError" id="propError-${category.id}" role="alert"></p>
      <p data-help="${label}">A property is a characteristic of the ${groupWords(ws.project.method).one}; its dimension is how it varies, from one end of the range to the other (Strauss and Corbin 1990; Charmaz 2014). Each new property is dated, so the saturation step can show when a ${groupWords(ws.project.method).one} last gained one.</p>
    </div>`;
}

function aspectsHtml(ws, category, otherPlaceholder) {
  if (propertiesLabel(ws.project.method)) {
    return `<label class="diff"><b>Definition</b>
      <textarea data-diff="${category.id}" data-focus="diff-${category.id}" rows="2" placeholder="What this ${groupWords(ws.project.method).one} is, in your words">${esc(category.difference)}</textarea></label>
    ${propertiesHtml(ws, category)}`;
  }
  if (!isPhen(ws)) {
    return `<label class="diff"><b>What makes it different</b>
      <textarea data-diff="${category.id}" data-focus="diff-${category.id}" rows="3" placeholder="${esc(otherPlaceholder)}">${esc(category.difference)}</textarea></label>`;
  }
  return `<label class="diff"><b>Referential aspect: what it is seen as</b>
      <textarea data-diff="${category.id}" data-focus="diff-${category.id}" rows="2" placeholder="The overall meaning: what the phenomenon is in these answers">${esc(category.difference)}</textarea></label>
    <label class="diff"><b>Structural aspect: what is discerned and in focus</b>
      <textarea data-aspect="structural" data-cat="${category.id}" data-focus="structural-${category.id}" rows="2" placeholder="Which parts or features are in focus, and which are left in the background">${esc(category.structural ?? '')}</textarea></label>`;
}

function categoryCard(ws, category) {
  const g = groupWords(ws.project.method);
  const book = ws.project.categories;
  const students = ws.categoryStudents(category).size;
  const codes = category.codes.filter((code) => ws.project.codes.answersWith(code).length);
  const level = levelOf(ws, category);
  const children = book.childrenOf(category);
  // Design round 50 (round 15: properties not found behind Details): where
  // the method gives categories properties (grounded theory), the
  // definition and properties sit open on the category, in the step where
  // categories are made. The fold keeps memos, Group under and Remove.
  const open = Boolean(propertiesLabel(ws.project.method));
  const aspects = aspectsHtml(ws, category, `What sets these answers apart from the other ${g.many}?`);
  return `<div class="cat${category.parent ? ' sub' : ''}" data-drop="${category.id}" role="group" aria-label="${esc(level ? `${level}: ${category.name}` : category.name)}">
    ${level ? `<span class="small levelName">${esc(level.charAt(0).toUpperCase() + level.slice(1))}</span>` : ''}
    <div class="name"><span class="swatch" style="background:var(${category.colour})"></span>
      <input class="catName" value="${esc(category.name)}" data-rename="${category.id}" data-focus="rename-${category.id}" aria-label="${esc(level ? level.charAt(0).toUpperCase() + level.slice(1) : g.One)}" autocomplete="off"></div>
    <div class="codes" data-arrows role="group" aria-label="${esc(`Codes in ${category.name}`)}">${codes.map((code) => codeItem(ws, code)).join('') || '<span class="small">Drag codes here, or press codes and use “Move to”.</span>'}</div>
    ${moveLine(ws, category.id)}
    ${open ? `<div class="catAspects">${aspects}</div>` : ''}
    ${category.difference && !open && !ws.catOpen?.has(category.id) ? `<p class="small catDifference">${esc(category.difference)}</p>` : ''}
    <details class="catMore" data-cat-more="${category.id}"${ws.catOpen?.has(category.id) || ws.memoWriting?.key?.endsWith(`|${category.id}`) ? ' open' : ''}>
      <summary class="small"><span>${plural(students, 'student')}${children.length ? ', counting the ones under it' : ''}</span> <span class="catMoreLabel">Details</span></summary>
      ${groupUnderHtml(ws, category)}
      ${open ? '' : aspects}
      ${memoBlockHtml({ kind: 'category', ref: category.id }, ws.memosAbout({ kind: 'category', ref: category.id }), ws.memoWriting)}
      <div class="catFoot"><button class="btn small away" data-remove-cat="${category.id}" data-focus="removecat-${category.id}">Remove ${g.one}</button></div>
    </details>
    ${children.length ? `<div class="subCats">${children.map((c) => categoryCard(ws, c)).join('')}</div>` : ''}
  </div>`;
}

function board(ws) {
  const { top } = ws.project.categories;
  return `<div class="boardWrap bench">
    ${looseBox(ws)}
    <div class="cats pane">${top.map((c) => categoryCard(ws, c)).join('') || `<div class="empty"><p>No ${groupWords(ws.project.method).many} yet.</p></div>`}</div>
  </div>`;
}

// ---- the map ----
const WIDTH = 900;
const HEIGHT = 380;
const BOX_HEIGHT = 56;
const boxWidth = (name) => Math.min(260, 40 + name.length * 9);

function positions(categories) {
  const n = categories.length;
  return categories.map((c, i) => {
    const angle = -Math.PI / 2 + (2 * Math.PI * i) / n;
    const rx = n === 1 ? 0 : WIDTH / 2 - 150;
    const ry = n === 1 ? 0 : HEIGHT / 2 - 50;
    return { c, x: WIDTH / 2 + rx * Math.cos(angle), y: HEIGHT / 2 + ry * Math.sin(angle) };
  });
}

function mapSvg(ws) {
  const { categories } = ws.project.categories;
  const at = positions(categories);
  const place = new Map(at.map((p) => [p.c.id, p]));
  const written = ws.project.categories.allPairs().filter((p) => p.text);
  const lines = written.map(({ a, b }) => {
    const [p, q] = [place.get(a.id), place.get(b.id)];
    return `<line x1="${p.x}" y1="${p.y}" x2="${q.x}" y2="${q.y}"/>`;
  }).join('');
  const labels = written.map(({ a, b, text }) => {
    const [p, q] = [place.get(a.id), place.get(b.id)];
    return `<text x="${(p.x + q.x) / 2}" y="${(p.y + q.y) / 2 - 6}">${esc(text.length > 48 ? `${text.slice(0, 48)}…` : text)}</text>`;
  }).join('');
  const boxes = at.map(({ c, x, y }) => {
    const w = boxWidth(c.name);
    return `<rect x="${x - w / 2}" y="${y - BOX_HEIGHT / 2}" width="${w}" height="${BOX_HEIGHT}" rx="10" fill="var(${c.colour})" stroke="var(--ink)"/>
      <text x="${x}" y="${y + 5}" text-anchor="middle" fill="var(${c.colour}-ink)">${esc(c.name)}</text>`;
  }).join('');
  return `<div class="space"><svg viewBox="0 0 ${WIDTH} ${HEIGHT}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Your ${groupWords(ws.project.method).many}, with a line between two where you wrote what separates them. The same pairs are listed below.">
    <g class="mapLines">${lines}</g><g class="mapLabels">${labels}</g><g class="mapBoxes">${boxes}</g></svg></div>`;
}

function pairList(ws) {
  const pairs = ws.project.categories.allPairs();
  if (!pairs.length) return `<p class="small">Make at least two ${groupWords(ws.project.method).many} to write what separates them.</p>`;
  return `<div class="pairs">${pairs.map(({ a, b, text }) => `<label class="pair">
      <span><span class="swatch" style="background:var(${a.colour})"></span> ${esc(a.name)} <span class="small">and</span> <span class="swatch" style="background:var(${b.colour})"></span> ${esc(b.name)}</span>
      <input class="field" data-pair="${a.id}|${b.id}" data-focus="pair-${a.id}-${b.id}" value="${esc(text)}" placeholder="What separates them?" autocomplete="off">
    </label>`).join('')}</div>`;
}

// Round 5, S2: naming and defining, one category under the other, with the
// codes it holds (Braun and Clarke's phase "Defining and naming themes").
// Same name field and the same "What makes it different" text as the board.
function defineRow(ws, category) {
  const g = groupWords(ws.project.method);
  const codes = category.codes.filter((code) => ws.project.codes.answersWith(code).length);
  const students = ws.categoryStudents(category).size;
  return `<div class="defineRow">
    <div class="name"><span class="swatch" style="background:var(${category.colour})"></span>
      <input class="catName" value="${esc(category.name)}" data-rename="${category.id}" data-focus="rename-${category.id}" aria-label="${g.One}" autocomplete="off"></div>
    <p class="small">${codes.length ? `Codes: ${codes.map(esc).join(', ')}` : 'No codes yet'} · ${plural(students, 'student')}</p>
    ${aspectsHtml(ws, category, `What this ${g.one} is about, and where it ends`)}
  </div>`;
}

// Design round 25: these views work on categories; with none yet, they
// say so in the shared ready line. Its button opens the grouping step, or
// the Grouping view where this step is the grouping step.
function notYet(ws, what) {
  const g = groupWords(ws.project.method);
  const codes = ws.project.codes.names().length;
  const here = ws.routeNav.steps.findIndex((s) => s.home?.tab === 'categories' && (!s.home.view || s.home.view === 'board')) === ws.routeNav.current;
  const button = here ? '<button class="btn small go" data-view="board" data-focus="view-board">Open Grouping</button>' : undefined;
  return readyLineHtml(ws, `${what} You have ${plural(codes, 'code')} and no ${g.many} yet.`, { button });
}

function define(ws) {
  const categories = ws.project.categories.ordered();
  const g = groupWords(ws.project.method);
  if (!categories.length) return notYet(ws, `Names and definitions are written for each of your ${g.many}.`);
  const written = categories.filter((c) => c.difference?.trim()).length;
  return `<p class="small" role="status" id="definedCount">${written} of ${plural(categories.length, g.one)} defined.</p>
    <div class="defineList">${categories.map((c) => defineRow(ws, c)).join('')}</div>`;
}

const VIEW_NAMES = { board: 'Grouping', map: 'Map', define: 'Names and definitions' };
const viewName = (ws, v) => (v === 'map' && isPhen(ws) ? 'Outcome space' : VIEW_NAMES[v]);

// Phenomenography's outcome space (design round 11, option A): the
// categories in order from the least to the most inclusive way of seeing,
// each level taking in what the ones below see and adding something
// (Marton and Booth 1997; Åkerlind 2005). It takes the place of the map
// and of writing what separates every pair: one line per step up.
function outcomeSpace(ws) {
  const book = ws.project.categories;
  const g = groupWords(ws.project.method);
  const levels = book.levels();
  if (!levels.length) return notYet(ws, `The outcome space orders your ${g.many} from the least to the most inclusive.`);
  const order = book.outcomeOrder();
  const row = (category, level) => {
    const at = order.indexOf(category);
    const lowest = at === 0;
    return `<li class="osCat">
      <div class="osHead"><span class="swatch" style="background:var(${category.colour})"></span><b>${esc(category.name)}</b>
        <span class="small">${plural(ws.categoryStudents(category).size, 'student')}</span>
        <span class="nav osMove"><button class="btn small" data-order="${category.id}" data-step="1" data-focus="order-up-${category.id}"${at === order.length - 1 ? ' disabled' : ''} aria-label="Move “${esc(category.name)}” up">Up</button><button class="btn small" data-order="${category.id}" data-step="-1" data-focus="order-down-${category.id}"${lowest ? ' disabled' : ''} aria-label="Move “${esc(category.name)}” down">Down</button></span></div>
      ${category.difference?.trim() ? `<p class="small">Seen as: ${esc(category.difference)}</p>` : ''}
      ${category.structural?.trim() ? `<p class="small">In focus: ${esc(category.structural)}</p>` : ''}
      ${lowest ? '' : `<label class="toggle small"><input type="checkbox" data-same="${category.id}" data-focus="same-${category.id}"${category.sameLevel ? ' checked' : ''}> Same level as the one below</label>`}
      ${level > 1 && !category.sameLevel ? `<label class="diff"><b>What this level adds</b>
        <textarea class="field" data-aspect="added" data-cat="${category.id}" data-focus="added-${category.id}" rows="2" placeholder="The aspect discerned here that the levels below do not discern">${esc(category.added ?? '')}</textarea></label>` : ''}
    </li>`;
  };
  const html = [...levels].reverse().map(({ level, categories }) => `<li class="osLevel"><span class="osNumber">Level ${level}</span><ol class="osCats">${categories.map((c) => row(c, level)).join('')}</ol></li>`).join('');
  return `<p data-help="Outcome space">In an outcome space the ${g.many} are usually ordered: each more inclusive way of seeing takes in what the ones below it see, and adds something. Put the least inclusive at the bottom, and say what each level adds. Two ways of seeing that neither includes the other can share a level.</p>
    <ol class="outcomeSpace" aria-label="Outcome space, most inclusive first">${html}</ol>
    ${dimensionsHtml(ws, order)}`;
}

// Design round 45: Åkerlind's dimensions of variation (themes of expanding
// awareness), a table under the levels: the categories as columns, least
// inclusive first, one row per dimension, a short text in each cell.
function dimensionsHtml(ws, order) {
  const book = ws.project.categories;
  const head = order.map((c, k) => `<th scope="col">${k + 1} ${esc(c.name)}</th>`).join('');
  const rows = book.dimensions.map((d, r) => `<tr><th scope="row">${esc(d.name)}
      <button class="btn small away" data-dim-remove="${esc(d.id)}" data-focus="dimRemove-${r}" aria-label="Remove the dimension “${esc(d.name)}”">Remove</button></th>
      ${order.map((c) => `<td><textarea class="field" rows="2" data-dim="${esc(d.id)}" data-dim-cat="${esc(c.id)}" data-focus="dim-${esc(d.id)}-${esc(c.id)}" aria-label="${esc(d.name)} in “${esc(c.name)}”">${esc(d.cells[c.id] ?? '')}</textarea></td>`).join('')}</tr>`).join('');
  const table = book.dimensions.length ? `<div class="satTable dimTable"><table aria-labelledby="dimTitle"><thead><tr><th scope="col">Dimension</th>${head}</tr></thead><tbody>${rows}</tbody></table></div>` : '';
  return `<section class="dimensions" aria-labelledby="dimTitle"><h3 id="dimTitle">Dimensions of variation (themes of expanding awareness)</h3>
    <p data-help="Dimensions of variation">Åkerlind (2005, 2012): aspects that run through every category, each seen more fully from the least to the most inclusive way of seeing. Name a dimension, then say in each column how that way of seeing treats it.</p>
    ${table}
    <form class="nav dimAdd" id="dimAdd"><label class="srOnly" for="dimNew">A new dimension of variation</label><input class="field" id="dimNew" data-focus="dimNew" autocomplete="off" placeholder="A dimension, such as who learns">
      <button class="btn small make" type="submit" data-focus="dimAddGo">Add a dimension</button></form><p class="formError" id="dimError" role="alert"></p></section>`;
}
const viewsOf = (ws) => (ws.project.method && toolOn(ws.project, 'defineCategories') ? ['board', 'define', 'map'] : ['board', 'map']);

function map(ws) {
  if (isPhen(ws)) return outcomeSpace(ws);
  return `${ws.project.categories.categories.length ? mapSvg(ws) : ''}
    <h2 class="pairsHead">What separates two ${groupWords(ws.project.method).many} (critical aspects)</h2>
    <p data-help="">A line joins two ${groupWords(ws.project.method).many} on the map once you write what separates them.</p>
    ${pairList(ws)}`;
}

// Each view says what it is for; the board groups, the names view defines
// (round 5, S7: "Codes to themes, group your codes" sat over the names view).
function toolTitle(ws, view) {
  const g = groupWords(ws.project.method);
  if (view === 'define') return `<h2 class="toolHead">${g.Many}: names and definitions</h2>`;
  if (view === 'map' && isPhen(ws)) return '<h2 class="toolHead">Outcome space</h2>';
  if (view === 'map') return `<h2 class="toolHead">${g.Many} on a map</h2>`;
  return `<h2 class="toolHead">Your codes and ${g.many}</h2><span class="small">Group your codes. ${g.Many} count students, not answers.</span>`;
}

export function renderCategoriesTab(body, ws) {
  const views = viewsOf(ws);
  const view = views.includes(ws.categoryView) ? ws.categoryView : 'board';
  const show = { board, map, define }[view];
  body.innerHTML = `<div class="cmpTop">
      <div>${toolTitle(ws, view)}</div>
      <div class="seg" role="group" data-arrows aria-label="View">
        ${views.map((v) => `<button class="${view === v ? 'on' : ''}" data-view="${v}" data-focus="view-${v}" aria-pressed="${view === v}">${viewName(ws, v)}</button>`).join('')}
      </div>
    </div>
    ${show(ws)}`;
  wire(body, ws);
}

function wire(body, ws) {
  for (const button of $$('[data-view]', body)) button.onclick = () => ws.showCategoryView(button.dataset.view);
  wireReadyLine(body, ws);
  const book = ws.project.categories;

  $('#newCategory', body)?.addEventListener('submit', (event) => {
    event.preventDefault();
    try {
      const parent = $('#newCategoryParent', body)?.value || null;
      ws.newCategoryParent = null; // the next one starts at the top level again
      ws.createCategory($('#categoryField', body).value, parent);
    } catch (error) {
      $('#categoryError', body).textContent = error.message;
      $('#categoryField', body).focus();
    }
  });
  for (const chip of $$('[data-drag]', body)) chip.onclick = () => ws.chooseCode(chip.dataset.drag);
  const moveTo = $('#moveTo', body);
  if (moveTo) {
    moveTo.onchange = () => {
      if (!moveTo.value) return;
      const to = moveTo.value === 'loose' ? null : moveTo.value;
      if (moveTo.closest('.loose')) ws.moveCodes(ws.pickedCodes(), to); else ws.moveCode(ws.chosenCode, to);
    };
  }
  for (const input of $$('[data-rename]', body)) {
    input.onchange = () => ws.renameCategory(book.byId(input.dataset.rename), input.value, input);
  }
  for (const area of $$('[data-diff]', body)) {
    area.oninput = () => {
      ws.writeDifference(book.byId(area.dataset.diff), area.value);
      const count = $('#definedCount', body);
      if (count) count.textContent = `${book.categories.filter((c) => c.difference?.trim()).length} of ${plural(book.categories.length, groupWords(ws.project.method).one)} defined.`;
    };
    // Written to the history once the person leaves the box, not per key.
    area.onchange = () => ws.noteDifference(book.byId(area.dataset.diff));
  }
  for (const area of $$('[data-aspect]', body)) {
    const category = () => book.byId(area.dataset.cat);
    area.oninput = () => ws.writeAspect(category(), area.dataset.aspect, area.value);
    area.onchange = () => ws.noteAspect(category(), area.dataset.aspect);
  }
  wireProperties(body, ws);
  for (const button of $$('[data-order]', body)) button.onclick = () => ws.moveInOutcomeSpace(book.byId(button.dataset.order), Number(button.dataset.step));
  for (const box of $$('[data-same]', body)) box.onchange = () => ws.setSameLevel(book.byId(box.dataset.same), box.checked);
  // Design round 45: dimensions of variation.
  $('#dimAdd', body)?.addEventListener('submit', (event) => {
    event.preventDefault();
    const error = ws.addDimension($('#dimNew', body).value);
    if (error) $('#dimError', body).textContent = error;
  });
  for (const area of $$('[data-dim]', body)) {
    const dimension = () => book.dimensionById(area.dataset.dim);
    area.oninput = () => ws.writeDimensionCell(dimension(), area.dataset.dimCat, area.value);
    area.onchange = () => ws.noteDimensionCell(dimension(), book.byId(area.dataset.dimCat));
  }
  for (const button of $$('[data-dim-remove]', body)) button.onclick = () => ws.removeDimension(book.dimensionById(button.dataset.dimRemove));
  $('#newCategoryParent', body)?.addEventListener('change', (event) => { ws.newCategoryParent = event.target.value || null; });
  for (const select of $$('[data-parent]', body)) select.onchange = () => ws.groupCategoryUnder(book.byId(select.dataset.parent), select.value || null, select);
  // Ane, 7 Dec: many categories readable at once; a card's details open on demand.
  for (const more of $$('[data-cat-more]', body)) {
    more.ontoggle = () => {
      ws.catOpen ??= new Set();
      if (more.open) ws.catOpen.add(more.dataset.catMore);
      else ws.catOpen.delete(more.dataset.catMore);
    };
  }
  for (const button of $$('[data-remove-cat]', body)) button.onclick = () => ws.removeCategory(book.byId(button.dataset.removeCat));
  for (const input of $$('[data-pair]', body)) {
    input.onchange = () => {
      const [a, b] = input.dataset.pair.split('|').map((id) => book.byId(id));
      ws.writePair(a, b, input.value);
      const space = $('.space', body);
      if (space) space.outerHTML = mapSvg(ws);
    };
  }

  // Dragging a code onto the loose box or a category moves it there.
  for (const chip of $$('[data-drag]', body)) {
    chip.ondragstart = (event) => event.dataTransfer.setData('text/plain', chip.dataset.drag);
  }
  for (const zone of $$('[data-drop]', body)) {
    zone.ondragover = (event) => { event.preventDefault(); zone.classList.add('over'); };
    zone.ondragleave = () => zone.classList.remove('over');
    zone.ondrop = (event) => {
      event.preventDefault();
      const code = event.dataTransfer.getData('text/plain');
      if (code) ws.moveCode(code, zone.dataset.drop === 'loose' ? null : zone.dataset.drop);
    };
  }
}

// Design round 44: properties are kept as typed; the audit trail gets a
// line when a box is left. Enter in a range box goes on to the next row.
function wireProperties(body, ws) {
  const book = ws.project.categories;
  const errorFor = (input) => $(`#propError-${input.dataset.cat}`, body);
  for (const input of $$('[data-prop]', body)) {
    const category = () => book.byId(input.dataset.cat);
    const property = () => book.property(category(), input.dataset.prop);
    const field = input.dataset.propField;
    input.oninput = () => {
      if (field !== 'name') ws.writeProperty(category(), property(), field, input.value);
    };
    input.onchange = () => {
      try {
        ws.noteProperty(category(), property(), field, input.value);
        errorFor(input).textContent = '';
      } catch (error) {
        errorFor(input).textContent = error.message;
        input.value = property()[field];
      }
    };
    input.onkeydown = (event) => {
      if (event.key !== 'Enter') return;
      event.preventDefault();
      const row = input.closest('.propRow');
      const next = field === 'to' ? row.nextElementSibling?.querySelector('input') : input.nextElementSibling;
      next?.focus(); // leaving the box writes it, as on Tab
    };
  }
  for (const input of $$('[data-prop-new]', body)) {
    const add = () => {
      if (!input.value.trim()) return;
      try {
        ws.addProperty(book.byId(input.dataset.propNew), input.value);
      } catch (error) {
        errorFor({ dataset: { cat: input.dataset.propNew } }).textContent = error.message;
      }
    };
    input.onkeydown = (event) => { if (event.key === 'Enter') { event.preventDefault(); add(); } };
    input.onchange = add;
  }
  for (const button of $$('[data-prop-remove]', body)) {
    button.onclick = () => {
      const category = book.byId(button.dataset.cat);
      ws.removeProperty(category, book.property(category, button.dataset.propRemove));
    };
  }
}
