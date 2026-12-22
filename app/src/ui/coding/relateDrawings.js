// Design round 27 (7 Dec 2026): two drawings for relating categories.
// The overlap of A and B as two circles with counts (it replaced three
// boxes side by side), and your relations as a diagram: categories as
// boxes, the core category in the middle, an arrow per relation with its
// words on it, pointing the way the sentence reads ("A is a cause of B":
// from A to B). Grounded theory works in such diagrams (Strauss and Corbin
// 1990; Charmaz 2014). The relations stay as a list beside it, which is
// also what a screen reader reads, so the drawings are aria-hidden.
import { esc } from '../dom.js';

const PARTS = [['onlyA', 'Only A'], ['both', 'Both'], ['onlyB', 'Only B']];

// counts: { onlyA, both, onlyB }; chosen: the part shown below; colours:
// the highlighter of A and of B when they are categories (design round 50).
export function overlapHtml(counts, chosen, colours = {}) {
  const fill = (key) => (key === chosen ? ' class="on"' : '');
  const tint = (colour) => (colour ? ` style="fill:var(${colour})"` : '');
  const svg = `<svg class="overlap" viewBox="0 0 320 134" aria-hidden="true" focusable="false">
    <circle cx="125" cy="76" r="52" class="circA"${tint(colours.a)}/><circle cx="195" cy="76" r="52" class="circB"${tint(colours.b)}/>
    <g class="parts">
      <text x="98" y="82" data-part="onlyA"${fill('onlyA')}>${counts.onlyA}</text>
      <text x="160" y="82" data-part="both"${fill('both')}>${counts.both}</text>
      <text x="222" y="82" data-part="onlyB"${fill('onlyB')}>${counts.onlyB}</text>
      <text x="105" y="14" class="lab">A</text><text x="215" y="14" class="lab">B</text>
    </g></svg>`;
  const buttons = PARTS.map(([key, label]) => `<button role="radio" class="${key === chosen ? 'on' : ''}" aria-checked="${key === chosen}" data-part="${key}" data-focus="part-${key}">${label} <b>${counts[key]}</b></button>`).join('');
  return `<div class="overlapBox">${svg}<div class="seg overlapParts" role="radiogroup" aria-label="Answers to show" data-arrows>${buttons}</div></div>`;
}

const clip = (text, n = 22) => (text.length > n ? `${text.slice(0, n - 1)}…` : text);

