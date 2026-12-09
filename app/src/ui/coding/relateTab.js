// Theoretical coding (Glaser 1978, Charmaz 2014), axial coding (Strauss
// and Corbin 1990), connecting codes (hybrid): design round 4, option A.
// 1. Compare two categories or codes: the answers only in one, only in the
//    other, and in both, with student counts. Design round 27: drawn as two
//    overlapping circles; one part's answers show at a time (Both first).
//    Design round 50: with two or more categories, they are chosen by
//    pressing two on a drawing of every category (pickMapHtml).
// 3. Design round 27: the relations are also drawn, core in the middle.
// 2. Name how they relate, in the method's own words, with a memo.
// 3. The relations so far; in grounded theory, the core category.
// 4. In grounded theory, sort the memos (theoretical sorting).
import { $, $$, esc } from '../dom.js';
import { plural } from '../plural.js';
import { markedHtml } from './parts.js';
import { relationWords, hasCoreCategory } from '../../core/relations.js';
import { subjectsOf } from '../../core/memos.js';
import { groupWords } from '../../core/methods.js';
import { readyLineHtml, wireReadyLine } from './readyLine.js';
import { overlapHtml, relationsMapHtml, pickMapHtml } from './relateDrawings.js';
import { strongestPairs } from '../../core/cooccurrence.js';
import { EVIDENCE, evidenceOf, evidenceFor, relationLabel } from '../../core/evidence.js';

const SHOWN = 3;

const valueOf = (thing) => (thing ? `${thing.kind}:${thing.ref}` : '');
function thingOf(value) {
  if (!value) return null;
  const at = value.indexOf(':');
  return { kind: value.slice(0, at), ref: value.slice(at + 1) };
}

// How a category or code is named on screen and in the audit trail.
export function nameOf(project, thing) {
  if (thing.kind === 'category') return `the category “${project.categories.byId(thing.ref)?.name ?? 'since removed'}”`;
  return `the code “${project.findCode(thing.ref) ?? thing.ref}”`;
}

// The answers coded with a category (any of its codes, also those in the
// categories under it, as the board counts them) or a code.
export function answersOf(project, thing) {
  if (thing.kind === 'code') return new Set(project.codes.answersWith(thing.ref));
  const category = project.categories.byId(thing.ref);
  const codes = category ? project.categories.allCodes(category) : [];
  return new Set(codes.flatMap((code) => project.codes.answersWith(code)));
}

// Method review GT9: Straussian grounded theory calls this step axial
// coding (Strauss and Corbin 1990); the others, theoretical coding.
const codingName = (method) => (method?.id === 'gt' && method.kind === 'straussian' ? 'Axial coding' : 'Theoretical coding');

// Method review GT11: Glaser's core category resolves the participants'
// main concern, recurs often and relates to most others (Glaser 1978).
export const mainConcern = (method) => (method?.id === 'gt' && method.kind === 'classic'
  ? 'Which category explains how students resolve their main concern? Write why in a memo.' : '');

export function renderRelateTab(body, ws) {
  const { project } = ws;
  const gt = hasCoreCategory(project.method);
  const things = thingsOf(project);
  body.innerHTML = `<div class="relateStep">
    <h2 class="toolHead">${gt ? codingName(project.method) : project.method?.id === 'ta' && project.method.kind === 'reflexive' ? 'Thematic map' : 'Connect codes'}</h2>
    ${gt ? readyHtml(ws) : ''}
    ${things.length < 2 ? '<p>You need at least two categories or codes to compare. Code some answers and group codes into categories first.</p>' : `
    <section class="relatePart" aria-labelledby="compareTitle">${compareHtml(ws, things)}</section>
    <section class="relatePart" aria-labelledby="relationsTitle">${relationsHtml(ws, gt)}</section>
    ${gt ? `<section class="relatePart" aria-labelledby="sortTitle">${sortHtml(ws)}</section>` : ''}`}
  </div>`;
  wire(body, ws);
  wireReadyLine(body, ws);
}

// Design round 24: theoretical coding relates categories; with fewer than
// two, it says so and offers the step that makes them. Codes stand in.
function readyHtml(ws) {
  const { project } = ws;
  const g = groupWords(project.method);
  const have = project.categories.categories.length;
  if (have >= 2) return '';
  const codes = project.codes.names().length;
  const yours = have ? `You have one ${g.one}` : `You have no ${g.many} yet`;
  return readyLineHtml(ws, `${codingName(project.method)} relates ${g.many}. ${yours}${codes >= 2 ? '; until you have two, your codes can stand in' : ''}.`);
}

