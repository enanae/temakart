// Design round 30, part 2: one answer at a time. Everything the computer
// flags after coding is decided on one screen, with three tabs in the
// field's terms: Suggestions (close in meaning to a code, but not coded),
// Least typical answers (coded, but unlike the rest of the code; the
// researcher judges which are negative cases) and Outliers
// (no close neighbour in anyone else's answers). Theme suggestions,
// Negative cases, Outliers and "Find answers close to this code" each open
// it on their own tab; tabs the method leaves out are hidden.
//
// The flagged answer is shown beside the answer it is compared with, so
// the evidence is big enough to judge (Bansal et al. 2021): the coded
// answer it resembles, the most typical answer of the code, or the closest
// other answer. The computer points, the person decides. Keys: Y and N
// decide; J skips, since J moves on in every step (round 4, R10) and S
// already opens the next similar answer.
import { readyLineHtml } from './readyLine.js';
import { FLAG_KINDS, sampleMode, skippedSet, skippedLast, shownKey, shownHtml, revealedSide, whyField, shared, sameNote, side, decisionsHtml, PATTERN_DECISIONS, SUGGESTION_DECISIONS, NEGATIVE_DECISIONS, OUTLIER_DECISIONS, left } from './flagParts.js';
import { PATTERN_PREFIX, checkablePatterns, patternItems, setPatternBar, patternDecided, patternResultLine, insideWords, patternLead, patternHtml } from './patternCheckView.js';
export { FLAG_KINDS };
import { hlName } from '../highlight.js';
import { $, $$, esc } from '../dom.js';
import { keyHandler } from '../keys.js';
import { plural } from '../plural.js';
import { closenessLabel } from '../../core/closeness.js';
import { typicalOrder } from '../../core/groupRuns.js';
import { toolOn } from '../../core/route.js';
import { misleadLine } from '../../core/computerHelp.js';
import { markedHtml } from './parts.js';
import { searchedWith } from '../../core/closeToCode.js';
import { whyThisOneSvg } from './helpDrawings.js';
import { fromSearch, sampleOf, seedFor, nearestCoded, wouldSuggest, agreement, SAMPLE_SIZE, PATTERN_HALF, patternFit } from '../../core/suggestionSources.js';
import { freezeSample } from '../../core/patterns.js';
import { wirePatternTest } from './patternTestView.js';
import { openUses } from '../concordancePanel.js';

const TAB_NAMES = {
  [FLAG_KINDS.SUGGESTIONS]: 'Suggestions',
  [FLAG_KINDS.NEGATIVE]: 'Least typical',
  [FLAG_KINDS.OUTLIERS]: 'Outliers',
};

// The tab a step opens on.
const KIND_OF_TOOL = { growTheme: FLAG_KINDS.SUGGESTIONS, negativeCases: FLAG_KINDS.NEGATIVE, outliers: FLAG_KINDS.OUTLIERS };

// Design round 51: what each tab's computer output is, for Help's "Computer
// help here", and its one "Can mislead" line on the screen, where the
// suggestion meets the decision.
const TOOL_OF_KIND = { suggestions: 'growTheme', negative: 'negativeCases', outliers: 'outliers' };

// [{ i, best }] per answer (index in ws.answers), the loneliest paragraph's
// best closeness, in the order the paragraphs were found.
export function outlierAnswers(ws) {
  const seen = new Map();
  for (const { i, best } of ws.corpus.unusual) {
    const answer = ws.indexById.get(ws.corpus.unit(i).answerId);
    if (answer === undefined) continue;
    if (!seen.has(answer) || best < seen.get(answer)) seen.set(answer, best);
  }
  return [...seen].map(([i, best]) => ({ i, best }));
}

// The step a list belongs to: its own tool's step, and Suggestions with
// Negative cases where no step is its own.
function ownStep(ws, kindTool, current) {
  const has = (t) => (ws.routeNav.steps ?? []).some((st) => st.tool === t);
  const home = kindTool === 'growTheme' && !has('growTheme') ? 'negativeCases' : kindTool;
  return home !== current && has(home);
}

