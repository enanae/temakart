// Epic G2, view A: "where I have read". A List or Map switch in the reading
// steps; List is always the default and M switches. The map shows every
// answer as a dot: not read, read, or marked (in a theme, or coded). The
// computer draws no areas here. Picking a dot draws lines to the 5 answers
// the model finds closest, each tagged near or far on the map, so the
// person sees where the flat picture is wrong. Nothing depends on the map:
// every answer is in the list too (screen reader users stay in List).
import { $, $$, esc, cssVar } from '../ui/dom.js';
import { plural } from '../ui/plural.js';
import { closenessLabel } from '../core/closeness.js';
import { farOnMap, settingsLine } from '../core/wholeLayout.js';
import { shownSet } from './mapSets.js';
import { codesHtml, setHtml, waysInHtml, wireSetPanel } from './setPanel.js';
import { recordMap } from './wholeMap.js';
import { toolOn } from '../core/route.js';
import { groupWords } from '../core/methods.js';
import { placeDots, dotAt, dotTowards, prepare, drawDots, drawPicked, drawHover } from './mapCanvas.js';

const PAD = 18;
const NOWHERE = { x: NaN, y: NaN }; // a dot that no place is near to
const ARROWS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };
const key = (letter) => `<kbd class="keyHint" aria-hidden="true">${letter}</kbd>`;

// Whether this project has the map: the Whole map tool is switched on
// (on in qualitative content analysis and grounded theory, one switch away
// in the others). A project from before methods has no map. The map needs
// the model's reading, but the switch is there before it is done.
export function mapOn(ws) {
  return Boolean(ws.project.method) && toolOn(ws.project, 'wholeMap');
}

function viewSwitchHtml(ws) {
  const on = (map) => (Boolean(ws.mapView) === map ? 'on' : '');
  return `<div class="seg" role="group" data-arrows aria-label="Show the answers as">
      <button class="${on(false)}" data-mapview="list" data-focus="view-list" aria-pressed="${!ws.mapView}">List</button>
      <button class="${on(true)}" data-mapview="map" data-computer="wholeMap" data-focus="view-map" aria-pressed="${Boolean(ws.mapView)}">Map</button>
    </div>`;
}

// One search in both views: the one open beside the answer shows on the
// map, and the one on the map beside the answer.
function carrySearch(ws, toMap) {
  if (toMap && ws.search && (ws.searchOpen || ws.mapSet?.kind === 'search')) ws.mapSet = ws.search;
  if (!toMap) ws.searchOpen = ws.mapSet?.kind === 'search';
}

// The switch sits in the line above the step, beside the progress, so it
// stays in the same place in both views (press in place).
export function showMap(ws, on) {
  ws.mapView = on;
  carrySearch(ws, on);
  if (on) ws.mapPicked = undefined; // the map opens on the answer being read, or on the set shown last
  ws.render();
  $(`[data-mapview="${on ? 'map' : 'list'}"]`, ws.container)?.focus({ preventScroll: true });
}

// Puts the switch in its place and wires it and the M key; keys the tab
// set itself still work.
export function wireViewSwitch(ws) {
  const slot = $('#viewSlot', ws.container);
  if (!slot) return;
  slot.innerHTML = viewSwitchHtml(ws);
  for (const button of $$('[data-mapview]', slot)) button.onclick = () => showMap(ws, button.dataset.mapview === 'map');
  const before = document.onkeydown;
  document.onkeydown = (event) => {
    const typing = event.target.closest?.('input, select, textarea');
    if (ws.mapView && !typing && event.key === 'Escape') {
      event.preventDefault();
      showMap(ws, false);
      return;
    }
    before?.(event);
  };
}

const LEGEND_DOT = {
  unread: '<svg width="12" height="12" aria-hidden="true"><circle cx="6" cy="6" r="3" fill="none" stroke="var(--pencil)"/></svg>',
  read: '<svg width="12" height="12" aria-hidden="true"><circle cx="6" cy="6" r="3" fill="var(--ink)"/></svg>',
  outside: '<svg width="12" height="12" aria-hidden="true"><circle cx="6" cy="6" r="3" fill="none" stroke="var(--edge)"/></svg>',
  other: '<svg width="12" height="12" aria-hidden="true"><circle cx="6" cy="6" r="3" fill="var(--edge)"/></svg>',
  marked: (fill) => `<svg width="14" height="14" aria-hidden="true"><circle cx="7" cy="7" r="5" fill="var(${fill})" stroke="var(--ink)"/></svg>`,
};

