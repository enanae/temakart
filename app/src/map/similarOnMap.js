// What a picked dot shows on the reading map: how similar the other answers
// are to it. Closeness on a flat map is only a hint (two dots side by side
// are similar 3 times in 10 on short survey answers), so a dot's colour says
// it instead: the darker, the more similar. Colouring by true similarity:
// Aupetit 2007; one hue from light to dark for an ordered scale: Brewer 1994;
// size says the same for those who do not see the colours (WCAG 1.4.1).
//
// Three steps and not one limit: in blind sessions on 28 Dec 2026 people took
// every dot under a single limit to be different, and missed answers that
// said the same.
import { esc, cssVar } from '../ui/dom.js';
import { moreFoundHtml, FOUND_PAGE } from '../ui/coding/answerSearch.js';
import { DEGREES, degreeOf } from '../core/closeness.js';
import { codesHtml } from './setPanel.js';
import { codesUnderHtml } from './codeOnMap.js';

const STEPS = [
  { degree: DEGREES.VERY, word: 'Very similar', fill: '--dblue', edge: '--ink', size: 2 },
  { degree: DEGREES.SIMILAR, word: 'Similar', fill: '--lblue', edge: '--ink', size: 1.7 },
  { degree: DEGREES.LOOSE, word: 'Loosely similar', fill: '--mapLoose', edge: '--pencil', size: 1.4 },
];
const stepOf = (degree) => STEPS.find((step) => step.degree === degree);

const DOT_RADIUS = 3;
export const stepDotHtml = ({ fill, edge, size }) =>
  `<svg width="14" height="14" aria-hidden="true"><circle cx="7" cy="7" r="${DOT_RADIUS * size}" fill="var(${fill})" stroke="var(${edge})"/></svg>`;

// The answers similar to one picked answer, best first, and how each of all
// the others is drawn. ranked: [[index, similarity]].
//
// A long answer is compared as a whole, so one that repeats the picked
// sentence among several others comes out as loosely similar only. Where a
// sentence matches (sentenceMatches(index)), it counts as similar: 63 % of
// those share an idea on the survey and 74 % on the interviews, against 58 %
// and 68 % of the similar answers with no such sentence (28 Dec 2026).
export class SimilarTo {
  constructor(picked, ranked, scale, sentenceMatches = () => false) {
    this.picked = picked;
    const degree = (index, similarity) => {
      const whole = degreeOf(similarity, scale);
      return whole === DEGREES.LOOSE && sentenceMatches(index) ? DEGREES.SIMILAR : whole;
    };
    this.list = ranked.map(([index, similarity]) => ({ index, step: stepOf(degree(index, similarity)) }))
      .filter(({ step }) => step)
      .sort((a, b) => STEPS.indexOf(a.step) - STEPS.indexOf(b.step)); // stays in order of similarity within a step
    this.byIndex = new Map(this.list.map(({ index, step }) => [index, step]));
  }

  // The steps that some answer reaches, most similar first.
  get steps() { return STEPS.filter((step) => this.list.some((item) => item.step === step)); }

  wordFor(index) { return this.byIndex.get(index)?.word ?? null; }

  // For drawDots, or null for an answer that is not similar. The most
  // similar ones lie on top.
  look(index) {
    const step = this.byIndex.get(index);
    return step ? { kind: 'marked', fill: cssVar(step.fill), edge: cssVar(step.edge), size: step.size, layer: STEPS.length - STEPS.indexOf(step) } : null;
  }
}

// First read as "can have the same code" by all 12 users who judged this
// version, and seen too late under the map, so it stands over the list.
const JUDGE_LINE = 'Similar in topic or wording is not always the same idea: that is for you to judge.';

function rowHtml(ws, source, picked, { index }, k) {
  const toPress = source.codeable(picked) && source.codeable(index);
  const codes = source.sets ? (toPress ? codesUnderHtml(ws, index, k, picked) : codesHtml(ws, index, null)) : '';
  return `<li data-dot="${index}"><button type="button" class="mapNear whole" data-pick="${index}" data-focus="near-${k}"><span><span class="t">${source.textHtml(index, picked)}</span>
      <span class="small">${esc(source.meta(index))}</span></span></button>${codes}</li>`;
}

// The list beside the map, under a heading for each step with its colour.
// shown: how many answers are listed; "Show … more" adds to them. A step
// with none listed yet keeps its heading, so that it is known to be there.
export function similarListHtml(ws, source, similar, shown = FOUND_PAGE) {
  const { list, picked } = similar;
  if (!list.length) return '<h3>No answer is similar to this one</h3>';
  let html = `<p class="small">${JUDGE_LINE}</p>`;
  for (const step of similar.steps) {
    const all = list.filter((item) => item.step === step);
    const from = list.indexOf(all[0]);
    const rows = all.slice(0, Math.max(0, shown - from)).map((item, k) => rowHtml(ws, source, picked, item, from + k));
    const count = rows.length && rows.length < all.length ? `${rows.length} of ${all.length}` : all.length;
    // Under the last answer listed: under the next heading it was read as
    // more of that one (blind sessions, 28 Dec 2026).
    const more = rows.length && from + all.length >= shown ? moreFoundHtml({ found: list, shown }) : '';
    html += `<h3 class="mapStep">${stepDotHtml(step)} ${step.word} <span class="n">${count}</span></h3>${rows.length ? `<ol class="mapNearList">${rows.join('')}</ol>` : ''}${more}`;
  }
  return html;
}

// Beside the dot the pointer is on: its words and codes, and how similar it
// is to the picked answer, which stays in the panel. So the two are read
// together, without losing the first (external cognition: Scaife and Rogers
// 1996). A dot that is not similar gets no word for it.
export function tipHtml(ws, source, index, similar) {
  const word = similar?.wordFor(index);
  return `${word ? `<b>${word}</b>` : ''}<span class="t">${source.shortHtml(index, similar?.picked)}</span>${source.sets ? codesHtml(ws, index, null) : ''}`;
}

const TIP_GAP = 14;

// Where the tip lies: beside its dot, on the side away from the picked one,
// so that the dots between and around them stay in view.
export function tipPlace(dot, away, tip, box) {
  const right = away ? dot.x >= away.x : dot.x < box.width / 2;
  const under = away ? dot.y >= away.y : dot.y < box.height / 2;
  const within = (value, size, room) => Math.max(4, Math.min(room - size - 4, value));
  return {
    left: within(right ? dot.x + TIP_GAP : dot.x - TIP_GAP - tip.width, tip.width, box.width),
    top: within(under ? dot.y + TIP_GAP : dot.y - TIP_GAP - tip.height, tip.height, box.height),
  };
}
