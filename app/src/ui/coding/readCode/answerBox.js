// The box a long answer scrolls in, above the code field. Where the answer
// does not fit, its last line fades and a line says how much is left, so a
// cut answer never reads as a whole one (plan 5, week 3; visibility of
// system status, Nielsen 1994).
import { $ } from '../../dom.js';
import { plural } from '../../plural.js';

const PAGE = 0.8; // of the box: a page overlaps the last one
const SLACK = 4; // px

export const moreLinesHtml = '<p class="moreLines small" hidden></p>';

function linesBelow(box) {
  const text = $('.quote', box);
  if (!text) return 0;
  const hidden = text.getBoundingClientRect().bottom - box.getBoundingClientRect().bottom;
  return hidden > SLACK ? Math.ceil(hidden / parseFloat(getComputedStyle(text).lineHeight)) : 0;
}

export function wireAnswerBox(body) {
  const box = $('.answerRead', body);
  if (!box) return;
  const more = $('.moreLines', body);
  const pageKeys = $('[data-page-keys]', body);
  const mark = () => {
    if (pageKeys) pageKeys.hidden = box.scrollHeight <= box.clientHeight + 1;
    const lines = linesBelow(box);
    box.classList.toggle('cutBelow', lines > 0);
    more.hidden = !lines;
    more.textContent = lines ? `${plural(lines, 'more line')} ↓` : '';
  };
  mark();
  box.addEventListener('scroll', mark, { passive: true });
  new ResizeObserver(mark).observe(box);
}

// Page Down and Page Up read on from the code field, so the hands stay on
// the keys and the field keeps the focus (Lane A, A2 follow-up, 12 Dec).
// Returns whether the key was used.
export function scrollAnswerBox(event, body) {
  const box = $('.answerRead', body);
  if (!box || (event.key !== 'PageDown' && event.key !== 'PageUp')) return false;
  event.preventDefault();
  box.scrollBy({ top: (event.key === 'PageDown' ? PAGE : -PAGE) * box.clientHeight });
  return true;
}