// The tabs this method shows, and the one open now.
function tabsOf(ws) {
  const tool = ws.routeNav.step?.tool;
  const fallback = ws.tab === 'outliers' ? FLAG_KINDS.OUTLIERS : sampleMode(ws) ? FLAG_KINDS.SUGGESTIONS : (KIND_OF_TOOL[tool] ?? FLAG_KINDS.NEGATIVE);
  const choice = ws.flagChoice?.tab === ws.tab && ws.flagChoice?.tool === tool ? ws.flagChoice.kind : null;
  const open = choice ?? fallback;
  const on = (t) => toolOn(ws.project, t);
  const codesOn = on('growTheme') || on('negativeCases');
  const shown = [
    codesOn || open === FLAG_KINDS.SUGGESTIONS ? FLAG_KINDS.SUGGESTIONS : null,
    codesOn || open === FLAG_KINDS.NEGATIVE ? FLAG_KINDS.NEGATIVE : null,
    on('outliers') || open === FLAG_KINDS.OUTLIERS ? FLAG_KINDS.OUTLIERS : null,
  ].filter(Boolean)
    // Round 16 walk, cause 4: a list with its own step in the route shows
    // in that step only, so two steps do not hold the same list (abductive
    // analysis has both Outliers and Negative cases).
    .filter((kind) => kind === open || !ownStep(ws, TOOL_OF_KIND[kind], tool));
  return { shown, open };
}

// Design round 30: where the method guards against being steered (Nelson's
// Pattern confirmation, blind coding), the computer's reason stays hidden
// until the person has decided (Buçinca et al. 2021).
// Opened from "Find answers close to this code", the tab searches instead.
const hiddenFirst = (ws) => sampleMode(ws) || toolOn(ws.project, 'groupsHidden');

const HIDDEN_SIDE = `<div class="flagSide hiddenSide">
    <h3 class="small">Suggestion hidden until you decide</h3>
    <p class="small">What the computer compared it with shows after you decide, so your own reading comes first.</p>
  </div>`;

// Where the Suggestions come from (core/suggestionSources.js): a random
// sample in Pattern confirmation; else a search from the code's definition
// and its answers when it has a definition; else the answers close to a
// coded answer. { kind, items, state, error }.
function suggestionsOf(ws, code, close) {
  const coded = ws.indexesWith(code);
  const notThis = ws.project.challengeOf(code).notThis.map((id) => ws.indexById.get(id)).filter((i) => i !== undefined);
  const decided = new Set([...coded, ...notThis]);
  if (sampleMode(ws)) {
    ws.flagSamples ??= new Map();
    if (!ws.flagSamples.has(code)) {
      const uncoded = ws.answers.map((_, i) => i).filter((i) => !decided.has(i));
      ws.flagSamples.set(code, sampleOf(uncoded, seedFor(ws.project.computerTools.seed, code)));
    }
    const items = ws.flagSamples.get(code).filter((i) => !decided.has(i)).map((i) => ({ index: i, same: [i], ...nearestCoded(ws.vectors, i, coded) }));
    return { kind: 'sample', items };
  }
  const definition = ws.project.codeCards.of(code).definition.trim();
  if (!definition) return { kind: 'close', items: close, coded: coded.length };
  const search = ws.closeSearch;
  const current = search && search.code === code && search.definition === definition && search.coded === coded.length;
  if (!current) ws.findCloseToCode(code);
  const now = ws.closeSearch;
  if (now?.state !== 'ready') return { kind: 'search', items: [], state: now?.state ?? 'reading', error: now?.error, coded: coded.length };
  return { kind: 'search', items: fromSearch(ws.vectors, now.hits, coded, new Set([...decided, ...ws.nonAnswerIndexes()])), state: 'ready', coded: coded.length };
}

// Every list, for the counts on the tabs and the answer shown.
function listsOf(ws, code) {
  const lists = { [FLAG_KINDS.SUGGESTIONS]: [], [FLAG_KINDS.NEGATIVE]: [], [FLAG_KINDS.OUTLIERS]: [], codedCount: 0, together: [] };
  if (code) {
    const { close, unlike, codedCount, together, spread } = ws.challenge(code);
    const source = suggestionsOf(ws, code, close);
    lists.source = source;
    lists[FLAG_KINDS.SUGGESTIONS] = skippedLast(source.items, skippedSet(ws, FLAG_KINDS.SUGGESTIONS, code), (x) => x.index);
    lists[FLAG_KINDS.NEGATIVE] = skippedLast(unlike, skippedSet(ws, FLAG_KINDS.NEGATIVE, code), (x) => x.index);
    Object.assign(lists, { codedCount, together, spread });
  }
  const set = ws.nonAnswerIndexes();
  const unread = outlierAnswers(ws).filter(({ i }) => !ws.isRead(i) && !set.has(i));
  lists[FLAG_KINDS.OUTLIERS] = skippedLast(unread, skippedSet(ws, FLAG_KINDS.OUTLIERS, null), (x) => x.i);
  return lists;
}

