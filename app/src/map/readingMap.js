// Epic G2, view A: "where I have read". A List or Map switch in the reading
// steps; List is always the default and M switches. The map shows every
// answer as a dot: not read, read, or marked (in a theme, or coded). The
// computer draws no areas here. Picking a dot colours the others by how
// similar they really are to it, so the person sees where the flat picture
// is wrong (similarOnMap.js; until 28 Dec 2026: lines to the 5 most similar).
// Nothing depends on the map: every answer is in the list too (screen reader
// users stay in List).
import { $, $$, esc, cssVar } from '../ui/dom.js';
import { plural } from '../ui/plural.js';
import { SIDE_BY_SIDE, settingsLine } from '../core/wholeLayout.js';
import { shownSet } from './mapSets.js';
import { SimilarTo, similarListHtml, stepDotHtml, tipHtml, tipPlace } from './similarOnMap.js';
import { codesHtml, setHtml, waysInHtml, wireRows, wireSetPanel } from './setPanel.js';
import { codePickedHtml, openHtml, wireCodeOnMap } from './codeOnMap.js';
import { recordMap } from './wholeMap.js';
import { FOUND_PAGE } from '../ui/coding/answerSearch.js';
import { toolOn } from '../core/route.js';
import { groupWords } from '../core/methods.js';
import { CORE, placeDots, dotAt, dotTowards, prepare, drawCurrent, drawDots, drawPicked, drawHover } from './mapCanvas.js';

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
  if (on) ws.mapPicked = undefined; // the map opens on all answers, or on the set shown last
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
  core: (fill) => `<svg width="14" height="14" aria-hidden="true"><circle cx="7" cy="7" r="6" fill="var(--dblue)" stroke="var(--ink)"/><circle cx="7" cy="7" r="${6 * CORE}" fill="var(${fill})"/></svg>`,
  marked: (fill) => `<svg width="14" height="14" aria-hidden="true"><circle cx="7" cy="7" r="5" fill="var(${fill})" stroke="var(--ink)"/></svg>`,
};

// What the dots mean now: how similar they are to the picked answer, a set
// and all other answers, or how far the person has come.
function legendHtml(source, set, similar) {
  const all = `All ${plural(source.count, source.unit)}:`;
  if (similar) return `${all} ${similar.steps.map((step) => `${stepDotHtml(step)} ${step.word.toLowerCase()}`).join(' ')} ${LEGEND_DOT.other} other answers${source.isMarked ? ` ${LEGEND_DOT.core(source.legendFill)} already ${esc(source.legend)}` : ''}`;
  const sampled = Array.from({ length: source.count }, (_, i) => i).some(source.outside);
  if (!set) return `${all} ${LEGEND_DOT.unread} not read ${LEGEND_DOT.read} read ${LEGEND_DOT.marked(source.legendFill)} ${esc(source.legend)}${sampled ? ` ${LEGEND_DOT.outside} not in the first sample` : ''}`;
  const shown = set.kind === 'search' ? 'found by your search' : esc(set.name);
  const outside = set.searched ? ` ${LEGEND_DOT.outside} not in the first sample, so not searched` : '';
  return `${all} ${LEGEND_DOT.marked(set.colour)} ${shown} ${LEGEND_DOT.other} other answers${outside}`;
}

// G6: what the map can and cannot show, in one line beside the legend. As a
// number of dots out of ten (natural frequencies: Gigerenzer and Hoffrage
// 1995): the percentage that stood here told the reverse of what people ask,
// and simulated users misread it (28 Dec 2026).
// hidden: they show only when asked for (coding blind).
export function honestLine(unit, alike, hidden = false) {
  const press = hidden ? 'Press a dot, then Show similar answers, to see which' : 'Press a dot to see which';
  if (alike === null) return `Near is only a hint. ${press} are similar.`;
  const count = Math.round(alike * SIDE_BY_SIDE);
  const similar = count === 1 ? `about 1 is a similar ${unit}` : `${count ? `about ${count}` : 'almost none'} are similar ${unit}s`;
  return `Near is only a hint: of a dot’s ${SIDE_BY_SIDE} nearest dots, ${similar}. ${press}.`;
}

