// Plan 5, week 4 (method teacher): reviewing themes has a second level, the
// themes against the whole dataset, and the step had no place for what
// comes of it. Braun and Clarke (2006): some themes "are not really themes",
// others "collapse into each other", others are "broken down into separate
// themes". What the person decides about each theme, and why, is kept here;
// the change itself is made in the step where themes are made. Choosing
// nothing is allowed, and nothing is counted (reflexive thematic analysis).
export const THEME_REVIEW = Object.freeze({ KEEP: 'keep', SPLIT: 'split', COMBINE: 'combine', DISCARD: 'discard' });

export const THEME_REVIEW_NAMES = Object.freeze({ keep: 'Keep as it is', split: 'Split', combine: 'Combine', discard: 'Discard' });
const DONE_WORDS = { keep: 'kept as they were', split: 'to be split', combine: 'to be combined', discard: 'to be discarded' };

export const decidesOnThemes = (method) => method?.id === 'ta' && method.kind === 'reflexive';

// json: { themeId: { choice, why, at } }.
export function themeReviewsFrom(json) {
  const known = Object.entries(json ?? {}).filter(([, r]) => r && (THEME_REVIEW_NAMES[r.choice] || r.why));
  return Object.fromEntries(known.map(([id, r]) => [id, { choice: THEME_REVIEW_NAMES[r.choice] ? r.choice : null, why: String(r.why ?? ''), at: r.at ?? null }]));
}

export const reviewOf = (project, theme) => project.themeReviews[theme.id] ?? { choice: null, why: '', at: null };

// For the methods section draft: "Against the whole dataset, I kept …", or ''.
export function themeReviewSentence(project) {
  if (!decidesOnThemes(project.method)) return '';
  const { top } = project.categories;
  const parts = Object.entries(DONE_WORDS).map(([choice, words]) => {
    const themes = top.filter((theme) => reviewOf(project, theme).choice === choice);
    const named = themes.map((theme) => { const { why } = reviewOf(project, theme); return `“${theme.name}”${why ? ` (${why})` : ''}`; });
    return named.length ? `${words}: ${named.join(', ')}` : '';
  }).filter(Boolean);
  if (!parts.length) return '';
  const held = top.filter((theme) => reviewOf(project, theme).choice).length;
  const which = held === top.length ? 'each theme' : `${held} of ${top.length} themes`;
  return `I then held ${which} against the whole dataset (Braun and Clarke 2006). Themes ${parts.join('; ')}.`;
}
