// Defining and naming themes: what was written about the theme in the step
// before, to read, and its definition, to write (core/themeTexts.js; option B
// of the walk of 26 Dec 2026). Plain text is kept; a box is for writing now.
import { $, $$, esc } from '../dom.js';
import { memoWhen } from '../memoBlock.js';
import { ideaOf, definitionOf } from '../../core/themeTexts.js';

const readHtml = (label, text) => `<div class="written"><b>${label}</b><p data-own>${esc(text)}</p></div>`;

const startHtml = (theme) => (ideaOf(theme) && !definitionOf(theme)
  ? `<button class="btn small" data-start-definition="${theme.id}" data-focus="start-${theme.id}">Start from the central idea</button>` : '');

export function themeDefinitionHtml(ws, theme) {
  const [memo] = ws.memosAbout({ kind: 'category', ref: theme.id });
  const id = `definition-${theme.id}`;
  return `${ideaOf(theme) ? readHtml('Central idea', ideaOf(theme)) : ''}
    ${memo ? readHtml(`Your memo, ${esc(memoWhen(memo.at))}`, memo.text) : ''}
    <div class="diff"><div class="definitionHead"><label for="${id}"><b>Definition</b></label>${startHtml(theme)}</div>
      <textarea id="${id}" data-definition="${theme.id}" data-focus="${id}" rows="3" placeholder="In a few sentences, for your reader: what the theme is about, what it covers and what it does not">${esc(theme.definition ?? '')}</textarea></div>`;
}

export function wireThemeDefinitions(body, ws, onWritten) {
  const { categories } = ws.project;
  for (const area of $$('[data-definition]', body)) {
    const theme = categories.byId(area.dataset.definition);
    area.oninput = () => { ws.writeDefinition(theme, area.value); onWritten(); };
    area.onchange = () => ws.noteDefinition(theme);
  }
  for (const button of $$('[data-start-definition]', body)) button.onclick = () => {
    const theme = categories.byId(button.dataset.startDefinition);
    const area = $(`#definition-${theme.id}`, body);
    area.value = ideaOf(theme);
    area.dispatchEvent(new Event('input'));
    area.focus();
    area.setSelectionRange(area.value.length, area.value.length);
    button.remove();
  };
}
