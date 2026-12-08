// Design guidelines direction III (8 Dec): every count on one ruler.
// A count that people compare is drawn as a bar on a scale shared by the
// list it sits in (Cleveland and McGill 1984: position on a common scale
// is read most accurately). The number stays beside it as text.
export function rulerHtml(value, max, colour) {
  const share = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
  const fill = colour ? `;background:var(${colour})` : '';
  return `<span class="ruler" aria-hidden="true"><span style="width:${(share * 100).toFixed(1)}%${fill}"></span></span>`;
}
