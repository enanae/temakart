// Codebook: every code with its card (epic A1, option B of the code card
// sketch, locked by Ane on 4 December 2026). The list on the left shows
// which codes are defined; the card on the right holds the name,
// definition, example and coding rule, and is where a code is renamed,
// merged or split. Each change goes to the audit trail.
import { $, $$, esc } from '../dom.js';
import { attachCodeSuggest } from '../codeSuggest.js';
import { METHODS } from '../../core/methods.js';
import { plural } from '../plural.js';
import { memoBlockHtml } from '../memoBlock.js';
import { shownHtml } from '../shownText.js';
import { partsDecorator } from './parts.js';
import { searchedWith } from '../../core/closeToCode.js';
import { showHowItReads } from './howItReads.js';

// Epic A4: "Bring in a codebook" opens a file picker; the file is read in
// this browser like the interview file, and only the codes, definitions,
// rules and matched example answers are kept. A REFI-QDA codebook (.qdc)
// from NVivo, ATLAS.ti, MAXQDA or QualCoder is read the same way.
const BRING_IN = `<label class="btn small make fileBtn">Import a codebook
    <input type="file" id="codebookFile" data-focus="bringInBook" accept=".xlsx,.xls,.ods,.csv,.qdc" class="srOnly"></label>`;

// Epic F1: "Share the codebook" opens a panel that says what the file
// holds and saves it to the person's downloads.
function shareButton(ws) {
  const open = ws.bookPanel === 'share';
  return `<button class="btn small${open ? ' on' : ''}" id="shareBook" data-focus="panel-share" aria-expanded="${open}">Share the codebook</button>`;
}

function sharePanel(ws) {
  if (ws.bookPanel !== 'share') return '';
  const { codes, memos, quoting, ownDecided } = ws.shareSummary();
  const tick = quoting ? `<label class="toggle"><input type="checkbox" id="shareQuoting" data-focus="shareQuoting"${ws.shareQuoting ? ' checked' : ''}> Also put in the ${plural(quoting, 'memo')} that ${quoting === 1 ? 'quotes' : 'quote'} an answer</label>
    <p class="small">Left out unless you tick it. The file says which you chose.</p>` : '';
  return `<div class="bookForm sharePanel" role="group" aria-labelledby="shareTitle">
    <h3 id="shareTitle">A codebook file for a second coder</h3>
    <p>It holds your ${plural(codes, 'code')} with their definitions and coding rules, the answer id of each example, your de-identification decisions${memos ? `, your method settings and ${plural(memos, 'memo')} on codes` : ' and your method settings'}. Each de-identified word is named only by a fingerprint, so the words themselves stay out. It never holds interview text, which codes you applied to which answers, or the computer’s readings of the answers.</p>
    ${tick}
    ${ownDecided ? `<p class="small">${plural(ownDecided, 'word or phrase', 'words or phrases')} you typed in yourself on the De-identify step cannot go in without the words themselves. Tell your partner which, so they can add them.</p>` : ''}
    <p data-help="Share with a second coder">Your partner opens the same interview file in their own browser and brings this file in on the Codebook step. A fingerprint of the interview file goes with it, so their app can check that you both have the same file.</p>
    <div class="nav"><button class="btn small make" id="shareSave" data-focus="shareSave">Export the codebook</button><button class="btn small" id="shareCancel" data-focus="shareCancel">Cancel</button></div>
  </div>`;
}

// The route's name for the coding step.
const coding = (ws) => ws.routeNav.nameOf(['readCode'], 'the coding step');

