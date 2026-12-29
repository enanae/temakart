// temakart: wires the screens together. Load a file, check its columns (or
// how a table made for people was read), choose the method,
// read it with the local model, then read and make themes, or code.
import { plural } from './ui/plural.js';
import { $ } from './ui/dom.js';
import { NetworkWatch } from './privacy/networkWatch.js';
import { readSheets } from './file/workbook.js';
import { toAnswers, questionTexts, backgroundColumns, textsOf, withoutConsent } from './file/columns.js';
import { sheetFromGrid } from './file/grid.js';
import { findCrossTab, codesForStudents, crossTabAnswers, groupNames } from './file/crossTab.js';
import { codesOffer, codeCount } from './core/fileCodes.js';
import { prepareCorpus, findMeaning, isRemembered } from './core/readFile.js';
import { KeepChoice } from './core/keepChoice.js';
import { FirstUnits } from './core/firstUnits.js';
import { fanOut } from './core/fanOut.js';
import { fileKey, loadSession, saveSession, tableSessionKey, columnsSessionKey, rememberSetup, setupFor, savedWork } from './core/session.js';
import { routeOf, startStep, toolSwitches, SCREENS } from './core/route.js';
import { keepFile, keptFile, forgetFile } from './core/keptFiles.js';
import { fileKeyOf } from './core/analysisKey.js';
import { MapLayouts } from './map/layoutClient.js';
import { startMaps } from './map/wholeMap.js';
import { forgetResultsOwnedBy } from './core/keptResults.js';
import { answersFromUnits, placeInAnswers, placeInParagraphs } from './core/answers.js';
import { lookThroughAhead } from './core/deidentify.js';
import { ModelClient, ReadStopped } from './embed/modelClient.js';
import { MODELS, modelFor } from './embed/modelChoice.js';
import { mountPrivacyStrip } from './ui/privacyStrip.js';
import { computerMeter } from './ui/computerMeter.js';
import { renderStartScreen } from './ui/startScreen.js';
import { renderColumnsScreen } from './ui/columnsScreen.js';
import { renderTableScreen } from './ui/tableScreen.js';
import { Workspace } from './ui/workspace.js';
import { CodingWorkspace } from './ui/coding/codingWorkspace.js';
import { renderMethodScreen, methodLabel } from './ui/methodScreen.js';
import { dataShape } from './core/dataShape.js';
import { noteModel } from './core/computerTools.js';
import { mountVersion } from './ui/version.js';
import { followScreen, readyWhileAway } from './ui/tabTitle.js';
import { startArrowGroups } from './ui/arrowGroups.js';
import { watchMainMove } from './ui/mainMove.js';
import { startIsolation } from './isolation.js';
import { PlaceHistory } from './ui/placeHistory.js';
import { railHeadHtml } from './ui/railHead.js';
import { startSubmitKey } from './ui/submitKey.js';
import { watchKeys } from './ui/keysInUse.js';
import { watchMotion } from './ui/motion.js';
import { watchAppKeys } from './ui/keys.js';
import { watchPalette } from './ui/palette.js';
import { keepDraft } from './ui/keepDraft.js';

const watch = new NetworkWatch();
const model = new ModelClient(watch);
const maps = new MapLayouts(watch); // the whole map's layouts (epic G)
const screen = $('#screen');
followScreen(screen);
// Back and Forward in the browser move between the places opened here.
const places = new PlaceHistory();
places.startPage(() => showStart());
// The name at the top left opens the start page, as in most web apps
// (Ane, 9 Dec: the way back was hidden behind Overview).
document.getElementById('brandHome').onclick = (event) => { event.preventDefault(); showStart(); };

// Each new screen starts at its top, wherever the last one was scrolled to.
const atTop = () => window.scrollTo(0, 0);

// Each file opened gets a new number; work for an older file stops
// touching the screen.
let opened = 0;
let fileChosen = false; // a reload for isolation.js would lose it

// Where focus lands when a workspace opens: the answer, the first word to
// check, or else the step's heading, never the page itself.
function focusStep(screen) {
  const target = $('.quote', screen) ?? $('.deidGroupHead', screen) ?? $('#tabBody h2', screen);
  if (!target) return;
  if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
  target.focus({ preventScroll: true });
}