const tabName = (ws, kind) => (kind === FLAG_KINDS.SUGGESTIONS && sampleMode(ws) ? 'Random sample' : TAB_NAMES[kind]);

function tabsHtml(ws, shown, open, lists) {
  if (shown.length < 2) return '';
  return `<div class="seg flagTabs" role="group" data-arrows aria-label="What the computer flagged">${shown.map((kind) => `<button class="${kind === open ? 'on' : ''}" aria-pressed="${kind === open}" data-flag-kind="${kind}" data-focus="flag-${kind}">${tabName(ws, kind)} <span class="count">${lists[kind].length}</span></button>`).join('')}</div>`;
}

// Design round 42: in Pattern confirmation the named patterns come first,
// so a pattern's name is checked as well as the codes.
function codePicker(ws, codes, code, patterns = [], pattern = null) {
  const value = pattern ? PATTERN_PREFIX + pattern.id : code;
  const options = [
    ...patterns.map((p) => [PATTERN_PREFIX + p.id, `Pattern “${p.name}” (${plural(p.answerIds.length, 'answer')})`]),
    ...codes.map((c) => [c.code, `${c.code} (${plural(c.students, 'student')})`]),
  ];
  return `<label class="pick challengePick"><span><b>${patterns.length ? 'Pattern or code to check' : 'Code to check'}</b></span>
    <select class="field" id="challengeCode" data-focus="challengeCode">${options.map(([v, text]) => `<option value="${esc(v)}" ${v === value ? 'selected' : ''}>${esc(text)}</option>`).join('')}</select></label>`;
}

// What the list is, in one line above the answer.
function sourceLine(ws, code, source) {
  if (source.kind === 'sample') return `<p class="small">A random sample of ${SAMPLE_SIZE} answers without “${esc(code)}”. Decide for each; then you see whether the computer would have suggested it.</p>`;
  if (source.kind === 'search') return `<p class="small">Answers without “${esc(code)}”, closest in meaning to ${searchedWith(true, source.coded)} first.</p>`;
  return '';
}

function sampleDone(ws, code) {
  const log = ws.sampleLog?.get(code) ?? [];
  if (!log.length) return `<p class="small" tabindex="-1" data-focus="closeEnd">Every answer in the sample has “${esc(code)}” already.</p>`;
  const a = agreement(log);
  return `<p tabindex="-1" data-focus="closeEnd"><b>Random sample done.</b> You added “${esc(code)}” to ${a.added} of ${plural(a.decided, 'answer')}; the computer would have suggested ${a.suggested}. You agreed on ${a.agreed} of ${a.decided}.</p>`;
}

function suggestionHtml(ws, code, list, hidden, source) {
  if (source.kind === 'search' && source.state !== 'ready') {
    return source.state === 'failed'
      ? `<p class="formError" role="alert" tabindex="-1" data-focus="closeEnd">The search did not work: ${esc(source.error)}</p>`
      : '<p class="small" role="status" tabindex="-1" data-focus="closeEnd">Reading the definition with the embedding model, in this browser.</p>';
  }
  const shown = shownHtml(ws, shownKey(ws, FLAG_KINDS.SUGGESTIONS, code));
  if (shown) return shown;
  if (!list.length) {
    if (source.kind === 'sample') return sampleDone(ws, code);
    if (source.kind === 'close' && !source.coded) return `<p class="small" tabindex="-1" data-focus="closeEnd">Write a definition of “${esc(code)}” in the codebook, or code an answer with it, first. A code's name alone says too little.</p>`;
    return `<p class="small" tabindex="-1" data-focus="closeEnd">No answer without “${esc(code)}” is close in meaning to the coded ones.</p>`;
  }
  const [first] = list;
  const how = first.nearest === null ? 'close to the definition' : `${closenessLabel(first.similarity)}${shared(ws, first.index, first.nearest)}`;
  const compared = first.nearest === null
    ? `<div class="flagSide"><h3 class="small">Definition of “${esc(code)}”</h3><p>${esc(ws.project.codeCards.of(code).definition)}</p></div>`
    : side(`Coded “${esc(code)}”`, ws, first.nearest, code, esc(ws.studentName(first.nearest)));
  return `${sourceLine(ws, code, source)}<div class="flagPair">
      ${side('Not coded', ws, first.index, code, hidden ? sameNote(ws, first) : `${how} · ${sameNote(ws, first)}`)}
      ${hidden ? HIDDEN_SIDE : compared}
    </div>
    ${whyField()}
    ${decisionsHtml(SUGGESTION_DECISIONS)}
    ${left(list.length, ws)}`;
}

