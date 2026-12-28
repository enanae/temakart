// One cluster or topic of a run, as the person reads it (design rounds 30,
// 31 and 42): closed, a line with its name, size and stability; open, its
// facts, typical words, most typical and random answers, the answers that
// moved on a rerun, the field that names it a pattern, and its memo.
// Split from groupsPart.js (code health C, 13 Dec), which runs and keeps
// the runs; this file only draws one group.
import { markedTextHtml } from '../shownText.js';
import { esc } from '../dom.js';
import { keepTyped } from '../typedFields.js';
import { plural } from '../plural.js';
import { rulerHtml } from '../ruler.js';
import { GROUP_KINDS, TYPICAL, RANDOM, typicalOrder, randomPick } from '../../core/groupRuns.js';
import { memoBlockHtml } from '../memoBlock.js';
import { patternOf } from '../../core/patterns.js';

// Design round "Short answers and non-answers" (9 Dec): a cluster can be
// made of answers that say nothing about the question ("Nei, det var vel
// det"). Each answer read here can be set aside as a non-answer in place;
// the next run leaves it out. One Tab stop per list (arrow keys inside).
function answerHtml(ctx, i, note = '') {
  const { what } = ctx;
  const item = what.items[i];
  const mark = ctx.nonAnswers.has(item.answerId)
    ? '<span class="small ctNonAnswer">Non-answer</span>'
    : `<button class="btn small ctNonAnswer" data-ct-non-answer="${esc(item.answerId)}" data-focus="ctNon-${esc(item.answerId)}" aria-label="Non-answer: ${esc(what.meta(i))}">Non-answer</button>`;
  return `<li data-arrow-item><span class="small">${esc(what.meta(i))}${note}</span><span class="t">${markedTextHtml(ctx.project, item.text)}</span>${mark}</li>`;
}

const answerList = (ctx, indexes, label, note = () => '') => `<ol class="famAnswers" data-arrows aria-label="${esc(label)}">${indexes.map((i) => answerHtml(ctx, i, note(i))).join('')}</ol>`;

// Answers of the open cluster set aside since the run: a new run leaves them out.
function sinceRunHtml(ctx, g) {
  const n = g.indexes.filter((i) => ctx.nonAnswers.has(ctx.what.items[i].answerId)).length;
  return n ? `<p class="small ctSinceRun">${plural(n, 'answer')} set aside as ${n === 1 ? 'a non-answer' : 'non-answers'} since this run. <button class="btn small go" data-ct-rerun data-focus="ctRerunLeft">Rerun without ${n === 1 ? 'it' : 'them'}</button></p>` : '';
}

// Second look (9 Dec, cause F): the open cluster's size and stability are
// two rulers under its name, not four facts in its heading. Size is out of
// all the answers in the run; stayed is out of the cluster's own answers.
function factsHtml(ctx, g, unitNoun, stayed, stable) {
  const all = ctx.groups.reduce((sum, x) => sum + x.indexes.length, 0) || g.indexes.length;
  const size = `<span class="ctFact"><span>${plural(g.indexes.length, unitNoun)}</span>${rulerHtml(g.indexes.length, all)}</span>`;
  const again = stayed
    ? `<span class="ctFact"><span>${stayed.stayed} stayed on a rerun</span>${rulerHtml(stayed.stayed, stayed.total || 1, '--soft')}</span>`
    : `<span class="ctFact"><span>${esc(stable)}</span></span>`;
  return `<p class="ctFacts small">${size}${again}</p>`;
}

