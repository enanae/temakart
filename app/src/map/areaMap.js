// Epic G4, view C: computer-made groups drawn on the whole map. This is the
// drawing for H8's clustering (one way per job): H8 makes the groups and
// puts this map on the Computer tools screen; this file only draws them and
// lets the person open one. Every dot is drawn the same; each group is a
// grey dashed outline with a count, never a name or a colour. Answers in no
// group are counted and said. Opening a group lists its answers with
// "Read these".
//
//   renderAreaMap(box, {
//     layout,           { positions, kept } from MapLayouts.layoutFor
//     groups,           [{ indexes: [answer index] }] from the clustering
//     unit,             'answer' or 'paragraph'
//     textHtml(i),      the text, with de-identification placeholders
//     meta(i),          who and which question
//     name,             what one group is called: 'Cluster' or 'Topic' (default 'Outline')
//     onRead(indexes),  the person chose "Read these" (optional: no button without it)
//   })
import { $, $$, esc } from '../ui/dom.js';
import { plural } from '../ui/plural.js';
import { placeDots, prepare, drawDots, areaShapes, pickArea, drawAreas } from './mapCanvas.js';

const PAD = 18;
const LISTED = 30; // answers listed for an opened group; Read these takes all

function groupButtons(shapes, unit, chosen, name) {
  return shapes.map((shape, k) => `<li><button class="mapArea${k === chosen ? ' on' : ''}" data-area="${k}" data-focus="area-${k}" aria-pressed="${k === chosen}">
    ${name} ${k + 1} · ${plural(shape.count, unit)}</button></li>`).join('');
}

function openedHtml(options, shape, indexes) {
  const shown = indexes.slice(0, LISTED);
  // "And 337 more", never "mores"; the button is named only where it is
  // shown (live walk, 7 Dec: Pattern detection has no Read these).
  const rest = indexes.length - shown.length;
  const more = rest > 0 ? `<p class="small">And ${rest.toLocaleString('en')} more.${options.onRead ? ` Read these opens all ${indexes.length.toLocaleString('en')}.` : ''}</p>` : '';
  return `<h3>${options.name ?? 'Outline'}, ${plural(shape.count, options.unit)}</h3>
    <p class="small">A computer suggestion: read them and decide what, if anything, they share.</p>
    ${options.onRead ? '<button class="btn go" id="areaRead" data-focus="areaRead">Read these</button>' : ''}
    <ol class="mapAreaList">${shown.map((i) => `<li><span class="t">${options.textHtml(i)}</span><span class="small">${esc(options.meta(i))}</span></li>`).join('')}</ol>${more}`;
}

export function renderAreaMap(box, options) {
  // Design round 30: as a picture beside the list of groups (picture: true)
  // the map has no list of its own; it shows the group open in the list
  // (chosen) and is hidden from screen readers, since the list says it all.
  if (options.picture) {
    box.innerHTML = '<div class="areaMap picture"><div class="mapBox"><canvas id="areaCanvas" aria-hidden="true"></canvas></div></div>';
    const map = new AreaMap(box, options);
    map.chosen = options.chosen ?? -1;
    map.draw();
    // Guidelines round (8 Dec): in Pattern detection the picture is the
    // work area, so pressing a cluster opens it (its list says the same).
    if (options.onPick) {
      map.canvas.classList.add('pickable');
      map.canvas.onclick = (event) => {
        const at = map.canvas.getBoundingClientRect();
        const k = pickArea(map.shapes, map.dots, (i) => map.groupOf.get(i) ?? -1, event.clientX - at.left, event.clientY - at.top);
        if (k >= 0) options.onPick(k);
      };
    }
    map.resize = new ResizeObserver(() => (map.canvas.isConnected ? map.draw() : map.resize.disconnect()));
    map.resize.observe(map.canvas);
    return map;
  }
  const { layout, groups, unit } = options;
  const inGroups = new Set(groups.flatMap((g) => g.indexes));
  const outside = layout.positions.length / 2 - inGroups.size;
  const name = (options.name ?? 'Outline').toLowerCase();
  box.innerHTML = `<div class="areaMap">
    <div class="mapMain">
      <div class="mapBox"><canvas id="areaCanvas" tabindex="0" data-focus="areaCanvas"
        aria-label="Map with ${plural(groups.length, `computer-made ${name}`)}, each shown by its count. The chosen one is drawn with a dashed outline. This is a picture: they are also listed beside it. Arrow keys move between them, Enter opens one."></canvas></div>
      <aside class="mapSide" id="areaSide" aria-live="polite"></aside>
    </div>
    <p class="small">${plural(groups.length, name)}. ${outside ? `${plural(outside, unit)} in no ${name}.` : `Every ${unit} is in a ${name}.`} Choose one to see its dots.</p>
    <p data-help="Map">Each ${name} shows only its count: the computer does not name them. Choosing one shows its dots in black inside a dashed outline round the inner 80% of them; the other dots turn grey. One outline at a time, because ${name}s found in the embeddings can lie on top of each other on a flat map.</p>
  </div>`;
  new AreaMap(box, options).start();
}