function reportHtml(ws) {
  const r = ws.bookReport;
  if (!r) return '';
  if (r.saved) return `<div class="notice" role="status"><span>Saved “${esc(r.saved)}” to your downloads. Send it to your partner, who imports it on the Codebook step.</span><button class="btn small" id="reportClose" data-focus="reportClose">Close</button></div>`;
  if (r.error) return `<div class="notice" role="alert"><span>The codebook could not be read: ${esc(r.error)}</span><button class="btn small" id="reportClose" data-focus="reportClose">Close</button></div>`;
  const parts = [`Imported ${plural(r.codes, 'code')} from “${esc(r.fileName)}”${r.added ? `, ${r.added} of them new` : ''}.`];
  // An example is kept only when its words appear in exactly one answer.
  if (r.examplesFound) parts.push(`${plural(r.examplesFound, 'example')} matched to an answer in this file.`);
  if (r.examplesMissing) parts.push(`${plural(r.examplesMissing, 'example')} did not match exactly one answer in this file, so ${r.examplesMissing === 1 ? 'it was' : 'they were'} left out; you can choose one in the codebook entry.`);
  if (r.groups) parts.push(`${plural(r.groups, 'group of codes', 'groups of codes')} in it ${r.groups === 1 ? 'was' : 'were'} not imported; group your codes into categories on their own step.`);
  if (r.kept.length) parts.push(`Your own text was kept for the ${r.kept.map(esc).join(', ')}.`);
  if (r.deid?.applied) parts.push(`${plural(r.deid.applied, 'de-identification decision')} came with it and now show in your answers.`);
  if (r.deid?.kept) parts.push(`You had already decided about ${plural(r.deid.kept, 'word')} it covers, so your own decisions were kept.`);
  if (r.otherFile) parts.push('It was made with a different interview file, or another version of it. Check with your partner that you both have the same file before you code.');
  if (r.otherMethod) parts.push(`It was made for ${esc(r.otherMethod)}; your project uses another method.`);
  return `<div class="notice" role="status"><span>${parts.join(' ')}</span><button class="btn small" id="reportClose" data-focus="reportClose">Close</button></div>`;
}
const PANELS = {
  answers: 'See its answers',
  example: 'Choose another example',
  merge: 'Merge with another code',
  split: 'Split: move some answers',
  versions: 'Earlier versions',
  close: 'Find answers close to this code',
};

const when = (time) => new Date(time).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

function students(ws, code) {
  return new Set(ws.project.codes.answersWith(code).map((id) => ws.studentOf(id))).size;
}

function isDefined(ws, code) { return Boolean(ws.project.codeCards.of(code).definition); }

function codeList(ws, shown) {
  const counts = ws.project.codeNames()
    .map((code) => ({ code, students: students(ws, code) }))
    .sort((a, b) => b.students - a.students || a.code.localeCompare(b.code));
  const row = ({ code, students: n }) => {
    const on = code === shown;
    return `<button class="bookRow${on ? ' on' : ''}" data-book="${esc(code)}" data-focus="book-${esc(code)}" aria-pressed="${on}">
      <b>${esc(code)}</b><span class="small">${plural(n, 'student')}</span></button>`;
  };
  const rows = groupedRows(ws, counts, shown, row);
  const undefinedCount = counts.filter(({ code }) => !isDefined(ws, code)).length;
  const note = undefinedCount ? `${plural(undefinedCount, 'code')} still ${undefinedCount === 1 ? 'needs' : 'need'} a definition. ${ws.keepsCodebook() ? 'Defining them helps before you hand the codebook to a second coder.' : 'A definition also helps find answers close to the code.'}` : 'Every code has a definition.';
  return `<div class="bookList" data-arrows role="group" aria-labelledby="bookCount"><h2 id="bookCount">${plural(counts.length, 'code')}</h2><p class="small" id="bookNote">${note}</p>${rows}</div>`;
}

// Re-entry walk (6 Dec): 91 codes in one flat list were five to seven
// screens. With categories, the list follows them, each a fold that opens
// on the code shown; codes in no category come last.
function groupedRows(ws, counts, shown, row) {
  const book = ws.project.categories;
  if (!book.top.length) return counts.map(row).join('');
  const inCategory = (category) => new Set(book.allCodes(category).map((c) => c.toLocaleLowerCase()));
  const fold = (name, list, colour = null) => {
    if (!list.length) return '';
    const open = list.some((c) => c.code === shown);
    return `<details class="bookGroup"${open ? ' open' : ''}><summary>${colour ? `<span class="swatch" style="background:var(${esc(colour)})"></span>` : ''}<b>${esc(name)}</b> <span class="small">${plural(list.length, 'code')}</span></summary>${list.map(row).join('')}</details>`;
  };
  const placed = new Set();
  const groups = book.top.map((category) => {
    const names = inCategory(category);
    const list = counts.filter((c) => names.has(c.code.toLocaleLowerCase()));
    for (const c of list) placed.add(c.code);
    return fold(category.name, list, category.colour);
  });
  const loose = counts.filter((c) => !placed.has(c.code));
  return groups.join('') + fold('In no category yet', loose);
}

