// Design round 51, second pass ("Show, don't tell", Ane 8 Dec): help drawn
// where the work is, instead of sentences in the Help panel. Each drawing
// shows the real numbers of this project and carries its meaning in an
// aria-label for screen readers. Bertin and Cleveland: position on a
// common scale; Norman: knowledge in the world; Victor: explorable
// explanations (the drawing is what the computer measured).
import { esc } from '../dom.js';
import { groupWords } from '../../core/methodWords.js';

const CODE_NOUN = ['code', 'codes'];
const svg = (w, h, label, body, cls = '') => `<svg class="helpDrawing ${cls}" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(label)}">${body}</svg>`;
const text = (x, y, t, anchor = 'start', cls = 'hdSoft') => `<text x="${x}" y="${y}" text-anchor="${anchor}" class="${cls}">${esc(t)}</text>`;
const arrow = (x1, y, x2) => `<path d="M${x1} ${y}H${x2 - 6}" class="hdLine"/><path d="M${x2 - 7} ${y - 4}L${x2} ${y}L${x2 - 7} ${y + 4}Z" class="hdInk"/>`;

// "Why this one": every answer with the code, placed by how close it is
// to the rest of the code; the line where the computer starts flagging;
// this answer ringed. spread: closenessWithin(); current: answer index.
export function whyThisOneSvg(spread, current, code) {
  if (!spread?.all?.length) return '';
  const W = 520, H = 62, L = 14, R = W - 14;
  const values = spread.all.map((c) => c.closeness);
  const hi = Math.max(...values), lo = Math.min(...values, spread.cut);
  const x = (v) => L + ((hi - v) / Math.max(1e-6, hi - lo)) * (R - L);
  const rows = new Map();
  const dots = [...spread.all].sort((a, b) => b.closeness - a.closeness).map((c) => {
    const px = Math.round(x(c.closeness) / 5);
    const row = rows.get(px) ?? 0;
    rows.set(px, row + 1);
    const y = 30 - (row % 6) * 5;
    const me = c.index === current;
    return `<circle cx="${x(c.closeness).toFixed(1)}" cy="${y}" r="${me ? 4 : 2.3}" class="${me ? 'hdMe' : 'hdDot'}"/>${me ? `<circle cx="${x(c.closeness).toFixed(1)}" cy="${y}" r="10" class="hdRing"/>` : ''}`;
  }).join('');
  const cut = x(spread.cut);
  const body = `<rect x="${cut.toFixed(1)}" y="2" width="${(R - cut + 6).toFixed(1)}" height="34" class="hdZone"/>
    <path d="M${L} 34H${R}" class="hdAxis"/>${dots}
    ${text(L, 52, `like the rest of “${code}”`)}${text(R, 52, 'least like them', 'end')}`;
  return svg(W, H, `Answers coded “${code}”, placed by how similar each is to the rest of the code. The shaded end is where the computer flags answers. This answer is ringed.`, body, 'hdWhy');
}

// The reliability sample on a strip of all the answers, with the usual
// rules as ticks: 10 % and 25 % (O'Connor and Joffe 2020) and the least
// sample for this file (Lacy and Riffe 1996).
export function sampleStripSvg(size, total, least) {
  if (!total) return '';
  const W = 520, H = 50, L = 2, R = W - 2;
  const x = (n) => L + Math.min(1, n / total) * (R - L);
  const tick = (n, label, y = 12) => `<path d="M${x(n).toFixed(1)} 15V35" class="hdTick"/>${text(x(n) + 3, y, label)}`;
  const body = `<rect x="${L}" y="20" width="${R - L}" height="10" rx="5" class="hdTrack"/><rect x="${L}" y="20" width="${(x(size) - L).toFixed(1)}" height="10" rx="5" class="hdFill"/>
    ${tick(total * 0.1, '10 %')}${tick(total * 0.25, '25 %')}${least ? `<path d="M${x(least).toFixed(1)} 15V35" class="hdTick"/>${text(x(least), 47, `at least ${least} (Lacy and Riffe 1996)`, x(least) < 60 ? 'start' : 'middle')}` : ''}
    ${text(R, 47, `${total.toLocaleString('en-GB')} answers`, 'end')}`;
  return svg(W, H, `Sample of ${size} of ${total} answers. Ticks: 10 %, 25 %${least ? ` and at least ${least}, after Lacy and Riffe 1996` : ''}.`, body, 'hdSample');
}

