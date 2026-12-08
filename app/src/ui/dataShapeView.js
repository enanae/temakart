// The shape of the data: how many answers, from how many students, to
// which questions, and how long they are. Counts only, never text.
// Design round 42 (8 Dec 2026): shown open on the check of the file, where
// the person meets their data, instead of folded above the method choice
// (the 6 December shape decision put the data before the method; the fold
// hid it). The method page shows it only for files that skipped that check.
import { esc } from './dom.js';
import { plural } from './plural.js';
import { BANDS, SHORT_WORDS } from '../core/dataShape.js';

const barsHtml = (rows, label) => {
  const most = Math.max(1, ...rows.map(([, n]) => n));
  return `<ul class="shapeBands" aria-label="${esc(label)}">${rows.map(([name, n, note = '']) => `<li><span class="small">${esc(name)}</span><span class="shapeBar" style="width:${Math.round((n / most) * 100)}%"></span><span class="small shapeN">${n}${note}</span></li>`).join('')}</ul>`;
};

// shape: dataShape(answers); nameOf(question): the question as shown.
export function shapeSentence(shape) {
  const extra = [shape.short && `${shape.short} of ${SHORT_WORDS} words or fewer`, shape.lists && `${plural(shape.lists, 'list')}`].filter(Boolean).join(', ');
  return `${plural(shape.answers, 'answer')} from ${plural(shape.students, 'student')}${shape.questions.length > 1 ? ` to ${plural(shape.questions.length, 'question')}` : ''}. Half the answers have ${plural(shape.medianWords, 'word')} or fewer${extra ? ` (${extra})` : ''}.`;
}

export function shapeHtml(shape, nameOf = (q) => q) {
  if (!shape?.answers) return '';
  const byLength = barsHtml(BANDS.map(([label], k) => [label, shape.bands[k]]), 'Answers by length in words');
  const per = shape.questions.length > 1 && shape.questions.length <= 8
    ? `<div><h3 class="small">By question</h3>${barsHtml(shape.questions.map((q) => [nameOf(q.question), q.answers]), 'Answers by question')}</div>`
    : '';
  return `<section class="dataShape" aria-labelledby="shapeTitle">
    <p><b id="shapeTitle">Your data:</b> ${shapeSentence(shape)}</p>
    <div class="shapeCols"><div><h3 class="small">By length in words</h3>${byLength}</div>${per}</div>
  </section>`;
}