function negativeHtml(ws, code, list, codedCount, hidden, spread) {
  const shown = shownHtml(ws, shownKey(ws, FLAG_KINDS.NEGATIVE, code));
  if (shown) return shown;
  if (codedCount < 3) return '<p class="small" tabindex="-1" data-focus="unlikeEnd">Needs at least three coded answers to compare.</p>';
  if (!list.length) return `<p class="small" tabindex="-1" data-focus="unlikeEnd">No coded answer stands further from the rest than the others do.</p><p data-help="">That does not mean the answers are alike: in a mixed code, the answers can all be far apart.</p>`;
  const [first] = list;
  const others = ws.indexesWith(code).filter((i) => i !== first.index);
  const [typical] = typicalOrder(others, { vectors: ws.vectors });
  const maybe = ws.maybeOtherCode(first.index, code);
  return `<div class="whyThisOne"><span class="small"><b>Why this one</b></span>${whyThisOneSvg(spread, first.index, code)}</div><div class="flagPair">
      ${side(`Coded “${esc(code)}”`, ws, first.index, code, hidden ? esc(ws.studentName(first.index)) : `Furthest from the rest of this code${maybe ? ` · maybe “${esc(maybe)}”?` : ''} · ${esc(ws.studentName(first.index))}`)}
      ${hidden ? HIDDEN_SIDE : typical === undefined ? '' : side(`Most typical of “${esc(code)}”`, ws, typical, code, esc(ws.studentName(typical)))}
    </div>
    ${whyField()}
    ${decisionsHtml(NEGATIVE_DECISIONS(code))}
    ${left(list.length, ws)}`;
}

function outlierHtml(ws, list) {
  const shown = shownHtml(ws, shownKey(ws, FLAG_KINDS.OUTLIERS, null));
  if (shown) return shown;
  if (!list.length) return '<p class="small" tabindex="-1" data-focus="outliersEnd">Every outlier is read.</p>';
  const [{ i, best }] = list;
  const answer = ws.answers[i];
  const surprising = ws.project.theories?.surprisedBy(answer.id) ?? [];
  const surprise = surprising.length ? ` · <b>Surprising for ${esc(surprising.map((t) => t.name).join(', '))}</b>` : '';
  const question = answer.question ? ` · ${esc(ws.corpus.questionName(answer.question))}` : '';
  const [closest] = ws.similarTo(i);
  return `<div class="flagPair">
      ${side('Outlier', ws, i, null, `${esc(ws.studentName(i))}${question}${surprise}`)}
      ${closest ? side('Closest other answer', ws, closest[0], null, `only ${closenessLabel(best).toLowerCase()} · ${esc(ws.studentName(closest[0]))}`) : ''}
    </div>
    ${decisionsHtml(OUTLIER_DECISIONS(ws))}
    ${left(list.length, ws)}`;
}

