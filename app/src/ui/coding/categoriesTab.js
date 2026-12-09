// Codes to categories: loose codes on the left (above, on a phone),
// categories in highlighter colours on the right. Codes move by dragging or with the "Move to" list
// on each code. Each category says what makes it different. A second view,
// the map (themeMap.js), draws the categories over their answers; press
// two to write what separates them.
import { usesVariables } from '../../core/variables.js';
import { placesAccounts } from '../../core/accounts.js';
import { rulesFor } from '../../core/kindRules.js';
import { $, $$, esc } from '../dom.js';
import { plural } from '../plural.js';
import { groupWords, levelName, propertiesLabel } from '../../core/methods.js';
import { toolOn } from '../../core/route.js';
import { memoBlockHtml } from '../memoBlock.js';
import { readyLineHtml, wireReadyLine } from './readyLine.js';
import { themeMapHtml, wireThemeMap } from './themeMap.js';
import { hlName, hlStyle, codeTint } from '../highlight.js';
import { rulerHtml } from '../ruler.js';
import { countsSwitchHtml, wireCountsSwitch } from '../countsSwitch.js';
import { sideBySide, groupingKey, GROUPING } from '../../core/coders.js';
import { sameName } from '../../core/names.js';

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
  const book = ws.project.categories;
  // Stillness (8 Dec): above the loose codes the line is always there, off
  // until a code is pressed, so pressing a code does not push the codes
  // down from under the pointer.
  if (!code && !here) {
    if (!book.ordered().length) return '';
    return `<div class="small moveLine off"><span class="movePair"><span class="moveWhat">Move the codes you press to</span> <select class="moveTo" disabled aria-label="Move the codes you press to"><option>Choose…</option></select></span></div>`;
  }
  if (!code) return '';
  const holders = book.categoriesOf(code);
  if (here ? !holders.some((c) => c.id === here) : holders.length) return '';
  const options = book.ordered()
    .filter((c) => c.id !== here)
    .map((c) => `<option value="${c.id}">${indent(book, c)}${esc(c.name)}</option>`);
  if (here) options.unshift(`<option value="loose">Codes in no ${groupWords(ws.project.method).one} yet</option>`);
  if (!options.length) return '';
  const what = picked.length > 1 ? `these ${picked.length} codes` : `“${esc(code)}”`;
  return `<div class="small moveLine"><span class="movePair"><label class="moveWhat" for="moveTo">Move ${what} to</label> <select class="moveTo" id="moveTo" data-focus="moveTo"><option value="">Choose…</option>${options.join('')}</select></span>${here ? alsoInLine(ws, code, holders) : ''}</div>`;
}

// Design round 57 (expert review D8): where the kind's rules let values
// exclude each other but not every category is a variable (Mayring's
// deductive kind), a category can hold values on a scale, one per answer
// (Mayring 2014, scaling structuring).
function scaleLine(ws, category) {
  if (!rulesFor(ws.project).exclusive || usesVariables(ws.project.method) || placesAccounts(ws.project.method)) return '';
  return `<label class="toggle small scaleLine"><input type="checkbox" data-exclusive="${category.id}" data-focus="exclusive-${category.id}"${category.exclusive ? ' checked' : ''}> One value per answer (scaling)</label>`;
}