// What the dots mean now: a set and all other answers, or how far the
// person has come.
function legendHtml(source, set) {
  const all = `All ${plural(source.count, source.unit)}:`;
  const sampled = Array.from({ length: source.count }, (_, i) => i).some(source.outside);
  if (!set) return `${all} ${LEGEND_DOT.unread} not read ${LEGEND_DOT.read} read ${LEGEND_DOT.marked(source.legendFill)} ${esc(source.legend)}${sampled ? ` ${LEGEND_DOT.outside} not in the first sample` : ''}`;
  const shown = set.kind === 'search' ? 'found by your search' : esc(set.name);
  const outside = set.searched ? ` ${LEGEND_DOT.outside} not in the first sample, so not searched` : '';
  return `${all} ${LEGEND_DOT.marked(set.colour)} ${shown} ${LEGEND_DOT.other} other answers${outside}`;
}

// G6: what the map can and cannot show, with this file's own figure. The
// first line stands beside the legend, where the map is looked at; the
// rest is a press away.
export function honestLine(unit, kept) {
  const share = kept === null ? '' : `: here, ${Math.round(kept * 100)}% of the most similar ${unit}s are also the nearest dots`;
  return `Near means similar, but only roughly${share}. Gaps and the size of a clump mean little.`;
}

export function captionHtml(unit, count, kept) {
  const share = kept === null ? '' : ` Here, ${Math.round(kept * 100)}% of each ${unit}’s 5 most similar ${unit}s from other students are also among its 5 nearest dots.`;
  return `<details class="howMap"><summary>How is the map made?</summary><p class="small">A flat map keeps close neighbours roughly, not distances.${share} Lines from a picked dot go to the 5 ${unit}s the embedding model finds most similar: a long line means the map has put similar ${unit}s apart.</p><p class="small">${esc(`The ${plural(count, unit)} are laid out with UMAP (uniform manifold approximation and projection; McInnes, Healy and Melville 2018) from the embedding model’s numbers: ${settingsLine(count)}. The fixed seed produces the same picture each time for the same file and model. The few dots that UMAP places far outside the rest are pulled in to an outer band, so the rest has room. It is made on this computer; none of your data is sent anywhere. The settings are written in the audit trail.`)}</p></details>`;
}

function closestList(ws, source, picked, positions) {
  const closest = source.closest(picked);
  if (closest === null) {
    return '<p class="small">The most similar answers are hidden while you code blind, as they are beside the answer. Show them there first if you want the lines.</p>';
  }
  const items = closest.map(([j, similarity], k) => {
    const far = farOnMap(positions, picked, j);
    return `<li><button class="mapNear" data-pick="${j}" data-focus="near-${k}"><b>${k + 1}</b>
      <span><span class="t">${source.textHtml(j)}</span>
      <span class="small">${closenessLabel(similarity)} · ${esc(source.meta(j))}</span>
      ${far ? '<span class="tag far">far apart on the map</span>' : ''}</span></button></li>`;
  }).join('');
  return `<h3>The ${closest.length} most similar from other students</h3>${source.among ? `<p class="small">Among ${source.among}.</p>` : ''}<ol class="mapNearList">${items}</ol>`;
}

function answerPanel(ws, source, positions, set) {
  const picked = ws.mapPicked;
  // Not "the list": on this panel that is the List view.
  const from = set?.kind === 'search' ? 'your search' : `“${set?.name}”`;
  const back = set ? `<button type="button" class="btn small go back" id="mapToSet" data-focus="mapToSet">Back to ${esc(from)}</button>` : '';
  return `${back}<div class="mapPicked"><p class="small">${esc(source.meta(picked))}${picked === source.current ? ' · the one you are reading' : ''}</p>
      <p class="t">${source.textHtml(picked)}</p>${source.sets ? codesHtml(ws, picked, set) : ''}
      <button class="btn go" id="mapOpen" data-focus="mapOpen">Open in the list</button></div>
    ${closestList(ws, source, picked, positions)}`;
}

function helpHtml(ws, source) {
  const group = groupWords(ws.project.method);
  const sets = source.sets ? ws.project.words` An answer can have codes in several ${group.many}, and a ${group.one} whose answers are spread over the map is no weaker than one whose answers lie close together.` : '';
  return `<p data-help="Map">A picked dot shows lines to the ${source.unit}s the embedding model finds most similar.${sets} Keys: Tab to the map, arrow keys to move, Enter to open in the list, Esc back to the list.</p>`;
}

// One panel, in three states: a picked answer, a set's answers, or the ways
// in above the answer being read.
function sidePanel(ws, source, positions, set) {
  const picked = ws.mapPicked !== null;
  if (set && !picked) return setHtml(ws, source, set) + helpHtml(ws, source);
  const ways = source.sets && !set ? waysInHtml(ws) : '';
  return ways + answerPanel(ws, source, positions, set) + helpHtml(ws, source);
}

