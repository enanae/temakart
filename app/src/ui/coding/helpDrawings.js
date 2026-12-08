// Design round 51, second pass ("Show, don't tell", Ane 8 Dec): help drawn
// where the work is, instead of sentences in the Help panel. Each drawing
// shows the real numbers of this project and carries its meaning in an
// aria-label for screen readers. Bertin and Cleveland: position on a
// common scale; Norman: knowledge in the world; Victor: explorable
// explanations (the drawing is what the computer measured).
import { esc } from '../dom.js';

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
  return svg(W, H, `Answers coded “${code}”, placed by how close in meaning each is to the rest of the code. The shaded end is where the computer flags answers. This answer is ringed.`, body, 'hdWhy');
}

// The reliability sample on a strip of all the answers, with the usual
// rules as ticks: 10 % and 25 % (O'Connor and Joffe 2020) and the least
// sample for this file (Lacy and Riffe 1996).
// Design round 54: from, the answers earlier rounds tested, drawn hatched
// before this round's sample, which starts after them.
export function sampleStripSvg(size, total, least, from = 0) {
  if (!total) return '';
  const W = 520, H = 50, L = 2, R = W - 2;
  const x = (n) => L + Math.min(1, n / total) * (R - L);
  const tick = (n, label, y = 12) => `<path d="M${x(n).toFixed(1)} 15V35" class="hdTick"/>${text(x(n) + 3, y, label)}`;
  const body = `<rect x="${L}" y="20" width="${R - L}" height="10" rx="5" class="hdTrack"/>${from ? `<rect x="${L}" y="20" width="${(x(from) - L).toFixed(1)}" height="10" rx="5" class="hdUsed"/>${text(L, 12, 'tested in earlier rounds')}` : ''}<rect x="${x(from).toFixed(1)}" y="20" width="${(x(from + size) - x(from)).toFixed(1)}" height="10" rx="5" class="hdFill"/>
    ${from ? '' : `${tick(total * 0.1, '10 %')}${tick(total * 0.25, '25 %')}`}${least ? `<path d="M${x(least).toFixed(1)} 15V35" class="hdTick"/>${text(x(least), 47, `at least ${least}`, x(least) < 60 ? 'start' : 'middle')}` : ''}
    ${text(R, 47, `${total} answers`, 'end')}`;
  return svg(W, H, from ? `Sample of ${size} of ${total} answers, after the ${from} tested in earlier rounds.` : `Sample of ${size} of ${total} answers. Ticks: 10 %, 25 %${least ? ` and at least ${least}` : ''}.`, body, 'hdSample');
}

// Where the coding file goes: from this computer to your partner, by you,
// never through a server; no answer text in it.
export function dataFlowSvg() {
  const box = (x, a, b) => `<rect x="${x}" y="4" width="96" height="46" rx="8" class="hdBox"/>${text(x + 48, 24, a, 'middle', 'hdText')}${text(x + 48, 40, b, 'middle', 'hdText')}`;
  const body = `${box(0, 'your', 'computer')}${box(232, 'your partner’s', 'computer')}${arrow(98, 27, 230)}
    <rect x="142" y="16" width="44" height="22" rx="3" class="hdFile"/>${text(164, 31, 'codes', 'middle', 'hdText')}
    ${text(164, 64, 'you send it', 'middle')}
    <g transform="translate(345 12)"><path d="M10 26 Q0 26 2 17 Q4 8 14 11 Q20 2 30 9 Q42 7 40 18 Q44 26 34 26 Z" class="hdCloud"/><path d="M2 32L42 2" class="hdCross"/></g>${text(367, 64, 'no server', 'middle')}`;
  return svg(400, 70, 'Your coding file goes from your computer to your partner’s, sent by you. It holds codes, not answer text, and goes through no server.', body, 'hdFlow');
}