// reopen: the saved project a reload left, opened again if this browser
// keeps its file (design round 29, part 4).
// newOf: a saved analysis whose file's "New analysis with another method"
// gets the focus (from the Method panel, design round A6).
// The workspace on the screen. One that another has taken the place of still
// hears its own model finish; it must then neither draw nor save. (29 Dec 2026:
// after a second press on Open the project, the first copy drew itself over the
// second, and the next memo saved the project as it was when it was opened.)
let onScreen = null;
function putOnScreen(workspace) {
  if (onScreen !== workspace) onScreen?.leave();
  onScreen = workspace;
}

function showStart(reopen = null, newOf = null) {
  opened++;
  putOnScreen(null);
  places.newFile(opened);
  places.record('start', () => showStart());
  model.stop(); // no need to keep the processor busy for a file left behind
  atTop();
  renderStartScreen(screen, { onFile: showFile, models: model.allModelFiles(), onChooseModel: (id) => model.switchTo(id), reopen, newOf });
}

// Whether this browser keeps the embeddings of these answers, by any model.
const isRememberedHere = (answers) => isRemembered(MODELS.map((m) => m.modelId), answers);

// Lets the page answer clicks before the next piece of work.
const aTurn = () => new Promise((resolve) => { setTimeout(resolve, 1); });

// A table made for people (a cross-tab) is unfolded on its own screen; any
// other file goes to "Check the columns". resume: the saved work to carry
// on with, from the start page's card; it opens at its step when the file
// can be read as last time.
// refiCodes: codes a REFI-QDA project had put on its transcripts, if any.
async function showFile(buffer, fileName, resume = null, refiCodes = null) {
  fileChosen = true;
  const sheets = readSheets(buffer);
  await aTurn(); // reading and drawing are two short waits, not one long one (plan 5, week 6)
  if (!sheets.length) throw new Error('it has no rows with data');
  const key = await fileKey(buffer);
  const layouts = sheets.map(findCrossTab).filter(Boolean);
  if (resume && await resumeFile({ sheets, fileName, key, buffer, layouts, sessionKey: resume })) return;
  // A sheet without hand-typed codes is the plain answers; prefer it.
  const layout = layouts.find((l) => !l.hasCodes) ?? layouts[0];
  const saved = savedWork().find((s) => s.key.startsWith(`${key}:`) && setupFor(s.key)) ?? null;
  const onOpenSaved = () => resumeFile({ sheets, fileName, key, buffer, layouts, sessionKey: saved.key });
  if (layout) showTable({ saved, onOpenSaved, sheets, fileName, key, buffer, layout, codesLayout: layouts.find((l) => l.hasCodes) });
  else showColumns({ saved, onOpenSaved, sheets, fileName, key, buffer, refiCodes });
}

// Coming back (design round 3): the file is read with the choices from
// last time, with no check screen. False when there are none, or they no
// longer fit this file; the check screen then shows as on a first visit.
async function resumeFile({ sheets, fileName, key, buffer, layouts, sessionKey }) {
  const setup = setupFor(sessionKey);
  // A kept copy of the file means the person ticked Remember; its
  // embeddings may be only partly found yet (kept batch by batch since
  // design round 40), so they are used and kept, not forgotten.
  const isKept = Boolean(await keptFile(sessionKey));
  const remembered = async (answers) => isKept || isRememberedHere(answers);
  const file = { fileName, buffer, sessionKey, cameBack: true };
  if (setup?.kind === 'columns') {
    let sheet = sheets.find((s) => s.name === setup.sheetName);
    if (!sheet || columnsSessionKey(key, setup.mapping) !== fileKeyOf(sessionKey)) return false;
    if (setup.headerRow !== sheet.headerRow) sheet = sheetFromGrid(sheet.name, sheet.grid, setup.headerRow);
    const { mapping } = setup;
    if (!textsOf(mapping).every((c) => sheet.columns.includes(c))) return false;
    const background = backgroundColumns(sheet, mapping);
    const answers = toAnswers(sheet, mapping, background);
    if (answers.length < 2) return false;
    const remembering = await remembered(answers);
    read({ ...file, answers, questionTexts: questionTexts(sheet, mapping), shown: (setup.shown ?? []).filter((c) => background.includes(c)), remembering, consent: consentOf(sheet, mapping) });
    return true;
  }
  if (setup?.kind === 'table') {
    const layout = layouts.find((l) => l.sheetName === setup.sheetName);
    if (!layout || tableSessionKey(key, layout.sheetName) !== fileKeyOf(sessionKey)) return false;
    const names = groupNames(setup.names);
    const answers = crossTabAnswers(layout, names);
    const remembering = await remembered(answers);
    read({ ...file, answers, questionTexts: new Map(), questionPrefix: '', shown: [names.group, names.section], remembering });
    return true;
  }
  return false;
}