export function captionHtml(unit, count, kept, { loose, similar, verySimilar }) {
  const share = kept === null ? '' : ` Here, ${Math.round(kept * 100)}% of each ${unit}’s 5 most similar ${unit}s from other students are also among its 5 nearest dots.`;
  return `<details class="howMap"><summary>How is the map made?</summary><p class="small">Similar ${unit}s are placed near each other, but a flat map cannot keep every similarity: some near dots are not similar, and some similar ${unit}s lie far apart.${share} The colours are not taken from the map: they come from the similarity itself (cosine similarity of the embeddings: very similar from ${verySimilar}, similar from ${similar} or where a sentence matches, loosely similar from ${loose}). Gaps, and how big a clump looks, mean little.</p><p class="small">${esc(`The ${plural(count, unit)} are laid out with t-SNE (t-distributed stochastic neighbour embedding; van der Maaten and Hinton 2008) from the embedding model’s numbers: ${settingsLine(count)}. The same file and model produce the same picture each time. It is made on this computer; none of your data is sent anywhere. The settings are written in the audit trail.`)}</p></details>`;
}

// The answers similar to the picked one; while they are hidden, the button
// that shows them stands in their place.
function similarHtml(ws, source, similar) {
  if (similar) {
    const fromNowOn = source.oneOnly() ? '<button type="button" class="btn small show" id="mapShowAll" data-focus="mapShowAll">Show for every answer</button>' : '';
    return fromNowOn + similarListHtml(ws, source, similar, ws.mapNearShown);
  }
  if (!source.mayShow) return '<p class="small">Hidden while you code the reliability sample, so that you and your partner both code from the codebook alone.</p>';
  return '<button type="button" class="btn small show" id="mapShowSimilar" data-focus="mapShowSimilar">Show similar answers</button>';
}

function answerPanel(ws, source, set, similar) {
  const picked = ws.mapPicked;
  const coding = source.codeable(picked);
  // Not "the list": on this panel that is the List view.
  const to = !set ? `all ${source.unit}s` : set.kind === 'search' ? 'your search' : `“${set.name}”`;
  return `<button type="button" class="btn small go back" id="mapUnpick" data-focus="mapUnpick">Back to ${esc(to)}</button>
    <div class="mapPicked"><div class="thingHead"><p class="small">${esc(source.meta(picked))}${picked === source.current ? ' · the one you are reading' : ''}</p>${source.memoHtml(picked)}</div>
      <p class="t">${source.textHtml(picked, similar ? picked : undefined)}</p>${coding ? codePickedHtml(ws, picked) : source.sets ? codesHtml(ws, picked, set) : ''}
      ${coding ? '' : openHtml('go')}</div>
    ${similarHtml(ws, source, similar)}`;
}

// The answer being read, ringed on the map: pressing it picks it.
function currentHtml(source) {
  const { current } = source;
  return `<h3>The ${source.unit} you are reading</h3><div class="mapNearList"><button type="button" class="mapNear whole" data-pick="${current}" data-focus="mapCurrent"><span><span class="t">${source.textHtml(current)}</span><span class="small">${esc(source.meta(current))}</span></span></button></div>`;
}

function helpHtml(ws, source) {
  const group = groupWords(ws.project.method);
  const sets = source.sets ? ws.project.words` Code the answer you pressed beside the map; its codes then stand under each similar answer, and + applies one where it fits. An answer can have codes in several ${group.many}, and a ${group.one} whose answers are spread over the map is no weaker than one whose answers lie close together.` : '';
  return `<p data-help="Map">Press a dot, and the others are coloured by how similar the embedding model finds them: the darker, the more similar.${sets} Keys: Tab to the map, arrow keys to move, Enter to open in the list, Esc back to the list.</p>`;
}