export function renderFlaggedTab(body, ws) {
  const { shown, open } = tabsOf(ws);
  const help = `<span hidden data-computer="${shown.map((k) => TOOL_OF_KIND[k]).join(' ')}"></span>`;
  if (!ws.hasMeaning) {
    body.innerHTML = `${help}${readyLineHtml(ws, 'The computer compares each answer with the answers closest to it.', { waiting: true, rows: 6 })}`;
    return;
  }
  const codes = ws.project.codes.countsByStudent((id) => ws.studentOf(id));
  if (ws.challengeCode && !codes.some((c) => c.code === ws.challengeCode)) ws.challengeCode = null;
  const code = ws.challengeCode ?? codes[0]?.code ?? null;
  ws.challengeCode = code;
  const patterns = checkablePatterns(ws);
  // A pattern is checked first when there is one, until a code is picked.
  if (!ws.checkPicked || !patterns.some((p) => p.id === ws.checkPattern)) ws.checkPattern = ws.checkPicked && ws.checkPattern === null ? null : patterns[0]?.id ?? null;
  const pattern = open === FLAG_KINDS.SUGGESTIONS ? patterns.find((p) => p.id === ws.checkPattern) ?? null : null;
  const lists = listsOf(ws, code);
  const sample = pattern ? patternItems(ws, pattern) : null;
  if (pattern) lists[FLAG_KINDS.SUGGESTIONS] = sample.filter((x) => !(ws.answers[x.index].id in (pattern.checked ?? {})));
  const tabs = tabsHtml(ws, shown, open, lists);
  let panel;
  if (pattern) {
    panel = codePicker(ws, codes, code, patterns, pattern) + patternHtml(ws, pattern, sample);
  } else if (open === FLAG_KINDS.OUTLIERS) {
    panel = outlierHtml(ws, lists[FLAG_KINDS.OUTLIERS]);
  } else if (!code) {
    const step = ws.routeNav.nameOf(['readCode'], 'the coding step');
    panel = `<div class="empty"><p>No codes yet. Code some answers in ${step} first.</p><button class="btn go" id="toRead">Go to ${step}</button></div>`;
  } else {
    const whole = lists.together.length
      ? `<p data-help="">${plural(lists.together.length, 'student')} got this code from the file's codes column, which codes the whole student. For each, the computer uses the one answer closest to the code's other answers.</p>`
      : '';
    panel = codePicker(ws, codes, code, open === FLAG_KINDS.SUGGESTIONS ? patterns : []) + whole + (open === FLAG_KINDS.SUGGESTIONS
      ? suggestionHtml(ws, code, lists[FLAG_KINDS.SUGGESTIONS], hiddenFirst(ws), lists.source)
      : negativeHtml(ws, code, lists[FLAG_KINDS.NEGATIVE], lists.codedCount, hiddenFirst(ws), lists.spread));
  }
  const misled = pattern ? '' : `<p class="small misleadLine">${esc(misleadLine(TOOL_OF_KIND[open]))}</p>`;
  body.innerHTML = `${help}${tabs}<div class="flagPanel" role="region" aria-label="${tabName(ws, open)}">${misled}${panel}</div>`;
  wire(body, ws, open, code, lists, pattern);
}

// A decision on the Suggestions tab. In the random sample the person
// decided before seeing the computer's view, so the code is theirs, and
// the decision counts towards how often the two agreed.
function decideSuggestion(ws, code, belongs, why, item, lists) {
  const sample = lists.source?.kind === 'sample';
  if (sample) {
    ws.sampleLog ??= new Map();
    if (!ws.sampleLog.has(code)) ws.sampleLog.set(code, []);
    ws.sampleLog.get(code).push({ added: belongs, suggested: wouldSuggest(item) });
  }
  ws.decideClose(belongs, why, item, sample ? { suggested: false, step: 'Pattern confirmation, random sample' } : {});
  if (sample && lists[FLAG_KINDS.SUGGESTIONS].length === 1) {
    const a = agreement(ws.sampleLog.get(code));
    ws.project.history.add(`Pattern confirmation, “${code}”: random sample of ${plural(a.decided, 'answer')} (seed ${ws.project.computerTools.seed}); added the code to ${a.added}, the computer would have suggested ${a.suggested}, agreed on ${a.agreed}`);
    ws.save();
  }
}

// Non-answer pressed: the answer stays where it was, the box beside it
// says what happened, and Next answer moves on (the same frame as every
// other decision here). The top bar's Undo takes it back, like any change.
function setAside(ws, open, listKey, first, lists, body) {
  if (!first) return;
  const index = first.index ?? first.i;
  const same = ws.setNonAnswer(index);
  const others = same.length - 1;
  const what = others ? `This answer and ${plural(others, 'other')} in the same words are set aside as non-answers.` : 'This answer is set aside as a non-answer.';
  const box = `<div class="flagSide revealedSide" role="status"><h3 class="small">${esc(what)}</h3><p>Every computer tool now leaves ${others ? 'them' : 'it'} out. In coding ${others ? 'they show' : 'it shows'} as usual, marked not relevant.</p></div>`;
  const decisions = open === FLAG_KINDS.OUTLIERS ? OUTLIER_DECISIONS(ws) : open === FLAG_KINDS.NEGATIVE ? NEGATIVE_DECISIONS(listKey) : SUGGESTION_DECISIONS;
  ws.flagShown = {
    key: shownKey(ws, open, listKey),
    lead: open === FLAG_KINDS.SUGGESTIONS ? sourceLine(ws, listKey, lists.source ?? {}) : $('.whyThisOne', body)?.outerHTML ?? '',
    html: `<div class="flagPair">${side('Non-answer', ws, index, open === FLAG_KINDS.OUTLIERS ? null : listKey, esc(ws.studentName(index)))}${box}</div>`,
    note: null,
    after: left(lists[open].length, ws),
    decisions,
    chosen: 'nonAnswer',
  };
  ws.save();
  ws.focusNext('flagNext');
  ws.render();
  ws.say(what);
}