// Rows left out because they say no in a consent column (epic "Read a
// survey export as it is"), for the methods section draft.
function consentOf(sheet, mapping) {
  const rows = withoutConsent(sheet, mapping);
  return rows ? { column: mapping.consent, rows } : null;
}

// codesLayout: a sheet with a KODER column of hand-typed codes, if any.
// buffer: the file as opened, kept in this browser if the person ticks Remember.
function showTable({ saved, onOpenSaved, sheets, fileName, key, buffer, layout, codesLayout }) {
  const sessionKey = tableSessionKey(key, layout.sheetName);
  // Only codes not decided about on an earlier visit are offered.
  const offer = codesOffer(codesForStudents(layout, codesLayout), loadSession(sessionKey).project);
  const codeImport = offer.kind ? {
    kind: offer.kind,
    sheetName: codesLayout.sheetName,
    sameSheet: codesLayout.sheetName === layout.sheetName,
    header: codesLayout.codesHeader,
    codes: codeCount(offer.list),
    students: offer.list.length,
    already: offer.already,
  } : null;
  atTop();
  renderTableScreen(screen, {
    saved,
    onOpenSaved,
    fileName,
    layout,
    codeImport,
    sheetCount: sheets.length,
    onBack: showStart,
    onColumns: () => showColumns({ saved, onOpenSaved, sheets, fileName, key, buffer, onTable: () => showTable({ saved, onOpenSaved, sheets, fileName, key, buffer, layout, codesLayout }) }),
    isRemembered: isRememberedHere,
    onConfirm: ({ answers, names, remembering, bringCodes }) => {
      rememberSetup(sessionKey, { kind: 'table', sheetName: layout.sheetName, names });
      read({
        codes: bringCodes ? { list: offer.list, from: codeImport } : null,
        leftOut: !bringCodes && ['first', 'new'].includes(offer.kind) ? offer.list : null,
        answers,
        questionTexts: new Map(),
        questionPrefix: '',
        shown: [names.group, names.section],
        remembering,
        fileName,
        buffer,
        sessionKey,
      });
    },
  });
}

function showColumns({ saved = null, onOpenSaved, sheets, fileName, key, buffer, onTable = null, refiCodes = null }) {
  atTop();
  renderColumnsScreen(screen, {
    saved,
    onOpenSaved,
    fileName,
    sheets,
    onBack: showStart,
    onTable,
    isRemembered: isRememberedHere,
    onConfirm: ({ sheet, mapping, background, shown, remembering }) => {
      rememberSetup(columnsSessionKey(key, mapping), { kind: 'columns', sheetName: sheet.name, headerRow: sheet.headerRow, mapping, shown });
      read({
        answers: toAnswers(sheet, mapping, background),
        // The codes fit only the answers as the transcripts were read.
        refiCodes: mapping.text === 'Answer' && sheet.headerRow === 0 ? refiCodes : null,
        questionTexts: questionTexts(sheet, mapping),
        shown,
        remembering,
        consent: consentOf(sheet, mapping),
        fileName,
        buffer,
        sessionKey: columnsSessionKey(key, mapping),
        shapeShown: true,
      });
    },
  });
}

