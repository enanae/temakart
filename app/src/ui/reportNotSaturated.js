// The report's part on the categories judged not saturated yet (grounded theory,
// plan 10 session 3B): what is missing in each and what the person did about it.
// It stood only in the audit trail and in a memo, so a limitation the person had
// decided on was nowhere in what they wrote from.
import { esc } from './dom.js';
import { plural } from './plural.js';
import { lacksOf, MOVES, MOVE_NAMES } from '../core/notSaturated.js';

export function notSaturatedHtml({ project }) {
  const lacks = lacksOf(project);
  if (!lacks.length) return '';
  const own = (text) => `<span data-own>${esc(project.deid.shown(text, null))}</span>`;
  const searched = ({ added }) => `<p class="small">Searched the answers: ${added.length ? `${plural(added.length, 'answer')} added` : 'none added'}.</p>`;
  const decided = (lack) => Object.values(MOVES).filter((move) => lack[move]).map((move) => `<p><b>${MOVE_NAMES[move]}:</b> ${own(lack[move])}</p>`).join('');
  const items = lacks.map((lack) => `<h5>${own(lack.category.name)}</h5><p><b>Still missing:</b> ${own(lack.missing)}</p>${lack.searched ? searched(lack) : ''}${decided(lack)}`).join('');
  return `<section class="reportCat" aria-labelledby="extraNotSaturated"><h4 id="extraNotSaturated">Not saturated yet</h4>${items}</section>`;
}