function wire(body, ws, open, code, lists, pattern) {
  const tool = ws.routeNav.step?.tool;
  for (const button of $$('[data-flag-kind]', body)) {
    button.onclick = () => {
      ws.flagShown = null;
      ws.flagChoice = { tab: ws.tab, tool, kind: button.dataset.flagKind };
      ws.closeFor = null;
      ws.focusNext(`flag-${button.dataset.flagKind}`);
      ws.render();
    };
  }
  $('#toRead', body)?.addEventListener('click', () => ws.showTab('code'));
  const picker = $('#challengeCode', body);
  if (picker) {
    picker.onchange = () => {
      ws.checkPicked = true;
      ws.flagShown = null;
      if (picker.value.startsWith(PATTERN_PREFIX)) ws.checkPattern = picker.value.slice(PATTERN_PREFIX.length);
      else { ws.checkPattern = null; ws.challengeCode = picker.value; }
      ws.focusNext('challengeCode');
      ws.render();
    };
  }
  for (const button of $$('[data-uses]', body)) button.addEventListener('click', () => openUses(ws, button.dataset.uses, button));
  $('#toDetection', body)?.addEventListener('click', (event) => ws.routeNav.open(Number(event.currentTarget.dataset.step), ws));
  const why = () => $('#flagWhy', body)?.value ?? '';
  const first = lists[open][0];
  const skip = () => {
    if (!first) return;
    skippedSet(ws, open, pattern ? PATTERN_PREFIX + pattern.id : open === FLAG_KINDS.OUTLIERS ? null : code).add(first.index ?? first.i);
    ws.focusNext('flagSkip');
    ws.render();
  };
  // Once decided, what was hidden opens beside the same answer (Ane, 8 Dec).
  const reveal = (decision, chosen) => {
    if (!hiddenFirst(ws) || !first) return;
    let answer;
    let box;
    let text;
    if (open === FLAG_KINDS.SUGGESTIONS) {
      const suggested = sampleMode(ws) ? wouldSuggest(first) : true;
      const how = first.nearest === null ? 'close to the definition' : `${closenessLabel(first.similarity).toLowerCase()} to the coded answer from ${ws.studentName(first.nearest).toLowerCase()}`;
      text = sampleMode(ws) ? `The computer ${suggested ? 'would have suggested it' : 'would not have suggested it'}${first.nearest === null ? '' : `: ${how}`}.` : `The computer found it ${how}.`;
      answer = side(decision ? `Coded “${esc(code)}”` : 'Not coded', ws, first.index, code, sameNote(ws, first));
      box = first.nearest === null
        ? revealedSide(esc(text), '')
        : `<div class="flagSide revealedSide" role="status"><h3 class="small">${esc(text)}</h3><p>${markedHtml(ws, ws.answer(first.nearest), code)}</p><small class="small">${esc(ws.studentName(first.nearest))}</small></div>`;
    } else {
      text = `The computer found it the furthest from the rest of “${code}”.`;
      answer = side(decision ? `Coded “${esc(code)}”` : `Removed “${esc(code)}”`, ws, first.index, code, esc(ws.studentName(first.index)));
      box = revealedSide(esc(text), '');
    }
    const lead = open === FLAG_KINDS.SUGGESTIONS ? sourceLine(ws, code, lists.source ?? {}) : $('.whyThisOne', body)?.outerHTML ?? '';
    const decisions = open === FLAG_KINDS.SUGGESTIONS ? SUGGESTION_DECISIONS : NEGATIVE_DECISIONS(code);
    ws.flagShown = { key: shownKey(ws, open, code), lead, html: `<div class="flagPair">${answer}${box}</div>`, note: null, whyAbove: true, after: left(lists[open].length, ws), decisions, chosen };
    ws.focusNext('flagNext');
    ws.render();
    ws.say(text);
  };
  // Design round 42: a pattern's name, fits or not; then whether the
  // answer was in the cluster is shown, and at the end the result is kept.
  const decidePattern = (fits) => {
    const id = ws.answers[first.index].id;
    pattern.checked ??= {};
    const decidedBefore = patternItems(ws, pattern).filter((x) => ws.answers[x.index].id in pattern.checked).length;
    // Backlog 5.6: the sample is fixed at the first decision.
    if (!pattern.sample) {
      const drawn = patternItems(ws, pattern);
      freezeSample(pattern, drawn, (i) => ws.answers[i].id);
      if (typeof drawn.heldOut === 'boolean') pattern.heldOut = drawn.heldOut;
    }
    pattern.checked[id] = fits;
    const where = first.inside ? 'In the cluster' : 'Not in the cluster';
    const agree = fits === first.inside;
    const said = fits ? `You said it fits “${pattern.name}”.` : 'You said it doesn’t fit.';
    const text = `${where}. ${said}`;
    if (lists[FLAG_KINDS.SUGGESTIONS].length === 1) {
      const fit = patternFit(patternDecided(ws, pattern, patternItems(ws, pattern)));
      const sample = patternItems(ws, pattern);
      pattern.heldOut = Boolean(sample.heldOut);
      ws.project.history.add(`Pattern confirmation, ${patternResultLine(pattern, fit)} (blind sample of ${fit.inside.of + fit.outside.of} answers to the same question, seed ${ws.project.computerTools.seed}; the cluster’s half from ${insideWords(sample)})`);
    }
    // The answer stays, the box beside it opens; a note is asked for
    // where your reading and the cluster differ.
    const sample = patternItems(ws, pattern);
    ws.flagShown = {
      key: shownKey(ws, FLAG_KINDS.SUGGESTIONS, PATTERN_PREFIX + pattern.id),
      lead: patternLead(ws, pattern, sample, decidedBefore),
      html: `<div class="flagPair">${side('Answer', ws, first.index, null, esc(ws.studentName(first.index)))}${revealedSide(where, `${esc(said)} ${agree ? 'Your reading and the cluster agree.' : 'Your reading and the cluster differ.'}`)}</div>`,
      note: `Pattern confirmation, “${pattern.name}”: ${ws.studentName(first.index)} ${fits ? 'fits' : 'doesn’t fit'} (${where.toLowerCase()})`,
      after: left(lists[FLAG_KINDS.SUGGESTIONS].length, ws),
      decisions: PATTERN_DECISIONS(pattern.name),
      chosen: fits ? 'patternFits' : 'patternNot',
    };
    ws.save();
    ws.focusNext(agree ? 'flagNext' : 'flagWhy');
    ws.render();
    ws.say(text);
  };
  const actions = {
    patternFits: () => decidePattern(true),
    patternNot: () => decidePattern(false),
    addCode: () => { decideSuggestion(ws, code, true, why(), first, lists); reveal(true, 'addCode'); },
    notThis: () => { decideSuggestion(ws, code, false, why(), first, lists); reveal(false, 'notThis'); },
    keepCode: () => { ws.decideUnlike(true, why(), first); reveal(true, 'keepCode'); },
    negativeCase: () => { ws.decideUnlike('negative', why(), first); reveal(true, 'negativeCase'); },
    removeCode: () => { ws.decideUnlike(false, why(), first); reveal(false, 'removeCode'); },
    flagNext: () => {
      const note = ws.flagShown?.note;
      const typed = why().trim();
      if (note && typed) { ws.project.history.add(`${note}: ${typed}`); ws.save(); }
      ws.flagShown = null;
      ws.focusNext(pattern ? 'patternFits' : open === FLAG_KINDS.NEGATIVE ? 'keepCode' : 'addCode');
      ws.render();
    },
    outlierOpen: () => { ws.go(first.i); ws.focusNext('quote'); ws.openStepWithTab('code'); },
    outlierRead: () => { ws.markRead(first.i); ws.save(); ws.focusNext('outlierRead'); ws.render(); ws.say('Marked as read.'); },
    nonAnswer: () => setAside(ws, open, pattern ? PATTERN_PREFIX + pattern.id : open === FLAG_KINDS.OUTLIERS ? null : code, first, lists, body),
    flagSkip: skip,
  };
  for (const [id, act] of Object.entries(actions)) {
    const button = $(`#${id}`, body);
    if (button) button.onclick = act;
  }
  for (const b of body.querySelectorAll('[data-half]')) {
    b.onclick = () => {
      const half = Number(b.dataset.half);
      if (!pattern || pattern.sample || (pattern.half ?? PATTERN_HALF) === half) return;
      pattern.half = half;
      delete pattern.bar; // the bar was set for the other size
      ws.project.history.add(`Pattern confirmation, “${pattern.name}”: ${half} answers from the cluster and ${half} from outside it, chosen before the first answer`);
      ws.focusNext(`half-${half}`);
      ws.changed();
    };
  }
  wirePatternTest(body, ws, pattern);
  const barField = $('#patternBar', body);
  if (barField && pattern) {
    const sample = patternItems(ws, pattern);
    $('#setPatternBar', body)?.addEventListener('click', () => setPatternBar(ws, pattern, sample, barField.value));
    if (pattern.bar) barField.onchange = () => setPatternBar(ws, pattern, sample, barField.value);
  }
  const field = $('#flagWhy', body);
  if (field) {
    field.onkeydown = (event) => {
      if (event.key === 'Escape') field.blur();
      if (event.key === 'Enter' && $('#flagNext', body)) { event.preventDefault(); $('#flagNext', body).click(); }
    };
  }
  // Round 76: one meaning per key. Y and N decide and keep you in the
  // list; Delete removes a code (Ctrl+Z undoes it); Enter opens.
  const press = (...ids) => () => {
    const button = ids.map((id) => $(`#${id}`, body)).find(Boolean);
    if (!button) return false;
    button.click();
  };
  document.onkeydown = keyHandler({
    yes: press('addCode', 'keepCode', 'patternFits'),
    no: press('notThis', 'outlierRead', 'patternNot'),
    remove: press('removeCode'),
    open: press('outlierOpen'),
    next: press('flagSkip', 'flagNext'),
    negativeCase: press('negativeCase'),
    nonAnswer: press('nonAnswer'),
  });
}