// Where the coding file goes: from this computer to your partner, by you,
// never through a server; no answer text in it.
export function dataFlowSvg() {
  const box = (x, a, b) => `<rect x="${x}" y="4" width="96" height="46" rx="8" class="hdBox"/>${text(x + 48, 24, a, 'middle', 'hdText')}${text(x + 48, 40, b, 'middle', 'hdText')}`;
  const body = `${box(0, 'your', 'computer')}${box(232, 'your partner’s', 'computer')}${arrow(98, 27, 230)}
    <rect x="128" y="16" width="72" height="22" rx="3" class="hdFile"/>${text(164, 31, 'coding file', 'middle', 'hdText')}
    ${text(164, 64, 'you send it', 'middle')}
    <g transform="translate(345 12)"><path d="M10 26 Q0 26 2 17 Q4 8 14 11 Q20 2 30 9 Q42 7 40 18 Q44 26 34 26 Z" class="hdCloud"/><path d="M2 32L42 2" class="hdCross"/></g>${text(367, 64, 'no server', 'middle')}`;
  return svg(400, 70, 'Your coding file goes from your computer to your partner’s, sent by you. It holds codes and memos, not the answers, and goes through no server.', body, 'hdFlow');
}

// Krippendorff's alpha on its own scale, with his two lines: 0.667 for
// tentative conclusions, 0.800 for reliable ones (Krippendorff 2004).
// value: the overall alpha, or null. Design round 54 (review Q6): with
// variables, the lowest variable's alpha and its name.
// named: its name written over the left end, for the scale shown alone at
// the top of the step (round 19 walk); W: its width; noun: what the method
// calls its codes, one and many.
export function alphaScaleSvg(value, bar = null, variable = null, { named = false, W = 520, noun = CODE_NOUN } = {}) {
  const known = value !== null && value !== undefined;
  const up = known ? 14 : 0; // room for the value over the names of the zones
  const H = 54 + up, L = 10, R = W - 10;
  const x = (v) => L + Math.max(0, Math.min(1, v)) * (R - L);
  const mark = (v) => `<path d="M${x(v).toFixed(1)} 22V32" class="hdTick"/>${text(x(v), 46, String(v), 'middle')}`;
  const scale = `<rect x="${x(0.667)}" y="22" width="${x(0.8) - x(0.667)}" height="10" class="hdTentative"/><rect x="${x(0.8)}" y="22" width="${x(1) - x(0.8)}" height="10" class="hdReliable"/>
    <path d="M${L} 32H${R}" class="hdAxis"/>${[0, 0.5, 0.667, 0.8, 1].map(mark).join('')}
    ${named ? text(L, 16, 'Krippendorff’s alpha', 'start', 'hdText') : ''}${text((x(0.667) + x(0.8)) / 2, 16, 'tentative', 'middle')}${text((x(0.8) + x(1)) / 2, 16, 'reliable', 'middle')}
    ${bar ? `<path d="M${x(bar).toFixed(1)} 18V36" class="hdBar"/>` : ''}
    ${known ? `<circle cx="${x(value).toFixed(1)}" cy="27" r="6" class="hdMe"/>` : ''}`;
  const body = `<g transform="translate(0 ${up})">${scale}</g>${known ? text(x(value), 11, `${variable ? `lowest, ${short(variable)}: ` : ''}α ${value.toFixed(3)}`, x(value) > R - (variable ? 120 : 40) ? 'end' : variable && x(value) < L + 120 ? 'start' : 'middle', 'hdText') : ''}`;
  return svg(W, H, `Krippendorff’s alpha for ${variable ? `the lowest variable, ${variable},` : `all ${noun[1]}`}${known ? ` is ${value.toFixed(3)}` : ''}. Krippendorff (2004): 0.667 or more for tentative conclusions, 0.800 or more for reliable ones.${bar ? ` Your smallest acceptable alpha: ${bar.toFixed(2)}.` : ''}`, body, 'hdAlpha');
}