// things: [{ key, label }]; relations: [{ from, words, to }] by key;
// core: the key of the core category, or null.
export function relationsMapHtml(things, relations, core) {
  const used = things.filter((t) => t.key === core || relations.some((r) => r.from === t.key || r.to === t.key));
  if (!used.length) return '';
  const BOX_W = 160;
  const BOX_H = 34;
  // The others on an ellipse around the core, wide enough that every
  // arrow is longer than the words on it.
  const ring = used.filter((t) => t.key !== core);
  const RX = 330;
  const RY = Math.max(130, 26 * ring.length);
  const at = new Map();
  if (core && used.some((t) => t.key === core)) at.set(core, { x: 0, y: 0 });
  ring.forEach((t, i) => {
    const angle = -Math.PI / 2 + (2 * Math.PI * i) / ring.length;
    at.set(t.key, { x: RX * Math.cos(angle), y: RY * Math.sin(angle) });
  });
  const xs = [...at.values()].map((p) => p.x);
  const ys = [...at.values()].map((p) => p.y);
  const left = Math.min(...xs) - BOX_W / 2 - 10;
  const top = Math.min(...ys) - BOX_H / 2 - 10;
  const W = Math.max(...xs) - Math.min(...xs) + BOX_W + 20;
  const H = Math.max(...ys) - Math.min(...ys) + BOX_H + 20;
  // The arrow runs between box edges, so its head is never under a box.
  const edge = (from, to) => {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const sx = Math.abs(dx) > 0 ? (BOX_W / 2 + 4) / Math.abs(dx) : Infinity;
    const sy = Math.abs(dy) > 0 ? (BOX_H / 2 + 4) / Math.abs(dy) : Infinity;
    const s = Math.min(sx, sy);
    return { x: from.x + dx * s, y: from.y + dy * s };
  };
  const arrows = relations.filter((r) => at.has(r.from) && at.has(r.to) && r.from !== r.to).map((r) => {
    const a = at.get(r.from);
    const b = at.get(r.to);
    const p = edge(a, b);
    const q = edge(b, a);
    const mx = (p.x + q.x) / 2;
    const my = (p.y + q.y) / 2;
    const words = clip(r.words, 24);
    const w = words.length * 6.4 + 12;
    return `<line x1="${p.x.toFixed(1)}" y1="${p.y.toFixed(1)}" x2="${q.x.toFixed(1)}" y2="${q.y.toFixed(1)}" class="relArrow" marker-end="url(#relHead)"/>
      <rect x="${(mx - w / 2).toFixed(1)}" y="${(my - 10).toFixed(1)}" width="${w.toFixed(1)}" height="20" rx="5" class="relWordsBg"/>
      <text x="${mx.toFixed(1)}" y="${(my + 4).toFixed(1)}" class="relWords">${esc(words)}</text>`;
  }).join('');
  const boxes = used.map((t) => {
    const { x, y } = at.get(t.key);
    const isCore = t.key === core;
    return `<g class="relNode${isCore ? ' core' : ''}"><rect x="${(x - BOX_W / 2).toFixed(1)}" y="${(y - BOX_H / 2).toFixed(1)}" width="${BOX_W}" height="${BOX_H}" rx="10"/>
      <text x="${x.toFixed(1)}" y="${(y + 5).toFixed(1)}">${esc(clip(t.label))}</text></g>`;
  }).join('');
  return `<figure class="relationsMap"><svg viewBox="${left.toFixed(1)} ${top.toFixed(1)} ${W.toFixed(1)} ${H.toFixed(1)}" style="width:${Math.round(W)}px" aria-hidden="true" focusable="false">
    <defs><marker id="relHead" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M0 0L10 5L0 10z" class="relHeadPath"/></marker></defs>
    ${arrows}${boxes}</svg></figure>`;
}

