// Drawing the whole map on a canvas (epic G): dots, the lines from a picked
// dot to its closest answers, and (for view C, epic H8) grey dashed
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
// ('left', 'right', 'up', 'down'): within 60 degrees either side. -1 if none.
export function dotTowards(dots, from, direction) {
  const [ux, uy] = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[direction];
  const start = dots[from];
  let best = -1;
  let bestGap = Infinity;
  dots.forEach((d, i) => {
    if (i === from) return;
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

// look(i): { kind: 'unread' | 'read' | 'marked' | 'faint', fill? }.
// 'marked' dots are bigger, filled with fill (a theme's colour or the
// highlighter) and edged in ink; 'faint' dots are the other groups in a
// small multiple (view B).
export function drawDots(g, dots, look, { radius = 2.6 } = {}) {
  const ink = cssVar('--ink');
  const pencil = cssVar('--pencil');
  const faint = cssVar('--line');
  const marked = [];
  dots.forEach((d, i) => {
    const { kind, fill } = look(i);
    if (kind === 'marked') { marked.push([d, fill]); return; }
    g.beginPath();
    g.arc(d.x, d.y, radius, 0, Math.PI * 2);
    if (kind === 'unread') { g.strokeStyle = pencil; g.lineWidth = 1; g.stroke(); }
    else { g.fillStyle = kind === 'faint' ? faint : ink; g.fill(); }
  });
  // Marked dots go on top, so a theme is never hidden under other dots.
  for (const [d, fill] of marked) {
    g.beginPath();
    g.arc(d.x, d.y, radius * 1.8, 0, Math.PI * 2);
    g.fillStyle = fill;
    g.fill();
    g.strokeStyle = ink;
    g.lineWidth = 1;
    g.stroke();
  }
}

// Lines from the picked dot to its closest answers, numbered 1 to 5 as in
// the list beside the map, and a ring round the picked dot.
export function drawPicked(g, dots, picked, closest) {
  const ink = cssVar('--ink');
  const paper = cssVar('--paper');
  const from = dots[picked];
  g.font = '600 12px Figtree, system-ui, sans-serif';
  closest.forEach((j, k) => {
    const to = dots[j];
    g.beginPath(); g.moveTo(from.x, from.y); g.lineTo(to.x, to.y);
    g.strokeStyle = ink; g.lineWidth = 1.25; g.stroke();
    g.beginPath(); g.arc(to.x, to.y, 6, 0, Math.PI * 2); g.lineWidth = 1.5; g.stroke();
    const tx = to.x + 8;
    const ty = to.y - 8;
    g.fillStyle = paper; g.fillRect(tx - 2, ty - 11, 12, 14);
    g.fillStyle = ink; g.fillText(String(k + 1), tx, ty);
  });
  ringAt(g, from, 9, 2);
}

export function ringAt(g, dot, radius, width) {
  g.beginPath();
  g.arc(dot.x, dot.y, radius, 0, Math.PI * 2);
  g.strokeStyle = cssVar('--ink');
  g.lineWidth = width;
  g.stroke();
}