// code: mark the parts of the answer that have it (design round 6).
function answerLine(ws, id, code = null) {
  const i = ws.indexById.get(id);
  if (i === undefined) return null;
  const answer = ws.answer(i);
  const decorate = code ? partsDecorator(ws, answer, { open: code, sentences: false, only: code }) : undefined;
  return { i, html: shownHtml(ws.project, answer, decorate), who: ws.studentName(i) };
}

function exampleBox(ws, code) {
  const example = answerLine(ws, ws.project.codeCards.of(code).example);
  if (!example) return '<div class="example small">No example yet. Choose one of the answers that have this code.</div>';
  return `<div class="example"><span class="t">${example.html}</span> <small>${esc(example.who)}</small></div>`;
}

// The code's answers, each with one button: open it, or use it as the
// example.
function answerList(ws, code, mode) {
  const all = ws.project.codes.answersWith(code);
  const ids = mode === 'suggested' ? ws.project.suggested.answersFrom(code, all) : all;
  const lines = ids.map((id) => answerLine(ws, id, code)).filter(Boolean);
  const action = mode === 'example' ? 'Use as the example' : `Open in ${coding(ws)}`;
  return `<div class="bookAnswers">${lines.map(({ i, html, who }, k) => `<div class="bookAnswer"><p><span class="t">${html}</span> <small>${esc(who)}</small></p>
      <button class="btn small ${mode === 'example' ? 'make' : 'go'}" data-${mode === 'example' ? 'example' : 'go'}="${i}" data-focus="${mode}-${k}">${action}</button></div>`).join('')}</div>`;
}

// Design round 30: how many answers got the code from a computer
// suggestion, with a way to see them and to take them all back.
function suggestedLine(ws, code) {
  const all = ws.project.codes.answersWith(code);
  const from = ws.project.suggested.answersFrom(code, all).length;
  if (!from) return '';
  const open = ws.bookPanel === 'suggested';
  return `<div class="changeLine"><p class="small" tabindex="-1" data-focus="suggestedLine">${plural(all.length, 'answer')}: ${all.length - from} coded by you, ${from} applied from suggestions</p>
    <div class="nav"><button class="btn small show${open ? ' on' : ''}" data-panel="suggested" data-focus="panel-suggested" aria-expanded="${open}">Show the ${from}</button><button class="btn small away" id="removeSuggested" data-focus="removeSuggested">Remove the ${from}</button></div></div>
    ${open ? answerList(ws, code, 'suggested') : ''}`;
}

// A2: when the definition or rule last changed, and which answers were
// coded before that, so they can be rechecked.
function changeLine(ws, code) {
  const change = ws.project.codeCards.lastChange(code);
  if (change === null) return '';
  const before = ws.project.codedBeforeChange(code).length;
  const earlier = ws.project.codeCards.earlier(code).length;
  const status = before ? `${plural(before, 'answer')} coded before that` : 'every answer was coded or rechecked after that';
  const recheckOpen = ws.bookPanel === 'recheck';
  const buttons = [
    before ? `<button class="btn small show${recheckOpen ? ' on' : ''}" data-panel="recheck" data-focus="panel-recheck" aria-expanded="${recheckOpen}">Recheck ${plural(before, 'answer')}</button>` : '',
    earlier ? panelButton(ws, 'versions', code) : '',
  ].join('');
  return `<div class="changeLine"><p class="small" tabindex="-1" data-focus="recheckDone">Definition or rule last changed ${esc(when(change))} · ${status}</p>${buttons ? `<div class="nav">${buttons}</div>` : ''}</div>`;
}

function recheckList(ws, code) {
  const lines = ws.project.codedBeforeChange(code).map((id) => answerLine(ws, id)).filter(Boolean);
  return `<div class="bookForm"><p class="small">These answers got “${esc(code)}” before the definition or rule last changed. Does the code still fit?</p>
    <div class="bookAnswers">${lines.map(({ i, html, who }, k) => `<div class="bookAnswer"><p><span class="t">${html}</span> <small>${esc(who)}</small></p>
      <div class="nav"><button class="btn small decide" data-fits="${i}" data-focus="recheck-${k}">Still fits</button><button class="btn small go" data-go="${i}" data-focus="recheckGo-${k}">Open in ${coding(ws)}</button></div></div>`).join('')}</div></div>`;
}

