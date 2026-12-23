// Design round 50 (8 Dec 2026), decided after a double diamond and a
// 19-user walk: the Map view of themes or categories. Every answer is a
// dot placed by the embedding model (near is similar, as on every map in
// the app), each theme or category a highlighter area round the inner
// part of its answers (guidelines round, decision 2 B). The person presses
// two themes, on the area or on the name, and one field opens beside the
// map for what separates them (direct manipulation, Shneiderman 1983;
// critical aspects, Åkerlind). It replaced 28 fields, one per pair, under a
// ring of names whose places meant nothing. A pair that has been written
// about is a solid line between the two, and a button in the list beside.
// Until the similar answers are ready, the names stand in a ring, with
// the shared waiting line under them.
import { $, $$, esc } from '../dom.js';
import { plural } from '../plural.js';
import { hlName } from '../highlight.js';
import { nameLines, nameTextHtml } from './nameLines.js';
import { groupWords } from '../../core/methods.js';
import { placeDots, areaShapes, inside } from '../../map/mapCanvas.js';
import { answerMapRequest } from '../../map/wholeMap.js';
import { readyLineHtml } from './readyLine.js';

const W = 760;
const H = 520;
const PAD = 24;
const AREA_ALPHA = 0.26;
const CHOSEN_ALPHA = 0.62;
const NAME_LETTERS = 26; // on one line of a name
const NAME_LINE = 18;

// The answers of each category, as indexes into ws.answers.
function categoryIndexes(ws, category) {
  const book = ws.project.categories;
  const ids = new Set(book.allCodes(category).flatMap((code) => ws.project.codes.answersWith(code)));
  return [...ids].map((id) => ws.indexById.get(id)).filter((i) => i !== undefined);
}

// A few answers far out squeeze the rest into the middle of the square:
// the inner 98% of dots fill the picture, and the few outside sit at its
// edge (they still count in their areas).
function spread(dots) {
  const cut = (values) => {
    const sorted = [...values].sort((a, b) => a - b);
    return [sorted[Math.floor(sorted.length * 0.01)], sorted[Math.ceil(sorted.length * 0.99) - 1]];
  };
  const [x0, x1] = cut(dots.map((d) => d.x));
  const [y0, y1] = cut(dots.map((d) => d.y));
  const fit = (v, lo, hi, size) => PAD + Math.max(0, Math.min(1, (v - lo) / ((hi - lo) || 1))) * (size - 2 * PAD);
  return dots.map((d) => ({ x: fit(d.x, x0, x1, W), y: fit(d.y, y0, y1, H) }));
}

// Until there is a layout: the categories on an ellipse, no answers.
function ringPlaces(categories) {
  const n = categories.length;
  return categories.map((c, i) => {
    const angle = -Math.PI / 2 + (2 * Math.PI * i) / n;
    return { x: W / 2 + (n === 1 ? 0 : (W / 2 - 130) * Math.cos(angle)), y: H / 2 + (n === 1 ? 0 : (H / 2 - 60) * Math.sin(angle)) };
  });
}

// Names never print on top of each other: a name that would is moved
// down or up by a line until it is clear.
function nameBoxes(categories, centres) {
  const placed = [];
  return categories.map((c, k) => {
    const lines = nameLines(c.name, NAME_LETTERS);
    const w = 24 + Math.max(...lines.map((line) => line.length)) * 8.4;
    const h = 8 + lines.length * NAME_LINE;
    const box = { x: centres[k].x - w / 2, y: centres[k].y - h / 2, w, h, lines };
    const hits = (b) => placed.some((o) => b.x < o.x + o.w && o.x < b.x + b.w && b.y < o.y + o.h && o.y < b.y + b.h);
    for (let tries = 0; tries < 16 && hits(box); tries++) box.y += tries % 2 ? 28 * (tries + 1) : -28 * (tries + 1);
    box.y = Math.max(2, Math.min(H - box.h - 2, box.y));
    box.x = Math.max(2, Math.min(W - box.w - 2, box.x));
    placed.push(box);
    return box;
  });
}

function areaPath(shape) {
  if (shape.rings) return shape.rings.map((p) => `M${(p.x + 9).toFixed(1)} ${p.y.toFixed(1)}a9 9 0 1 0 -18 0a9 9 0 1 0 18 0`).join('');
  if (shape.corners.length < 3) return `M${(shape.centre.x + 16).toFixed(1)} ${shape.centre.y.toFixed(1)}a16 16 0 1 0 -32 0a16 16 0 1 0 32 0`;
  return ['M', shape.corners.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('L'), 'Z'].join('');
}

