// Reviewing themes, Braun and Clarke's phase 4 (design round 5, option A).
// Level 1: one theme at a time, every answer coded with it, each to keep
// ("Fits"), to take the code off, or to move to another code. The header
// gives facts, not verdicts: students, and answers shared with other
// themes. A memo on the theme says whether it holds together. Level 2:
// the answers you read that are in no theme.
import { $, $$, esc } from '../dom.js';
import { plural } from '../plural.js';
import { markedHtml } from './parts.js';
import { readyLineHtml, wireReadyLine } from './readyLine.js';
import { groupWords } from '../../core/methods.js';
import { memoBlockHtml } from '../memoBlock.js';

const SHOWN = 10;
const sameName = (a, b) => a.toLowerCase() === b.toLowerCase();

// The answers coded with a theme (its codes and those of themes under it),
// in reading order, each with the theme's codes it has.
function answersOf(ws, category) {
  const codes = ws.project.categories.allCodes(category);
  return ws.order.map((i) => ws.answers[i].id).flatMap((id) => {
    const own = ws.project.codes.codesOf(id).filter((c) => codes.some((k) => sameName(k, c)));
    return own.length ? [{ id, codes: own }] : [];
  });
}

// Answers this theme shares with each other top-level theme.
function shared(ws, category, ids) {
  const book = ws.project.categories;
  const mine = new Set(ids);
  return book.top.filter((c) => c !== book.topOf(category)).map((other) => ({ other, n: answersOf(ws, other).filter((a) => mine.has(a.id)).length })).filter((s) => s.n);
}

export function renderReviewTab(body, ws) {
  const { project } = ws;
  const book = project.categories;
  const g = groupWords(project.method);
  const themes = book.ordered();
  if (!themes.length) {
    // Design round 24: say what the step needs and offer the step that makes it.
    body.innerHTML = `<h2 class="toolHead">Reviewing ${g.many}</h2>${readyLineHtml(ws, `Reviewing checks each of your ${g.many} against its coded answers. You have no ${g.many} yet.`)}`;
    wireReadyLine(body, ws);
    return;
  }
  const chosen = book.byId(ws.reviewTheme) ?? themes[0];
  ws.reviewTheme = chosen.id;
  const answers = answersOf(ws, chosen);
  const fits = new Set(project.review[chosen.id] ?? []);
  const open = answers.filter((a) => !fits.has(a.id));
  const overlap = shared(ws, chosen, answers.map((a) => a.id));
  const students = ws.categoryStudents(chosen).size;
  const at = themes.indexOf(chosen);
  body.innerHTML = `<div class="focusedStep reviewStep">
    <h2 class="toolHead">Reviewing ${g.many}</h2>
    <p class="small">Braun and Clarke's phase 4: first check that the answers of each ${g.one} fit together, then check the ${g.many} against everything you read.</p>
    <div class="nav reviewPick"><label class="small" for="reviewTheme">${g.One}</label>
      <select class="field" id="reviewTheme" data-focus="reviewTheme">${themes.map((c) => `<option value="${c.id}"${c === chosen ? ' selected' : ''}>${'– '.repeat(book.depthOf(c))}${esc(c.name)} (${(project.review[c.id] ?? []).length} of ${answersOf(ws, c).length} checked)</option>`).join('')}</select>
      <button class="btn small" id="reviewNext" data-focus="reviewNext"${at < themes.length - 1 ? '' : ' disabled'}>Next ${g.one}</button></div>
    <section class="box" aria-labelledby="reviewTitle">
      <h3 id="reviewTitle"><span class="swatch" style="background:var(${chosen.colour})" aria-hidden="true"></span> ${esc(chosen.name)}</h3>
      <p class="small" role="status">${plural(students, 'student')} · ${plural(answers.length, 'answer')}, ${answers.length - open.length} checked${overlap.length ? ` · shares ${overlap.map((s) => `${plural(s.n, 'answer')} with “${esc(s.other.name)}”`).join(', ')}` : ''}</p>
      ${chosen.difference ? `<p class="small">What makes it different: ${esc(chosen.difference)}</p>` : ''}
      ${open.length ? `<ol class="reviewList">${open.slice(0, ws.reviewShown ?? SHOWN).map((a, k) => itemHtml(ws, chosen, a, k)).join('')}</ol>
        ${open.length > (ws.reviewShown ?? SHOWN) ? `<button class="btn small" id="reviewMore" data-focus="reviewMore">Show ${Math.min(SHOWN, open.length - (ws.reviewShown ?? SHOWN))} more</button>` : ''}`
        : `<p>Every answer of this ${g.one} is checked.</p>`}
      ${memoBlockHtml({ kind: 'category', ref: chosen.id }, ws.memosAbout({ kind: 'category', ref: chosen.id }), ws.memoWriting, { heading: `Memo: does this ${g.one} hold together?` })}
    </section>
    <section class="box" aria-labelledby="levelTwoTitle">${levelTwoHtml(ws, g)}</section>
  </div>`;
  wire(body, ws, chosen);
}