// Krippendorff's alpha on its own scale, with his two lines: 0.667 for
// tentative conclusions, 0.800 for reliable ones (Krippendorff 2004).
// value: the overall alpha, or null. Design round 54 (review Q6): with
// variables, the lowest variable's alpha and its name.
export function alphaScaleSvg(value, variable = null) {
  const W = 520, H = 54, L = 10, R = W - 10;
  const x = (v) => L + Math.max(0, Math.min(1, v)) * (R - L);
  const mark = (v) => `<path d="M${x(v).toFixed(1)} 22V32" class="hdTick"/>${text(x(v), 46, String(v), 'middle')}`;
  const body = `<rect x="${x(0.667)}" y="22" width="${x(0.8) - x(0.667)}" height="10" class="hdTentative"/><rect x="${x(0.8)}" y="22" width="${x(1) - x(0.8)}" height="10" class="hdReliable"/>
    <path d="M${L} 32H${R}" class="hdAxis"/>${[0, 0.5, 0.667, 0.8, 1].map(mark).join('')}
    ${text((x(0.667) + x(0.8)) / 2, 16, 'tentative', 'middle')}${text((x(0.8) + x(1)) / 2, 16, 'reliable', 'middle')}
    ${value === null || value === undefined ? '' : `<circle cx="${x(value).toFixed(1)}" cy="27" r="6" class="hdMe"/>${text(x(value), 12, `${variable ? `lowest, ${short(variable)}: ` : ''}α ${value.toFixed(3)}`, x(value) > R - (variable ? 120 : 40) ? 'end' : variable && x(value) < L + 120 ? 'start' : 'middle', 'hdText')}`}`;
  return svg(W, H, `Krippendorff’s alpha for ${variable ? `the lowest variable, ${variable},` : 'all codes'}${value === null || value === undefined ? '' : ` is ${value.toFixed(3)}`}. Krippendorff (2004): 0.667 or more for tentative conclusions, 0.800 or more for reliable ones.`, body, 'hdAlpha');
}

// The step drawn as what goes in and what comes out, with this project's
// own names and counts (design round 51: Help shows the step before it
// says it). Only for steps whose in and out are things on the screen;
// others keep their sentence. Returns '' when there is nothing to draw.
const IN_OUT = {
  readCode: ['answers', 'codes'], preliminaryCoding: ['answers', 'codes'], focusedCoding: ['codes', 'codes'],
  categories: ['codes', 'categories'], defineCategories: ['codes', 'categories'],
  intercoder: ['codes', 'agreement'],
};
const short = (name) => (name.length > 18 ? `${name.slice(0, 17)}…` : name);

function answersGlyph(x, n) {
  const card = (dx, dy) => `<rect x="${x + dx}" y="${8 + dy}" width="70" height="34" rx="5" class="hdBox"/><path d="M${x + dx + 8} ${20 + dy}h52M${x + dx + 8} ${30 + dy}h36" class="hdAxis"/>`;
  return { w: 84, body: card(10, 10) + card(5, 5) + card(0, 0) + text(x, 70, `${n} answers`) };
}
function codesGlyph(x, names, n) {
  const shown = names.slice(0, 3);
  const w = Math.max(70, ...shown.map((c) => short(c).length * 6.6 + 16));
  const chips = shown.map((c, i) => `<rect x="${x}" y="${4 + i * 20}" width="${w}" height="17" rx="5" class="hdBox"/>${text(x + 7, 16 + i * 20, short(c), 'start', 'hdText')}`).join('');
  return { w, body: chips + text(x, 76, `${n} codes`) };
}
function categoriesGlyph(x, cats) {
  const shown = cats.slice(0, 2);
  const w = Math.max(80, ...shown.map((c) => short(c.name).length * 6.8 + 20));
  const body = shown.map((c, i) => `<rect x="${x}" y="${2 + i * 30}" width="${w}" height="26" rx="12" class="hdCat hdCat${(i % 6) + 1}"/>${text(x + 10, 19 + i * 30, short(c.name), 'start', 'hdText')}`).join('');
  return { w, body: body + text(x, 76, `${cats.length} ${cats.length === 1 ? 'category' : 'categories'}`) };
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
  const glyph = (kind, x) => {
    if (kind === 'answers') return answersGlyph(x, ws.answers?.length ?? 0);
    if (kind === 'codes') return codesGlyph(x, byUse, names.length);
    if (kind === 'categories') return categoriesGlyph(x, cats.length ? cats : [{ name: 'your category' }]);
    return agreementGlyph(x);
  };
  const left = glyph(kinds[0], 0);
  if (kinds[0] === 'codes' && !names.length) return '';
  const right = glyph(kinds[1], left.w + 50);
  const W = left.w + 50 + right.w;
  const label = `This step turns ${kinds[0]} into ${kinds[1]}.`;
  return svg(W, 80, label, `${left.body}${arrow(left.w + 8, 30, left.w + 42)}${right.body}`, 'hdInOut');
}