// Asks once per project which method is used, then reads.
function read(file) {
  const session = loadSession(file.sessionKey);
  if (file.codes) bringInCodes(session, file);
  if (file.refiCodes) bringInRefiCodes(session, file);
  if (file.leftOut) leaveOutCodes(session, file);
  if (session.project.chosen) {
    startReading(file, session);
    return;
  }
  atTop();
  const reading = beginReading(file, session); // plan 4 week 5: the wait runs while the person chooses
  lookThroughAhead(answersFromUnits(reading.corpus.units).map((a) => a.text), () => new Promise((go) => { setTimeout(go); }));
  renderMethodScreen(screen, {
    // Design round 42: shown on the column check; only files that skipped it get it here.
    // Design round A3: the shape also says "Your file" beside the procedures.
    shape: dataShape(file.answers),
    shapeShown: Boolean(file.shapeShown),
    nameOf: (question) => file.questionTexts?.get?.(question) || `${file.questionPrefix ?? 'Question '}${question}`,
    onChoose: (method, preconceptions) => {
      session.project.chooseMethod(method, preconceptions);
      saveSession(file.sessionKey, { ...session, about: { fileName: file.fileName, savedAt: Date.now() } });
      startReading(file, session, reading);
    },
  });
}

// Codes the person chose to leave out are remembered, so they are not
// offered again on the next visit.
function leaveOutCodes(session, { leftOut, fileName, sessionKey }) {
  for (const { answerIds, codes } of leftOut) session.project.noteLeftOut(answerIds, codes);
  saveSession(sessionKey, { ...session, about: { fileName, savedAt: Date.now() } });
}

// Codes from a REFI-QDA project (NVivo, ATLAS.ti, MAXQDA, QualCoder): a
// stretch that is (nearly) a whole answer codes the answer, a shorter one
// codes that part. Code descriptions fill the code cards' definitions, and
// parent codes become categories.
function bringInRefiCodes(session, { refiCodes: { codings, definitions, tree = [] }, answers, fileName, sessionKey }) {
  const { project } = session;
  const ids = new Set(answers.map((a) => a.answerId));
  const coded = new Map();
  let added = 0;
  for (const { row, code, from, to } of codings) {
    const answerId = `R${row + 2}`;
    if (!ids.has(answerId)) continue;
    const given = from === null ? project.codeAnswer(answerId, code) : project.codeSegment(answerId, from, to, code).code;
    if (given !== null) added++;
    coded.set(code, [...(coded.get(code) ?? []), answerId]);
  }
  for (const [code, answerIds] of coded) project.noteBroughtIn([...new Set(answerIds)], [code]);
  const rows = Object.entries(definitions)
    .filter(([name]) => coded.has(name))
    .map(([name, fields]) => ({ name, ...fields, example: '' }));
  if (added) {
    const places = new Set(codings.map((c) => c.row)).size;
    project.history.add(`Imported ${plural(coded.size, 'code')} on ${plural(places, 'answer')} from the REFI-QDA project`);
  }
  if (rows.length) project.bringInCodebook({ rows, fileName }, () => null);
  project.bringInCodeTree(tree);
  saveSession(sessionKey, { ...session, about: { fileName, savedAt: Date.now() } });
}

// Codes typed in the file's KODER column join the project's codes, on every
// answer of the student they belong to.
function bringInCodes(session, { codes: { list, from }, fileName, sessionKey }) {
  const { project } = session;
  let added = 0;
  for (const { answerIds, codes } of list) {
    for (const answerId of answerIds) for (const code of codes) if (project.codes.add(answerId, code) !== null) added++;
    project.noteBroughtIn(answerIds, codes);
  }
  if (added) project.history.add(`Imported ${codeCount(list)} codes for ${list.length} students from the ${from.header} column of “${from.sheetName}”`);
  saveSession(sessionKey, { ...session, about: { fileName, savedAt: Date.now() } });
}

