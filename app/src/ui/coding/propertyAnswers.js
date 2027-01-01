// Design round 77 (backlog 6.1): under each property of a grounded theory
// category, its dimensional range drawn as a line with the answers placed
// on it as dots (position on a common scale, Bertin; a path from one end
// to the other). An answer is placed at one end, in between or at the other
// end, in the person's own words for the ends: the answers pressed beside the
// category (eachCategory.js), or the one being coded (categoryBeside.js). A
// property with no range yet takes "Shows it", so it can be grounded before
// its dimension is known (Strauss and Corbin 1990; Charmaz 2014, ch. 7).
import { $$, esc } from '../dom.js';
import { plural } from '../plural.js';
import { cueMotion } from '../motion.js';
import { PLACES, hasRange, placementsOf, placeOf } from '../../core/propertyAnswers.js';

const keyOf = (category, property) => `${category.id}:${property.id}`;
export const endName = (property, place) => (place === PLACES.FROM ? property.from.trim() || 'one end'
  : place === PLACES.TO ? property.to.trim() || 'the other end' : 'In between');

function dotsHtml(placed, place) {
  const n = placed.filter((p) => p.place === place).length;
  return `<span class="rangeZone" data-zone="${place}">${'<i class="rangeDot"></i>'.repeat(Math.min(n, 12))}${n > 12 ? `<span class="small">+${n - 12}</span>` : ''}</span>`;
}

const lineHtml = (property, placed) => `<div class="rangeLine" aria-hidden="true"><span class="small rangeEnd">${esc(endName(property, PLACES.FROM))}</span><span class="rangeTrack">${[PLACES.FROM, PLACES.BETWEEN, PLACES.TO].map((place) => dotsHtml(placed, place)).join('')}</span><span class="small rangeEnd">${esc(endName(property, PLACES.TO))}</span></div>`;

// The same in one row of the saturation table: the property and its range, with
// the line once answers are placed on it. An empty line was read as “nobody said
// it” when no one had placed anything (a simulated student and three teachers), so
// what is not placed is counted.
export function rangeRowHtml(ws, category, property, answers) {
  const placed = placementsOf(ws.project.judgements, category, property);
  const ends = hasRange(property) ? `${esc(endName(property, PLACES.FROM))} – ${esc(endName(property, PLACES.TO))}` : '';
  const name = `<span data-own>${esc(property.name)}${placed.length || !ends ? '' : `: ${ends}`}</span>`;
  if (!placed.length) return `<div class="rangeRow"><span class="small">${name}</span></div>`;
  const at = (place) => `${placed.filter((p) => p.place === place).length} ${endName(property, place)}`;
  const left = answers.filter((id) => !placed.some(({ answer }) => answer === id)).length;
  return `<div class="rangeRow" data-prop-strip="${esc(keyOf(category, property))}"><span class="small">${name}${left ? ` · ${plural(left, 'answer')} not placed` : ''}</span>${ends ? `<span class="srOnly">: ${esc([PLACES.FROM, PLACES.BETWEEN, PLACES.TO].map(at).join(', '))}</span>${lineHtml(property, placed)}` : ''}</div>`;
}

// The strip under a property row. Until an answer is there it says how one
// comes there (3 of 4 simulated students wondered at “0 answers show it”).
export function rangeStripHtml(ws, category, property) {
  const placed = placementsOf(ws.project.judgements, category, property);
  const ranged = hasRange(property);
  const line = ranged
    ? lineHtml(property, placed)
    : '';
  const unplacedAlong = ranged ? placed.filter((p) => !p.place).length : 0;
  return `<div class="rangeStrip" data-prop-strip="${esc(keyOf(category, property))}">${line}
    <p class="small rangeCount">${!placed.length ? 'Press an answer to place it here.' : `${plural(placed.length, 'answer')} ${ranged ? 'placed' : 'show it'}${unplacedAlong ? ` (${unplacedAlong} not yet on the range)` : ''}`}</p></div>`;
}

// The buttons that place one answer on a property. k: the row's own name.
export function choiceHtml(ws, category, property, answerId, k) {
  const now = placeOf(ws.project.judgements, category, property, answerId);
  const options = hasRange(property) ? [PLACES.FROM, PLACES.BETWEEN, PLACES.TO] : [null];
  return `<div class="seg propPlaces" role="group" data-arrows aria-label="Where this answer falls">${options.map((place) => {
    const on = now !== null && now.place === place;
    return `<button class="${on ? 'on' : ''}" aria-pressed="${on}" data-place-answer="${esc(answerId)}" data-place-on="${esc(keyOf(category, property))}" data-place="${place ?? ''}" data-focus="place-${k}-${place ?? 'shows'}" title="${esc(place ? endName(property, place) : 'Shows it')}">${esc(place ? endName(property, place) : 'Shows it')}</button>`;
  }).join('')}</div>`;
}

export function wirePlaces(body, ws) {
  const book = ws.project.categories;
  for (const button of $$('[data-place-answer]', body)) {
    button.onclick = () => {
      const [catId, propId] = button.dataset.placeOn.split(':');
      const category = book.byId(catId);
      const property = category && book.property(category, propId);
      if (!property) return;
      const place = button.dataset.place || null;
      const taking = button.getAttribute('aria-pressed') === 'true';
      // Lane D (round 63): the answer lands on the range line above the
      // list; its zone is marked there (a held outline with Reduce motion).
      if (!taking && place) cueMotion(`[data-prop-strip="${CSS.escape(`${catId}:${propId}`)}"] .rangeZone[data-zone="${CSS.escape(place)}"]`);
      ws.focusNext(button.dataset.focus);
      ws.placeOnProperty(category, property, button.dataset.placeAnswer, taking ? undefined : place);
    };
  }
}
