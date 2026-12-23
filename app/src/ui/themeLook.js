// How a theme looks wherever it is shown: its highlighter, its ink, and
// stripes for themes eleven to twenty.
export function themeStyle(theme) {
  const stripes = theme.striped
    ? ';background-image:repeating-linear-gradient(135deg,transparent 0 6px,rgba(255,255,255,.6) 6px 9px)'
    : '';
  return `background-color:var(${theme.colour});color:var(${theme.colour}-ink)${stripes}`;
}
