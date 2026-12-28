// Drawing the whole map on a canvas (epic G): dots, the picked one, and (for view C, epic H8) grey dashed
// outlines. A canvas keeps 5,000 dots fast on weak laptops; everything the
// picture says is also said in words beside it.
import { cssVar } from '../ui/dom.js';

export const TAP_REACH = 22; // pixels: a tap picks the nearest dot this close

// Where each dot sits in this box, in pixels: [{ x, y }].
export function placeDots(positions, width, height, pad) {
  const size = Math.max(1, Math.min(width, height) - 2 * pad);
  const left = (width - size) / 2;
  const top = (height - size) / 2;
  const dots = [];
  for (let i = 0; i < positions.length / 2; i++) dots.push({ x: left + positions[2 * i] * size, y: top + positions[2 * i + 1] * size });
  return dots;
}

// The dot nearest to (x, y) within reach, or -1.
export function dotAt(dots, x, y, reach = TAP_REACH) {
  let best = -1;
  let bestGap = reach * reach;
  dots.forEach((d, i) => {
    const gap = (d.x - x) ** 2 + (d.y - y) ** 2;
    if (gap <= bestGap) { best = i; bestGap = gap; }
  });
  return best;
}

// The nearest dot from `from` whose direction is roughly `direction`
// ('left', 'right', 'up', 'down'): within 60 degrees either side. -1 if
// none. allowed(i): only these dots count (one group's, in view B).
export function dotTowards(dots, from, direction, allowed = () => true) {
  const [ux, uy] = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[direction];
  const start = dots[from];
  let best = -1;
  let bestGap = Infinity;
  dots.forEach((d, i) => {
    if (i === from || !allowed(i)) return;
    const dx = d.x - start.x;
    const dy = d.y - start.y;
    const gap = Math.hypot(dx, dy);
    if (!gap || (dx * ux + dy * uy) / gap < 0.5) return;
    if (gap < bestGap) { best = i; bestGap = gap; }
  });
  return best;
}

// Sets the canvas to its box size at the screen's pixel density and
// returns a 2D context drawing in CSS pixels.
export function prepare(canvas) {
  const scale = window.devicePixelRatio || 1;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const g = canvas.getContext('2d');
  g.setTransform(scale, 0, 0, scale, 0, 0);
  g.clearRect(0, 0, width, height);
  return { g, width, height };
}

const MARK = 1.8; // times the radius of a plain dot
const SMALL_MARK = 1.35;
export const CORE = 0.45; // of the dot it lies in

// look(i): { kind: 'unread' | 'read' | 'marked' | 'other' | 'faint' | 'outside', fill?, small?, edge?, size?, layer? }.
// 'marked' dots are bigger, filled with fill (a theme's colour or the
// highlighter) and edged in ink; 'faint' dots are the other groups in a
// small multiple (view B), or the answers outside the set that is shown.
// 'outside' dots were not searched: a faint ring, so that they are not taken
// for answers the search passed over.
// 'other' dots are the answers beside the ones in colour, still to be seen.
// small: a marked dot that is no bigger than it has to be, where many are.
// edge, size: a marked dot's own edge and size; layer: higher lies on top.
// core: a smaller dot inside it in another colour, for a second thing said.
export function drawDots(g, dots, look, { radius = 2.6 } = {}) {
  const ink = cssVar('--ink');
  const pencil = cssVar('--pencil');
  const faint = cssVar('--line');
  const other = cssVar('--edge');
  const marked = [];
  dots.forEach((d, i) => {
    const { kind, fill, small, edge = ink, size = small ? SMALL_MARK : MARK, layer = 0, core = null } = look(i);
    if (kind === 'marked') { marked.push({ d, fill, edge, size, layer, core }); return; }
    g.beginPath();
    g.arc(d.x, d.y, radius, 0, Math.PI * 2);
    if (kind === 'unread' || kind === 'outside') { g.strokeStyle = kind === 'unread' ? pencil : faint; g.lineWidth = 1; g.stroke(); }
    else { g.fillStyle = { faint, other }[kind] ?? ink; g.fill(); }
  });
  // Marked dots go on top, so a theme is never hidden under other dots.
  for (const { d, fill, edge, size, core } of marked.sort((a, b) => a.layer - b.layer)) {
    g.beginPath();
    g.arc(d.x, d.y, radius * size, 0, Math.PI * 2);
    g.fillStyle = fill;
    g.fill();
    g.strokeStyle = edge;
    g.lineWidth = 1;
    g.stroke();
    if (!core) continue;
    g.beginPath();
    g.arc(d.x, d.y, radius * size * CORE, 0, Math.PI * 2);
    g.fillStyle = core;
    g.fill();
  }
}

