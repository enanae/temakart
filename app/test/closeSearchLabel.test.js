// Lane A, A2 (two-week plan, 9 Dec 2026). The door inventory found one
// control whose same words led to different places: "Find answers close
// to this code" stays in the step in some methods and opens a later step
// (Negative cases, Code suggestions) in others. The button now names the
// step it opens when that step is another one (Norman: knowledge in the
// world; HiLight: an element that looks the same behaves the same).
import test from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { routeOf, SCREENS } from '../src/core/route.js';

const { CodingWorkspace } = await import('../src/ui/coding/codingWorkspace.js');

const label = (methodId, kind, onLabel) => {
  const project = new Project();
  project.method = { id: methodId, kind, called: 'categories', tools: {}, added: [] };
  project.help = 'after';
  const steps = routeOf(project);
  const ws = Object.create(CodingWorkspace.prototype);
  ws.project = project;
  ws.routeNav = { steps, step: steps.find((s) => s.label === onLabel) ?? steps[0] };
  return { text: ws.closeSearchLabel(), holder: steps.find((s) => s.home?.screen === SCREENS.CODING && s.home.tab === 'challenge') };
};

test('the search names the step it opens when it leaves the step', () => {
  const { text, holder } = label('dca', 'hsiehShannon', 'Codebook from theory');
  assert.ok(holder, 'directed QCA has a step that holds the search');
  assert.equal(text, `Find answers close to this code in “${holder.label}”`);
});

test('on the step that holds the search, or where none does, the words stay short', () => {
  const dca = label('dca', 'hsiehShannon', null);
  const on = label('dca', 'hsiehShannon', dca.holder.label);
  assert.equal(on.text, 'Find answers close to this code');
  const mayring = label('qca', 'mayringInductive', 'Category definition and level of abstraction');
  if (!mayring.holder) assert.equal(mayring.text, 'Find answers close to this code');
});