function waitingHtml(text) {
  return `<p class="small mapWait" role="status">${text}</p>`;
}

// body: the tab's body; source: from mapSources.js.
export function renderReadingMap(body, ws, source) {
  const unit = source.unit;
  body.innerHTML = `<div class="wholeMap">
    <h2 class="srOnly">Map of all ${unit}s</h2>
    <div class="mapMain">
      <div class="mapBox" id="mapBox">
        <canvas id="mapCanvas" tabindex="0" data-focus="mapCanvas" aria-describedby="mapSay"
          aria-label="Map of all ${plural(source.count, unit)}. This is a picture: every ${unit} is also in the list. Arrow keys move between dots, Enter opens one in the list, Esc goes back to the list."></canvas>
        <div id="mapState"></div>
      </div>
      <aside class="mapSide" id="mapSide" aria-live="polite"></aside>
    </div>
    <p class="small mapLegend" id="mapLegend">${legendHtml(source, null)}</p>
    <p class="small mapHonest" id="mapHonest"></p>
    <div id="mapCaption"></div>
    <p class="srOnly" id="mapSay"></p>
  </div>`;
  wireViewSwitch(ws);
  if (!ws.corpus.hasMeaning) {
    $('#mapState', body).innerHTML = ws.meaningStatus.slot();
    return;
  }
  const request = source.request();
  ws.corpus.maps.ready(request).then((layout) => {
    if (layout) { drawWhenMounted(body, ws, source, request, layout); return; }
    const state = $('#mapState', body);
    state.innerHTML = waitingHtml('Laying out the map on this computer…');
    ws.corpus.maps.layoutFor(request, (done, total) => {
      if (state.isConnected) state.innerHTML = waitingHtml(`Laying out the map on this computer… ${Math.round((done / total) * 100)}%`);
    }).then((made) => drawWhenMounted(body, ws, source, request, made), (error) => {
      if (state.isConnected) state.innerHTML = waitingHtml(`The map could not be made: ${esc(error.message)}. None of your data was sent anywhere. Switch to List and back to try again.`);
    });
  });
}

function drawWhenMounted(body, ws, source, request, layout) {
  const canvas = $('#mapCanvas', body);
  if (!canvas?.isConnected) return;
  $('#mapState', body).innerHTML = '';
  if (recordMap(ws.project.history, request, layout.kept)) ws.save();
  $('#mapCaption', body).innerHTML = captionHtml(source.unit, source.count, layout.kept);
  $('#mapHonest', body).textContent = honestLine(source.unit, layout.kept);
  new ReadingMap(body, ws, source, layout.positions).start();
}

// The drawn map and its keys, mouse and touch.
class ReadingMap {
  constructor(body, ws, source, positions) {
    Object.assign(this, { body, ws, source, positions });
    this.canvas = $('#mapCanvas', body);
    this.dots = [];
  }

  start() {
    this.set = this.source.sets ? shownSet(this.ws) : null;
    if (this.ws.mapPicked === undefined) this.ws.mapPicked = this.set ? null : this.source.current;
    if (this.ws.mapPicked === null && !this.set) this.ws.mapPicked = this.source.current; // the set is gone
    this.draw();
    this.side();
    this.canvas.onclick = (event) => this.pickAt(event);
    this.canvas.onkeydown = (event) => this.onKey(event);
    // Round 71: the pointer shows which dot a press picks (ring, hand cursor);
    // over empty map the cursor stays an arrow, since a press there does nothing.
    this.hover = -1;
    this.canvas.style.cursor = 'default';
    this.canvas.onpointermove = (event) => this.hoverAt(event);
    this.canvas.onpointerleave = () => this.hoverAt(null);
    this.ws.mapResize?.disconnect();
    this.ws.mapResize = new ResizeObserver(() => this.draw());
    this.ws.mapResize.observe(this.canvas);
  }

  draw() {
    if (!this.canvas.isConnected) { this.ws.mapResize?.disconnect(); return; }
    const { g, width, height } = prepare(this.canvas);
    this.dots = placeDots(this.positions, width, height, PAD);
    drawDots(g, this.dots, (i) => this.look(i));
    const picked = this.ws.mapPicked;
    if (picked === null) {
      drawPicked(g, this.dots, this.source.current, []);
      drawHover(g, this.dots[this.hover]);
      return;
    }
    const closest = this.source.closest(picked) ?? [];
    drawPicked(g, this.dots, picked, closest.map(([j]) => j));
    if (this.hover !== picked) drawHover(g, this.dots[this.hover]);
  }