// The picked dot: solid ink with a rim of paper, so that the dots close
// round it stay in view. A ring round it hid the nearest ones (28 Dec 2026).
export function drawPicked(g, dot) {
  g.beginPath();
  g.arc(dot.x, dot.y, 5.5, 0, Math.PI * 2);
  g.fillStyle = cssVar('--ink');
  g.fill();
  g.strokeStyle = cssVar('--paper');
  g.lineWidth = 1;
  g.stroke();
}

// The answer being read, on the map of all answers.
export const drawCurrent = (g, dot) => ringAt(g, dot, 9, 2);

// Design round 71 (Lane D, the map): the dot a press would pick, under
// the pointer, gets a thin ring, so a 5 px dot is a target you can see.
export function drawHover(g, dot) {
  if (dot) ringAt(g, dot, 6, 1);
}

function ringAt(g, dot, radius, width) {
  g.beginPath();
  g.arc(dot.x, dot.y, radius, 0, Math.PI * 2);
  g.strokeStyle = cssVar('--ink');
  g.lineWidth = width;
  g.stroke();
}

// ---- view C (epic G4, drawn for H8's clustering) ----
// A computer-made group is drawn as a grey dashed outline with a count,
// never a name or a colour, so it reads as a suggestion to check, not a
// finding. The outline goes round the inner 80% of the group's dots (one
// stray dot does not stretch it), 8 px out.
const CORE_SHARE = 0.8;
const OUTLINE_PAD = 8;

const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);