// The picture: dots (when laid out), areas, written lines, names.
function svgHtml(ws, dots) {
  const book = ws.project.categories;
  const categories = book.ordered();
  const g = groupWords(ws.project.method);
  const chosen = ws.mapPick ?? [];
  const shapes = dots ? areaShapes(dots, categories.map((c) => ({ indexes: categoryIndexes(ws, c) }))) : null;
  const centres = shapes ? shapes.map((s, k) => (s.count ? s.centre : ringPlaces(categories)[k])) : ringPlaces(categories);
  ws.mapShapes = shapes;
  const areas = shapes ? shapes.map((shape, k) => (shape.count ? `<path d="${areaPath(shape)}" data-area="${categories[k].id}" style="fill:var(${categories[k].colour});fill-opacity:${chosen.includes(categories[k].id) ? CHOSEN_ALPHA : AREA_ALPHA}"${chosen.includes(categories[k].id) ? ' class="on"' : ''}/>` : '')).join('') : '';
  const inAny = new Set(shapes ? categories.flatMap((c) => categoryIndexes(ws, c)) : []);
  const points = dots ? dots.map((d, i) => `<circle cx="${d.x.toFixed(1)}" cy="${d.y.toFixed(1)}" r="2.1"${inAny.has(i) ? '' : ' class="out"'}/>`).join('') : '';
  ws.mapCentres = new Map(categories.map((c, k) => [c.id, centres[k]]));
  const lines = linesHtml(ws, ws.mapCentres);
  const boxes = nameBoxes(categories, centres);
  const names = categories.map((c, k) => {
    const b = boxes[k];
    const on = chosen.includes(c.id);
    return `<g class="tmName${on ? ' on' : ''}" role="button" tabindex="0" data-pick="${c.id}" data-focus="mapPick-${c.id}" aria-pressed="${on}" aria-label="${esc(c.name)}, ${plural(ws.categoryStudents(c).size, 'student')}">
      <rect x="${b.x.toFixed(1)}" y="${b.y.toFixed(1)}" width="${b.w.toFixed(1)}" height="${b.h}" rx="6" style="fill:var(${c.colour})"/>
      ${nameTextHtml(b.lines, b.x + b.w / 2, b.y + b.h / 2, NAME_LINE)}</g>`;
  }).join('');
  return `<svg class="tmSvg" viewBox="0 0 ${W} ${H}" role="group" aria-label="Your ${g.many} on a map. Press two to write what separates them.">
    <g aria-hidden="true">${areas}<g class="tmDots">${points}</g><g class="tmLines">${lines}</g></g>${names}</svg>`;
}

// Beside the map: the chosen pair's field, and the pairs written so far.
function sideHtml(ws) {
  const book = ws.project.categories;
  const g = groupWords(ws.project.method);
  const [a, b] = (ws.mapPick ?? []).map((id) => book.byId(id)).filter(Boolean);
  let top;
  if (!a) top = `<p class="small" id="tmSay">Press two ${g.many} to write what separates them.</p>`;
  else if (!b) top = `<p class="small" id="tmSay">${hlName(a)} chosen. Press a second ${g.one}.</p>`;
  else {
    const inA = ws.categoryStudents(a);
    const both = [...ws.categoryStudents(b)].filter((s) => inA.has(s)).length;
    top = `<label class="pair tmPair"><span>${hlName(a)} <span class="small">and</span> ${hlName(b)}</span>
      <input class="field" data-pair="${a.id}|${b.id}" data-focus="pair-${a.id}-${b.id}" value="${esc(book.pairText(a, b))}" placeholder="What separates them?" autocomplete="off"></label>
      <p class="small">${plural(both, 'student')} in both</p>`;
  }
  return `${top}<div id="tmWritten">${writtenHtml(ws)}</div>`;
}

function writtenHtml(ws) {
  const written = ws.project.categories.allPairs().filter((p) => p.text.trim());
  if (!written.length) return '';
  return `<h3 class="tmWrittenHead">Written</h3><ul class="tmWritten">${written.map(({ a, b, text }) => `<li><button class="btn small" data-open-pair="${a.id}|${b.id}" data-focus="openPair-${a.id}-${b.id}">${esc(a.name)} and ${esc(b.name)}</button><span class="small">${esc(text)}</span></li>`).join('')}</ul>`;
}

