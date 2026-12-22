// Plan 5, week 4: the list of steps marks what temakart adds to a method,
// and leaves the method's own steps and the person's own choices unmarked.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { METHODS } from '../src/core/methods.js';
import { routeOf } from '../src/core/route.js';
import { routeHtml } from '../src/ui/routeBar.js';
import { railHeadHtml } from '../src/ui/railHead.js';

const project = (id, kind) => { const p = new Project(); p.chooseMethod({ id, kind, called: 'categories', help: 'after', label: id }); return p; };
const addedTools = (p) => routeOf(p).filter((s) => s.added).map((s) => s.tool);

test('De-identify is temakart’s step in every method, and Report never is', () => {
  for (const method of METHODS) for (const kind of method.kinds) {
    const steps = routeOf(project(method.id, kind.id));
    assert.ok(steps[0].added, `${method.id}/${kind.id}`);
    assert.equal(steps.at(-1).added, null, `${method.id}/${kind.id}`);
  }
});

test('comparing groups is temakart’s step in framework, and the method’s own in quantitative', () => {
  assert.deepEqual(addedTools(project('fw', 'gale')), ['deidentify', 'compare']);
  assert.deepEqual(addedTools(project('quant', 'krippendorff')), ['deidentify']);
});

test('a second coder is added in Hsieh and Shannon only', () => {
  assert.ok(!addedTools(project('ta', 'reliability')).includes('intercoder'));
  const steps = routeOf(project('dca', 'hsiehShannon'));
  assert.equal(steps.filter((s) => s.tool === 'intercoder').every((s) => s.added), true);
});

test('a step the person switched on is their own choice', () => {
  const p = project('ta', 'reflexive');
  p.method.tools = { ...p.method.tools, compare: true };
  assert.ok(routeOf(p).some((s) => s.tool === 'compare'));
  assert.deepEqual(addedTools(p), ['deidentify']);
});

test('the list explains the mark once, under the method’s name, and each marked step in words', () => {
  const p = project('fw', 'gale');
  const steps = routeOf(p);
  assert.equal(railHeadHtml(p, steps).match(/added by temakart/g).length, 1);
  assert.equal(railHeadHtml(p, []).includes('added by temakart'), false);
  const html = routeHtml(steps, 0);
  assert.equal(html.match(/, added by temakart/g).length, 2);
  assert.match(html, /temakart adds this step to your method, to replace details that could identify a student/);
});