// Starts finding the similar answers of a file. Returns what startReading
// needs to show them: done resolves as findMeaning does; keep() says there is
// saved work now, so what the person ticked to remember may be written.
// session: the saved work, which knows the model it was read with before.
function beginReading({ answers, questionTexts: texts, questionPrefix, remembering, fileName, buffer, sessionKey, cameBack = false }, session) {
  const mine = ++opened;
  const onForget = () => Promise.all([forgetFile(sessionKey), forgetResultsOwnedBy(sessionKey)]);
  if (remembering === false) onForget();
  const corpus = prepareCorpus({ answers, questionTexts: texts, questionPrefix });
  model.use(modelFor(corpus.units.map((u) => u.text), { readWith: session.project.computerTools.model?.id }));
  corpus.maps = maps;
  corpus.keepChoice = new KeepChoice({ offered: cameBack && !remembering });
  const progress = fanOut(meter); // design round 34: the meter in the top bar listens from the start
  progress.units(corpus.units);
  const first = new FirstUnits();
  let keep;
  const mayKeep = new Promise((resolve) => { keep = resolve; });
  const done = findMeaning(corpus, { model, remembering, owner: sessionKey, stillWanted: () => mine === opened, onKeep: () => keepFile(sessionKey, fileName, buffer), mayKeep, first, choice: corpus.keepChoice, onForget }, progress);
  done.catch(() => {}); // startReading, which awaits it, tells the person
  return { mine, corpus, progress, first, done, keep };
}