// Design round 24: the step opens on the work, with two categories (or
// codes, with fewer than two categories) chosen; the person changes either.
// Design round 44: the pair that occurs together on most answers, else
// the two largest, counted in students.
export function startingPair(ws, things) {
  const kind = things.filter((t) => t.kind === 'category').length >= 2 ? 'category' : 'code';
  const [top] = pairsOf(ws, things, kind);
  if (top) return { a: top.a, b: top.b };
  const students = (thing) => new Set([...answersOf(ws.project, thing)].map((id) => ws.studentOf(id))).size;
  const [a, b] = things.filter((t) => t.kind === kind)
    .map((t) => ({ thing: { kind: t.kind, ref: t.ref }, n: students(t) }))
    .sort((x, y) => y.n - x.n)
    .map((x) => x.thing);
  return { a: a ?? null, b: b ?? null };
}

// Design round 44: the pairs of one kind that occur together, strongest
// first: [{ a, b, both }] with a and b as { kind, ref }.
function pairsOf(ws, things, kind) {
  const list = things.filter((t) => t.kind === kind).map((t) => ({ key: { kind: t.kind, ref: t.ref }, answers: answersOf(ws.project, t) }));
  return strongestPairs(list);
}

const PAIRS_SHOWN = 4;

// Design round 44: the strongest pairs, as buttons that choose them.
function pairsHtml(ws, things, a, b) {
  const kinds = [...new Set([a?.kind, b?.kind].filter(Boolean))];
  const kind = kinds.length === 1 ? kinds[0] : (things.filter((t) => t.kind === 'category').length >= 2 ? 'category' : 'code');
  const pairs = pairsOf(ws, things, kind).filter((p) => !(sameThing(p.a, a) && sameThing(p.b, b)) && !(sameThing(p.a, b) && sameThing(p.b, a)));
  if (!pairs.length) return '';
  const label = (thing) => things.find((t) => valueOf(t) === valueOf(thing))?.label ?? thing.ref;
  const shown = ws.relateAllPairs ? pairs : pairs.slice(0, PAIRS_SHOWN);
  return `<div class="relatePairs"><p class="small" id="pairsTitle">Occur together most</p>
    <div class="row" role="group" aria-labelledby="pairsTitle">${shown.map((p, k) => `<button class="btn small" data-pair-a="${esc(valueOf(p.a))}" data-pair-b="${esc(valueOf(p.b))}" data-focus="pair-${k}">${esc(label(p.a))} + ${esc(label(p.b))} · ${plural(p.both, 'answer')}</button>`).join('')}
    ${!ws.relateAllPairs && pairs.length > PAIRS_SHOWN ? `<button class="btn small" id="morePairs" data-focus="morePairs">More pairs</button>` : ''}</div>
    <p data-help="Occur together most">Code co-occurrence: pairs that have the most answers in common, on the whole answer or any part of it. It shows where codes meet, not why; how they relate is yours to write. The full table is the sheet “Codes together” in the counts spreadsheet.</p></div>`;
}

const colourOf = (project, thing) => (thing?.kind === 'category' ? project.categories.byId(thing.ref)?.colour : null);

const sameThing = (x, y) => Boolean(x && y) && x.kind === y.kind && x.ref === y.ref;

// Every category, then every code: [{ kind, ref, label }].
function thingsOf(project) {
  return [
    ...project.categories.categories.map((c) => ({ kind: 'category', ref: c.id, label: c.name })),
    ...project.codes.names().map((code) => ({ kind: 'code', ref: code, label: code })),
  ];
}

function pickHtml(id, label, things, chosen) {
  const options = (kind) => things.filter((t) => t.kind === kind)
    .map((t) => `<option value="${esc(valueOf(t))}"${valueOf(t) === valueOf(chosen) ? ' selected' : ''}>${esc(t.label)}</option>`).join('');
  const categories = options('category');
  return `<label class="relatePick"><span>${label}</span><select class="field" id="${id}" data-focus="${id}">
    <option value="">Choose…</option>
    ${categories ? `<optgroup label="Categories">${categories}</optgroup>` : ''}
    <optgroup label="Codes">${options('code')}</optgroup></select></label>`;
}