// Lane A, A6 part 2 ("Help that shows", direction D, ecological interface
// design): every code's alpha placed on the same 0 to 1 scale as the
// overall one, Krippendorff's 0.667 and 0.800 drawn through all rows, so
// "which codes to talk about" is seen, not read from a table.
// rows: [{ name, alpha }] (alpha null when it cannot be computed).
export function alphaRowsSvg(rows, noun = CODE_NOUN) {
  const shown = rows.filter((r) => r.alpha !== null && r.alpha !== undefined && Number.isFinite(r.alpha));
  if (shown.length < 2) return '';
  const W = 520, L = 150, R = W - 10, ROW = 18, top = 6, H = top + shown.length * ROW + 18;
  const x = (v) => L + Math.max(0, Math.min(1, v)) * (R - L);
  const bottom = top + shown.length * ROW;
  const bands = `<rect x="${x(0.667)}" y="${top}" width="${x(0.8) - x(0.667)}" height="${bottom - top}" class="hdTentative"/><rect x="${x(0.8)}" y="${top}" width="${x(1) - x(0.8)}" height="${bottom - top}" class="hdReliable"/>`;
  const ticks = [0, 0.5, 0.667, 0.8, 1].map((v) => text(x(v), bottom + 14, String(v), v === 0 ? 'start' : v === 1 ? 'end' : 'middle')).join('');
  const body = shown.map((r, i) => {
    const y = top + ROW / 2 + i * ROW;
    return `${text(L - 8, y + 4, short(r.name), 'end', 'hdText')}<path d="M${L} ${y}H${R}" class="hdAxis"/><circle cx="${x(r.alpha).toFixed(1)}" cy="${y}" r="5" class="hdMe"/>`;
  }).join('');
  const said = shown.map((r) => `${r.name} ${r.alpha.toFixed(3)}`).join('; ');
  return svg(W, H, `Krippendorff’s alpha per ${noun[0]}, on one scale: ${said}. Shaded from 0.667 (tentative) and 0.800 (reliable), Krippendorff 2004.`, bands + body + ticks, 'hdAlpha hdAlphaRows');
}

// Plan 7: alpha per variable in the pilot test (open dot) and the final test
// (filled dot), on the same scale, so a variable that was applied less alike
// after the main coding shows as a line to the left. joined: draw that line,
// only where both tests measure the same thing. pilot, final: each test in
// words, or '' when it was not made. rows: [{ name, pilot, final,
// fewInPilot, fewInFinal }], few: too few answers for the alpha to be reliable.
export function alphaTwiceSvg(rows, { joined, pilot, final }) {
  const W = 620, L = 200, R = W - 50, ROW = 24, top = 24, bottom = top + rows.length * ROW, H = bottom + 44;
  const x = (v) => L + Math.max(0, Math.min(1, v)) * (R - L);
  const known = (v) => v !== null && Number.isFinite(v);
  const zones = `<rect x="${x(0.667)}" y="${top}" width="${x(0.8) - x(0.667)}" height="${bottom - top}" class="hdTentative"/><rect x="${x(0.8)}" y="${top}" width="${x(1) - x(0.8)}" height="${bottom - top}" class="hdReliable"/>${text((x(0.667) + x(0.8)) / 2, 16, 'tentative', 'middle')}${text((x(0.8) + x(1)) / 2, 16, 'reliable', 'middle')}`;
  const drawn = rows.map((row, i) => {
    const y = top + ROW / 2 + i * ROW;
    const last = final ? row.final : row.pilot; // the test to report
    const fewLast = final ? row.fewInFinal : row.fewInPilot;
    const line = joined && known(row.pilot) && known(row.final) && !row.fewInPilot && !row.fewInFinal ? `<path d="M${x(row.pilot).toFixed(1)} ${y}H${x(row.final).toFixed(1)}" class="hdChange"/>` : '';
    const dot = (v, cls) => (known(v) ? `<circle cx="${x(v).toFixed(1)}" cy="${y}" r="5.5" class="${cls}"/>` : '');
    return `${text(L - 10, y + 4, short(row.name, 28), 'end', 'hdText')}<path d="M${L} ${y}H${R}" class="hdAxis"/>${line}${row.fewInPilot ? '' : dot(row.pilot, 'hdMe')}${row.fewInFinal ? '' : dot(row.final, 'hdFinal')}${text(R + 8, y + 4, fewLast ? 'too few' : known(last) ? last.toFixed(2) : '–', 'start', 'hdText')}`;
  }).join('');
  const ticks = [0, 0.5, 0.667, 0.8, 1].map((v) => text(x(v), bottom + 15, String(v), 'middle')).join('');
  const half = L + (R - L) / 2;
  const legend = `${pilot ? `<circle cx="16" cy="${bottom + 34}" r="5" class="hdMe"/>${text(28, bottom + 38, `Pilot test: ${pilot}`, 'start', 'hdText')}` : ''}${final ? `<circle cx="${half - 64}" cy="${bottom + 34}" r="5" class="hdFinal"/>${text(half - 52, bottom + 38, `Final test: ${final}`, 'start', 'hdText')}` : ''}`;
  const value = (v, few) => (few ? 'too few answers' : known(v) ? v.toFixed(3) : 'cannot be computed');
  const said = rows.map((row) => `${row.name}: ${[pilot && `pilot test ${value(row.pilot, row.fewInPilot)}`, final && `final test ${value(row.final, row.fewInFinal)}`].filter(Boolean).join(', ')}`).join('; ');
  return svg(W, H, `Krippendorff’s alpha per variable. ${said}. Krippendorff (2004): 0.667 or more for tentative conclusions, 0.800 or more for reliable ones.`, zones + drawn + ticks + legend, 'hdAlpha hdAlphaTwice');
}