export function groupHtml(ctx, g, n, open) {
  const { run, what, words, visit, noun, done, project } = ctx;
  const pattern = patternOf(project.computerTools.patterns, run, g.k);
  const unitNoun = run.unit === 'paragraph' ? 'paragraph' : 'answer';
  const name = `${noun.charAt(0).toUpperCase()}${noun.slice(1)} ${n + 1}`;
  // Design round 42: stability in answers when the rerun is kept.
  const stayed = ctx.stayed?.byK[g.k];
  const stable = stayed ? `${stayed.stayed} of ${stayed.total} stayed` : g.stable ? 'stable on a rerun' : 'not stable on a rerun';
  const top = words[g.k] ?? [];
  const head = `<b>${esc(name)}</b>${pattern ? ` <span class="ctPatternName">“${esc(pattern.name)}”</span>` : ''} · ${plural(g.indexes.length, unitNoun)}${top.length ? ` · ${top.slice(0, 3).map(esc).join(', ')}` : ''} · ${stable}`;
  if (!open) {
    return `<button class="famGroupLine" data-ct-group="${n}" data-focus="ctGroup${n}" aria-expanded="false">${done.has(g.k) ? '<span class="famTick" aria-label="read">✓</span> ' : ''}${head}</button>`;
  }
  const ordered = typicalOrder(g.indexes, run.kind === GROUP_KINDS.CLUSTER ? { vectors: what.vectors } : { texts: what.items.map((x) => x.text), words: top });
  const typical = ordered.slice(0, TYPICAL);
  const random = randomPick(ordered, typical, RANDOM, run.settings.seed + g.k);
  const all = visit.all.has(g.k);
  // Design round 42: the answers that landed elsewhere on the rerun, the
  // least typical first, so the edge of the cluster can be read too.
  const movedSet = new Set(stayed?.moved ?? []);
  const moved = ordered.filter((i) => movedSet.has(i) && !typical.includes(i) && !random.includes(i)).reverse().slice(0, RANDOM);
  const movedNote = (i) => (movedSet.has(i) ? ' · moved on a rerun' : '');
  const list = all
    ? `<div class="ctAnswers"><h5>All ${g.indexes.length}, most typical first</h5>${answerList(ctx, ordered, `All ${g.indexes.length}`, movedNote)}</div>`
    : `<div class="ctAnswers"><h5>Most typical</h5>${answerList(ctx, typical, 'Most typical', movedNote)}
       ${random.length ? `<h5>Random</h5>${answerList(ctx, random, 'Random', movedNote)}` : ''}
       ${moved.length ? `<h5>Moved on a rerun (${movedSet.size})</h5>${answerList(ctx, moved, 'Moved on a rerun')}` : ''}</div>`;
  const others = ctx.groups.some((x, m) => m !== n && !done.has(x.k));
  // Design round 31: a memo on a pattern with a category is a memo on it.
  const memoAbout = pattern?.categoryId && project.categories.byId(pattern.categoryId) ? { kind: 'category', ref: pattern.categoryId } : { kind: 'project', ref: null };
  // Design round 31: a name you give after reading makes the cluster a
  // pattern to read in Pattern refinement. It can be changed or cleared.
  const naming = `<form class="ctName" data-k="${g.k}" data-n="${n}">
      <label for="ctPatternField">Name this pattern</label>
      <div class="ctNameRow"><input class="field" id="ctPatternField" data-focus="ctPatternField" ${keepTyped(what.items[g.indexes[0]]?.answerId)} autocomplete="off" value="${esc(pattern?.name ?? '')}">
      <button class="btn${pattern ? '' : ' make'}" type="submit" data-focus="ctNameIt">${pattern ? 'Rename' : 'Name it'}</button></div>
      <p class="small warn" id="ctNameError" role="alert"></p>
    </form>`;
  // The memo starts with the cluster it is about, so it makes sense among the others.
  const memo = memoBlockHtml(memoAbout, memoAbout.kind === 'category' ? project.memos.about('category', memoAbout.ref) : [], { heading: `Memo on ${name.toLowerCase()}`, start: `${name} (${g.indexes.length}${top.length ? `; ${top.slice(0, 3).join(', ')}` : ''}): ` });
  return `<section class="famCluster ctGroup${g.stable ? '' : ' unstable'}" aria-labelledby="ctGroupHead${n}">
    <h4 id="ctGroupHead${n}" tabindex="-1" data-focus="ctGroup${n}"><b>${esc(name)}</b>${pattern ? ` <span class="ctPatternName">“${esc(pattern.name)}”</span>` : ''}</h4>
    ${factsHtml(ctx, g, unitNoun, stayed, stable)}
    ${sinceRunHtml(ctx, g)}
    ${top.length ? `<p class="small">${run.kind === GROUP_KINDS.CLUSTER ? 'Typical words (class-based TF-IDF)' : 'Top words'}: ${top.map(esc).join(', ')}</p>` : ''}
    ${list}
    ${naming}
    <div class="nav">
      <!-- Stillness round (8 Dec): Next first, so Show all changing its words moves nothing beside it. -->
      <button class="btn go" id="ctNextGroup" data-k="${g.k}" data-focus="ctNextGroup">${others ? `Next ${noun}` : 'Mark as read'}</button>
      ${g.indexes.length > TYPICAL + RANDOM ? `<button class="btn small show" id="ctAll" data-k="${g.k}" data-focus="ctAll" aria-expanded="${all}">${all ? `Show ${TYPICAL + RANDOM}` : `Show all ${g.indexes.length}`}</button>` : ''}
    </div>
    ${memo}
  </section>`;
}