function linesHtml(ws, centres) {
  return ws.project.categories.allPairs().filter((p) => p.text.trim()).map(({ a, b }) => {
    const [p, q] = [centres.get(a.id), centres.get(b.id)];
    return `<line x1="${p.x.toFixed(1)}" y1="${p.y.toFixed(1)}" x2="${q.x.toFixed(1)}" y2="${q.y.toFixed(1)}"/>`;
  }).join('');
}

export function themeMapHtml(ws) {
  const g = groupWords(ws.project.method);
  if (ws.project.categories.categories.length < 2) return `<p class="small">Make at least two ${g.many} to write what separates them.</p>`;
  const placed = ws.hasMeaning ? '<p class="small tmPlaced">Answers are placed by the embedding model, not by your coding: near means similar answers. It can mislead.</p>' : readyLineHtml(ws, '', { waiting: true });
  return `<div class="themeMap"><div class="tmPicture" id="tmPicture">${svgHtml(ws, ws.mapDots ?? null)}</div>
    <aside class="tmSide" id="tmSide" aria-live="polite">${sideHtml(ws)}</aside></div>
    ${placed}`;
}

function choose(ws, id) {
  const pick = ws.mapPick ?? [];
  ws.mapPick = pick.includes(id) ? pick.filter((x) => x !== id) : [...pick.slice(-1), id];
}

export function wireThemeMap(body, ws, onWrite) {
  const picture = $('#tmPicture', body);
  if (!picture) return;
  const book = ws.project.categories;
  const redraw = (focus) => {
    picture.innerHTML = svgHtml(ws, ws.mapDots ?? null);
    $('#tmSide', body).innerHTML = sideHtml(ws);
    wireThemeMap(body, ws, onWrite);
    const field = (ws.mapPick ?? []).length === 2 && focus === 'field' ? $('#tmSide [data-pair]', body) : null;
    (field ?? (focus && $(`[data-focus="${focus}"]`, body)))?.focus();
  };
  const press = (id) => {
    choose(ws, id);
    const pick = ws.mapPick;
    if (pick.length === 2) ws.say(`What separates “${book.byId(pick[0]).name}” and “${book.byId(pick[1]).name}”`);
    else if (pick.length === 1) ws.say(`“${book.byId(pick[0]).name}” chosen. Choose a second.`);
    redraw(pick.length === 2 ? 'field' : `mapPick-${id}`);
  };
  for (const name of $$('[data-pick]', picture)) {
    name.onclick = () => press(name.dataset.pick);
    name.onkeydown = (event) => {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); press(name.dataset.pick); }
    };
  }
  // A press on an area (not on a name) picks the smallest area under it.
  $('svg', picture).onclick = (event) => {
    if (event.target.closest('[data-pick]') || !ws.mapShapes) return;
    const svg = event.currentTarget;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(svg.getScreenCTM().inverse());
    const categories = book.ordered();
    let best = -1;
    ws.mapShapes.forEach((shape, k) => {
      if (shape.count && inside(shape, point.x, point.y) && (best < 0 || shape.count < ws.mapShapes[best].count)) best = k;
    });
    if (best >= 0) press(categories[best].id);
  };
  const wireOpen = () => {
    for (const button of $$('[data-open-pair]', body)) {
      button.onclick = () => { ws.mapPick = button.dataset.openPair.split('|'); redraw('field'); };
    }
  };
  wireOpen();
  // Writing updates the line and the list in place, so a press that ends
  // the typing (on a name, say) still lands on what it pressed.
  const field = $('#tmSide [data-pair]', body);
  if (field) {
    field.onchange = () => {
      const [a, b] = field.dataset.pair.split('|').map((id) => book.byId(id));
      onWrite(a, b, field.value);
      const lines = $('.tmLines', picture);
      if (lines && ws.mapCentres) lines.innerHTML = linesHtml(ws, ws.mapCentres);
      $('#tmWritten', body).innerHTML = writtenHtml(ws);
      wireOpen();
    };
  }
  // The layout comes from the map worker, made once per visit and kept.
  if (!ws.mapDots && ws.hasMeaning && ws.corpus?.maps && !ws.mapLoading) {
    ws.mapLoading = true;
    ws.corpus.maps.layoutFor(answerMapRequest(ws.corpus, ws.answers, ws.vectors)).then(({ positions }) => {
      ws.mapDots = spread(placeDots(positions, W, H, PAD));
      ws.mapLoading = false;
      const now = $('#tmPicture');
      if (now) { now.innerHTML = svgHtml(ws, ws.mapDots); wireThemeMap(now.parentElement.parentElement, ws, onWrite); }
    }).catch(() => { ws.mapLoading = false; });
  }
}