  // With a set shown, the arrow keys stay among its dots, and start at the
  // one nearest to the answer being read.
  inSet(i) { return !this.set || this.set.has.has(i); }

  nearestInSet(from) {
    const { x, y } = this.dots[from];
    return dotAt(this.dots.map((dot, i) => (this.inSet(i) ? dot : NOWHERE)), x, y, Infinity);
  }

  look(i) {
    if (!this.set) return this.source.look(i);
    return this.set.has.has(i) ? { kind: 'marked', fill: cssVar(this.set.colour) } : { kind: this.set.searched?.(i) === false ? 'outside' : 'faint' };
  }

  hoverAt(event) {
    let i = -1;
    if (event) {
      const box = this.canvas.getBoundingClientRect();
      i = dotAt(this.dots, event.clientX - box.left, event.clientY - box.top);
    }
    this.canvas.style.cursor = i >= 0 ? 'pointer' : 'default';
    this.ring(i);
  }

  ring(i) {
    if (i === this.hover) return;
    this.hover = i;
    this.draw();
  }

  side() {
    const side = $('#mapSide', this.body);
    side.setAttribute('aria-live', this.set ? 'off' : 'polite'); // a set says its own count
    side.innerHTML = sidePanel(this.ws, this.source, this.positions, this.set);
    $('#mapLegend', this.body).innerHTML = legendHtml(this.source, this.set);
    $('#mapOpen', side)?.addEventListener('click', () => this.open());
    $('#mapToSet', side)?.addEventListener('click', () => this.backToSet());
    for (const b of $$('[data-pick]', side)) b.onclick = () => this.pick(Number(b.dataset.pick), { focusMap: false });
    if (this.source.sets) wireSetPanel(side, this.ws, { choose: (set, focus) => this.choose(set, focus), redraw: (focus) => this.redrawSide(focus), ring: (i) => this.ring(i) });
  }

  // Draws the panel again where it stands: the same place in the list, and
  // focus on the part named (data-focus).
  redrawSide(focus) {
    const side = $('#mapSide', this.body);
    const top = side.scrollTop;
    this.set = shownSet(this.ws);
    this.side();
    side.scrollTop = top;
    this.focusOn(focus);
  }

  focusOn(name) {
    if (name) $(`[data-focus="${CSS.escape(name)}"]`, this.body)?.focus({ preventScroll: name.startsWith('narrow') });
  }

  // Shows another set, or none: the panel then has the ways in again.
  choose(set, focus = 'mapCanvas') {
    if (!this.canvas.isConnected) return;
    this.ws.mapSet = set;
    this.set = shownSet(this.ws);
    this.ws.mapPicked = this.set ? null : this.source.current;
    this.hover = -1;
    this.draw();
    this.side();
    $('#mapSide', this.body).scrollTop = 0;
    this.focusOn(focus);
  }

  backToSet() {
    const { mapPicked: picked } = this.ws;
    this.ws.mapPicked = null;
    this.draw();
    this.side();
    const side = $('#mapSide', this.body);
    side.scrollTop = this.setTop ?? 0;
    ($(`[data-pick="${picked}"]`, side) ?? $('#mapSetClose', side))?.focus({ preventScroll: true });
  }

  pick(i, { focusMap = true } = {}) {
    const side = $('#mapSide', this.body);
    if (this.set && this.ws.mapPicked === null) this.setTop = side.scrollTop;
    this.ws.mapPicked = i;
    this.draw();
    this.side();
    side.scrollTop = 0;
    $('#mapSay', this.body).textContent = `${this.source.meta(i)}. ${this.source.closest(i) === null ? '' : 'Its most similar answers are listed beside the map.'}`;
    if (focusMap) this.canvas.focus({ preventScroll: true });
    else $('#mapOpen', side).focus({ preventScroll: true });
  }

  pickAt(event) {
    const box = this.canvas.getBoundingClientRect();
    const i = dotAt(this.dots, event.clientX - box.left, event.clientY - box.top);
    if (i >= 0) this.pick(i);
  }

  open() {
    const i = this.ws.mapPicked;
    this.ws.mapView = false;
    carrySearch(this.ws, false);
    this.source.open(i);
  }

  onKey(event) {
    const direction = ARROWS[event.key];
    if (direction) {
      event.preventDefault();
      const from = this.ws.mapPicked ?? this.source.current;
      const next = this.ws.mapPicked === null ? this.nearestInSet(from) : dotTowards(this.dots, from, direction, (i) => this.inSet(i));
      if (next >= 0) this.pick(next);
    } else if (event.key === 'Enter' && this.ws.mapPicked !== null) {
      event.preventDefault();
      this.open();
    }
  }
}
