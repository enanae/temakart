// What a step without a count holds, on the Overview: "8 relations" instead of
// "Started", which sounded as if something was left and did not say what
// (backlog 38.1; 10 of 15 simulated users, 30 Dec 2026). A step that holds
// nothing countable says the day it was last worked on. "Started" is left for
// projects saved before that day was kept.
import { THEME_REVIEW_NAMES } from '../core/themeReviews.js';
import { plural } from './plural.js';

const count = (n, ...nouns) => (n ? plural(n, ...nouns) : '');

const MOST = 44;
const oneLine = (name) => (name.length > MOST ? `${name.slice(0, MOST - 1).trimEnd()}…` : name);

// '' where none is chosen, or the chosen one has been removed since.
function coreName({ relations: { core }, categories }) {
  if (!core) return '';
  return core.kind === 'category' ? categories.byId(core.ref)?.name ?? '' : core.ref;
}

const HOLDS = {
  relate: ({ relations }) => count(relations.relations.length, 'relation'),
  selectiveCoding: (project) => (coreName(project) ? `core category: ${oneLine(coreName(project))}` : ''),
  reviewThemes: ({ categories, themeReviews }) => {
    const reviewed = categories.top.filter(({ id }) => THEME_REVIEW_NAMES[themeReviews[id]?.choice]).length;
    return reviewed ? `${plural(reviewed, 'theme')} reviewed` : '';
  },
  report: ({ quotes }) => count(quotes.size, 'quote'),
  memos: ({ memos }) => count(memos.memos.length, 'memo'),
  explanations: ({ explanations }) => count(explanations.size, 'explanation'),
  focusedCoding: ({ focused }) => count(focused.chosen.length, 'focused code'),
};

const dayOf = (at) => new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

const STARTED = 'Started';
export function heldWords(project, { tool, label }) {
  const day = project.workedOn[label];
  return HOLDS[tool]?.(project) || (day ? `Worked on ${dayOf(day)}` : STARTED);
}