// Design round 50: two or more categories are chosen on the drawing; with
// fewer, codes stand in and are chosen from the two lists as before.
const onDrawing = (project) => project.categories.categories.length >= 2;

function drawingHtml(ws, a, b) {
  const { project } = ws;
  const things = thingsOf(project).filter((t) => t.kind === 'category');
  const nodes = things.map((t) => ({ key: valueOf(t), label: t.label, colour: project.categories.byId(t.ref)?.colour }));
  const together = pairsOf(ws, thingsOf(project), 'category').map((p) => ({ a: valueOf(p.a), b: valueOf(p.b), both: p.both }));
  const relations = project.relations.relations.map((r) => ({ from: valueOf(r.from), words: r.words, to: valueOf(r.to) }));
  const core = hasCoreCategory(project.method) ? valueOf(project.relations.core) || null : null;
  return `<p class="small">Press two categories: the first is A. Grey lines: mentioned in the same answer, not a relation.</p>
    ${pickMapHtml(nodes, together, relations, { a: valueOf(a), b: valueOf(b) }, core, a && b && !relationOfPair(project, a, b) ? wordsPickHtml(ws) : '')}`;
}

function compareHtml(ws, things) {
  const { project } = ws;
  ws.relatePick ??= startingPair(ws, things);
  const { a, b } = ws.relatePick;
  const picks = onDrawing(project) ? drawingHtml(ws, a, b) : `<div class="relatePicks">${pickHtml('relateA', 'A', things, a)}
    <button class="btn small" id="relateSwap" data-focus="relateSwap"${a && b ? '' : ' disabled'}>Swap A and B</button>
    ${pickHtml('relateB', 'B', things, b)}</div>${pairsHtml(ws, things, a, b)}`;
  const head = `<h3 id="compareTitle">1. Compare two ${groupWords(project.method).many} or codes</h3>
    <p data-help="">${onDrawing(project) ? 'Press two categories on the drawing' : 'Choose two codes or categories'}. You see the answers that have only A, only B, or both, and how many students said each.</p>${picks}`;
  if (!a || !b) return head;
  if (valueOf(a) === valueOf(b)) return `${head}<p class="small">Choose two different ones.</p>`;
  const inA = answersOf(project, a);
  const inB = answersOf(project, b);
  const lists = [
    ['Only A', [...inA].filter((id) => !inB.has(id)), 'onlyA'],
    ['Both', [...inA].filter((id) => inB.has(id)), 'both'],
    ['Only B', [...inB].filter((id) => !inA.has(id)), 'onlyB'],
  ];
  ws.relateShowAll ??= new Set();
  const counts = Object.fromEntries(lists.map(([, ids, key]) => [key, ids.length]));
  // Both first; when no answer has both, the first part that has answers.
  ws.relatePart ??= counts.both ? 'both' : lists.find(([, ids]) => ids.length)?.[2] ?? 'both';
  const [title, ids, key] = lists.find(([, , k]) => k === ws.relatePart);
  const students = new Set(ids.map((id) => ws.studentOf(id))).size;
  const all = ws.relateShowAll.has(key);
  const shown = all ? ids : ids.slice(0, SHOWN);
  const relation = relationOfPair(project, a, b);
  const items = shown.map((id) => {
    const i = ws.indexById.get(id);
    return i === undefined ? '' : `<li><p class="small">${esc(ws.studentName(i))}</p><p class="quote relateQuote">${markedHtml(ws, ws.answers[i])}</p>${relation ? evidenceButtonsHtml(project, relation, id) : ''}</li>`;
  }).join('');
  const column = `<div class="relateColumn"><h4>${title}</h4>
      <p class="small"><b>${plural(ids.length, 'answer')}</b> · ${plural(students, 'student')}</p>
      ${items ? `<ul class="relateList">${items}</ul>` : ''}
      ${!all && ids.length > SHOWN ? `<button class="btn small" data-show-all="${key}" data-focus="showAll-${key}">Show all ${ids.length}</button>` : ''}</div>`;
  // How they relate comes first: it is what the step makes; the answers
  // below are the evidence for it.
  return `<div class="relateGrid"><div class="relateLeft">${head}${relateFormHtml(ws, a, b)}</div>
    <div class="relateRight">${onDrawing(project) ? '' : `<p class="small">A is ${esc(nameOf(project, a))}. B is ${esc(nameOf(project, b))}.</p>`}${overlapHtml(counts, ws.relatePart, { a: colourOf(project, a), b: colourOf(project, b) })}${column}</div></div>`;
}