function versionList(ws, code) {
  const none = '<span class="small">none</span>';
  const rows = ws.project.codeCards.earlier(code).map((v) => `<div class="version"><b class="small">${esc(when(v.at))}</b>
      <p><span class="small">Definition:</span> ${v.definition ? esc(v.definition) : none}</p>
      <p><span class="small">Coding rule:</span> ${v.rule ? esc(v.rule) : none}</p></div>`).join('');
  return `<div class="bookForm"><p class="small">Earlier versions, newest first.</p>${rows}</div>`;
}

// Design round 14: the answers closest in meaning to the code, from its
// definition and its answers, each with Apply code and Open. A list to read
// from, never a verdict, so there is no cut-off and no score.
const CLOSE_STATES = {
  waiting: (ws) => `<p class="small" tabindex="-1" data-focus="closeLede">Answers close to a code can be found once the similar answers are ready.</p>${ws.meaningStatus.slot()}`,
  empty: (ws, code) => `<p class="small" tabindex="-1" data-focus="closeLede">Write a definition above, or apply “${esc(code)}” to an answer, first. The search uses those; a code's name alone says too little.</p>`,
  reading: () => '<p class="small" role="status" tabindex="-1" data-focus="closeLede">Reading the definition with the embedding model, in this browser.</p>',
  failed: (ws, code, search) => `<p class="formError" role="alert" tabindex="-1" data-focus="closeLede">The search did not work: ${esc(search.error)}</p>`,
  ready: (ws, code, search) => closeList(ws, code, search),
};

function closePanel(ws, code) {
  const search = ws.closeSearch;
  if (!search || search.code !== code) return '';
  return `<div class="bookForm">${CLOSE_STATES[search.state](ws, code, search)}</div>`;
}

function closeList(ws, code, search) {
  const has = new Set(ws.project.codes.answersWith(code));
  const open = search.hits.filter(({ index }) => !has.has(ws.answer(index).id));
  const shown = open.slice(0, search.shown);
  const more = Math.min(10, open.length - shown.length);
  const changed = search.definition !== ws.project.codeCards.of(code).definition.trim()
    ? '<p class="small">The definition has changed since this search. <button class="btn small go" id="closeAgain" data-focus="closeAgain">Search again</button></p>' : '';
  const cards = shown.map(({ index }, k) => {
    const { html, who } = answerLine(ws, ws.answer(index).id);
    return `<div class="bookAnswer"><p><span class="t">${html}</span> <small>${esc(who)}</small></p>
      <div class="nav"><button class="btn small make" data-apply-close="${index}" data-focus="closeApply-${k}">Apply code “${esc(code)}”</button><button class="btn small go" data-go="${index}" data-focus="closeGo-${k}">Open in ${coding(ws)}</button></div></div>`;
  }).join('');
  return `<p class="small" tabindex="-1" data-focus="closeLede">Answers without “${esc(code)}”, closest in meaning to ${searchedWith(Boolean(search.definition), search.coded)} first.</p>
    <div class="nav"><button class="btn small show" id="closeHow" data-focus="closeHow">How the computer reads</button></div>
    <p data-help="Answers close to a code">The embedding model reads them in this browser. It ranks, it does not judge: read each answer before you apply the code.</p>
    ${changed}
    <div class="bookAnswers">${cards}</div>
    ${more > 0 ? `<button class="btn small" id="moreClose" data-focus="moreClose">Show ${more} more</button>` : ''}`;
}

function mergePanel(ws, code) {
  const others = ws.project.codeNames().filter((c) => c !== code).map((c) => ({ code: c, students: students(ws, c) }));
  if (!others.length) return '<p class="small">There is no other code to merge with yet.</p>';
  const answers = ws.project.codes.answersWith(code).length;
  return `<form class="bookForm" id="mergeForm">
    <label class="small label" for="mergeInto">Merge “${esc(code)}” into</label>
    <select class="field" id="mergeInto" data-focus="mergeInto">${others.map((c) => `<option value="${esc(c.code)}">${esc(c.code)} (${plural(c.students, 'student')})</option>`).join('')}</select>
    <div class="nav"><button class="btn small make" type="submit" data-focus="mergeGo">Merge ${plural(answers, 'answer')}</button><button class="btn small" type="button" id="mergeCancel">Cancel</button></div>
    <p data-help="Merge">The code you merge into keeps its own definition and rule. Its empty fields are filled from “${esc(code)}”, and the audit trail says what was not kept.</p>
  </form>`;
}

