import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { routeOf, startStep, stepForTab, toolSwitches, corpusToolOn, HOME_TOOLS, SCREENS, builtCount, nextBuilt } from '../src/core/route.js';
import { toolById, METHODS, OWN } from '../src/core/methods.js';

const withMethod = (id, kind, help = 'after') => {
  const project = new Project();
  project.chooseMethod({ id, kind, called: 'categories', help, label: id });
  return project;
};

test('only built tools have a place on a screen', () => {
  for (const tool of HOME_TOOLS) {
    if (tool === 'readParagraphs') continue; // only in the route of a project from before methods
    assert.equal(toolById(tool)?.built, true, tool);
  }
});

test('every built step of every method opens somewhere', () => {
  for (const method of [...METHODS, OWN]) {
    for (const kind of method.kinds) {
      for (const step of routeOf(withMethod(method.id, kind.id))) {
        assert.equal(Boolean(step.home), toolById(step.tool).built, `${method.id}/${kind.id}: ${step.label}`);
      }
    }
  }
});

test('the route follows the kind’s own steps and ends with the report', () => {
  const steps = routeOf(withMethod('phen', 'marton'));
  assert.equal(steps[0].label, 'De-identify');
  assert.equal(steps[1].label, 'Your preconceptions');
  assert.equal(steps.at(-1).label, 'Report');
  assert.deepEqual(steps.at(-1).home, { page: 'report' }); // epic D0
});

test('a project from before methods keeps the tabs it had', () => {
  assert.deepEqual(routeOf(Project.fromJSON({ help: 'while' })).map((s) => s.label), ['De-identify', 'Read', 'Theme suggestions', 'Outliers']);
  assert.deepEqual(routeOf(Project.fromJSON({ help: 'after' })).slice(1).map((s) => s.home.screen), Array(5).fill(SCREENS.CODING));
});

test('the start step is the saved one, else the first built one', () => {
  const steps = routeOf(withMethod('qca', 'eloKyngas'));
  assert.equal(steps[1].home.tab, 'familiarise'); // built in round 1
  assert.equal(startStep(steps, null), 0); // a new project starts at De-identify
  assert.equal(startStep(steps, 3), 3);
  assert.equal(startStep(steps, 40), 0);
  assert.equal(startStep(routeOf(withMethod('phen', 'marton')), null), 0);
});

test('a tab change moves the route to a step that opens that tab', () => {
  const steps = routeOf(withMethod('fw', 'gale'));
  const [a, b] = steps.flatMap((s, i) => (s.home?.tab === 'code' ? [i] : []));
  const matrix = steps.findIndex((s) => s.tool === 'frameworkMatrix');
  // two steps open the coding screen (Gale's coding, then indexing): pressing the second stays on it
  assert.equal(stepForTab(steps, b, SCREENS.CODING, 'code'), b);
  assert.equal(stepForTab(steps, matrix, SCREENS.CODING, 'code'), a);
  // a tab no step opens keeps the current step
  assert.equal(stepForTab(steps, matrix, SCREENS.CODING, 'challenge'), matrix);
});

test('a new method starts its route from the beginning', () => {
  const project = withMethod('gt', 'classic');
  project.step = 3;
  project.chooseMethod({ id: 'fw', kind: 'gale', called: 'themes', help: 'after', label: 'Framework method' });
  assert.equal(project.step, null);
  assert.equal(Project.fromJSON(project.toJSON()).step, null);
});

test('tools the method has on, but in no step, get a step right after the first reading step', () => {
  const labels = (help) => routeOf(withMethod('qca', 'eloKyngas', help)).map((s) => s.label);
  const hybrid = routeOf(withMethod('hyb', 'fereday')).map((s) => s.label);
  assert.equal(hybrid[hybrid.indexOf('Code with the codebook') + 1], 'Answers no code fits');
  assert.ok(!labels('while').includes('Similar answers while reading'), 'similar answers are on the coding screen, not a step (shape check)');
  assert.ok(!routeOf(withMethod('ta', 'codebook', 'while')).some((s) => s.tool === 'similar'), 'theme suggestions work on codes, so no separate reading step (one model, 6 Dec)');
  assert.ok(!routeOf(withMethod('gt', 'constructivist', 'while')).some((s) => s.tool === 'similar'), 'constant comparison is part of the coding steps (design round 17)');
  assert.ok(!labels('while').includes('Theme suggestions'), 'no theme step in a categories method (round 5, S3c)');
  assert.ok(!labels('after').includes('Similar answers while reading'), 'similar answers go with how the computer helps');
  assert.ok(!routeOf(withMethod('ta', 'reflexive')).some((s) => s.tool === 'growTheme'), 'a tool the method leaves out gets no step');
});

