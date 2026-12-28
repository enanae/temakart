// "Welcome back": one card per project kept in this browser, at the top of
// the start page, with the step it was left on and a button that opens it
// there (design round 3, 6 December 2026, option B; 17 of 19 simulated
// users chose it). The made-up test files always open, since they come
// from the app's website; a person's own file opens from the copy kept in
// this browser, or else they choose it again and land on the same step.
import { $$, esc } from './dom.js';
import { loadSession } from '../core/session.js';
import { routeOf, startStep, builtCount } from '../core/route.js';
import { lastSession } from '../core/overview.js';
import { sessionCounts } from './lastSessionWords.js';
import { methodLabel } from './methodScreen.js';
import { fileKeyOf } from '../core/analysisKey.js';
import { partsHtml } from './keptData.js';

export const when = (time) => new Date(time).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

// Where the project was left: { method, step } in words, and the step's
// number for the button (null before a method is chosen).
export function placeOf(key) {
  const { project } = loadSession(key);
  if (!project.chosen) return { method: 'No method chosen yet', step: '', number: null };
  const steps = routeOf(project);
  const at = steps[startStep(steps, project.workStep ?? project.step)]; // the last step with work, not one only looked at
  const method = project.method ? methodLabel(project.method.id, project.method.kind) : 'Started before methods were added';
  if (!at?.number) return { method, step: '', number: null };
  const session = lastSession(project.history.entries, project.codingTimes.byAnswer, { noun: project.codeNoun[0] });
  return { method, step: `step ${at.number} of ${builtCount(steps)}, ${at.label}`, number: at.number, left: project.leftAtStop, last: session && { at: session.start, did: sessionCounts(session, project.codeNoun) } };
}

// Re-entry study (6 Dec): the button opens the project overview, which
// says where you were and has Continue, so the card promises no step it does
// not open. Plan 6, week 3: it says in counts what was done last and what is
// left, never a code name or a memo (data protection adviser: the page shows
// before the project is opened).
export const OPEN_LABEL = 'Open the project';

// Why the file is asked for again (Ane, 6 Dec 2026, Safari private window):
// the work is kept, the interview file is not. Said plainly, with what
// happens next and what a different file does.
function noCopyHtml(number) {
  return `<p><b>Your work is kept here, but not the data file itself.</b> This browser keeps a copy of the file only when you tick “Remember this file on this computer”. A private window, or clearing the browser’s website data, also deletes the copy.</p>
    <p>To continue, choose the same file from your computer. It is read on this computer and opens where you left it${number ? `, on step ${number}` : ''}, with your codes and memos. If you choose a different file, it opens as a new project, and this work stays here.</p>`;
}

function confirmHtml(s) {
  return `<p>Remove everything kept for <b>${esc(s.fileName)}</b>: your work, the copy of the file and the remembered similar answers and map? This cannot be undone. Your file on your computer is not changed.</p>
    <div class="nav"><button class="btn away" data-remove="${esc(s.key)}" data-focus="remove">Remove</button><button class="btn" data-keep="${esc(s.key)}" data-focus="keep">Keep it</button></div>`;
}

// Design round "Coming back tidy" (9 Dec; 3 of 3 readers were frightened by
// a red Remove beside Open; walk chose Q): Remove stays on the card, so a
// project can be deleted without opening it (red data rules), but plain and
// at the far right; red only in the confirm, where it does what it says.
// main: this row holds the page's one filled button (the newest work).
function analysisHtml(s, confirming, main, analyses) {
  const place = placeOf(s.key);
  const where = [`<b>${esc(place.method)}</b>`, esc(place.step), esc(place.left ?? '')].filter(Boolean).join(' · ');
  const actions = confirming ? confirmHtml(s) : `<div class="nav">
      <button class="btn${main ? ' go' : ''}" data-carry="${esc(s.key)}" data-number="${place.number ?? ''}">${OPEN_LABEL}</button>
      <button class="btn small plainRemove" data-ask="${esc(s.key)}">Remove from this browser</button></div>
    <div class="small noCopy" data-no-copy="${esc(s.key)}" hidden>${noCopyHtml(place.number)}</div>`;
  return `<div class="analysis${confirming ? ' confirm' : ''}">
    <p>${where}</p>
    <p class="small">${place.last?.did ? `Last time, ${when(place.last.at)}: ${esc(place.last.did)}` : `Last opened ${when(s.savedAt)}`}</p>
    ${actions}${confirming ? '' : partsHtml(s, analyses)}</div>`;
}

// Design round A6 (9 Dec; 13 of 19 chose A′): one card per file, with a
// row per analysis of it, and a way to start another analysis with
// another method at the card's foot, under the rows it adds to. Offered
// once the file has an analysis with a method. analyses: the file's saved
// work, newest first.
function fileCardHtml(analyses, confirming, main) {
  const [newest] = analyses;
  const asking = analyses.some((s) => s.key === confirming);
  const withMethod = analyses.find((s) => loadSession(s.key).project.method);
  const add = withMethod && !asking
    ? `<div class="nav addAnalysis"><button class="btn small make" data-new-analysis="${esc(withMethod.key)}">New analysis with another method</button></div>` : '';
  return `<li class="carryCard${asking ? ' confirm' : ''}">
    <h2>${esc(newest.fileName)}</h2>
    ${analyses.map((s, i) => analysisHtml(s, s.key === confirming, main && i === 0, analyses)).join('')}
    ${add}</li>`;
}

// One saved work's card, as it shows when its file has no other analysis.
export const cardHtml = (s, confirming) => fileCardHtml([s], confirming ? s.key : null, true);

// saved: newest first, so each file's card sits where its newest work is.
export function carryOnHtml(saved, confirming) {
  const files = new Map();
  for (const s of saved) files.set(fileKeyOf(s.key), [...(files.get(fileKeyOf(s.key)) ?? []), s]);
  return `<ul class="carryOn" aria-label="Your projects">${[...files.values()].map((analyses, i) => fileCardHtml(analyses, confirming, i === 0)).join('')}</ul>`;
}

// open(key): opens the project from a kept copy or the app's website;
// resolves false when neither has the file. choose(key): asks for the file.
// hasCopy(key): resolves true when it can open without asking.
//
// Safari opens a file picker only straight from the press (Ane, 6 Dec
// 2026: the button did nothing in a private window). So once we know there
// is no copy, the press asks for the file at once, with nothing awaited
// first; if a press finds no copy after all, the card changes and the
// next press asks.
// newAnalysis(key, needsFile): starts another analysis of key's file;
// needsFile: no copy is kept, so the file must be chosen straight away.
export function wireCarryOn(container, { open, choose, hasCopy, newAnalysis }) {
  for (const button of $$('[data-new-analysis]', container)) {
    const { newAnalysis: key } = button.dataset;
    let needsFile = false;
    hasCopy(key).then((can) => { needsFile = !can; });
    button.onclick = () => newAnalysis(key, needsFile);
  }
  for (const button of $$('[data-carry]', container)) {
    const { carry: key } = button.dataset;
    let needsFile = false;
    const askForFile = () => {
      needsFile = true;
      button.textContent = 'Choose the file to continue';
      container.querySelector(`[data-no-copy="${CSS.escape(key)}"]`).hidden = false;
    };
    button.onclick = async () => {
      if (needsFile) { choose(key); return; }
      if (!(await open(key))) { askForFile(); button.focus(); }
    };
    hasCopy(key).then((can) => { if (!can && button.isConnected) askForFile(); });
  }
}