// The guidelines round (8 Dec): on a laptop the step's patterns and codes
// are listed in the list of steps (ui/stepThings.js) in place of the
// "Pattern or code to check" dropdown, which stays for narrow windows.
// Patterns first, the one with most left to check on top; then the codes,
// most students first. A code's check has no end, so it says how many
// students have it instead of how far it is.
const THING_PATTERN = 'pattern:';
const THING_CODE = 'code:';

export function flagThings(ws) {
  if (!ws.hasMeaning) return [];
  const { open } = tabsOf(ws);
  if (open === FLAG_KINDS.OUTLIERS) return [];
  const book = ws.project.categories;
  const codes = ws.project.codes.countsByStudent((id) => ws.studentOf(id));
  const patterns = open === FLAG_KINDS.SUGGESTIONS ? checkablePatterns(ws) : [];
  const onPattern = patterns.some((p) => p.id === ws.checkPattern);
  const most = Math.max(1, ...codes.map((c) => c.students));
  const patternThings = patterns.map((p) => {
    const sample = patternItems(ws, p);
    const checked = sample.filter((x) => ws.answers[x.index].id in (p.checked ?? {})).length;
    return { id: THING_PATTERN + p.id, nameHtml: `Pattern “${esc(p.name)}”`, count: `${checked} of ${sample.length}`, share: [checked, sample.length], colour: null, left: sample.length - checked, current: onPattern && ws.checkPattern === p.id };
  }).sort((a, b) => (a.left === 0) - (b.left === 0));
  const codeThings = codes.map((c) => {
    const holder = book.categoryOf(c.code);
    return { id: THING_CODE + c.code, nameHtml: holder ? hlName(holder, esc(c.code)) : esc(c.code), count: plural(c.students, 'student'), share: [c.students, most], colour: holder?.colour ?? null, left: null, current: !onPattern && ws.challengeCode === c.code };
  });
  return [...patternThings, ...codeThings];
}

export function pickFlagThing(ws, id, container) {
  ws.checkPicked = true;
  ws.flagShown = null;
  if (id.startsWith(THING_PATTERN)) ws.checkPattern = id.slice(THING_PATTERN.length);
  else { ws.checkPattern = null; ws.challengeCode = id.slice(THING_CODE.length); }
  ws.render();
  // Cause D (keys walk, 8 Dec): the press moves into the work, as on the
  // other steps, so a screen reader hears the answer to decide on.
  const work = container.querySelector('#tabBody [data-focus="flagAnswer"], #tabBody [data-focus="closeEnd"]');
  (work ?? container.querySelector(`[data-thing="${CSS.escape(id)}"]`))?.focus({ preventScroll: !work });
}