// Design round 50 (8 Dec 2026), after a 19-user walk: the categories are
// chosen on the drawing itself (direct manipulation; Clarke's relational
// map puts every element on one sheet). Every category is a button; the
// two chosen say A and B. Grey lines join categories with answers in
// common, thicker for more; your relations are the arrows. It replaced
// two lists of 99 entries, Swap, and four pair buttons.
//
// nodes: [{ key, label, colour }]; together: [{ a, b, both }] by key;
// relations: [{ from, words, to }] by key; chosen: { a, b } keys.
// draft: HTML placed on a dashed line from A to B while they have no
// relation yet (second look, 9 Dec, cause D: the relation's kind is chosen
// on the drawing, not in a form under it).
export function pickMapHtml(nodes, together, relations, chosen, core, draft = '') {
  const BOX_W = 150;
  const MENU_W = 230; // the widest relation, as drawn
  const BOX_H = 40;
  const ring = nodes.filter((n) => n.key !== core);
  const RX = 180;
  const RY = Math.max(110, 26 * ring.length);
  const at = new Map();
  if (core && nodes.some((n) => n.key === core)) at.set(core, { x: 0, y: 0 });
  ring.forEach((n, i) => {
    const angle = -Math.PI / 2 + (2 * Math.PI * i) / ring.length;
    at.set(n.key, { x: RX * Math.cos(angle), y: RY * Math.sin(angle) });
  });
  const left = -RX - BOX_W / 2 - 10;
  const top = -RY - BOX_H / 2 - 10;
  const W = 2 * RX + BOX_W + 20;
  const H = 2 * RY + BOX_H + 20;
  // Only the stronger pairs get a line (at least a third of the strongest,
  // ten at most): every category has answers in common with most others,
  // and a line for each would hide the drawing.
  const most = Math.max(1, ...together.map((t) => t.both));
  const strong = together.filter((t) => t.both >= most / 3).slice(0, 10);
  const greys = strong.filter((t) => at.has(t.a) && at.has(t.b)).map((t) => {
    const [p, q] = [at.get(t.a), at.get(t.b)];
    return `<line x1="${p.x.toFixed(1)}" y1="${p.y.toFixed(1)}" x2="${q.x.toFixed(1)}" y2="${q.y.toFixed(1)}" class="togetherLine" style="stroke-width:${(1 + (5 * t.both) / most).toFixed(1)}"/>`;
  }).join('');
  const edge = (from, to) => {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const sx = dx ? (BOX_W / 2 + 4) / Math.abs(dx) : Infinity;
    const sy = dy ? (BOX_H / 2 + 4) / Math.abs(dy) : Infinity;
    const s = Math.min(sx, sy);
    return { x: from.x + dx * s, y: from.y + dy * s };
  };
  const arrows = relations.filter((r) => at.has(r.from) && at.has(r.to) && r.from !== r.to).map((r) => {
    const p = edge(at.get(r.from), at.get(r.to));
    const q = edge(at.get(r.to), at.get(r.from));
    const words = clip(r.words, 24);
    const w = words.length * 6.4 + 12;
    const [mx, my] = [(p.x + q.x) / 2, (p.y + q.y) / 2];
    return `<line x1="${p.x.toFixed(1)}" y1="${p.y.toFixed(1)}" x2="${q.x.toFixed(1)}" y2="${q.y.toFixed(1)}" class="relArrow" marker-end="url(#pickHead)"/>
      <rect x="${(mx - w / 2).toFixed(1)}" y="${(my - 10).toFixed(1)}" width="${w.toFixed(1)}" height="20" rx="5" class="relWordsBg"/>
      <text x="${mx.toFixed(1)}" y="${(my + 4).toFixed(1)}" class="relWords">${esc(words)}</text>`;
  }).join('');
  const related = relations.some((r) => (r.from === chosen.a && r.to === chosen.b) || (r.from === chosen.b && r.to === chosen.a));
  let draftLine = '';
  let draftAt = '';
  if (draft && chosen.a && chosen.b && chosen.a !== chosen.b && at.has(chosen.a) && at.has(chosen.b) && !related) {
    const p = edge(at.get(chosen.a), at.get(chosen.b));
    const q = edge(at.get(chosen.b), at.get(chosen.a));
    draftLine = `<line x1="${p.x.toFixed(1)}" y1="${p.y.toFixed(1)}" x2="${q.x.toFixed(1)}" y2="${q.y.toFixed(1)}" class="relArrow relDraft" marker-end="url(#pickHead)"/>`;
    // Between neighbours the menu is wider than the gap and covered both
    // names (round 23): then it sits in the open middle of the ring.
    const room = Math.hypot(p.x - q.x, p.y - q.y) > MENU_W;
    const [mx, my] = room ? [(p.x + q.x) / 2, (p.y + q.y) / 2] : [0, 0];
    draftAt = `<div class="relDraftPick" style="left:${(((mx - left) / W) * 100).toFixed(1)}%;top:${(((my - top) / H) * 100).toFixed(1)}%">${draft}</div>`;
  }
  const boxes = nodes.map((n) => {
    const { x, y } = at.get(n.key);
    const role = n.key === chosen.a ? 'A' : n.key === chosen.b ? 'B' : '';
    const name = clip(n.label, role ? 15 : 19);
    return `<g class="pickNode${role ? ' on' : ''}${n.key === core ? ' core' : ''}" role="button" tabindex="0" data-node="${esc(n.key)}" data-focus="node-${esc(n.key)}" aria-pressed="${Boolean(role)}" aria-label="${esc(n.label)}${role ? `, ${role}` : ''}">
      <rect x="${(x - BOX_W / 2).toFixed(1)}" y="${(y - BOX_H / 2).toFixed(1)}" width="${BOX_W}" height="${BOX_H}" rx="10"${n.colour ? ` style="fill:var(${n.colour})"` : ''}/>
      <text x="${x.toFixed(1)}" y="${(y + 5).toFixed(1)}">${role ? `${role} · ` : ''}${esc(name)}</text></g>`;
  }).join('');
  return `<figure class="pickMap"><svg viewBox="${left.toFixed(1)} ${top.toFixed(1)} ${W.toFixed(1)} ${H.toFixed(1)}" role="group" aria-label="Your categories. Press two to compare them: the first is A. Pressing A or B again swaps them.">
    <defs><marker id="pickHead" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M0 0L10 5L0 10z" class="relHeadPath"/></marker></defs>
    <g aria-hidden="true">${greys}${arrows}${draftLine}</g>${boxes}</svg>${draftAt}</figure>`;
}
