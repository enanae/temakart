// The texts that say what a theme or category is, as each method asks for
// them: on the grouping board and in Names and definitions.
import { $, $$, esc } from '../dom.js';
import { groupWords, propertiesLabel } from '../../core/methods.js';
import { hasCentralIdea } from '../../core/themeTexts.js';
import { rangeStripHtml, wirePlaces } from './propertyAnswers.js';

// Phenomenography: a category of description has a referential aspect
// (what it is seen as) and a structural aspect (what is discerned and in
// focus) (Marton and Booth 1997). The referential aspect uses the same
// field as "What makes it different" in other methods.
export const isPhen = (ws) => ws.project.method?.id === 'phen';

// Design round 44, option A: in grounded theory the same box is the
// category's definition, and under it its properties, each with its
// dimension as a range. A blank row at the end takes the next property; its
// range is there to be seen and opens once it has a name (three simulated
// students wrote the range into the name).
export function propertiesHtml(ws, category) {
  const label = propertiesLabel(ws.project.method);
  const book = ws.project.categories;
  const row = (p) => `<div class="propRow" role="group" aria-label="Property “${esc(p.name)}”">
      <input class="field small" value="${esc(p.name)}" data-prop="${p.id}" data-prop-field="name" data-cat="${category.id}" data-focus="prop-${p.id}-name" aria-label="Property" autocomplete="off">
      <input class="field small" value="${esc(p.from)}" data-prop="${p.id}" data-prop-field="from" data-cat="${category.id}" data-focus="prop-${p.id}-from" placeholder="from" aria-label="Range of “${esc(p.name)}” from" autocomplete="off">
      <input class="field small" value="${esc(p.to)}" data-prop="${p.id}" data-prop-field="to" data-cat="${category.id}" data-focus="prop-${p.id}-to" placeholder="to" aria-label="Range of “${esc(p.name)}” to" autocomplete="off">
      <button class="btn small away" data-prop-remove="${p.id}" data-cat="${category.id}" data-focus="prop-${p.id}-remove" aria-label="Remove the property “${esc(p.name)}”">Remove</button>
    </div>${rangeStripHtml(ws, category, p)}`;
  const properties = book.propertiesOf(category);
  return `<div class="props" role="group" aria-labelledby="props-${category.id}"><b id="props-${category.id}">${label}</b>
      <div class="propRow propHead small" aria-hidden="true"><span>Property</span><span>Range from</span><span>to</span><span></span></div>
      ${properties.map(row).join('')}
      <div class="propRow propNew"><input class="field small" data-prop-new="${category.id}" data-focus="prop-new-${category.id}" placeholder="New property" aria-label="New property of “${esc(category.name)}”" aria-describedby="propError-${category.id}" autocomplete="off">${['from', 'to'].map((end) => `<input class="field small" data-prop-field="${end}" placeholder="${end}" aria-hidden="true" autocomplete="off" disabled>`).join('')}</div>
      <p class="formError" id="propError-${category.id}" role="alert"></p>
      <p data-help="${label}">A property is a characteristic of the ${groupWords(ws.project.method).one}; its dimension is how it varies, from one end of the range to the other (Strauss and Corbin 1990; Charmaz 2014). Each new property is dated, so the saturation step can show when a ${groupWords(ws.project.method).one} last gained one.</p>
    </div>`;
}

export const definitionHtml = (ws, category) => `<label class="diff"><b>Definition</b>
      <textarea data-diff="${category.id}" data-focus="diff-${category.id}" rows="2" placeholder="What this ${groupWords(ws.project.method).one} is, in your words">${esc(category.difference)}</textarea></label>`;

export function aspectsHtml(ws, category, otherPlaceholder) {
  // Design round 52: Tjora's concept test asks what a code group is about;
  // the answer is the group's concept (Tjora 2021). Same field.
  if (ws.project.method?.id === 'gt' && ws.project.method.kind === 'tjora') {
    return `<label class="diff"><b>Concept</b>
      <textarea data-diff="${category.id}" data-focus="diff-${category.id}" rows="2" placeholder="What does it say beyond the name of the group?">${esc(category.difference)}</textarea></label>`;
  }
  // Method review RTA-01, H8: in reflexive and hybrid thematic analysis a
  // theme is a shared meaning, not a topic (Braun and Clarke 2019, 2021),
  // so the field asks for its central organising concept.
  if (hasCentralIdea(ws.project.method)) {
    return `<label class="diff"><b>Central idea (central organising concept)</b>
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

// Design round 44: properties are kept as typed; the audit trail gets a
// line when a box is left. Enter in a range box goes on to the next row.
export function wireProperties(body, ws) {
  wirePlaces(body, ws);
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
      const next = field === 'to' ? row?.nextElementSibling?.querySelector('input') : input.nextElementSibling;
      if (next) next.focus(); else input.blur(); // leaving the box writes it, as on Tab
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
