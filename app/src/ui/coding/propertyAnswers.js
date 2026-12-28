// Design round 77 (backlog 6.1): under each property of a grounded theory
// category, its dimensional range drawn as a line with the answers placed
// on it as dots (position on a common scale, Bertin; a path from one end
// to the other). "Place answers" opens the category's answers under the
// row, ten at a time; each answer is placed at one end, in between or at
// the other end, in the person's own words for the ends. A property with
// no range yet takes "Shows it", so it can be grounded before its
// dimension is known (Strauss and Corbin 1990; Charmaz 2014, ch. 7).
import { $$, esc } from '../dom.js';
import { plural } from '../plural.js';
import { cueMotion } from '../motion.js';
import { markedHtml } from './parts.js';
import { PLACES, hasRange, placementsOf, placeOf, placeAnswer, categoryAnswers } from '../../core/propertyAnswers.js';

const PAGE = 10;
const keyOf = (category, property) => `${category.id}:${property.id}`;
const endName = (property, place) => (place === PLACES.FROM ? property.from.trim() || 'one end'
  : place === PLACES.TO ? property.to.trim() || 'the other end' : 'In between');

function dotsHtml(placed, place) {
  const n = placed.filter((p) => p.place === place).length;
  return `<span class="rangeZone" data-zone="${place}">${'<i class="rangeDot"></i>'.repeat(Math.min(n, 12))}${n > 12 ? `<span class="small">+${n - 12}</span>` : ''}</span>`;
}

// The strip under a property row.
export function rangeStripHtml(ws, category, property) {
  const placed = placementsOf(ws.project.judgements, category, property);
  const open = ws.propPlacing === keyOf(category, property);
  const ranged = hasRange(property);
  const line = ranged
    ? `<div class="rangeLine" aria-hidden="true"><span class="small rangeEnd">${esc(endName(property, PLACES.FROM))}</span><span class="rangeTrack">${[PLACES.FROM, PLACES.BETWEEN, PLACES.TO].map((p) => dotsHtml(placed, p)).join('')}</span><span class="small rangeEnd">${esc(endName(property, PLACES.TO))}</span></div>`
    : '';
  const unplacedAlong = ranged ? placed.filter((p) => !p.place).length : 0;
  return `<div class="rangeStrip" data-prop-strip="${esc(keyOf(category, property))}">${line}
    <p class="small rangeCount">${plural(placed.length, 'answer')} ${ranged ? 'placed' : 'show it'}${unplacedAlong ? ` (${unplacedAlong} not yet on the range)` : ''}
      <button class="btn small show${open ? ' on' : ''}" data-prop-place="${property.id}" data-cat="${category.id}" data-focus="prop-${property.id}-place" aria-expanded="${open}">Place answers</button></p>
    ${open ? listHtml(ws, category, property) : ''}</div>`;
}

function choiceHtml(property, answerId, now, k) {
  const options = hasRange(property) ? [PLACES.FROM, PLACES.BETWEEN, PLACES.TO] : [null];
  return `<div class="seg propPlaces" role="group" data-arrows aria-label="Where this answer falls">${options.map((place) => {
    const on = now !== null && now.place === place;
    return `<button class="${on ? 'on' : ''}" aria-pressed="${on}" data-place-answer="${esc(answerId)}" data-place="${place ?? ''}" data-focus="place-${k}-${place ?? 'shows'}" title="${esc(place ? endName(property, place) : 'Shows it')}">${esc(place ? endName(property, place) : 'Shows it')}</button>`;
  }).join('')}</div>`;
}

function listHtml(ws, category, property) {
  const ids = categoryAnswers(ws.project.codes, ws.project.categories, category, ws.answers.map((a) => String(a.id)));
  if (!ids.length) return `<p class="small">No answers have a code in “${esc(category.name)}” yet.</p>`;
  const shown = ids.slice(0, ws.propShown ?? PAGE);
  const rows = shown.map((id, k) => {
    const i = ws.indexById.get(id);
    const answer = ws.answers[i];
    const now = placeOf(ws.project.judgements, category, property, id);
    return `<li class="propAnswer"><p class="small">${esc(ws.answerSource(i))}</p><p class="quote">${markedHtml(ws, answer)}</p>${choiceHtml(property, id, now, k)}</li>`;
  }).join('');
  const more = ids.length - shown.length;
  return `<ol class="propAnswers" aria-label="Answers with a code in “${esc(category.name)}”">${rows}</ol>
    ${more > 0 ? `<button class="btn small show" data-prop-more="${property.id}" data-cat="${category.id}" data-focus="prop-${property.id}-more">Show ${Math.min(PAGE, more)} more of ${more}</button>` : ''}`;
}

export function wirePropertyAnswers(body, ws) {
  const book = ws.project.categories;
  for (const button of $$('[data-prop-place]', body)) {
    button.onclick = () => {
      const category = book.byId(button.dataset.cat);
      const key = keyOf(category, book.property(category, button.dataset.propPlace));
      ws.propPlacing = ws.propPlacing === key ? null : key;
      ws.propShown = PAGE;
      ws.focusNext(button.dataset.focus);
      ws.render();
    };
  }
  for (const button of $$('[data-prop-more]', body)) {
    button.onclick = () => { ws.propShown = (ws.propShown ?? PAGE) + PAGE; ws.focusNext(button.dataset.focus); ws.render(); };
  }
  for (const button of $$('[data-place-answer]', body)) {
    button.onclick = () => {
      const [catId, propId] = (ws.propPlacing ?? '').split(':');
      const category = book.byId(catId);
      const property = category && book.property(category, propId);
      if (!property) return;
      const id = button.dataset.placeAnswer;
      const place = button.dataset.place || null;
      const who = ws.studentName(ws.indexById.get(id));
      const taking = button.getAttribute('aria-pressed') === 'true';
      placeAnswer(ws.project.judgements, category, property, id, taking ? undefined : place);
      const where = place ? ` at “${endName(property, place)}”` : '';
      ws.project.history.add(taking ? `Removed the answer from ${who.toLowerCase()} from the property “${property.name}” of “${category.name}”`
        : `Placed the answer from ${who.toLowerCase()}${where} on the property “${property.name}” of “${category.name}”`);
      // Lane D (round 63): the answer lands on the range line above the
      // list; its zone is marked there (a held outline with Reduce motion).
      if (!taking && place) cueMotion(`[data-prop-strip="${CSS.escape(`${catId}:${propId}`)}"] .rangeZone[data-zone="${CSS.escape(place)}"]`);
      ws.focusNext(button.dataset.focus);
      ws.changed();
      ws.say(taking ? `Removed from “${property.name}”.` : `Placed${where} on “${property.name}”.`);
    };
  }
}