// Lane A, A6 part 2 (direction A, small multiples, Tufte): the same made-up
// dots clustered two ways. k-means colours every dot; HDBSCAN leaves the
// loose ones as open rings (no cluster). A fixed picture, not the data.
const DOTS = [[22, 22, 0], [32, 28, 0], [25, 36, 0], [36, 18, 0], [98, 46, 1], [108, 54, 1], [94, 58, 1], [104, 40, 1], [66, 16, -1], [58, 62, -1], [130, 18, -1]];
export function clusterWaysSvg() {
  const panel = (dx, title, loose) => `<g transform="translate(${dx} 0)"><rect width="150" height="76" rx="6" class="hdBox"/>${DOTS.map(([cx, cy, c]) => {
    const group = c >= 0 ? c : (cx < 80 ? 0 : 1); // k-means: nearest of the two
    if (c < 0 && loose) return `<circle cx="${cx}" cy="${cy}" r="4" class="hdLoose"/>`;
    return `<circle cx="${cx}" cy="${cy}" r="4" class="hdC${group}"/>`;
  }).join('')}${text(0, 90, title[0], 'start', 'hdText')}${text(0, 104, title[1])}</g>`;
  return svg(320, 110, 'The same answers clustered two ways. k-means: every answer is in a cluster, loose ones too. HDBSCAN: loose answers are in no cluster.', panel(0, ['k-means:', 'every answer in a cluster'], false) + panel(170, ['HDBSCAN:', 'loose answers in none'], true), 'hdWays');
}

// A run and its rerun with the next seed: a cluster is stable when it and
// its match share at least half their answers; moved answers are ringed.
export function rerunSvg() {
  const run = (dx, title, moved) => `<g transform="translate(${dx} 0)"><rect width="150" height="70" rx="6" class="hdBox"/>${DOTS.slice(0, 8).map(([cx, cy, c], i) => {
    const group = moved && i === 3 ? 1 : c;
    return `<circle cx="${cx}" cy="${cy}" r="4" class="hdC${group}"/>${moved && i === 3 ? `<circle cx="${cx}" cy="${cy}" r="8" class="hdRing"/>` : ''}`;
  }).join('')}${text(0, 86, title)}</g>`;
  return svg(320, 92, 'A run and its rerun with the next random seed. One answer moved to the other cluster and is ringed; each cluster still shares at least half its answers with its match, so both are stable.', run(0, 'Run', false) + run(170, 'Rerun, next seed: 1 moved', true), 'hdWays');
}