class AreaMap {
  constructor(box, options) {
    Object.assign(this, { box, options });
    this.canvas = $('#areaCanvas', box);
    this.chosen = -1;
    this.shapes = [];
    this.groupOf = new Map(options.groups.flatMap((g, k) => g.indexes.map((i) => [i, k])));
  }

  start() {
    this.draw();
    this.side();
    this.canvas.onclick = (event) => {
      const at = this.canvas.getBoundingClientRect();
      const k = pickArea(this.shapes, this.dots, (i) => this.groupOf.get(i) ?? -1, event.clientX - at.left, event.clientY - at.top);
      if (k >= 0) this.choose(k);
    };
    this.canvas.onkeydown = (event) => this.onKey(event);
    // Round 71: the hand cursor only where a press chooses an outline.
    this.canvas.style.cursor = 'default';
    this.canvas.onpointermove = (event) => {
      const at = this.canvas.getBoundingClientRect();
      const k = pickArea(this.shapes, this.dots, (i) => this.groupOf.get(i) ?? -1, event.clientX - at.left, event.clientY - at.top);
      this.canvas.style.cursor = k >= 0 ? 'pointer' : 'default';
    };
    this.resize = new ResizeObserver(() => (this.canvas.isConnected ? this.draw() : this.resize.disconnect()));
    this.resize.observe(this.canvas);
  }

  draw() {
    const { g, width, height } = prepare(this.canvas);
    const dots = placeDots(this.options.layout.positions, width, height, PAD);
    this.dots = dots;
    this.shapes = areaShapes(dots, this.options.groups);
    const chosen = this.chosen;
    drawDots(g, dots, (i) => ({ kind: chosen < 0 || this.groupOf.get(i) === chosen ? 'read' : 'faint' }), { radius: 2 });
    drawAreas(g, this.shapes, { chosen: this.chosen });
  }

  side() {
    const side = $('#areaSide', this.box);
    const k = this.chosen;
    side.innerHTML = k < 0
      ? `<p class="small">Choose one on the map or here to read what it holds.</p><ol class="mapAreaButtons">${groupButtons(this.shapes, this.options.unit, k, this.options.name ?? 'Outline')}</ol>`
      : `${openedHtml(this.options, this.shapes[k], this.options.groups[k].indexes)}<ol class="mapAreaButtons">${groupButtons(this.shapes, this.options.unit, k, this.options.name ?? 'Outline')}</ol>`;
    for (const b of $$('[data-area]', side)) b.onclick = () => this.choose(Number(b.dataset.area), { focusMap: false });
    $('#areaRead', side)?.addEventListener('click', () => this.options.onRead(this.options.groups[k].indexes));
  }

  choose(k, { focusMap = true } = {}) {
    this.chosen = k;
    this.draw();
    this.side();
    if (focusMap) this.canvas.focus({ preventScroll: true });
  }

  onKey(event) {
    const n = this.shapes.length;
    if (!n) return;
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (step) {
      event.preventDefault();
      this.choose(this.chosen < 0 ? 0 : (this.chosen + step + n) % n);
    } else if (event.key === 'Enter' && this.chosen >= 0) {
      event.preventDefault();
      $('#areaRead', this.box)?.focus();
    }
  }
}