// Story B2: the relation already written between the two compared, if any.
// The answers listed under the drawing are its evidence: each can be marked
// as supporting it or contradicting it (a negative case for the relation).
function relationOfPair(project, a, b) {
  const same = (x, y) => valueOf(x) === valueOf(y);
  return project.relations.relations.find((r) => (same(r.from, a) && same(r.to, b)) || (same(r.from, b) && same(r.to, a))) ?? null;
}

function evidenceButtonsHtml(project, relation, answerId) {
  const role = evidenceOf(project, relationLabel(relation.id), answerId);
  const button = (r, text) => `<button class="btn small${role === r ? ' decide' : ''}" data-evidence="${r}" data-answer="${esc(answerId)}" data-focus="evidence-${r}-${esc(answerId)}" aria-pressed="${role === r}">${text}</button>`;
  return `<div class="row evidenceRow" role="group" aria-label="Evidence for the relation">${button(EVIDENCE.SUPPORTS, 'Supports')}${button(EVIDENCE.CONTRADICTS, 'Contradicts')}</div>`;
}

// The relation's kind as a short list. On the drawing it sits on the dashed
// line from A to B; with codes (no drawing) it sits in the sentence A … B.
function wordsPickHtml(ws) {
  const words = relationWords(ws.project.method);
  ws.relateDraft ??= { words: words[0], memo: '' };
  if (!words.includes(ws.relateDraft.words)) ws.relateDraft.words = words[0];
  return `<select class="field small" id="relateWords" data-focus="relateWords" aria-label="How A relates to B">
      ${words.map((w) => `<option${w === ws.relateDraft.words ? ' selected' : ''}>${esc(w)}</option>`).join('')}</select>`;
}

function relateFormHtml(ws, a, b) {
  const { project } = ws;
  const onLine = onDrawing(project) && !relationOfPair(project, a, b);
  const pick = wordsPickHtml(ws);
  const help = project.method?.id !== 'gt' ? ''
    : project.method.kind === 'straussian' ? 'The words follow the paradigm model: conditions, actions and interactions, consequences (Corbin and Strauss 2015).'
      : project.method.kind === 'constructivist' ? 'Say how they relate in your own words, in the memo; Glaser’s six Cs (Glaser 1978) are there if one fits.'
        : 'The six Cs are one of Glaser’s many coding families (Glaser 1978). Use “relates to” when another fits, and name it in the memo.';
  return `<div class="relateForm">
    ${onLine ? '' : '<h4>How do they relate?</h4>'}
    ${help ? `<p class="small">${help}</p>` : ''}
    ${onLine ? '' : `<p class="relateSentence"><b>A</b> ${pick} <b>B</b></p>`}
    <label class="small" for="relateMemo">${memoNeeded(project) ? 'Memo on this relation' : 'Memo on this relation (optional)'}</label>
    <textarea class="field" id="relateMemo" data-focus="relateMemo" rows="3" placeholder="Why do you think they relate this way? What in the answers shows it?">${esc(ws.relateDraft.memo)}</textarea>
    <div class="nav"><button class="btn make" id="addRelation" data-focus="addRelation"${memoNeeded(project) && !ws.relateDraft.memo.trim() ? ' disabled' : ''}>Add relation</button></div>
  </div>`;
}

// Method review GT7: in grounded theory a relation is a claim, so it is
// written with what in the answers shows it; codes in the same answer are
// not yet a relation (Charmaz 2014; Corbin and Strauss 2015).
function memoNeeded(project) {
  return project.method?.id === 'gt';
}

