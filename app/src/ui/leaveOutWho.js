// Plan 6, week 1: the choice in the check before saving a file for readers
// to leave out who said what. One tick, never ticked from the start, since
// it depends on who will read this file (design walk 23 Dec: 7 of 19 users
// and 7 of 10 experts and interviewees). Under it stands a quote from the
// file as it will be saved, and it changes with the tick (explorable
// explanation, Victor 2011).
import { esc } from './dom.js';
import { whoWords, withoutWho } from '../core/forReaders.js';

const SHOWN_CHARS = 150;
const short = (text) => (text.length > SHOWN_CHARS ? `${text.slice(0, SHOWN_CHARS).replace(/\s+\S*$/, '')} …` : text);

// What each kind of file for readers leaves out, and what that means for
// the person and the reader.
const QUOTES = { what: whoWords, means: 'With this ticked, quotes from the same student are not linked in the file. Their words can still show who is speaking. Read them before you share the file, and replace or remove what only one student could have said. When in doubt, leave the quote out or ask your supervisor. Your project keeps who said what.' };
export const LEAVES_OUT = Object.freeze({
  quotes: QUOTES,
  lines: { ...QUOTES, means: `${QUOTES.means} Counts for each group are left out too.` },
  matrix: { what: whoWords, means: 'With this ticked, each student has a letter instead, the same on every sheet. The file is still not anonymous. Your project keeps who is who.' },
  codebook: { what: () => 'the ids of the example answers', means: 'The examples stay in the file. Your project keeps which answer each one is.' },
  trail: { what: () => 'student numbers and ids', means: 'Your project keeps the full audit trail.' },
});

// A piece of the file that says who it is about: { text, who, without },
// where without is what stands in place of who. The first text that names a
// student when no quote does. null: the file names nobody, so there is
// nothing to choose.
export function namedIn(made, answers) {
  if (made.sample) return made.sample;
  const plain = withoutWho(answers);
  const named = made.texts.find(({ text }) => plain(text) !== text);
  return named ? { text: named.text, who: '', without: '' } : null;
}

// sample: null where the check shows every quote of the file beside the tick.
export function leaveOutWhoHtml({ leaves, sample, groupNames, on, answers }) {
  const { what, means } = LEAVES_OUT[leaves];
  return `<div class="leaveOutWho"><label class="toggle"><input type="checkbox" switch id="leaveOutWho" data-focus="leaveOutWho"${on ? ' checked' : ''} aria-describedby="leaveOutMeans"> Leave out ${esc(what(groupNames))}</label>
    <p class="small" id="leaveOutMeans">${means}</p>${sample ? sampleHtml(sample, on, answers) : ''}</div>`;
}

function sampleHtml(sample, on, answers) {
  const who = on ? sample.without : sample.who;
  return `
    <figure class="fileSample" aria-label="From the file"><figcaption class="small">From the file:</figcaption><blockquote data-own>${esc(short(on ? withoutWho(answers)(sample.text) : sample.text))}</blockquote>
      ${sample.who ? `<p class="small cite" data-own>${esc(who) || '<span class="noWho">Nothing stands here in the file.</span>'}</p>` : ''}</figure>`;
}
