// The small map around the answer being read. The answer sits in the
// middle; each similar answer sits as far out as it is different.
import { esc, cssVar } from './dom.js';
import { localLayout } from '../core/localLayout.js';

const MARGIN = 22;
const MIN_GAP = 30; // pixels between two numbered dots
const MIN_FROM_MIDDLE = 34; // pixels, so no dot covers the answer in the middle
const SPREAD_STEPS = 80;

// Nudges dots apart along their ring so numbers never cover each other.
function spreadApart(points) {
  for (let step = 0; step < SPREAD_STEPS; step++) {
    for (let a = 0; a < points.length; a++) {
      for (let b = a + 1; b < points.length; b++) {
        const A = points[a];
        const B = points[b];
        const dx = A.r * Math.cos(A.angle) - B.r * Math.cos(B.angle);
        const dy = A.r * Math.sin(A.angle) - B.r * Math.sin(B.angle);
        if (Math.hypot(dx, dy) < MIN_GAP) {
          const push = 0.06 * (A.angle <= B.angle ? 1 : -1);
          A.angle -= push;
          B.angle += push;
        }
      }
    }
  }
  return points;
}

function placeNeighbours(ws, radius) {
  const list = ws.neighbours();
  const layout = localLayout([ws.current, ...list.map(([j]) => j)].map((i) => ws.corpus.vectors[i]));
  const farthest = Math.max(...layout.map((p) => p.distance)) * 1.15 || 1;
  return spreadApart(layout.map((p, k) => ({
    i: list[k][0],
    angle: p.angle,
    r: Math.max(MIN_FROM_MIDDLE, (p.distance / farthest) * radius),
  })));
}

function fillFor(ws, i) {
  const theme = ws.themes.themesOf(ws.idOf(i))[0];
  return theme ? cssVar(theme.colour) : cssVar('--paper');
}

export function drawLocalMap(box, ws, { hot, onPick, onHover }) {
  const W = box.clientWidth;
  const H = box.clientHeight;
  if (!W || !H) return;
  const cx = W / 2;
  const cy = H / 2;
  const radius = Math.min(W, H) / 2 - MARGIN;
  const line = cssVar('--line');
  const ring = (f) => `<circle cx="${cx}" cy="${cy}" r="${radius * f}" fill="none" stroke="${line}"/>`;
  const points = ws.neighbours().length ? placeNeighbours(ws, radius) : [];

  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="The answer you are reading in the middle, its similar answers around it. Nearer means more similar.">`;
  svg += ring(1) + ring(0.5);
  points.forEach((p, k) => {
    const x = cx + Math.cos(p.angle) * p.r;
    const y = cy + Math.sin(p.angle) * p.r;
    const isHot = k === hot;
    svg += `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="${line}"/>`;
    svg += `<g class="dotLink" data-i="${p.i}" data-k="${k}"><circle cx="${x}" cy="${y}" r="${isHot ? 13 : 11}" fill="${fillFor(ws, p.i)}" stroke="${isHot ? cssVar('--ink') : cssVar('--pencil')}" stroke-width="${isHot ? 2 : 1}"/>
      <text x="${x}" y="${y + 4}" text-anchor="middle" class="dotNum">${k + 1}</text></g>`;
  });
  const own = ws.themes.themesOf(ws.idOf(ws.current))[0];
  svg += `<circle cx="${cx}" cy="${cy}" r="9" fill="${own ? cssVar(own.colour) : cssVar('--ink')}" stroke="${cssVar('--ink')}" stroke-width="2"/>`;
  svg += `<text x="${cx}" y="${cy + 26}" text-anchor="middle" class="dotLabel">${esc('reading')}</text></svg>`;
  box.innerHTML = svg;

  for (const g of box.querySelectorAll('g[data-i]')) {
    g.onclick = () => onPick(Number(g.dataset.i));
    g.onmouseenter = () => onHover(Number(g.dataset.k));
    g.onmouseleave = () => onHover(-1);
  }
}