// One panel, in three states: a picked answer, a set's answers, or the ways
// in above the answer being read.
function sidePanel(ws, source, set, similar) {
  if (ws.mapPicked !== null) return answerPanel(ws, source, set, similar) + helpHtml(ws, source);
  if (set) return setHtml(ws, source, set) + helpHtml(ws, source);
  return (source.sets ? waysInHtml(ws) : '') + currentHtml(source) + helpHtml(ws, source);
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
        <div class="mapTip" id="mapTip" aria-hidden="true" hidden></div>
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
  $('#mapCaption', body).innerHTML = captionHtml(source.unit, source.count, layout.kept, ws.corpus.scale);
  new ReadingMap(body, ws, source, layout).start();
}

// The drawn map and its keys, mouse and touch.
class ReadingMap {
  constructor(body, ws, source, { positions, alike }) {
    Object.assign(this, { body, ws, source, positions, alike });
    this.canvas = $('#mapCanvas', body);
    this.dots = [];
    this.similar = null; // to the picked answer, while they may show
  }

  // Every change of what is picked goes through here, so that the colours
  // always belong to the answer in the panel.
  setPicked(i) {
    const { mapPicked: before } = this.ws;
    if (before !== null && before !== undefined && before !== i) this.ws.mapPickedBefore = before;
    this.ws.mapPicked = i;
    this.ws.mapNearShown = FOUND_PAGE;
    this.findSimilar();
  }

  findSimilar() {
    const picked = this.ws.mapPicked;
    const ranked = picked === null ? null : this.source.ranked(picked);
    this.similar = ranked && new SimilarTo(picked, ranked, this.ws.corpus.scale, (i) => this.source.sentenceMatches(i, picked));
  }

  start() {
    this.set = this.source.sets ? shownSet(this.ws) : null;
    if (this.ws.mapPicked === undefined) this.ws.mapPicked = null;
    this.findSimilar();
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
    if (picked === null) drawCurrent(g, this.dots[this.source.current]);
    else drawPicked(g, this.dots[picked]);
    if (this.hover !== picked) drawHover(g, this.dots[this.hover]);
  }

  // With a set shown, the arrow keys stay among its dots, and start at the
  // one nearest to the answer being read.
  inSet(i) { return !this.set || this.set.has.has(i); }

  nearestInSet(from) {
    const { x, y } = this.dots[from];
    return dotAt(this.dots.map((dot, i) => (this.inSet(i) ? dot : NOWHERE)), x, y, Infinity);
  }

  // While the similar answers are coloured, the ones already coded keep a
  // mark inside their dot, so that those left to code are seen.
  lookSimilar(i) {
    const look = this.similar.look(i);
    if (!look) return { kind: this.source.outside(i) ? 'outside' : 'other' };
    return this.source.isMarked?.(i) ? { ...look, core: cssVar(this.source.legendFill) } : look;
  }

  look(i) {
    if (this.similar) return this.lookSimilar(i);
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
    if (i === this.hover) return;
    this.ring(i);
    this.showTip(i);
    for (const row of $$('[data-dot]', this.body)) row.classList.toggle('pointed', Number(row.dataset.dot) === i);
  }

  // The words of the dot under the pointer, beside it.
  showTip(i) {
    const tip = $('#mapTip', this.body);
    const { mapPicked: picked } = this.ws;
    tip.hidden = i < 0 || i === picked;
    if (tip.hidden) return;
    tip.innerHTML = tipHtml(this.ws, this.source, i, this.similar);
    const { left, top } = tipPlace(this.dots[i], this.dots[picked], { width: tip.offsetWidth, height: tip.offsetHeight }, { width: this.canvas.clientWidth, height: this.canvas.clientHeight });
    tip.style.left = `${left}px`;
    tip.style.top = `${top}px`;
  }

  ring(i) {
    if (i === this.hover) return;
    this.hover = i;
    this.draw();
  }

