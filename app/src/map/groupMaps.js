// Epic G3, view B: one small map per group, in Compare groups. Every small
// map is the same map of all answers (the same layout as the map in Read
// and code); in each, the group's own answers are dark and the rest faint.
// Picking a dot rings that answer in every map and shows it beside them.
// It lives in Compare groups, so it is hidden whenever groups are hidden.
import { $, $$, esc } from '../ui/dom.js';
import { plural } from '../ui/plural.js';
import { shownHtml } from '../ui/shownText.js';
import { answerMapRequest, recordMap } from './wholeMap.js';
import { placeDots, dotAt, dotTowards, prepare, drawDots, ringAt } from './mapCanvas.js';

export const FEW_FOR_A_MAP = 15; // students: under this, a group's map says little
const PAD = 8;
const ARROWS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };

function figure(group, k, answerCount) {
  const few = group.students.length < FEW_FOR_A_MAP;
  return `<figure class="groupMap">
    <figcaption>${esc(group.label)}<small>${plural(group.students.length, 'student')} · ${plural(answerCount, 'answer')}</small></figcaption>
    ${few ? `<p class="small few">Under ${FEW_FOR_A_MAP} students: where these dots sit says little on its own.</p>` : ''}
    <canvas data-group-map="${k}" tabindex="0" data-focus="groupMap-${k}"
      aria-label="Map of all answers with the ${esc(group.label)} answers dark. A picture: the counts are in Categories by group. Arrow keys move between this group's answers."></canvas>
  </figure>`;
}

function pickedHtml(ws, i) {
  if (i === null || i === undefined) return '<p class="small">Pick a dot in any map to read that answer here; it is ringed in every map.</p>';
  const answer = ws.answer(i);
  const groups = ws.hidden.map((name) => answer.background[name]).filter(Boolean);
  return `<p class="t">${shownHtml(ws.project, answer)}</p>
    <p class="small">${esc(ws.personInFile(answer.personId))}${groups.length ? ` · ${groups.map(esc).join(' · ')}` : ''}${answer.question ? ` · ${esc(ws.corpus.questionName(answer.question))}` : ''}</p>`;
}

export function groupMapsCaption(kept) {
  const share = kept === null ? '' : ` It keeps ${Math.round(kept * 100)}% of each answer’s 5 closest answers from other students among its 5 closest dots.`;
  return `<p class="caption mapCaption"><b>What these maps can show.</b> Each is the same map of all answers, placed by the embedding model; dark dots are the group’s own answers. Where a group’s dots sit says roughly which other answers are like theirs.${share} Gaps, and how big a clump looks, mean little. Counts belong in Categories by group, not here.</p>`;
}

// body: where the maps go; groups: from groupStudents (core/groups.js).
export function renderGroupMaps(body, ws, groups) {
  if (!ws.hasMeaning) {
    body.innerHTML = `<p class="small mapWait" role="status">The maps appear once the computer has read the answers.</p>${ws.meaningStatus.slot()}`;
    return;
  }
  const groupOf = new Map(groups.flatMap((g, k) => g.students.map((id) => [id, k])));
  const members = groups.map((_, k) => ws.answers.map((a, i) => i).filter((i) => groupOf.get(ws.answers[i].personId) === k));
  body.innerHTML = `<div class="groupMaps">
      <div class="groupMapGrid">${groups.map((g, k) => figure(g, k, members[k].length)).join('')}</div>
      <aside class="mapSide groupMapSide" id="groupMapSide" aria-live="polite"></aside>
    </div>
    <div id="groupMapCaption"></div>
    <p class="small mapWait" id="groupMapState" role="status">Laying out the map on this computer…</p>`;
  const request = answerMapRequest(ws.corpus, ws.answers, ws.vectors);
  const state = $('#groupMapState', body);
  ws.corpus.maps.layoutFor(request, (done, total) => {
    if (state.isConnected) state.textContent = `Laying out the map on this computer… ${Math.round((done / total) * 100)}%`;
  }).then((layout) => {
    if (!state.isConnected) return;
    state.remove();
    if (recordMap(ws.project.history, request, layout.kept)) ws.save();
    $('#groupMapCaption', body).innerHTML = groupMapsCaption(layout.kept);
    new GroupMaps(body, ws, members, layout.positions).start();
  }, (error) => {
    if (state.isConnected) state.textContent = `The map could not be made: ${error.message}. Nothing was sent anywhere. Open the tab again to try again.`;
  });
}

class GroupMaps {
  constructor(body, ws, members, positions) {
    Object.assign(this, { body, ws, members, positions });
    this.canvases = $$('[data-group-map]', body);
    this.dots = [];
  }

  start() {
    this.drawAll();
    this.side();
    this.canvases.forEach((canvas, k) => {
      canvas.onclick = (event) => this.pickAt(canvas, k, event);
      canvas.onkeydown = (event) => this.onKey(canvas, k, event);
    });
    this.ws.groupMapResize?.disconnect();
    this.ws.groupMapResize = new ResizeObserver(() => this.drawAll());
    this.ws.groupMapResize.observe(this.canvases[0]);
  }

  drawAll() {
    if (!this.canvases[0]?.isConnected) { this.ws.groupMapResize?.disconnect(); return; }
    this.canvases.forEach((canvas, k) => {
      const { g, width, height } = prepare(canvas);
      this.dots = placeDots(this.positions, width, height, PAD); // the same size for every map
      const mine = new Set(this.members[k]);
      drawDots(g, this.dots, (i) => ({ kind: mine.has(i) ? 'read' : 'faint' }), { radius: 1.8 });
      const picked = this.ws.groupMapPicked;
      if (picked !== null && picked !== undefined) ringAt(g, this.dots[picked], 6, 2);
    });
  }

  side() {
    $('#groupMapSide', this.body).innerHTML = pickedHtml(this.ws, this.ws.groupMapPicked);
  }

  pick(i, canvas) {
    this.ws.groupMapPicked = i;
    this.drawAll();
    this.side();
    canvas.focus({ preventScroll: true });
  }

  pickAt(canvas, k, event) {
    const box = canvas.getBoundingClientRect();
    const mine = new Set(this.members[k]);
    const x = event.clientX - box.left;
    const y = event.clientY - box.top;
    const own = dotAt(this.dots.map((d, i) => (mine.has(i) ? d : { x: -1e9, y: -1e9 })), x, y);
    const i = own >= 0 ? own : dotAt(this.dots, x, y);
    if (i >= 0) this.pick(i, canvas);
  }

  onKey(canvas, k, event) {
    const direction = ARROWS[event.key];
    if (!direction || !this.members[k].length) return;
    event.preventDefault();
    const mine = new Set(this.members[k]);
    const picked = this.ws.groupMapPicked;
    if (picked === null || picked === undefined || !mine.has(picked)) { this.pick(this.members[k][0], canvas); return; }
    const next = dotTowards(this.dots, picked, direction, (i) => mine.has(i));
    if (next >= 0) this.pick(next, canvas);
  }
}