function splitPanel(ws, code) {
  const lines = ws.project.codes.answersWith(code).map((id) => [id, answerLine(ws, id, code)]).filter(([, line]) => line);
  return `<form class="bookForm" id="splitForm">
    <p class="small">Tick the answers that belong to a new or another code.</p>
    <div class="bookAnswers">${lines.map(([id, { html, who }], k) => `<label class="pickAnswer"><input type="checkbox" value="${esc(id)}" data-focus="split-${k}"><span><span class="t">${html}</span> <small>${esc(who)}</small></span></label>`).join('')}</div>
    <label class="small label" for="splitTo">Move to</label>
    <input class="field" id="splitTo" data-focus="splitTo" placeholder="A new code, or one you have" autocomplete="off">
    <p class="formError" id="splitError" role="alert"></p>
    <div class="nav"><button class="btn small make" type="submit" id="splitGo" data-focus="splitGo">Move 0 answers</button><button class="btn small" type="button" id="splitCancel">Cancel</button></div>
  </form>`;
}

function panelBody(ws, code) {
  switch (ws.bookPanel) {
    case 'answers': return answerList(ws, code, 'answers');
    case 'example': return answerList(ws, code, 'example');
    case 'merge': return mergePanel(ws, code);
    case 'split': return splitPanel(ws, code);
    case 'recheck': return recheckList(ws, code);
    case 'versions': return versionList(ws, code);
    case 'close': return closePanel(ws, code);
    default: return '';
  }
}

function panelButton(ws, panel, code) {
  const hasExample = Boolean(ws.project.codeCards.of(code).example);
  const label = {
    answers: `See its ${plural(ws.project.codes.answersWith(code).length, 'answer')}`,
    example: hasExample ? PANELS.example : 'Choose an example',
  }[panel] ?? PANELS[panel];
  const open = ws.bookPanel === panel;
  // Look and feel review (6 Dec): the eye means show or hide. Merge and
  // Split open a small form whose own button does the change, so they are
  // plain buttons; the change inside keeps its colour.
  const style = panel === 'example' && !hasExample ? 'make' : ['merge', 'split'].includes(panel) ? 'plain' : 'show';
  return `<button class="btn small ${style}${open ? ' on' : ''}" data-panel="${panel}" data-focus="panel-${panel}" aria-expanded="${open}">${esc(label)}</button>`;
}

function categoryLine(ws, code) {
  const category = ws.project.categories.categoryOf(code);
  const where = category ? `in the category <span class="swatch" style="background:var(${category.colour})"></span> ${esc(category.name)}` : 'not in a category yet';
  return `<p class="small">${plural(students(ws, code), 'student')} · ${where}</p>`;
}

// Epic H8: a code started from a computer suggestion says so on its card.
const originLine = (origin) => (origin ? `<p class="small cardOrigin">Started from a computer suggestion: ${esc(origin)}</p>` : '');

function card(ws, code) {
  const { definition, rule } = ws.project.codeCards.of(code);
  return `<div class="codeCard">
    <label class="cardField"><span>Name</span>
      <input class="field" id="cardCodeField" data-focus="cardCodeField" value="${esc(code)}" autocomplete="off" aria-describedby="nameError"></label>
    <p class="formError" id="nameError" role="alert"></p>
    ${originLine(ws.project.codeCards.of(code).origin)}
    <label class="cardField"><span>Definition</span>
      <textarea class="field" data-card="definition" data-focus="card-definition" rows="3" placeholder="What does this code mean? When does an answer get it?">${esc(definition)}</textarea></label>
    <div class="cardField"><span>Example</span>${exampleBox(ws, code)}</div>
    <div class="nav">${panelButton(ws, 'example', code)}</div>
    ${ws.bookPanel === 'example' ? panelBody(ws, code) : ''}
    ${ws.keepsCodebook() || rule ? `<label class="cardField"><span>Coding rule</span>
      <textarea class="field" data-card="rule" data-focus="card-rule" rows="2" placeholder="For borderline answers: when does it count, and when not?">${esc(rule)}</textarea></label>` : ''}
    ${changeLine(ws, code)}
    ${suggestedLine(ws, code)}
    ${['recheck', 'versions'].includes(ws.bookPanel) ? panelBody(ws, code) : ''}
    <div class="cardActs nav">${['merge', 'split', 'answers', 'close'].map((p) => panelButton(ws, p, code)).join('')}</div>
    ${['merge', 'split', 'answers', 'close'].includes(ws.bookPanel) ? panelBody(ws, code) : ''}
    ${categoryLine(ws, code)}
    ${memoBlockHtml({ kind: 'code', ref: code }, ws.memosAbout({ kind: 'code', ref: code }), ws.memoWriting)}
  </div>`;
}

