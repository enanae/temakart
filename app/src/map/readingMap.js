// Epic G2, view A: "where I have read". A List or Map switch in the reading
// steps; List is always the default and M switches. The map shows every
// answer as a dot: not read, read, or marked (in a theme, or coded). The
// computer draws no areas here. Picking a dot draws lines to the 5 answers
// the model finds closest, each tagged near or far on the map, so the
// person sees where the flat picture is wrong. Nothing depends on the map:
// every answer is in the list too (screen reader users stay in List).
import { $, $$, esc } from '../ui/dom.js';
import { plural } from '../ui/plural.js';
import { closenessLabel } from '../core/closeness.js';
import { farOnMap, settingsLine } from '../core/wholeLayout.js';
import { recordMap } from './wholeMap.js';
import { toolOn } from '../core/route.js';
import { placeDots, dotAt, dotTowards, prepare, drawDots, drawPicked, drawHover } from './mapCanvas.js';

const PAD = 18;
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
      <button class="${on(true)}" data-mapview="map" data-focus="view-map" aria-pressed="${Boolean(ws.mapView)}" aria-keyshortcuts="M">Map ${key('M')}</button>
    </div>`;
}

// The switch sits in the line above the step, beside the progress, so it
// stays in the same place in both views (press in place).
export function showMap(ws, on) {
  ws.mapView = on;
  if (on) ws.mapPicked = undefined; // the map opens on the answer being read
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
    if (!typing && !event.metaKey && !event.ctrlKey && !event.altKey && event.key.toLowerCase() === 'm') {
      event.preventDefault();
      showMap(ws, !ws.mapView);
      return;
    }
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
  marked: (fill) => `<svg width="14" height="14" aria-hidden="true"><circle cx="7" cy="7" r="5" fill="var(${fill})" stroke="var(--ink)"/></svg>`,
};

function legend(source) {
  return `<p class="small mapLegend">${LEGEND_DOT.unread} not read ${LEGEND_DOT.read} read ${LEGEND_DOT.marked(source.legendFill)} ${esc(source.legend)}</p>`;
}

// G6: what the map can and cannot show, with this file's own figure.
export function captionHtml(unit, count, kept) {
  const share = kept === null ? '' : ` Here, ${Math.round(kept * 100)}% of each ${unit}’s 5 closest ${unit}s from other students are also among its 5 closest dots.`;
  return `<p class="caption mapCaption"><b>What the map can show.</b> ${esc(`${unit[0].toUpperCase()}${unit.slice(1)}s`)} the embedding model finds similar sit close together. A flat map keeps close neighbours roughly, not distances.${share}
    Gaps between parts of the map, and how big a clump looks, mean little. Lines from a picked dot go to the 5 ${unit}s the model finds closest: a long line means the map has put close ${unit}s apart.</p>
    <details class="howMap"><summary>How is the map made?</summary><p class="small">${esc(`The ${plural(count, unit)} are laid out with UMAP (uniform manifold approximation and projection; McInnes, Healy and Melville 2018) from the embedding model’s numbers: ${settingsLine(count)}. The fixed seed produces the same picture each time for the same file and model. The few dots that UMAP places far outside the rest are pulled in to an outer band, so the rest has room. It is made on this computer; nothing is sent anywhere. The settings are written in the audit trail.`)}</p></details>`;
}

function closestList(ws, source, picked, positions) {
  const closest = source.closest(picked);
  if (closest === null) {
    return '<p class="small">The closest answers are hidden while you code blind, as they are beside the answer. Show them there first if you want the lines.</p>';
  }
  const items = closest.map(([j, similarity], k) => {
    const far = farOnMap(positions, picked, j);
    return `<li><button class="mapNear" data-pick="${j}" data-focus="near-${k}"><b>${k + 1}</b>
      <span><span class="t">${source.textHtml(j)}</span>
      <span class="small">${closenessLabel(similarity)} · ${esc(source.meta(j))}</span>
      <span class="tag${far ? ' far' : ''}">${far ? 'far apart on the map' : 'near on the map'}</span></span></button></li>`;
  }).join('');
  return `<h3>The ${closest.length} closest from other students</h3><ol class="mapNearList">${items}</ol>`;
}

function sidePanel(ws, source, positions) {
  const picked = ws.mapPicked;
  if (picked === null || picked === undefined) {
    return `<p class="small">Pick a dot to read it here. Keys: arrows, Enter, Esc.</p><p data-help="Map">A picked dot shows lines to the ${source.unit}s the model finds closest. Keys: Tab to the map, arrow keys to move, Enter to open in the list, Esc back to the list.</p>`;
  }
  return `<div class="mapPicked"><p class="small">${esc(source.meta(picked))}${picked === source.current ? ' · the one you are reading' : ''}</p>
      <p class="t">${source.textHtml(picked)}</p>
      <button class="btn go" id="mapOpen" data-focus="mapOpen">Open in the list</button></div>
    ${closestList(ws, source, picked, positions)}`;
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
    ${legend(source)}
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
      if (state.isConnected) state.innerHTML = waitingHtml(`The map could not be made: ${esc(error.message)}. Nothing was sent anywhere. Switch to List and back to try again.`);
    });
  });
}

function drawWhenMounted(body, ws, source, request, layout) {
  const canvas = $('#mapCanvas', body);
  if (!canvas?.isConnected) return;
  $('#mapState', body).innerHTML = '';
  if (recordMap(ws.project.history, request, layout.kept)) ws.save();
  $('#mapCaption', body).innerHTML = captionHtml(source.unit, source.count, layout.kept);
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
    if (this.ws.mapPicked === undefined) this.ws.mapPicked = this.source.current;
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
    drawDots(g, this.dots, (i) => this.source.look(i));
    const picked = this.ws.mapPicked;
    if (picked === null) { drawHover(g, this.dots[this.hover]); return; }
    const closest = this.source.closest(picked) ?? [];
    drawPicked(g, this.dots, picked, closest.map(([j]) => j));
    if (this.hover !== picked) drawHover(g, this.dots[this.hover]);
  }

  hoverAt(event) {
    let i = -1;
    if (event) {
      const box = this.canvas.getBoundingClientRect();
      i = dotAt(this.dots, event.clientX - box.left, event.clientY - box.top);
    }
    if (i === this.hover) return;
    this.hover = i;
    this.canvas.style.cursor = i >= 0 ? 'pointer' : 'default';
    this.draw();
  }

  side() {
    const side = $('#mapSide', this.body);
    side.innerHTML = sidePanel(this.ws, this.source, this.positions);
    $('#mapOpen', side)?.addEventListener('click', () => this.open());
    for (const b of $$('[data-pick]', side)) b.onclick = () => this.pick(Number(b.dataset.pick), { focusMap: false });
  }

  pick(i, { focusMap = true } = {}) {
    this.ws.mapPicked = i;
    this.draw();
    this.side();
    $('#mapSay', this.body).textContent = `${this.source.meta(i)}. ${this.source.closest(i) === null ? '' : 'Its closest are listed beside the map.'}`;
    if (focusMap) this.canvas.focus({ preventScroll: true });
  }

  pickAt(event) {
    const box = this.canvas.getBoundingClientRect();
    const i = dotAt(this.dots, event.clientX - box.left, event.clientY - box.top);
    if (i >= 0) this.pick(i);
  }

  open() {
    const i = this.ws.mapPicked;
    this.ws.mapView = false;
    this.source.open(i);
  }

  onKey(event) {
    const direction = ARROWS[event.key];
    if (direction) {
      event.preventDefault();
      const from = this.ws.mapPicked ?? this.source.current;
      const next = this.ws.mapPicked === null ? from : dotTowards(this.dots, from, direction);
      if (next >= 0) this.pick(next);
    } else if (event.key === 'Enter' && this.ws.mapPicked !== null) {
      event.preventDefault();
      this.open();
    }
  }
}