// Design round 57: where the kind's rules let a code sit in more than one
// place (Braun and Clarke 2006; King 2012; Charmaz 2014), a code in a
// category can also go in another.
function alsoInLine(ws, code, holders) {
  if (rulesFor(ws.project).parents !== 'many') return '';
  const book = ws.project.categories;
  const options = book.ordered().filter((c) => !holders.includes(c))
    .map((c) => `<option value="${c.id}">${indent(book, c)}${esc(c.name)}</option>`);
  if (!options.length) return '';
  return ` <span class="movePair"><label class="moveWhat" for="alsoIn">Also in</label> <select class="moveTo" id="alsoIn" data-focus="alsoIn"><option value="">Choose…</option>${options.join('')}</select></span>`;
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
  return `<button class="code${chosen ? ' chosen' : ''}"${codeTint(ws.project.categories, code)} draggable="true" data-drag="${esc(code)}" data-focus="code-${esc(code)}" aria-pressed="${chosen}">${esc(code)} <span class="count students" aria-label="${plural(codeCount(ws, code), 'student')}">${codeCount(ws, code)}</span></button>`;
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
  const under = book.ordered().filter((c) => book.depthOf(c) + 1 < book.maxLevels());
  // The new-category field sits above the codes, so it stays in view however
  // many codes there are (Ane, 2026-12-04).
  const g = groupWords(ws.project.method);
  const picked = ws.pickedCodes();
  return `<div class="loose pane" data-drop="loose">
    <h2>Codes in no ${g.one} yet</h2>
    <span class="small">${byFocus ? `Your focused codes not in a ${g.one} yet. The other ${plural(names.length - left.length, 'initial code')} are left out here; choose more focused codes in Focused coding.` : ''}${loose.length ? (asksConcept(ws.project.method) ? ` Press the codes that share one idea, then name their ${g.one}. A shared topic is not enough.` : ` Press the codes that belong together, then name their ${g.one}.`) : ''}</span>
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

function asksConcept(method) {
  return (method?.id === 'ta' && method.kind === 'reflexive') || method?.id === 'hyb';
}

function aspectsHtml(ws, category, otherPlaceholder) {
  if (propertiesLabel(ws.project.method)) {
    return `<label class="diff"><b>Definition</b>
      <textarea data-diff="${category.id}" data-focus="diff-${category.id}" rows="2" placeholder="What this ${groupWords(ws.project.method).one} is, in your words">${esc(category.difference)}</textarea></label>
    ${propertiesHtml(ws, category)}`;
  }
  // Design round 52: Tjora's concept test asks what a code group is about;
  // the answer is the group's concept (Tjora 2021). Same field.
  if (ws.project.method?.id === 'gt' && ws.project.method.kind === 'tjora') {
    return `<label class="diff"><b>Concept</b>
      <textarea data-diff="${category.id}" data-focus="diff-${category.id}" rows="2" placeholder="What is this code group about?">${esc(category.difference)}</textarea></label>`;
  }
  // Method review RTA-01, H8: in reflexive and hybrid thematic analysis a
  // theme is a shared meaning, not a topic (Braun and Clarke 2019, 2021),
  // so the field asks for its central organising concept.
  if (asksConcept(ws.project.method)) {
    return `<label class="diff"><b>Central organising concept</b>
      <textarea data-diff="${category.id}" data-focus="diff-${category.id}" rows="2" placeholder="What is the one idea these codes share? A shared topic is not enough.">${esc(category.difference)}</textarea></label>`;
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
  // Second look (9 Dec, cause A: one field, two homes): a theme's central
  // organising concept is written in Defining and naming; while grouping it
  // shows as a line once written, so the card holds codes, not forms.
  const concept = asksConcept(ws.project.method);
  const open = Boolean(propertiesLabel(ws.project.method)) || isPhen(ws);
  const aspects = aspectsHtml(ws, category, `What sets these answers apart from the other ${g.many}?`);
  const most = Math.max(1, ...book.ordered().map((c) => ws.categoryStudents(c).size));
  return `<div class="cat${category.parent ? ' sub' : ''}" style="${hlStyle(category.colour)}" data-drop="${category.id}" role="group" aria-label="${esc(level ? `${level}: ${category.name}` : category.name)}">
    ${level ? `<span class="small levelName">${esc(level.charAt(0).toUpperCase() + level.slice(1))}</span>` : ''}
    <div class="name"><input class="catName" value="${esc(category.name)}" data-rename="${category.id}" data-focus="rename-${category.id}" aria-label="${esc(level ? level.charAt(0).toUpperCase() + level.slice(1) : g.One)}" autocomplete="off"></div>
    <div class="codes" data-arrows role="group" aria-label="${esc(`Codes in ${category.name}`)}">${codes.map((code) => codeItem(ws, code)).join('') || '<span class="small">Drag codes here, or press codes and use “Move to”.</span>'}</div>
    ${moveLine(ws, category.id)}
    ${scaleLine(ws, category)}
    ${open ? `<div class="catAspects">${aspects}</div>` : ''}
    ${category.difference && !open && (concept || !ws.catOpen?.has(category.id)) ? `<p class="small catDifference">${esc(category.difference)}</p>` : ''}
    <details class="catMore" data-cat-more="${category.id}"${ws.catOpen?.has(category.id) || ws.memoWriting?.key?.endsWith(`|${category.id}`) ? ' open' : ''}>
      <summary class="small">${ws.project.countsShown() ? `<span class="catSize">${rulerHtml(students, most)}<span>${ws.ofStudents(students)}${children.length ? ', counting the ones under it' : ''}</span></span> ` : ''}<span class="catMoreLabel">Details</span></summary>
      ${groupUnderHtml(ws, category)}
      ${open || concept ? '' : aspects}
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

// Round 5, S2: naming and defining, one category under the other, with the
// codes it holds (Braun and Clarke's phase "Defining and naming themes").
// Same name field and the same "What makes it different" text as the board.
function defineRow(ws, category) {
  const g = groupWords(ws.project.method);
  const codes = category.codes.filter((code) => ws.project.codes.answersWith(code).length);
  const students = ws.categoryStudents(category).size;
  return `<div class="defineRow" style="${hlStyle(category.colour)}">
    <div class="name"><input class="catName" value="${esc(category.name)}" data-rename="${category.id}" data-focus="rename-${category.id}" aria-label="${g.One}" autocomplete="off"></div>
    <p class="small">${codes.length ? `Codes: ${codes.map(esc).join(', ')}` : 'No codes yet'} · ${ws.ofStudents(students)}${ws.categoryQuestions?.(category) ? ` · ${ws.categoryQuestions(category)}` : ''}</p>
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

const VIEW_NAMES = { board: 'Grouping', themes: 'Themes (latent)', map: 'Map', define: 'Names and definitions', beside: 'Side by side' };
// Method review RTA-07: in reflexive thematic analysis the thematic map is
// the Relate step (themes and how they relate); this one maps answers.
// Second look (9 Dec, cause A): the map of answers has one name in every
// method ("Map" alone was easy to mix up with thematic analysis's Thematic map).
const viewName = (ws, v) => (v === 'map' && isPhen(ws) ? 'Outcome space' : v === 'map' ? 'Answers map' : VIEW_NAMES[v]);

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
      <div class="osHead"><b>${hlName(category)}</b>
        <span class="small">${ws.ofStudents(ws.categoryStudents(category).size)}</span>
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
// Check walk of round 16 cause 4: the themes sat above the grouping board
// and pushed the step's first job down; they are the step's second job
// (categories first, then themes: Graneheim and Lundman 2004), so they get
// their own view beside the board.
const viewsOf = (ws) => [...(ws.project.method && toolOn(ws.project, 'defineCategories') ? ['board', 'define', 'map'] : ['board', ...(hasLatentThemes(ws) ? ['themes'] : []), 'map']), ...(sideBySide(ws.project).length ? ['beside'] : [])];

// Round 16 (design round 60, side by side, no score): the partner's
// categories from their coding file, read-only, each beside the one of
// yours that shares most codes. A code shared by the two is shown plain; a
// code in it on one side only has a dotted underline. One record per
// difference: Kept, Changed after discussion, Disagreement stands.
const RECORD_WORDS = { [GROUPING.KEPT]: 'Kept', [GROUPING.CHANGED]: 'Changed after discussion', [GROUPING.STANDS]: 'Disagreement stands' };

function sideCodes(codes, shared) {
  return codes.map((code) => {
    const both = shared.some((c) => sameName(c, code));
    return `<li class="sbsCode${both ? '' : ' only'}">${esc(code)}${both ? '' : '<span class="srOnly"> (on this side only)</span>'}</li>`;
  }).join('');
}

function sideCell(group, shared, empty) {
  if (!group) return `<div class="sbsCell none" role="cell"><p class="small">${esc(empty)}</p></div>`;
  return `<div class="sbsCell" role="cell"${group.colour ? ` style="${hlStyle(group.colour)}"` : ''}><b class="sbsName">${esc(group.name)}</b><ul class="sbsCodes">${sideCodes(group.codes, shared)}</ul></div>`;
}

function recordLine(ws, row) {
  const key = groupingKey(row);
  const record = ws.project.coders.groupings?.[key];
  const reason = ws.groupingReasons?.[key] ?? record?.reason ?? '';
  // Plan C6: a cell of the table's third column (its header is read, not
  // shown), so every row holds only cells (axe aria-required-children).
  return `<div class="sbsRecord" role="cell">
    <label class="small sbsWhy"><span>Why (optional, goes in the audit trail)</span><input class="field small" data-grouping-why="${esc(key)}" data-focus="why-${esc(key)}" value="${esc(reason)}" autocomplete="off"></label>
    <div class="seg" role="group" data-arrows aria-label="What you did">${Object.entries(RECORD_WORDS).map(([choice, label]) => `<button class="${record?.choice === choice ? 'on' : ''}" data-grouping="${esc(key)}" data-choice="${choice}" data-focus="grouping-${esc(key)}-${choice}" aria-pressed="${record?.choice === choice}">${label}</button>`).join('')}</div>
  </div>`;
}

function beside(ws) {
  const g = groupWords(ws.project.method);
  const partner = ws.project.coders.partner;
  const who = partner.name || 'Your partner';
  const rows = sideBySide(ws.project);
  const differ = rows.filter((r) => !r.same);
  const recorded = differ.filter((r) => ws.project.coders.groupings?.[groupingKey(r)]).length;
  return `<p class="small" role="status" id="sbsCount">${recorded} of ${plural(differ.length, 'difference')} recorded. From “${esc(partner.fileName)}”, with no agreement score.</p>
    <div class="sbs" role="table" aria-label="${esc(`Your ${g.many} beside ${who}’s`)}">
      <div class="sbsRow sbsHead" role="row"><b role="columnheader">You</b><b role="columnheader">${esc(who)}</b><span role="columnheader" class="srOnly">What you did</span></div>
      ${rows.map((row) => `<div class="sbsRow${row.same ? ' same' : ''}" role="row">
        ${sideCell(row.mine, row.shared, `No ${g.one} of yours with these codes`)}
        ${sideCell(row.theirs, row.shared, `No ${g.one} with these codes`)}
        ${row.same ? '<p class="small sbsSame" role="cell">Same codes</p>' : recordLine(ws, row)}
      </div>`).join('')}
    </div>
    <p data-help="Side by side">Your ${g.many} on the left, read-only here; change them in Grouping. On the right, the ${g.many} in ${esc(who)}’s coding file, each beside the one of yours that shares most codes with it. A code with a dotted underline is in this ${g.one} on one side only. Talk each difference through and record what you did: kept as you had it, changed after discussion, or the disagreement stands. The methods section draft counts the records. There is no agreement score here: as in reflexive thematic analysis, themes are discussed rather than scored (Braun and Clarke 2021).</p>`;
}

function map(ws) {
  if (isPhen(ws)) return outcomeSpace(ws);
  const g = groupWords(ws.project.method);
  return `<h2 class="pairsHead">What separates two ${g.many} (critical aspects)</h2>
    ${themeMapHtml(ws)}
    <p data-help="Map" data-computer="wholeMap">Every dot is an answer, placed by the embedding model so that similar answers lie near each other; each ${g.one} is drawn round the inner part of its answers. Press two to write what separates them; a line joins two once you have. Placement can mislead: two ${g.many} far apart may still need telling apart.</p>`;
}

// Each view says what it is for; the board groups, the names view defines
// (round 5, S7: "Codes to themes, group your codes" sat over the names view).
function toolTitle(ws, view) {
  const g = groupWords(ws.project.method);
  if (view === 'define') return `<h2 class="toolHead">${g.Many}: names and definitions</h2>`;
  if (view === 'themes') return '<h2 class="toolHead">Themes (latent)</h2>';
  if (view === 'map' && isPhen(ws)) return '<h2 class="toolHead">Outcome space</h2>';
  if (view === 'map') return `<h2 class="toolHead">${g.Many} on a map</h2>`;
  if (view === 'beside') return `<h2 class="toolHead">Your ${g.many} beside your partner’s</h2>`;
  const key = ws.project.countsShown() ? '<span class="small studentsKey" aria-label="Numbers count students, not answers."><span class="count students" aria-hidden="true">12</span> = 12 students</span>' : '';
  return `<h2 class="toolHead">Your codes and ${g.many}</h2>${key}${countsSwitchHtml(ws)}`;
}

export function renderCategoriesTab(body, ws) {
  const views = viewsOf(ws);
  const view = views.includes(ws.categoryView) ? ws.categoryView : 'board';
  const show = { board, map, define, beside, themes: latentThemesHtml }[view];
  body.innerHTML = `<div class="cmpTop">
      <div>${toolTitle(ws, view)}</div>
      <div class="seg" role="group" data-arrows aria-label="View">
        ${views.map((v) => `<button class="${view === v ? 'on' : ''}" data-view="${v}" data-focus="view-${v}" aria-pressed="${view === v}">${viewName(ws, v)}</button>`).join('')}
      </div>
    </div>
    ${show(ws)}`;
  wire(body, ws);
  wireLatentThemes(body, ws);
}

// Round 16 walk, cause 4: Graneheim and Lundman's step promises themes
// (latent content) beside the categories (manifest content). A theme is a
// thread of underlying meaning through several categories (Graneheim and
// Lundman 2004), so it is named here and ticked against the categories it
// runs through; its text is written in the report, which it leads.
const hasLatentThemes = (ws) => ws.project.method?.id === 'qca' && ws.project.method.kind === 'graneheim';

function latentThemesHtml(ws) {
  if (!hasLatentThemes(ws)) return '';
  const { project } = ws;
  const categories = project.categories.top;
  const themes = project.findings.themes;
  const themeHtml = (t) => `<li class="latentTheme"><b>${esc(t.name)}</b>
      <fieldset class="tickRow small"><legend>Runs through</legend>${categories.map((c) => `<label class="toggle small"><input type="checkbox" data-theme-cat="${esc(t.id)}|${esc(c.id)}" data-focus="themeCat-${esc(t.id)}-${esc(c.id)}"${t.categories.includes(c.id) ? ' checked' : ''}> ${hlName(c)}</label>`).join('') || '<span>No categories yet</span>'}</fieldset>
      <button class="btn small away" data-theme-remove="${esc(t.id)}" data-focus="themeRemove-${esc(t.id)}">Remove</button></li>`;
  if (!categories.length) return notYet(ws, 'A theme runs through categories, so it is named once there are categories to tick.');
  return `<section class="latentThemes" aria-label="Themes (latent)">
    <p data-help="Themes (latent)">A theme is a thread of underlying meaning running through categories; categories say what the text says, themes what it means (Graneheim and Lundman 2004). Name a theme, then tick the categories it runs through. Its text is written in the report, which it leads.</p>
    ${themes.length ? `<ul class="latentList">${themes.map(themeHtml).join('')}</ul>` : ''}
    <form class="inline" id="themeForm"><label class="srOnly" for="themeField">New theme</label><input class="field" id="themeField" data-focus="themeField" placeholder="New theme, a thread of meaning" autocomplete="off">
      <button class="btn small make" type="submit" data-focus="themeAdd">Add theme</button></form>
    <p class="formError" id="themeError" role="alert"></p></section>`;
}

function wireLatentThemes(body, ws) {
  if (!hasLatentThemes(ws)) return;
  const { project } = ws;
  const themeById = (id) => project.findings.themes.find((t) => t.id === id);
  $('#themeForm', body)?.addEventListener('submit', (event) => {
    event.preventDefault();
    try { project.addLatentTheme($('#themeField', body).value); } catch (error) { $('#themeError', body).textContent = error.message; return; }
    ws.focusNext('themeField');
    ws.changed();
  });
  for (const box of $$('[data-theme-cat]', body)) box.onchange = () => {
    const [themeId, categoryId] = box.dataset.themeCat.split('|');
    project.toggleLatentThemeCategory(themeById(themeId), project.categories.byId(categoryId));
    ws.focusNext(box.dataset.focus);
    ws.changed();
  };
  for (const button of $$('[data-theme-remove]', body)) button.onclick = () => {
    const theme = themeById(button.dataset.themeRemove);
    project.removeLatentTheme(theme);
    ws.focusNext('themeField');
    ws.changed();
    ws.say(`The theme “${theme.name}” is removed. Its text, if any, is gone from the report.`);
  };
}

function wire(body, ws) {
  for (const button of $$('[data-view]', body)) button.onclick = () => ws.showCategoryView(button.dataset.view);
  wireCountsSwitch(body, ws);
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
  for (const box of $$('[data-exclusive]', body)) box.onchange = () => ws.setExclusive(box.dataset.exclusive, box.checked);
  const alsoIn = $('#alsoIn', body);
  if (alsoIn) alsoIn.onchange = () => { if (alsoIn.value) ws.alsoIn(ws.chosenCode, alsoIn.value); };
  const moveTo = $('#moveTo', body);
  if (moveTo) {
    moveTo.onchange = () => {
      if (!moveTo.value) return;
      const to = moveTo.value === 'loose' ? null : moveTo.value;
      if (moveTo.closest('.loose')) ws.moveCodes(ws.pickedCodes(), to); else ws.moveCode(ws.chosenCode, to, moveTo.closest('[data-drop]')?.dataset.drop ?? null);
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
  wireThemeMap(body, ws, (a, b, text) => ws.writePair(a, b, text));
  for (const input of $$('[data-grouping-why]', body)) {
    input.oninput = () => { ws.groupingReasons = { ...ws.groupingReasons, [input.dataset.groupingWhy]: input.value }; };
  }
  for (const button of $$('[data-grouping]', body)) {
    button.onclick = () => ws.recordGrouping(button.dataset.grouping, button.dataset.choice);
  }

  // Dragging a code onto the loose box or a category moves it there.
  for (const chip of $$('[data-drag]', body)) {
    chip.ondragstart = (event) => { event.dataTransfer.setData('text/plain', chip.dataset.drag); chip.classList.add('lifted'); };
    chip.ondragend = () => { chip.classList.remove('lifted'); for (const zone of $$('.dropHere', body)) zone.classList.remove('dropHere'); };
  }
  // Round 67: the place it would land is outlined like on every board, the
  // outline does not flicker over the codes inside, and a dropped code is
  // only marked where it lands (it does not fly back from where it was).
  for (const zone of $$('[data-drop]', body)) {
    zone.ondragover = (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (zone.classList.contains('dropHere')) return;
      for (const other of $$('.dropHere', body)) other.classList.remove('dropHere');
      zone.classList.add('dropHere');
    };
    zone.ondragleave = (event) => { if (!zone.contains(event.relatedTarget)) zone.classList.remove('dropHere'); };
    zone.ondrop = (event) => {
      event.preventDefault();
      event.stopPropagation();
      zone.classList.remove('dropHere');
      const code = event.dataTransfer.getData('text/plain');
      if (code) ws.moveCode(code, zone.dataset.drop === 'loose' ? null : zone.dataset.drop, null, { travel: false });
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