// Epic K3: a deductive or combined method writes codes into the codebook
// before coding, from theory or a framework.
function defineHtml(ws) {
  if (codingWordsGroup(ws) === 'inductive') return '';
  return `<form class="newTheme defineCode" id="defineCode">
    <input class="field" id="defineField" data-focus="defineField" placeholder="A code from your theory or framework" aria-label="New code for the codebook" aria-describedby="defineError" autocomplete="off">
    <button class="btn small make" type="submit" data-focus="defineField">Add code</button>
    <p class="formError" id="defineError" role="alert"></p></form>`;
}

const codingWordsGroup = (ws) => METHODS.find(({ id }) => id === ws.project.method?.id)?.group ?? 'inductive';

function wireDefine(body, ws) {
  const form = $('#defineCode', body);
  if (!form) return;
  form.onsubmit = (event) => {
    event.preventDefault();
    try {
      const code = ws.project.defineCode($('#defineField', body).value);
      ws.say(`Code “${code}” added to the codebook.`);
      ws.changed();
      ws.chooseBookCode(code);
      $('#defineField', ws.container)?.focus(); // ready for the next code
    } catch (error) {
      $('#defineError', body).textContent = error.message;
      $('#defineField', body).focus();
    }
  };
}

export function renderCodebookTab(body, ws) {
  const code = ws.shownCode();
  if (!code) {
    // Round 4, R11: a codebook from theory starts here, so it does not send
    // the person to the coding step first.
    const fromTheory = codingWordsGroup(ws) !== 'inductive';
    const how = fromTheory
      ? 'Write the codes from your theory or framework in the field above, one at a time, then write what each one means.'
      : `Codes you add in ${coding(ws)} show here, where you can write what each one means.`;
    body.innerHTML = `${reportHtml(ws)}${defineHtml(ws)}<div class="empty"><h2 class="toolHead">Codebook</h2><p>No codes yet. ${how} If you have a codebook as a spreadsheet, with the columns Code, Definition, Example and Coding rule, you can bring it in.</p>
      <div class="nav">${fromTheory ? '' : `<button class="btn small go" id="toCode" data-focus="toCode">Go to ${coding(ws)}</button>`}${BRING_IN}</div></div>`;
    $('#toCode', body)?.addEventListener('click', () => ws.showTab('code', 'quote'));
    wireBringIn(body, ws);
    wireDefine(body, ws);
    return;
  }
  const head = ws.keepsCodebook()
    ? `<div><h2 class="toolHead">Codebook</h2><span data-help="">What each code means: a definition, an example and a coding rule for borderline answers.</span></div><div class="nav">${BRING_IN}${shareButton(ws)}</div>`
    : '<div><h2 class="toolHead">Your codes</h2><span data-help="">What each code means in your words, its answers and your memos about it.</span></div>';
  body.innerHTML = `${reportHtml(ws)}<div class="cmpTop">${head}</div>
    ${sharePanel(ws)}${defineHtml(ws)}
    <div class="book">${codeList(ws, code)}${card(ws, code)}</div>`;
  wire(body, ws, code);
  wireDefine(body, ws);
}

function wireBringIn(body, ws) {
  const input = $('#codebookFile', body);
  if (!input) return; // no codebook file where the method keeps no codebook
  input.onchange = async () => {
    const [file] = input.files;
    if (file) ws.bringInCodebook(file.name, await file.arrayBuffer());
  };
  $('#reportClose', body)?.addEventListener('click', () => ws.closeBookReport());
}