function itemHtml(ws, category, { id, codes }, k) {
  const i = ws.indexById.get(id);
  const others = ws.project.codes.names().filter((c) => !codes.some((k2) => sameName(k2, c)));
  // One Take off and Move per code, so an answer with two of the theme's codes can lose either.
  const perCode = codes.map((code, j) => {
    const key = `${k}${j ? `-${j}` : ''}`;
    return `<button class="btn small away" data-takeoff="${esc(id)}" data-code="${esc(code)}" data-focus="takeoff-${key}">Remove “${esc(code)}”</button>
      <label class="small groupLabel"><span>Move “${esc(code)}” to</span><select class="field small" data-move="${esc(id)}" data-code="${esc(code)}" data-focus="move-${key}">
        <option value="">Choose a code…</option>${others.map((c) => `<option>${esc(c)}</option>`).join('')}</select></label>`;
  });
  return `<li class="reviewItem" data-answer="${esc(id)}">
    <p class="small">${esc(ws.studentName(i))} · coded ${codes.map((c) => `“${esc(c)}”${ws.project.codes.onWhole(id, c) ? '' : ' (part of the answer, marked)'}`).join(', ')}</p>
    <p class="quote relateQuote">${markedHtml(ws, ws.answers[i], ws.project.categories.allCodes(category))}</p>
    <div class="nav">
      <button class="btn small" data-fits="${esc(id)}" data-focus="fits-${k}">Fits</button>
      ${perCode.join('\n    </div>\n    <div class="nav">')}
    </div></li>`;
}

function levelTwoHtml(ws, g) {
  const { project } = ws;
  const book = project.categories;
  const outside = ws.order.map((i) => ws.answers[i].id).filter((id) => project.readAnswers.has(id) && !project.codes.codesOf(id).some((c) => book.categoryOf(c)));
  const shown = ws.reviewOutsideOpen ? outside.slice(0, SHOWN) : [];
  return `<h3 id="levelTwoTitle">The ${g.many} against everything you read</h3>
    <p class="small">${plural(outside.length, 'answer')} you read ${outside.length === 1 ? 'is' : 'are'} in no ${g.one}. Do your ${g.many} still tell the story of the data, or is something missing?</p>
    ${outside.length ? `<div class="nav"><button class="btn small show" id="reviewOutside" data-focus="reviewOutside" aria-expanded="${Boolean(ws.reviewOutsideOpen)}">${ws.reviewOutsideOpen ? 'Hide them' : `Show the first ${Math.min(SHOWN, outside.length)}`}</button></div>` : ''}
    ${shown.length ? `<ul class="reviewList">${shown.map((id) => {
      const i = ws.indexById.get(id);
      const codes = project.codes.codesOf(id);
      return `<li class="reviewItem"><p class="small">${esc(ws.studentName(i))} · ${codes.length ? `coded ${codes.map((c) => `“${esc(c)}”`).join(', ')}` : 'no code'}</p><p class="quote relateQuote">${markedHtml(ws, ws.answers[i])}</p>
        <div class="nav"><button class="btn small go" data-open-answer="${i}" data-focus="open-${esc(id)}">Open the answer</button></div></li>`;
    }).join('')}</ul>` : ''}`;
}

function wire(body, ws, category) {
  const { project } = ws;
  const label = (id) => ws.studentName(ws.indexById.get(id));
  $('#reviewTheme', body).onchange = (event) => { ws.reviewTheme = event.target.value; ws.reviewShown = SHOWN; ws.focusNext('reviewTheme'); ws.render(); };
  const themes = project.categories.ordered();
  $('#reviewNext', body).onclick = () => { ws.reviewTheme = themes[themes.indexOf(category) + 1].id; ws.reviewShown = SHOWN; ws.focusNext('reviewNext'); ws.render(); };
  $('#reviewMore', body)?.addEventListener('click', () => { ws.reviewShown = (ws.reviewShown ?? SHOWN) + SHOWN; ws.focusNext('reviewMore'); ws.render(); });
  $('#reviewOutside', body)?.addEventListener('click', () => { ws.reviewOutsideOpen = !ws.reviewOutsideOpen; ws.focusNext('reviewOutside'); ws.render(); });
  // After a decision the answer leaves the list; focus goes to the same
  // place in the list, which is now the next answer.
  const done = (focus, said) => { ws.focusNext(focus); ws.changed(); ws.say(said); };
  for (const button of $$('[data-fits]', body)) button.onclick = () => {
    project.reviewFits(category, button.dataset.fits, label(button.dataset.fits));
    done(button.dataset.focus, 'Kept: it fits.');
  };
  for (const button of $$('[data-takeoff]', body)) button.onclick = () => {
    project.reviewTakeOff(category, button.dataset.takeoff, button.dataset.code, label(button.dataset.takeoff));
    done(button.dataset.focus.replace('takeoff', 'fits'), `Took “${button.dataset.code}” off the answer.`);
  };
  for (const select of $$('[data-move]', body)) select.onchange = () => {
    if (!select.value) return;
    const to = project.reviewMove(category, select.dataset.move, select.dataset.code, select.value, label(select.dataset.move));
    done(select.dataset.focus.replace('move', 'fits'), `Moved the code to “${to}”.`);
  };
  for (const button of $$('[data-open-answer]', body)) button.onclick = () => ws.go(Number(button.dataset.openAnswer));
}