function relationsHtml(ws, gt) {
  const { project } = ws;
  const { relations } = project;
  const name = (thing) => esc(nameOf(project, thing));
  const label = (thing) => thingsOf(project).find((t) => valueOf(t) === valueOf(thing))?.label ?? nameOf(project, thing);
  const chip = (thing) => `<span class="relChip">${esc(label(thing))}</span>`;
  // Story B2: how many answers support and contradict each relation.
  const tally = (r) => {
    const { supports, contradicts } = evidenceFor(project, relationLabel(r.id));
    return supports.length || contradicts.length ? ` <span class="small evidenceTally">${supports.length} support · ${contradicts.length} contradict</span>` : '';
  };
  const items = relations.relations.map((r, k) => `<li class="relationRow"><span><span class="srOnly">${name(r.from)} ${esc(r.words)} ${name(r.to)}</span><span aria-hidden="true">${chip(r.from)} → ${esc(r.words)} → ${chip(r.to)}</span>${tally(r)}</span>
    <button class="btn small away" data-remove-relation="${esc(r.id)}" data-focus="removeRelation-${k}">Remove</button></li>`).join('');
  const core = gt ? coreHtml(ws) : '';
  const map = onDrawing(project) ? '' : relationsMapHtml(thingsOf(project).map((t) => ({ key: valueOf(t), label: t.label })),
    relations.relations.map((r) => ({ from: valueOf(r.from), words: r.words, to: valueOf(r.to) })), gt ? valueOf(relations.core) || null : null);
  return `<h3 id="relationsTitle">2. Your relations</h3>
    ${map}
    ${items ? `<ul class="relationList">${items}</ul>` : '<p class="small">No relations yet. Compare two above and add how they relate.</p>'}
    ${core}`;
}

function coreHtml(ws) {
  const { project } = ws;
  const { core } = project.relations;
  const options = (kind) => thingsOf(project).filter((t) => t.kind === kind)
    .map((t) => `<option value="${esc(valueOf(t))}"${valueOf(t) === valueOf(core) ? ' selected' : ''}>${esc(t.label)}</option>`).join('');
  const categories = options('category');
  return `<h4>Core category</h4>
    <p class="small">${mainConcern(project.method) || 'The category the others relate to most, which the theory is built around.'}${categories ? '' : ' Until you have categories, a code can stand in.'}</p>
    <label class="small"><span class="srOnly">Core category</span><select class="field" id="coreCategory" data-focus="coreCategory">
      <option value="">(none chosen yet)</option>
      ${categories ? `<optgroup label="Categories">${categories}</optgroup>` : ''}
      ${!categories || core?.kind === 'code' ? `<optgroup label="Codes">${options('code')}</optgroup>` : ''}</select></label>`;
}

function memoLine(project, memo) {
  const about = subjectsOf(memo).map((s) => {
    if (s.kind === 'code' || s.kind === 'category') return nameOf(project, s);
    if (s.kind === 'project') return 'the project';
    return s.kind === 'interview' ? 'a student’s answers' : 'an answer';
  }).join(' and ');
  return esc(about);
}

// Expert review GT16: memos sorted into piles, one under each category, as
// on a table (Glaser 1978). A memo moves to another pile by dragging it
// there or pressing the pile's number; Move up and Move down order it in
// its pile. The report reads the piles in order.
function sortHtml(ws) {
  const { project } = ws;
  const memos = project.memos.memos;
  const title = '<h3 id="sortTitle">3. Sort memos (theoretical sorting)</h3>';
  if (!memos.length) return `${title}<p class="small">No memos yet.</p><p data-help="Theoretical sorting">Write memos on codes, categories and relations, then sort them here into the order of your theory.</p>`;
  // The memos in no pile come first, as the heap to sort from.
  const all = project.relations.piles(memos, project.categories);
  const piles = [...all.filter((p) => !p.categoryId && p.memos.length), ...all.filter((p) => p.categoryId)];
  const numbered = (pile) => all.findIndex((p) => p === pile);
  const cols = piles.map((pile) => {
    const n = numbered(pile);
    const name = pile.categoryId ? project.categories.byId(pile.categoryId).name : 'No pile yet';
    const items = pile.memos.map((m, k) => `<li class="reviewCard sortRow" tabindex="0" draggable="true" data-memo-card="${esc(m.id)}" data-pile="${esc(pile.categoryId)}" data-focus="memo-${esc(m.id)}">
      <p class="small">On ${memoLine(project, m)}</p><p>${esc(project.deid.shown(m.text, null))}</p>
      <div class="nav sortButtons"><button class="btn small" data-move="${esc(m.id)}" data-by="-1" data-focus="up-${esc(m.id)}"${k === 0 ? ' disabled' : ''}>Move up</button>
      <button class="btn small" data-move="${esc(m.id)}" data-by="1" data-focus="down-${esc(m.id)}"${k === pile.memos.length - 1 ? ' disabled' : ''}>Move down</button></div></li>`).join('');
    return `<section class="reviewCol sortPile" data-pile-col="${esc(pile.categoryId)}" aria-label="${esc(name)}">
      <h4 class="small">${pile.categoryId ? `${n + 1} ` : ''}${esc(project.deid.shown(name, null))} <span class="small">· ${plural(pile.memos.length, 'memo')}</span></h4>
      <ol class="reviewList">${items}</ol></section>`;
  }).join('');
  return `${title}<p class="small">Sort your memos into piles under the categories, then into the order the theory should be told. Drag a memo to another pile, or press the pile’s number. The report reads the piles in this order.</p>
    <div class="reviewBoard sortBoard">${cols}</div>`;
}