// The step drawn as what goes in and what comes out, with this project's
// own names and counts (design round 51: Help shows the step before it
// says it). Only for steps whose in and out are things on the screen;
// others keep their sentence. Returns '' when there is nothing to draw.
const IN_OUT = {
  readCode: ['answers', 'codes'], preliminaryCoding: ['answers', 'codes'], focusedCoding: ['codes', 'codes'],
  categories: ['codes', 'categories'], defineCategories: ['codes', 'categories'],
  intercoder: ['codes', 'agreement'], finalReliability: ['codes', 'agreement'],
};
const short = (name, most = 18) => (name.length > most ? `${name.slice(0, most - 1)}…` : name);

function answersGlyph(x, n) {
  const card = (dx, dy) => `<rect x="${x + dx}" y="${8 + dy}" width="70" height="34" rx="5" class="hdBox"/><path d="M${x + dx + 8} ${20 + dy}h52M${x + dx + 8} ${30 + dy}h36" class="hdAxis"/>`;
  return { w: 84, body: card(10, 10) + card(5, 5) + card(0, 0) + text(x, 70, `${n} answers`) };
}
function codesGlyph(x, names, n, noun) {
  const shown = names.slice(0, 3);
  const w = Math.max(70, ...shown.map((c) => short(c).length * 6.6 + 16));
  const chips = shown.map((c, i) => `<rect x="${x}" y="${4 + i * 20}" width="${w}" height="17" rx="5" class="hdBox"/>${text(x + 7, 16 + i * 20, short(c), 'start', 'hdText')}`).join('');
  return { w, body: chips + text(x, 76, `${n} ${noun}`) };
}
function categoriesGlyph(x, cats, g) {
  const shown = cats.slice(0, 2);
  const w = Math.max(80, ...shown.map((c) => short(c.name).length * 6.8 + 20));
  const body = shown.map((c, i) => `<rect x="${x}" y="${2 + i * 30}" width="${w}" height="26" rx="12" class="hdCat hdCat${(i % 6) + 1}"/>${text(x + 10, 19 + i * 30, short(c.name), 'start', 'hdText')}`).join('');
  return { w, body: body + text(x, 76, `${cats.length} ${cats.length === 1 ? g.one : g.many}`) };
}
function agreementGlyph(x) {
  const s = (v) => x + v * 110;
  return { w: 120, body: `<rect x="${s(0.667)}" y="26" width="${s(0.8) - s(0.667)}" height="10" class="hdTentative"/><rect x="${s(0.8)}" y="26" width="${s(1) - s(0.8)}" height="10" class="hdReliable"/><path d="M${x} 36H${s(1)}" class="hdAxis"/>${text(x, 18, 'agreement (α)', 'start', 'hdText')}${text(s(0.8), 52, '0.8', 'middle')}` };
}

export function inOutSvg(ws, tool) {
  const kinds = IN_OUT[tool];
  if (!kinds || !ws?.project) return '';
  const { project } = ws;
  const names = project.codes.names();
  const byUse = [...names].sort((a, b) => project.codes.answersWith(b).length - project.codes.answersWith(a).length);
  const cats = project.categories?.ordered?.() ?? [];
  const g = groupWords(project.method);
  const glyph = (kind, x) => {
    if (kind === 'answers') return answersGlyph(x, ws.answers?.length ?? 0);
    if (kind === 'codes') return codesGlyph(x, byUse, names.length, project.codeNoun[1]);
    if (kind === 'categories') return categoriesGlyph(x, cats.length ? cats : [{ name: `your ${g.one}` }], g);
    return agreementGlyph(x);
  };
  const left = glyph(kinds[0], 0);
  if (kinds[0] === 'codes' && !names.length) return '';
  const right = glyph(kinds[1], left.w + 50);
  const W = left.w + 50 + right.w;
  const label = project.words(`This step turns ${kinds[0]} into ${kinds[1]}.`);
  return svg(W, 80, label, `${left.body}${arrow(left.w + 8, 30, left.w + 42)}${right.body}`, 'hdInOut');
}