test('a tool switched off leaves the route; switched back on, it returns', () => {
  const project = withMethod('phen', 'marton');
  project.switchTool('negativeCases', false, { name: 'Negative case analysis' });
  assert.ok(!routeOf(project).some((s) => s.tool === 'negativeCases'));
  project.switchTool('negativeCases', true, { name: 'Negative case analysis' });
  assert.ok(routeOf(project).some((s) => s.tool === 'negativeCases'));
});

test('a tool the method leaves out can be switched on; it gets a step after the first reading step, and the trail says why it was left out', () => {
  const project = withMethod('phen', 'marton');
  const growTheme = toolSwitches(project).find((s) => s.id === 'growTheme');
  assert.equal(growTheme.on, false);
  assert.ok(growTheme.reason);
  project.switchTool('growTheme', true, growTheme);
  const steps = routeOf(project);
  const coding = steps.findIndex((s) => s.tool === 'readCode');
  assert.equal(steps[coding + 1].tool, 'growTheme'); // right after reading and coding
  assert.equal(steps.at(-1).tool, 'report');
  const [last] = project.history.newestFirst();
  assert.match(last.text, /^Switched on /);
  assert.match(last.flag, /leave this out/);
});

test('switching a tool off says that what was made with it is kept', () => {
  const project = withMethod('phen', 'marton');
  project.switchTool('compare', false, { name: 'Compare groups' });
  assert.equal(project.history.newestFirst()[0].text, 'Switched off Compare groups; what was made with it is kept');
});

test('similar answers while reading switch with how the computer helps', () => {
  const project = withMethod('phen', 'marton');
  project.switchTool('similar', true, { name: 'Similar answers' });
  assert.equal(project.help, 'while');
  assert.equal(toolSwitches(project).find((s) => s.id === 'similar').on, true);
});

test('added steps join before the report, once each, and the trail names the method', () => {
  const project = withMethod('phen', 'marton');
  const before = routeOf(project).map((s) => s.tool);
  project.addSteps('qca', 'eloKyngas', 'Qualitative content analysis, Elo and Kyngäs');
  const after = routeOf(project).map((s) => s.tool);
  assert.equal(after.at(-1), 'report');
  assert.deepEqual(after.slice(0, before.length - 1), before.slice(0, -1));
  assert.equal(new Set(after).size, after.length);
  assert.equal(project.history.newestFirst()[0].text, 'Added the steps of Qualitative content analysis, Elo and Kyngäs');
});

test('switches and added steps are kept when the project is saved', () => {
  const project = withMethod('phen', 'marton');
  project.switchTool('compare', false, { name: 'Compare groups' });
  project.addSteps('qca', 'eloKyngas', 'x');
  const again = Project.fromJSON(JSON.parse(JSON.stringify(project.toJSON())));
  assert.deepEqual(routeOf(again), routeOf(project));
});

test('the audit trail keeps the method record: method, kind, help, preconceptions, switches and added steps (H6)', () => {
  const project = new Project();
  project.chooseMethod({ id: 'ta', kind: 'reflexive', called: 'themes', help: 'after', label: 'Thematic analysis, Reflexive' }, 'I expect cooperation to matter');
  project.switchTool('compare', false, { name: 'Compare groups' });
  project.addSteps('ta', 'reliability', 'Thematic analysis, Coding reliability');
  project.writeMemo({ kind: 'project' }, 'Not part of the method record');
  const record = project.history.about('method');
  assert.deepEqual(record.map((e) => e.text), [
    'Chose the method: Thematic analysis, Reflexive',
    'Chose when the computer helps: After I have coded',
    'Wrote down my preconceptions',
    'Switched off Compare groups; what was made with it is kept',
    'Added the steps of Thematic analysis, Coding reliability',
  ]);
  assert.ok(record.every((e) => Number.isFinite(e.at)));
});

test('steps the first method’s authors argue against are added with a plain note, never blocked (H6)', () => {
  const project = new Project();
  project.chooseMethod({ id: 'ta', kind: 'reflexive', called: 'themes', help: 'after', label: 'x' });
  project.addSteps('ta', 'reliability', 'Thematic analysis, Coding reliability');
  const [added] = project.history.newestFirst();
  assert.match(added.flag, /^The method’s authors leave this out: /);
  assert.match(added.flag, /codebook/i);
  assert.ok(routeOf(project).some((s) => s.tool === 'intercoder'));
});

