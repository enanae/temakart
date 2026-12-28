// Epic D with G: the whole map as a picture for the report: one map of all
// answers, coloured by category. One small map per group (view B) was
// dropped after user test round 5 (G5): 1 of 19 users chose it, and
// "Categories by group" and keyness show group differences better.
// The picture is drawn in this browser; its legend and caption say in
// words what the dots can and cannot show.
import { cssVar } from '../ui/dom.js';
import { placeDots, drawDots } from './mapCanvas.js';
import { answerMapRequest } from './wholeMap.js';
import { settingsLine } from '../core/wholeLayout.js';
import { groupWords } from '../core/methods.js';


const SIZE = 1400;
const PAD = 40;
const LINE = 30;
const FONT = '22px Figtree, system-ui, sans-serif';
const BOLD = '600 24px Figtree, system-ui, sans-serif';

// The layout of the answers map, once made this visit; starts it if not.
// onReady: called when a layout that was not ready yet is done.
export function mapLayoutFor(ws, answers, vectors, onReady) {
  const request = answerMapRequest(ws.corpus, answers, vectors);
  const key = `${answers.length}|${ws.corpus.modelId}`;
  if (ws.reportLayout?.key === key) return ws.reportLayout.layout;
  if (ws.reportLayoutWaiting !== key) {
    ws.reportLayoutWaiting = key;
    ws.corpus.maps.layoutFor(request).then((layout) => {
      ws.reportLayout = { key, layout };
      ws.reportLayoutWaiting = null;
      onReady();
    }).catch(() => { ws.reportLayoutWaiting = null; });
  }
  return null;
}

// Wraps text to lines that fit width on the canvas.
function wrap(g, text, width) {
  const lines = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (g.measureText(next).width > width && line) { lines.push(line); line = word; } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

function writeLines(g, lines, x, y, font = FONT) {
  g.font = font;
  g.fillStyle = cssVar('--ink');
  lines.forEach((text, k) => g.fillText(text, x, y + k * LINE));
  return y + lines.length * LINE;
}

const captionOf = ({ modelId, kept, count }) => `Each dot is one answer, laid out with ${settingsLine(count)}, from the embeddings of ${modelId}. Dots close together have similar embeddings.${kept === null ? '' : ` The map keeps ${Math.round(kept * 100)}% of each answer's 5 most similar answers from other students among its 5 nearest dots.`} Gaps, and how big a clump looks, mean little.`;

// The whole map, coloured by the first category of each answer's codes.
// legend: [{ name, colour }] with the names as shown (placeholders in).
function drawWhole(g, { positions, categoryOf, legend, none }) {
  const dots = placeDots(positions, SIZE, SIZE, PAD);
  const fills = legend.map((l) => cssVar(l.colour));
  drawDots(g, dots, (i) => (categoryOf[i] === null ? { kind: 'read' } : { kind: 'marked', fill: fills[categoryOf[i]] }), { radius: 3.4 });
  let y = SIZE + LINE;
  g.font = FONT;
  legend.forEach((l, k) => {
    g.fillStyle = fills[k];
    g.beginPath(); g.arc(PAD + 10, y - 8, 9, 0, Math.PI * 2); g.fill();
    g.strokeStyle = cssVar('--ink'); g.lineWidth = 1; g.stroke();
    writeLines(g, [l.name], PAD + 30, y);
    y += LINE;
  });
  g.fillStyle = cssVar('--ink');
  g.beginPath(); g.arc(PAD + 10, y - 8, 4, 0, Math.PI * 2); g.fill();
  writeLines(g, [`In no ${none} (an answer in more than one shows its first)`], PAD + 30, y);
  return y + LINE;
}

// One small map per group: the group's answers dark, the rest faint.
const pngBytes = (canvas) => Uint8Array.from(atob(canvas.toDataURL('image/png').split(',')[1]), (c) => c.charCodeAt(0));

// Draws the map and returns the PNG and the texts it holds.
// context: from the Report step; layout: { positions, kept }.
export function mapPicture(ws, context, layout) {
  const { project } = ws;
  const own = (text) => project.deid.shown(text, null);
  const texts = [];
  const canvas = document.createElement('canvas');
  const g = canvas.getContext('2d');
  const draw = (height, paint) => {
    canvas.width = SIZE;
    canvas.height = height;
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, canvas.width, canvas.height);
    const y = paint();
    g.font = FONT;
    writeLines(g, wrap(g, captionOf({ modelId: context.draftFacts.modelId, kept: layout.kept, count: layout.positions.length / 2 }), SIZE - PAD * 2), PAD, y + LINE);
  };
  const categories = project.categories.categories;
  const legend = categories.map((c) => ({ name: own(c.name), colour: c.colour }));
  legend.forEach((l) => texts.push({ text: l.name, where: 'category name' }));
  const categoryOf = context.answers.map((a) => {
    const first = project.codes.codesOf(a.id).map((code) => project.categories.categoryOf(code)).find(Boolean);
    return first ? categories.indexOf(first) : null;
  });
  draw(SIZE + LINE * (legend.length + 6), () => drawWhole(g, { positions: layout.positions, categoryOf, legend, none: groupWords(project.method).one }));
  return { bytes: pngBytes(canvas), texts };
}