// The working screen opens at once and shows the model's progress where
// the features that need it will appear.
// Every method, "I'll choose the tools myself" too, starts at step 1,
// De-identify; Computer tools are one press away in the Method panel
// (round 5, S14: it opened on the technical settings before any work).
async function startReading(file, session, reading = beginReading(file, session)) {
  const { shown, fileName, sessionKey, consent = null } = file;
  const { mine, corpus, progress, first } = reading;
  places.newFile(mine, sessionKey);
  atTop();
  const { project } = session;
  let workspace = null;
  let choosingMethod = false; // the method screen or Computer tools covers the workspace
  let modelInUse = null; // the model's id once it has read the file
  const save = () => saveSession(sessionKey, { ...session, about: { fileName, savedAt: Date.now() } });

  // The route (epic H4): the method's steps. A step opens on the screen
  // that holds its tool; a step not built yet stays on the screen in use.
  let steps = routeOf(project);
  const screenOf = (kind) => (kind instanceof CodingWorkspace ? SCREENS.CODING : SCREENS.READING);
  // The screen in use saves, so its own place (such as the paragraph being
  // read) is kept with the step.
  const keepStep = (i) => {
    if (steps[i]?.home) project.visitedSteps.add(steps[i].label);
    // Round 79: a method whose way was left for later asks for it on the
    // way past De-identify, before that step's work starts.
    if (project.method?.pending && steps[i]?.number && steps[i].tool !== 'deidentify') {
      queueMicrotask(() => chooseMethod({ waiting: true }));
      return;
    }
    if (project.step === i) return;
    project.step = i;
    if (workspace) workspace.save();
    else save();
  };

  // opening: the project overview, on the coding screen (design round 9).
  const mountWorkspace = (step = startStep(steps, project.step), { opening = false } = {}) => {
    if (mine !== opened || choosingMethod) return;
    const from = workspace && screenOf(workspace);
    const to = steps[step].home?.screen ?? from ?? steps.find((s) => s.home?.screen)?.home.screen ?? SCREENS.CODING;
    if (from && from !== to) carryPlace(from);
    if (workspace) progress.remove(workspace.meaningStatus);
    atTop();
    const Kind = opening || to === SCREENS.CODING ? CodingWorkspace : Workspace;
    const route = { steps, step, onOpenStep: openStep, onStepChange: keepStep, onPlace: recordPlace, head: railHeadHtml(project, steps) };
    workspace = new Kind(screen, { corpus, session, key: sessionKey, fileName, shown, consent, onNewFile: showStart, method: methodActions, route, opening, readOne: (text, onStarting) => model.readOne(text, onStarting), watch, modelInUse: () => modelInUse, modelChoice: () => modelChoice() });
    putOnScreen(workspace);
    keepStep(step);
    progress.add(workspace.meaningStatus);
    if (workspace instanceof CodingWorkspace) first.set(workspace.firstUnits());
  };
  const openWorkspace = () => { if (!workspace) mountWorkspace(); };

  // Places for the browser's Back and Forward. A step, the overview or
  // the Memos page opens again where it is; when the method screen or
  // Computer tools covers the workspace, the workspace is drawn again.
  function recordPlace(tab, step) {
    if (tab === 'home') places.record('overview', () => backTo(() => methodActions.overview(), { opening: true }));
    else if (tab === 'memos' && !steps.some((s) => s.tool === 'memos')) places.record('memos', () => backTo(() => methodActions.memos(), { opening: 'memos' }));
    else places.record(`step:${step}`, () => backTo(() => workspace.routeNav.open(step, workspace), { step }));
  }
  function backTo(inWorkspace, { step = project.step, opening = false }) {
    const covered = choosingMethod || !workspace;
    choosingMethod = false;
    if (step >= steps.length) step = startStep(steps, null); // the route has changed since
    if (covered) mountWorkspace(step, { opening });
    else inWorkspace();
  }
  function openStep(i) {
    mountWorkspace(i);
    $(`[data-step="${i}"]`)?.focus();
  }

  // Keeps what was read and the place when the route moves to the other
  // screen, so moving never looks like lost work.
  function carryPlace(from) {
    if (from === SCREENS.CODING) {
      const place = placeInParagraphs(corpus.units, project.readAnswers, project.currentAnswer);
      for (const id of place.read) session.read.add(id);
      session.current = place.current ?? session.current;
    } else {
      const place = placeInAnswers(corpus.units, session.read, workspace.idOf(workspace.current));
      for (const id of place.read) project.readAnswers.add(id);
      project.currentAnswer = place.current ?? project.currentAnswer;
    }
  }

  // The Method panel's changes give a new route. The workspace is drawn
  // again on the step with the same tool, with the panel open.
  const changeRoute = (change, focusKey) => {
    const tool = steps[project.step]?.tool;
    change();
    steps = routeOf(project);
    workspace.save();
    const same = steps.findIndex((s) => s.tool === tool);
    mountWorkspace(same >= 0 ? same : startStep(steps, null));
    workspace.projectBar.open('method', focusKey);
  };
  const methodActions = {
    choose: () => chooseMethod(),
    newAnalysis: () => showStart(null, sessionKey), // design round A6: the file's card, its New analysis ready
    switchTool: (id, on, focusKey) => changeRoute(() => {
      const { name, reason } = toolSwitches(project).find((s) => s.id === id);
      project.switchTool(id, on, { name, reason });
    }, focusKey),
    addSteps: (methodId, kindId, focusKey) => changeRoute(() => project.addSteps(methodId, kindId, methodLabel(methodId, kindId)), focusKey),
    modelChoice: () => modelChoice(),
    // Design round 42: a first sample of the students, or the whole file.
    firstSample: (on) => changeRoute(() => project.useFirstSample(on, corpus.units.map((u) => u.personId)), on ? 'rule-sample-first' : 'rule-sample-all'),
    // Design round 57 (D): one of the two rules an experienced researcher may change.
    setRule: (name, value, focusKey) => changeRoute(() => project.setRule(name, value), focusKey),
    overview: () => {
      if (workspace instanceof CodingWorkspace) workspace.showTab('home', 'homeTitle');
      else mountWorkspace(project.step ?? startStep(steps, null), { opening: true });
    },
    // Design round 13 (4A): the one Memos page, from any step.
    memos: () => {
      if (workspace instanceof CodingWorkspace) workspace.showTab('memos', 'memoText');
      else mountWorkspace(project.step ?? startStep(steps, null), { opening: 'memos' });
    },
  };

  // The Method button, and the one-time note on a project from before
  // methods: the method screen covers the workspace until a choice.
  function chooseMethod({ waiting = false } = {}) {
    choosingMethod = true;
    places.record('method', chooseMethod);
    atTop();
    const back = () => {
      choosingMethod = false;
      mountWorkspace();
      $('#routeToggle')?.focus();
    };
    renderMethodScreen(screen, {
      current: project.method && { ...project.method, help: project.help },
      resets: project.methodResets,
      preconceptions: project.expectation?.text ?? '',
      onCancel: () => {
        // Round 79: back to De-identify, where the route waits for the choice.
        if (waiting) project.step = Math.max(0, steps.findIndex((s) => s.tool === 'deidentify'));
        back();
      },
      onChoose: (method, preconceptions) => {
        if (project.method?.pending) {
          project.chooseMethod(method, preconceptions);
          steps = routeOf(project);
          const deid = steps.findIndex((s) => s.tool === 'deidentify');
          project.step = steps.findIndex((s, k) => k > deid && s.number);
          workspace.save();
          back();
          return;
        }
        // Round 6, T7: a new method keeps the person on the same tool when
        // its route has that tool too; otherwise it starts at step 1.
        const was = steps[project.step]?.tool;
        project.chooseMethod(method, preconceptions);
        steps = routeOf(project);
        const same = was ? steps.findIndex((s) => s.tool === was) : -1;
        if (same >= 0) project.step = same;
        workspace.save();
        back();
      },
    });
    $('.methodChoice h1', screen)?.focus({ preventScroll: true }); // not left on the page itself
  }

  // Design round 30: the embedding model is chosen in place (Method panel,
  // Clusters and topic models). Reading the file with another model starts
  // the reading again; the saved work stays.
  function modelChoice() {
    return {
      project,
      models: model.allModelFiles(),
      inUse: modelInUse,
      reading: model.choice().id,
      onSwitchModel: (id) => {
        if (workspace) workspace.save();
        else save();
        model.switchTo(id);
        startReading(file, session);
      },
    };
  }

  // A kept project with work in it opens on its overview, whatever the
  // method: the way back in after a break (design round 9).
  // Design round 10 (cause K4): otherwise no screen waits for the model;
  // the project opens on its step at once, and the step shows the model's
  // progress where the features that need it will appear.
  const returning = project.readAnswers.size > 0 || project.codes.names().length > 0;
  if (returning) {
    mountWorkspace(startStep(steps, project.step), { opening: true });
    if (!places.isReload(sessionKey) && workspace instanceof CodingWorkspace) workspace.goOnFromLast();
    $('#homeTitle', screen)?.focus({ preventScroll: true });
  } else {
    openWorkspace();
    focusStep(screen); // a new project opens on its first word to check
  }
  // After a reload, the place the page was on (design round 29, part 4).
  const left = places.takeLeft(sessionKey);
  const leftStep = /^step:(\d+)$/.exec(left ?? '');
  if (leftStep && Number(leftStep[1]) < steps.length && workspace) {
    workspace.routeNav.open(Number(leftStep[1]), workspace);
    focusStep(screen);
  } else if (left === 'memos') methodActions.memos();

  // Some failures happen outside our own promises (inside the model
  // runtime). Catch them too, so the page never freezes without a word.
  const stray = (event) => progress.failed(asError(event.reason ?? event.error ?? event.message));
  window.addEventListener('error', stray);
  window.addEventListener('unhandledrejection', stray);
  try {
    progress.add({ embedded: () => { if (!choosingMethod && workspace instanceof CodingWorkspace && workspace.useFound()) keepDraft(() => workspace.showFound()); } });
    reading.keep();
    if (!(await reading.done) || mine !== opened) return;
    modelInUse = model.choice().id;
    if (noteModel(project.computerTools, project.history, await model.modelInfo(), corpus.units.length)) {
      if (workspace) workspace.save();
      else save();
    }
    startMaps(maps, corpus);
    openWorkspace();
    if (!choosingMethod) keepDraft(() => workspace.meaningReady()); // design round 68: the arrival takes nothing from the person
    readyWhileAway(); // design round 74: no sound; the tab title says Ready if the person is elsewhere
  } catch (error) {
    if (error instanceof ReadStopped || mine !== opened) return; // the person moved on to another file
    console.error(error);
    progress.failed(asError(error));
  } finally {
    window.removeEventListener('error', stray);
    window.removeEventListener('unhandledrejection', stray);
  }
}

// The runtime sometimes throws plain strings or numbers, not Error objects.
function asError(value) {
  return value instanceof Error ? value : new Error(String(value));
}

startIsolation({ atStart: () => !fileChosen }); // lets the embedding model use several processor cores
mountPrivacyStrip($('#privacy'), watch);
const meter = computerMeter($('#privacy'));
startArrowGroups();
startSubmitKey();
mountVersion($('#version'));
watchKeys(); // design round 42: key letters once the keyboard is in use
watchPalette(); // round 76: Ctrl/Cmd+K or ? finds a step, code or action
watchAppKeys(); // round 76: W writes a memo on any screen with one
watchMotion(); // round 63: the next press or key finishes motion and takes off a held mark
watchMainMove(); // design round 37: one full fill per view, the next move
showStart(places.left?.session);