function wire(body, ws) {
  const { project } = ws;
  const name = (thing) => nameOf(project, thing);
  const pick = (side) => (event) => {
    ws.relatePick[side] = thingOf(event.target.value);
    ws.relateShowAll = new Set();
    ws.relatePart = null;
    ws.focusNext(event.target.dataset.focus);
    ws.render();
  };
  $('#relateA', body)?.addEventListener('change', pick('a'));
  $('#relateB', body)?.addEventListener('change', pick('b'));
  $('#relateSwap', body)?.addEventListener('click', () => {
    const { a, b } = ws.relatePick;
    ws.relatePick = { a: b, b: a };
    ws.focusNext('relateSwap');
    ws.render();
    ws.say('Swapped A and B.');
  });
  // Design round 44: a pair that occurs together chooses A and B.
  for (const button of $$('[data-pair-a]', body)) button.addEventListener('click', () => {
    ws.relatePick = { a: thingOf(button.dataset.pairA), b: thingOf(button.dataset.pairB) };
    ws.relateShowAll = new Set();
    ws.relatePart = null;
    ws.focusNext('relateA');
    ws.render();
    ws.say(`A is ${name(ws.relatePick.a)}, B is ${name(ws.relatePick.b)}.`);
  });
  // Design round 50: a press on a category: pressing A or B swaps them;
  // any other becomes B, and the old B becomes A (the first pressed is A).
  for (const node of $$('[data-node]', body)) {
    const press = () => {
      const thing = thingOf(node.dataset.node);
      const { a, b } = ws.relatePick;
      ws.relatePick = sameThing(thing, a) || sameThing(thing, b) ? { a: b, b: a } : { a: b, b: thing };
      ws.relateShowAll = new Set();
      ws.relatePart = null;
      ws.focusNext(node.dataset.focus);
      ws.render();
      const now = ws.relatePick;
      ws.say(now.a && now.b ? `A is ${name(now.a)}, B is ${name(now.b)}.` : `${name(thing)} chosen.`);
    };
    node.addEventListener('click', press);
    node.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); press(); }
    });
  }
  $('#morePairs', body)?.addEventListener('click', () => { ws.relateAllPairs = true; ws.focusNext('pair-0'); ws.render(); });
  // The circles and the three buttons under them choose the same part.
  for (const part of $$('[data-part]', body)) part.addEventListener('click', () => {
    ws.relatePart = part.dataset.part;
    ws.focusNext(`part-${part.dataset.part}`);
    ws.render();
  });
  for (const button of $$('[data-show-all]', body)) button.onclick = () => {
    ws.relateShowAll.add(button.dataset.showAll);
    ws.render();
  };
  $('#relateWords', body)?.addEventListener('change', (event) => { ws.relateDraft.words = event.target.value; });
  $('#relateMemo', body)?.addEventListener('input', (event) => {
    ws.relateDraft.memo = event.target.value;
    const add = $('#addRelation', body);
    if (add && memoNeeded(project)) add.disabled = !event.target.value.trim();
  });
  $('#addRelation', body)?.addEventListener('click', () => {
    const { a, b } = ws.relatePick;
    try {
      project.addRelation(a, ws.relateDraft.words, b, name, ws.relateDraft.memo);
    } catch (error) {
      ws.say(error.message);
      return;
    }
    const said = `${name(a)} ${ws.relateDraft.words} ${name(b)}`;
    ws.relateDraft.memo = '';
    ws.focusNext('addRelation');
    ws.changed();
    ws.say(`Added: ${said}.`);
  });
  for (const button of $$('[data-evidence]', body)) button.onclick = () => {
    const relation = relationOfPair(project, ws.relatePick.a, ws.relatePick.b);
    if (!relation) return;
    const answerId = button.dataset.answer;
    const role = button.getAttribute('aria-pressed') === 'true' ? null : button.dataset.evidence;
    const student = ws.studentName(ws.indexById.get(answerId));
    if (!project.judgeRelation(relation.id, answerId, role, student.toLowerCase(), name)) return;
    ws.focusNext(button.dataset.focus);
    ws.changed();
    ws.say(role ? `The answer from ${student} ${role} the relation.` : `The answer from ${student} is no longer marked.`);
  };
  for (const button of $$('[data-remove-relation]', body)) button.onclick = () => {
    project.removeRelation(button.dataset.removeRelation, name);
    ws.focusNext('relateA');
    ws.changed();
    ws.say('Relation removed.');
  };
  $('#coreCategory', body)?.addEventListener('change', (event) => {
    const thing = thingOf(event.target.value);
    project.setCoreCategory(thing, name);
    ws.focusNext('coreCategory');
    ws.changed();
    ws.say(thing ? `${name(thing)} is the core category.` : 'No core category chosen.');
  });
  for (const button of $$('[data-move]', body)) button.onclick = () => {
    const id = button.dataset.move;
    if (!project.moveMemoInSort(id, Number(button.dataset.by))) return;
    const pile = project.relations.piles(project.memos.memos, project.categories).find((p) => p.memos.some((m) => m.id === id));
    const place = pile.memos.findIndex((m) => m.id === id);
    // The same button, unless the memo reached the end it was moving to.
    const direction = place === 0 ? 'down' : place === pile.memos.length - 1 ? 'up' : button.dataset.by < 0 ? 'up' : 'down';
    ws.focusNext(`${direction}-${id}`);
    ws.changed();
    ws.say(`Memo moved to place ${place + 1} in its pile.`);
  };
  wirePiles(body, ws);
}