function wireShare(body, ws) {
  $('#shareBook', body)?.addEventListener('click', () => ws.showBookPanel('share', 'shareSave'));
  $('#shareCancel', body)?.addEventListener('click', () => ws.showBookPanel('share', 'panel-share'));
  $('#shareQuoting', body)?.addEventListener('change', (event) => { ws.shareQuoting = event.target.checked; });
  $('#shareSave', body)?.addEventListener('click', () => ws.shareCodebook());
}

function wireClose(body, ws, code) {
  for (const button of $$('[data-apply-close]', body)) {
    button.onclick = () => ws.applyCode(Number(button.dataset.applyClose), code, button.dataset.focus, 'an answer found close to the code');
  }
  $('#moreClose', body)?.addEventListener('click', () => { ws.closeSearch.shown += 10; ws.focusNext('moreClose'); ws.render(); });
  $('#closeAgain', body)?.addEventListener('click', () => { ws.findCloseToCode(code); ws.focusNext('closeLede'); ws.render(); });
  $('#closeHow', body)?.addEventListener('click', () => showHowItReads(ws));
}

function wire(body, ws, code) {
  wireBringIn(body, ws);
  wireShare(body, ws);
  for (const row of $$('[data-book]', body)) row.onclick = () => ws.chooseBookCode(row.dataset.book);
  for (const button of $$('[data-panel]', body)) {
    const panel = button.dataset.panel;
    const firstFocus = { answers: 'answers-0', example: 'example-0', merge: 'mergeInto', split: 'split-0', recheck: 'recheck-0', versions: 'panel-versions', close: 'closeLede', suggested: 'suggested-0' }[panel];
    button.onclick = () => {
      if (panel === 'close' && ws.bookPanel !== 'close') ws.findCloseToCode(code);
      ws.showBookPanel(panel, firstFocus);
    };
  }
  wireClose(body, ws, code);
  $('#removeSuggested', body)?.addEventListener('click', () => ws.removeSuggested(code));

  const name = $('#cardCodeField', body);
  name.onchange = () => {
    const error = ws.renameCodeTo(code, name.value);
    if (error) {
      $('#nameError', body).textContent = error;
      name.value = code;
      name.focus();
    }
  };
  name.onkeydown = (event) => {
    if (event.key === 'Enter') { event.preventDefault(); name.blur(); }
    if (event.key === 'Escape') { name.value = code; name.blur(); }
  };

  for (const area of $$('[data-card]', body)) {
    area.oninput = () => ws.draftCard(code, area.dataset.card, area.value);
    area.onchange = () => ws.noteCard(code, area.dataset.card);
  }

  for (const button of $$('[data-example]', body)) button.onclick = () => ws.chooseExample(code, ws.answer(Number(button.dataset.example)).id);
  for (const button of $$('[data-go]', body)) button.onclick = () => ws.go(Number(button.dataset.go));
  for (const button of $$('[data-fits]', body)) button.onclick = () => ws.stillFits(code, Number(button.dataset.fits));

  $('#mergeForm', body)?.addEventListener('submit', (event) => {
    event.preventDefault();
    ws.mergeCode(code, $('#mergeInto', body).value);
  });
  $('#mergeCancel', body)?.addEventListener('click', () => ws.showBookPanel('merge'));

  const split = $('#splitForm', body);
  if (split) {
    const ticked = () => $$('input[type=checkbox]:checked', split).map((box) => box.value);
    const count = () => { $('#splitGo', body).textContent = `Move ${plural(ticked().length, 'answer')}`; };
    for (const box of $$('input[type=checkbox]', split)) box.onchange = count;
    split.onsubmit = (event) => {
      event.preventDefault();
      const error = ws.splitCode(code, ticked(), $('#splitTo', body).value);
      if (error) $('#splitError', body).textContent = error;
    };
    attachCodeSuggest($('#splitTo', body), () => ws.project.codeNames().filter((n) => n !== code));
    $('#splitTo', body).oninput = () => { $('#splitError', body).textContent = ''; };
    $('#splitCancel', body).onclick = () => ws.showBookPanel('split');
  }
}
