// What a person writes about a theme, one text for each step (plan 10, fourth
// round, 26 Dec 2026). In reflexive thematic analysis the central idea was
// one text with three names: asked for in Reviewing themes, again in Defining
// and naming, and called "what sets it apart" in Writing up. It also counted
// as the definition. Braun and Clarke (2006) ask for the definition in their
// phase 5: the scope and content of a theme in a couple of sentences.
//   difference: the central idea, or what the method asks for instead
//   definition: the theme's definition, where the method has that step
import { propertiesLabel } from './methods.js';

// Themes held together by one central idea (Braun and Clarke 2019, 2021).
export const hasCentralIdea = (method) => (method?.id === 'ta' && method.kind === 'reflexive') || method?.id === 'hyb';

export const writesDefinitions = (method) => method?.id === 'ta' && method.kind === 'reflexive';

export const ideaOf = (category) => category.difference?.trim() ?? '';
export const definitionOf = (category) => category.definition?.trim() ?? '';

// The text that says what a category is, once: its definition where there is one.
export function aboutCategory(method, category) {
  return (writesDefinitions(method) && definitionOf(category)) || ideaOf(category);
}

// Whether the text the method asks for is written.
export const isDescribed = (method, category) => Boolean(writesDefinitions(method) ? definitionOf(category) : ideaOf(category));

export const ideaLabel = (method) => {
  if (propertiesLabel(method)) return 'Definition';
  if (hasCentralIdea(method)) return 'Central idea';
  if (method?.kind === 'tjora') return 'Concept';
  if (method?.id === 'phen') return 'Referential aspect';
  return 'What makes it different';
};

// The name of that text, the same where it is written, read and saved.
export function aboutLabel(method, category) {
  return writesDefinitions(method) && definitionOf(category) ? 'Definition' : ideaLabel(method);
}

// Projects saved before the two were kept apart: the one text was both.
export function splitOldTexts(method, book) {
  if (book.definitionsApart) return;
  if (writesDefinitions(method)) for (const c of book.categories) if (ideaOf(c)) c.definition ??= c.difference;
  book.definitionsApart = true;
}
