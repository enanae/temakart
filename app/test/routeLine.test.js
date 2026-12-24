// Design round 27: your steps as one line in the Method panel, on the
// method page, for "I'll choose the tools myself" and on the overview.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { routeOf, toolSwitches } from '../src/core/route.js';
import { METHODS, OWN } from '../src/core/methods.js';
import { lineOf, readOnlyLine, routeLineHtml, trayHtml } from '../src/ui/routeLine.js';

const withMethod = (id, kind, help = 'after') => {
  const project = new Project();
  project.chooseMethod({ id, kind, called: 'categories', help, label: id });
  return project;
};

test('every tool a person may add or take out is on the line or in the tray, once', () => {
  for (const method of [...METHODS, OWN]) {
    for (const kind of method.kinds) {
      const project = withMethod(method.id, kind.id, 'while');
      const { stops, before, tray } = lineOf(project);
      const shown = [...stops.filter((s) => s.switchable).map((s) => s.tool), ...stops.flatMap((s) => s.chips.filter((c) => c.switchable).map((c) => c.id)), ...before.map((c) => c.id), ...tray.map((t) => t.id)];
      const switches = toolSwitches(project).map((s) => s.id);
      assert.deepEqual([...shown].sort(), [...switches].sort(), `${method.id}/${kind.id}`);
    }
  }
});

test('the stops are the numbered steps of the route, in order', () => {
  const project = withMethod('qca', 'eloKyngas');
  const numbered = routeOf(project).filter((s) => s.number).map((s) => s.label);
  assert.deepEqual(lineOf(project).stops.map((s) => s.name), numbered);
});

test('similar answers and the map hang under the first coding step; word tools under Compare groups', () => {
  const project = withMethod('qca', 'eloKyngas', 'while');
  const { stops } = lineOf(project);
  const coding = stops.find((s) => s.step.home?.tab === 'code');
  assert.ok(coding.chips.some((c) => c.id === 'similar'));
  assert.ok(coding.chips.some((c) => c.id === 'wholeMap'));
  const compare = stops.find((s) => s.tool === 'compare');
  assert.deepEqual(compare.chips.map((c) => c.id), ['wordCounts', 'keywords']);
  assert.ok(compare.chips.every((c) => !c.switchable), 'they come with Compare groups, so they cannot be pressed');
});

test('tools the method leaves out sit under their own heading with the reason (round 11 walk)', () => {
  const html = trayHtml(lineOf(withMethod('ta', 'reflexive')).tray);
  const [open, leftOut] = html.split('Left out by this method');
  assert.ok(leftOut, 'reflexive thematic analysis leaves tools out');
  assert.match(leftOut, /Saturation curve/);
  assert.doesNotMatch(open, /Saturation curve/);
  // Design round 60: a second coder is offered in every kind; reflexive TA
  // only leaves out its agreement scores (kindRules.js agreementRule).
  assert.match(open, /Coding consistency/);
});

test('the method page line has nothing to press', () => {
  const html = routeLineHtml(readOnlyLine(withMethod('gt', 'computational', 'while')));
  assert.doesNotMatch(html, /<button/);
  assert.match(html, /Pattern detection/);
});

test('switchable stops and chips are buttons that say what pressing does', () => {
  const html = routeLineHtml(lineOf(withMethod('qca', 'mayringInductive', 'while')));
  assert.match(html, /aria-label="Remove Coding consistency from your steps"/);
  assert.match(html, /aria-label="Remove Similar answers while reading from your steps"/);
  assert.doesNotMatch(html, /Take De-identify out/, 'De-identify is always step 1');
  assert.match(trayHtml(lineOf(withMethod('qca', 'eloKyngas')).tray), /aria-label="Add Coding consistency to your steps"/);
});