function wirePiles(body, ws) {
  const { project } = ws;
  const piles = $$('[data-pile-col]', body).map((col) => col.dataset.pileCol).filter(Boolean);
  const put = (id, categoryId) => {
    if (!project.putMemoInPile(id, categoryId)) return;
    ws.focusNext(`memo-${id}`);
    ws.changed();
    ws.say(categoryId ? `Memo put under “${project.categories.byId(categoryId).name}”.` : 'Memo taken out of its pile.');
  };
  for (const card of $$('[data-memo-card]', body)) {
    card.onkeydown = (event) => {
      if (event.target !== card || event.metaKey || event.ctrlKey || event.altKey) return;
      const n = Number(event.key);
      if (n >= 1 && n <= Math.min(9, piles.length)) { event.preventDefault(); put(card.dataset.memoCard, piles[n - 1]); }
    };
    card.ondragstart = (event) => {
      event.dataTransfer.setData('text/plain', card.dataset.memoCard);
      event.dataTransfer.effectAllowed = 'move';
      body.dataset.dragMemo = card.dataset.memoCard;
      body.dataset.dragPile = card.dataset.pile;
      card.classList.add('dragging');
    };
    card.ondragend = () => { card.classList.remove('dragging'); for (const col of $$('.sortPile.dropHere', body)) col.classList.remove('dropHere'); };
  }
  for (const col of $$('[data-pile-col]', body)) {
    col.ondragover = (event) => {
      if (!body.dataset.dragMemo || body.dataset.dragPile === col.dataset.pileCol) return;
      event.preventDefault();
      col.classList.add('dropHere');
    };
    col.ondragleave = (event) => { if (!col.contains(event.relatedTarget)) col.classList.remove('dropHere'); };
    col.ondrop = (event) => {
      event.preventDefault();
      col.classList.remove('dropHere');
      const id = body.dataset.dragMemo;
      delete body.dataset.dragMemo;
      delete body.dataset.dragPile;
      if (id) put(id, col.dataset.pileCol);
    };
  }
}