// Convex hull, Andrew's monotone chain: the outline's corners in order.
export function hull(points) {
  const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  if (sorted.length < 3) return sorted;
  const lower = [];
  const upper = [];
  for (const p of sorted) {
    while (lower.length > 1 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop();
    lower.push(p);
  }
  for (const p of sorted.reverse()) {
    while (upper.length > 1 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop();
    upper.push(p);
  }
  return lower.slice(0, -1).concat(upper.slice(0, -1));
}

// groups: [{ indexes: [dot index] }]. Returns one shape per group:
// { centre: { x, y }, corners: [{ x, y }], count }.
export function areaShapes(dots, groups) {
  return groups.map(({ indexes }) => {
    const mine = indexes.map((i) => dots[i]);
    const middle = (k) => mine.map((p) => p[k]).sort((a, b) => a - b)[mine.length >> 1];
    const centre = { x: middle('x'), y: middle('y') }; // the median: a stray dot does not pull it
    const core = mine
      .map((p) => [p, Math.hypot(p.x - centre.x, p.y - centre.y)])
      .sort((a, b) => a[1] - b[1])
      .slice(0, Math.max(1, Math.ceil(mine.length * CORE_SHARE)))
      .map(([p]) => p);
    const corners = hull(core).map((p) => {
      const gap = Math.hypot(p.x - centre.x, p.y - centre.y) || 1;
      return { x: p.x + ((p.x - centre.x) / gap) * OUTLINE_PAD, y: p.y + ((p.y - centre.y) / gap) * OUTLINE_PAD };
    });
    // Round 5, S11: a few dots, or dots strung out in a line, get a ring
    // each instead of an outline, which would draw a long thin band.
    const rings = mine.length < MIN_OUTLINED || thin(corners) ? mine : null;
    return { centre, corners: rings ? [] : corners, rings, count: indexes.length };
  });
}

const MIN_OUTLINED = 5;

// An outline whose area is small for its length (a band, not a region).
function thin(corners) {
  if (corners.length < 3) return true;
  let area = 0;
  let length = 0;
  for (let i = 0, j = corners.length - 1; i < corners.length; j = i++) {
    area += corners[j].x * corners[i].y - corners[i].x * corners[j].y;
    length += Math.hypot(corners[i].x - corners[j].x, corners[i].y - corners[j].y);
  }
  return Math.abs(area / 2) / (length * length) < 0.025;
}

// Is (x, y) inside the outline? Ray casting; a group of one or two dots
// counts within OUTLINE_PAD of its centre.
export function inside(shape, x, y) {
  const { corners, centre } = shape;
  if (shape.rings) return shape.rings.some((p) => Math.hypot(x - p.x, y - p.y) <= OUTLINE_PAD);
  if (corners.length < 3) return Math.hypot(x - centre.x, y - centre.y) <= OUTLINE_PAD * 2;
  let crossings = false;
  for (let i = 0, j = corners.length - 1; i < corners.length; j = i++) {
    const a = corners[i];
    const b = corners[j];
    if ((a.y > y) !== (b.y > y) && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) crossings = !crossings;
  }
  return crossings;
}

function outline(g, { corners, centre, rings }, colour) {
  g.setLineDash([5, 4]);
  g.lineWidth = 2;
  g.strokeStyle = colour;
  g.beginPath();
  if (rings) {
    for (const p of rings) { g.moveTo(p.x + OUTLINE_PAD, p.y); g.arc(p.x, p.y, OUTLINE_PAD, 0, Math.PI * 2); }
  } else if (corners.length >= 3) {
    corners.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
    g.closePath();
  } else g.arc(centre.x, centre.y, OUTLINE_PAD * 2, 0, Math.PI * 2);
  g.stroke();
}

// What a press on the map picks: a count, else the cluster of the dot
// under it, else -1. groupOf(dot index) -> cluster index or -1.
export function pickArea(shapes, dots, groupOf, x, y) {
  const label = shapes.findIndex(({ label: b }) => b && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
  if (label >= 0) return label;
  const dot = dotAt(dots, x, y);
  return dot < 0 ? -1 : groupOf(dot);
}

// The first outline under (x, y), as an index into shapes, or -1. Smaller
// outlines win where they overlap.
export function areaAt(shapes, x, y) {
  let best = -1;
  shapes.forEach((shape, k) => {
    if (inside(shape, x, y) && (best < 0 || shape.count < shapes[best].count)) best = k;
  });
  return best;
}

// Design round 4 (S11): the clusters are found in 384 dimensions and the
// map has 2, so outlines of different clusters can lie on top of each
// other. Only the chosen cluster gets its outline; every cluster shows its
// count at its centre, and the counts never print on top of each other.
// Each shape gets `label`, the box its count was drawn in, for picking.
export function drawAreas(g, shapes, { chosen = -1 } = {}) {
  const pencil = cssVar('--pencil');
  const ink = cssVar('--ink');
  const paper = cssVar('--paper');
  g.save();
  g.font = '600 12px Figtree, system-ui, sans-serif';
  g.textAlign = 'center';
  const placed = []; // labels already drawn, so two counts never print on top of each other
  if (shapes[chosen]) outline(g, shapes[chosen], pencil);
  // The chosen count first, so it keeps its place at the centre.
  const order = shapes.map((_, k) => k).sort((a, b) => (b === chosen) - (a === chosen));
  for (const k of order) {
    const shape = shapes[k];
    const label = String(shape.count);
    const width = g.measureText(label).width + 10;
    const box = { x: shape.centre.x - width / 2, y: shape.centre.y - 9, w: width, h: 18 };
    const hits = (b) => placed.some((o) => b.x < o.x + o.w && o.x < b.x + b.w && b.y < o.y + o.h && o.y < b.y + b.h);
    for (let tries = 0; tries < 16 && hits(box); tries++) box.y += tries % 2 ? 19 * (tries + 1) : -19 * (tries + 1);
    placed.push(box);
    shape.label = box;
    g.setLineDash([]);
    g.fillStyle = paper;
    g.strokeStyle = k === chosen ? ink : pencil;
    g.lineWidth = k === chosen ? 1.5 : 1;
    g.beginPath();
    g.roundRect(box.x, box.y, box.w, box.h, 6);
    g.fill();
    g.stroke();
    g.fillStyle = k === chosen ? ink : cssVar('--soft');
    g.fillText(label, shape.centre.x, box.y + 13);
  }
  g.restore();
}