  side() {
    const side = $('#mapSide', this.body);
    side.setAttribute('aria-live', this.set ? 'off' : 'polite'); // a set says its own count
    side.innerHTML = sidePanel(this.ws, this.source, this.set, this.similar);
    $('#mapLegend', this.body).innerHTML = legendHtml(this.source, this.set, this.similar);
    const hidden = this.source.mayShow && !this.similar && this.source.oneOnly();
    $('#mapHonest', this.body).textContent = honestLine(this.source.unit, this.alike, hidden);
    $('#mapOpen', side)?.addEventListener('click', () => this.open());
    $('#mapUnpick', side)?.addEventListener('click', () => this.unpick());
    $('#mapShowSimilar', side)?.addEventListener('click', () => this.showSimilar());
    $('#mapShowAll', side)?.addEventListener('click', () => { this.source.showAll(); this.redrawSide('mapOpen'); });
    for (const b of $$('[data-pick]', side)) b.onclick = () => this.pick(Number(b.dataset.pick), { focusMap: false });
    if (this.source.sets) wireSetPanel(side, this.ws, { choose: (set, focus) => this.choose(set, focus), redraw: (focus) => this.redrawSide(focus) });
    if (this.ws.mapPicked !== null && this.source.codeable(this.ws.mapPicked)) wireCodeOnMap(side, this.ws, this.ws.mapPicked, (focus) => this.redrawSide(focus));
    wireRows(side, (i) => this.ring(i));
    // The same button as under a set's answers, wired there just above.
    const more = this.similar && $('#moreFound', side);
    if (more) more.onclick = () => this.showMore();
    this.ws.projectBar?.refresh(); // the Memos sheet follows the picked answer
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
    if (name) $(`[data-focus="${CSS.escape(name)}"]`, this.body)?.focus({ preventScroll: /^(narrow|apply|picked|near)/.test(name) });
  }

  // Shows another set, or none: the panel then has the ways in again.
  choose(set, focus = 'mapCanvas') {
    if (!this.canvas.isConnected) return;
    this.ws.mapSet = set;
    this.set = shownSet(this.ws);
    this.setPicked(null);
    this.hover = -1;
    this.draw();
    this.side();
    $('#mapSide', this.body).scrollTop = 0;
    this.focusOn(focus);
  }

  // From one answer back to the set it was picked from, or to all answers.
  unpick() {
    const { mapPicked: picked } = this.ws;
    this.setPicked(null);
    this.draw();
    this.side();
    const side = $('#mapSide', this.body);
    side.scrollTop = this.panelTop ?? 0;
    ($(`[data-pick="${picked}"]`, side) ?? $('#mapSetClose', side) ?? this.canvas).focus({ preventScroll: true });
  }

  // Asked for while coding blind: for this answer only, as in the list.
  showSimilar() {
    this.source.showFor(this.ws.mapPicked);
    this.findSimilar();
    this.draw();
    this.redrawSide(this.similar.list.length ? 'near-0' : 'mapOpen');
  }

  showMore() {
    const from = this.ws.mapNearShown;
    this.ws.mapNearShown += FOUND_PAGE;
    this.redrawSide(`near-${from}`);
  }

  pick(i, { focusMap = true } = {}) {
    const side = $('#mapSide', this.body);
    if (this.ws.mapPicked === null) this.panelTop = side.scrollTop;
    this.setPicked(i);
    this.showTip(-1);
    this.draw();
    this.side();
    side.scrollTop = 0;
    $('#mapSay', this.body).textContent = `${this.source.meta(i)}. ${this.similar ? 'Its similar answers are listed beside the map.' : ''}`;
    if (focusMap) this.canvas.focus({ preventScroll: true });
    else ($('#pickedCodeField', side) ?? $('#mapOpen', side)).focus({ preventScroll: true });
  }

  pickAt(event) {
    const box = this.canvas.getBoundingClientRect();
    const i = dotAt(this.dots, event.clientX - box.left, event.clientY - box.top);
    if (i >= 0) this.pick(i);
    else if (this.ws.mapPicked !== null) this.unpick();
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