test('screens name a step as the route calls it, or say which step when the route has none', async () => {
  const { RouteNav } = await import('../src/ui/routeBar.js');
  const nav = (project) => new RouteNav({ steps: routeOf(project), step: 0 });
  const qca = withMethod('qca', 'eloKyngas');
  assert.equal(nav(qca).nameOf(['readCode'], 'the coding step'), '“Open coding”');
  qca.switchTool('readCode', false, { name: 'Read and code' });
  assert.equal(nav(qca).nameOf(['readCode'], 'the coding step'), 'the coding step');
  assert.equal(nav(Project.fromJSON({ help: 'while' })).nameOf(['similar', 'readParagraphs'], 'x'), '“Read”');
});

test('choosing a method again says what goes back to its defaults, in the trail too (M5)', () => {
  const project = withMethod('phen', 'marton');
  project.switchTool('compare', false, { name: 'Compare groups' });
  project.addSteps('ta', 'reflexive', 'Thematic analysis, Reflexive');
  assert.deepEqual(project.methodResets, ['Compare groups switched off', 'the steps of Thematic analysis, Reflexive (Braun and Clarke) added']);
  project.chooseMethod({ id: 'phen', kind: 'marton', called: 'categories', help: 'after', label: 'Phenomenography, Marton' });
  assert.match(project.history.newestFirst().find((e) => e.text.startsWith('Changed the method')).flag, /Compare groups switched off; the steps of Thematic analysis/);
  assert.deepEqual(project.methodResets, []);
});

test('steps added from another method use the first method’s word for groups (M5)', () => {
  const project = withMethod('qca', 'eloKyngas');
  project.addSteps('ta', 'reflexive', 'x');
  assert.ok(routeOf(project).some((s) => s.label === 'Defining and naming categories'));
});

test('summative content analysis starts from words: two word steps after De-identify (C5)', () => {
  const steps = routeOf(withMethod('sum', 'hsiehShannon'));
  assert.deepEqual(steps.slice(0, 4).map((s) => s.label), ['De-identify', 'Choose search terms', 'Concordance (keyword in context)', 'Code the uses']);
  assert.deepEqual(steps[1].home, { screen: SCREENS.CODING, tab: 'words', view: 'counts', within: 'Compare groups' });
  assert.equal(steps[2].home.view, 'search');
});

// Method coverage check: these methods count codes, not words, so word
// frequencies stay a view in Compare groups, never a step.
test('directed and quantitative content analysis have no Words step, but keep word frequencies', () => {
  for (const [id, kind] of [['quant', 'krippendorff'], ['dca', 'hsiehShannon'], ['dca', 'mayringDeductive']]) {
    const project = withMethod(id, kind);
    assert.ok(!routeOf(project).some((s) => s.tool === 'wordCounts'), `${id}/${kind}`);
    assert.ok(corpusToolOn(project, 'wordCounts'), `${id}/${kind}`);
  }
});

test('a corpus tool that is on never adds a step of its own (C5)', () => {
  const project = withMethod('qca', 'eloKyngas');
  assert.ok(corpusToolOn(project, 'wordCounts') && corpusToolOn(project, 'keywords') && corpusToolOn(project, 'concordance'));
  assert.ok(!routeOf(project).some((s) => ['wordCounts', 'keywords', 'concordance'].includes(s.tool)));
});

// Design round 23: word frequencies and keywords come with Compare groups,
// the concordance is always there, and none of them is a switch.
test('word frequencies and keywords come with Compare groups; the concordance is always on; no corpus switches', () => {
  const project = withMethod('qca', 'eloKyngas');
  assert.equal(corpusToolOn(project, 'wordCounts'), true, 'Elo and Kyngäs has Compare groups');
  assert.equal(corpusToolOn(project, 'keywords'), true);
  assert.equal(corpusToolOn(project, 'concordance'), true);
  const reflexive = withMethod('ta', 'reflexive');
  assert.equal(corpusToolOn(reflexive, 'wordCounts'), false, 'reflexive TA has no Compare groups');
  for (const p of [project, reflexive]) {
    assert.ok(!toolSwitches(p).some((t) => ['wordCounts', 'keywords', 'concordance', 'memos', 'readCode', 'deidentify'].includes(t.id)));
  }
});

test('a project from before methods keeps every corpus tool', () => {
  assert.equal(corpusToolOn(new Project({ help: 'after' }), 'keywords'), true);
});

// Round 4, R17 and R1: steps not built yet keep their place but get no
// number, Next skips them, and a step that opens the same screen as an
// earlier one says so.
test('every step in every route is built now', () => {
  for (const method of METHODS) for (const kind of method.kinds) {
    assert.ok(routeOf(withMethod(method.id, kind.id)).every((s) => s.home && s.number), `${method.id}/${kind.id}`);
  }
});

