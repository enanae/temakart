// Reviewing themes in reflexive thematic analysis opens on the theme as a
// whole (plan 6, week 4; teacher of Braun and Clarke; option A of the design
// walk, with the answers beneath): the idea that holds it together, and a
// memo on Braun and Clarke's own questions (2012, p. 65): what are its
// boundaries, "what does it include and exclude", and are there "enough
// (meaningful) data to support this theme (is the theme thin or thick)".
// They are answered in words: nothing is ticked or counted.
import { $, esc } from '../dom.js';
import { hlName, hlStyle } from '../highlight.js';
import { memoInViewHtml, memoKey } from '../memoBlock.js';

export function wholeThemeHtml(ws, theme) {
  const about = { kind: 'category', ref: theme.id };
  const codes = ws.project.categories.allCodes(theme);
  return `<section class="themeWhole" style="${hlStyle(theme.colour)}" aria-labelledby="themeWholeName">
    <h3 id="themeWholeName">${hlName(theme)}</h3>
    <div class="themeWholeCols">
      <div><label for="themeConcept"><b>What is the one central idea of this theme?</b></label>
        <textarea class="field" id="themeConcept" data-focus="themeConcept" rows="4" placeholder="Its central organising concept: an idea the answers share, not only a topic">${esc(theme.difference ?? '')}</textarea>
        <p class="small themeCodes">Codes: <span data-own>${codes.map(esc).join(', ')}</span></p></div>
      ${memoInViewHtml(about, ws.memosAbout(about), ws.memoDrafts[memoKey(about)] ?? '', {
    heading: 'What does it include and leave out? Is there enough meaningful data behind it?',
    prompt: 'A memo: where it ends and the other themes begin, and whether it is thin or thick',
  })}
    </div></section>`;
}

export function wireWholeTheme(body, ws, theme) {
  const field = $('#themeConcept', body);
  if (!field) return;
  field.oninput = () => ws.writeDifference(theme, field.value);
  field.onchange = () => ws.noteDifference(theme);
}