// The rule stays for tools from later epics: a step with no screen gets
// no number, and Next goes past it.
test('a step not built yet would have no number, and Next skips it', () => {
  const steps = [{ home: {} }, { home: null }, { home: {} }];
  assert.equal(builtCount(steps), 2);
  assert.equal(nextBuilt(steps, 0), 2);
});

test('a step that opens the same screen as an earlier step names it', () => {
  const steps = routeOf(withMethod('fw', 'gale'));
  const first = steps.find((s) => s.label === 'Coding');
  const again = steps.find((s) => s.label === 'Indexing');
  assert.equal(first.sameAs, null);
  assert.deepEqual(again.sameAs, { number: first.number, label: first.label });
});

// Round 5, S2 and S3: a step has a screen of its own, unless the method's
// own loop goes back to an earlier step (Mayring revises the categories).
test('no two steps of a method open the same screen, except a revision the method names', () => {
  // Gale's Indexing and King's template coding reopen the coding screen of
  // the preliminary step: a sample first, then every answer. Where two
  // names were one phase, they are one step (design round 17).
  // Emergent coding (design round 53) codes the first sample openly, then
  // every answer with the codebook.
  // Coding reliability drafts codes on a subset, then codes the rest
  // (routes version 16).
  const revisions = ['fw/gale', 'ta/codebook', 'quant/emergent', 'ta/reliability'];
  for (const method of METHODS) {
    for (const kind of method.kinds) {
      const shared = routeOf(withMethod(method.id, kind.id)).filter((s) => s.sameAs).map((s) => s.label);
      if (revisions.includes(`${method.id}/${kind.id}`)) assert.equal(shared.length, 1);
      else assert.deepEqual(shared, [], `${method.id}/${kind.id}`);
    }
  }
});

test('the outcome space opens the categories map; defining and naming its own view', () => {
  const phen = routeOf(withMethod('phen', 'marton'));
  assert.equal(phen.find((s) => s.tool === 'outcomeSpace').home.view, 'map');
  assert.ok(!phen.some((s) => s.tool === 'separates'), 'what separates them is part of the outcome space');
  const ta = routeOf(withMethod('ta', 'reflexive'));
  assert.equal(ta.find((s) => s.label === 'Defining and naming themes').home.view, 'define');
});

test('constant comparison is said in the coding steps, and memos open a page of their own', () => {
  const gt = routeOf(withMethod('gt', 'constructivist', 'while'));
  assert.match(gt.find((s) => s.label === 'Initial coding').purpose, /constant comparison/);
  assert.match(gt.find((s) => s.label === 'Focused coding').purpose, /constant comparison/);
  assert.ok(!gt.some((s) => s.tool === 'memos'), 'memos are a page in the Project menu, not a step (round 13)');
});

// Backlog 7.9: phenomenography's Categories of description had a view named
// Outcome space, the next step's own screen, while the step list stayed on
// Categories. A view that is a step of its own moves the step list there.
test('a view that is its own step moves the step list to that step', () => {
  const steps = routeOf(withMethod('phen', 'marton'));
  const categories = steps.findIndex((s) => s.tool === 'categories');
  const space = steps.findIndex((s) => s.tool === 'outcomeSpace');
  assert.ok(categories >= 0 && space > categories);
  assert.equal(stepForTab(steps, categories, SCREENS.CODING, 'categories', 'map'), space);
  assert.equal(stepForTab(steps, space, SCREENS.CODING, 'categories', 'board'), categories);
  assert.equal(stepForTab(steps, space, SCREENS.CODING, 'categories', 'map'), space);
  // a view no step has of its own keeps the step
  assert.equal(stepForTab(steps, categories, SCREENS.CODING, 'categories', 'define'), categories);
});

// Week 3: Second coder opened from the Project overview kept the window
// scrolled down by the long short-answer list before it.
test('a step opened from anywhere starts at the top of the window', async () => {
  const { RouteNav } = await import('../src/ui/routeBar.js');
  const nav = new RouteNav({ steps: routeOf(withMethod('qca', 'eloKyngas')), step: 0 });
  nav.show = () => {};
  const saved = { scrollY: globalThis.scrollY, scrollTo: globalThis.scrollTo };
  const moves = [];
  globalThis.scrollY = 180;
  globalThis.scrollTo = (x, y) => moves.push([x, y]);
  try { nav.open(1, {}); } finally { Object.assign(globalThis, saved); }
  assert.deepEqual(moves, [[0, 0]]);
});
