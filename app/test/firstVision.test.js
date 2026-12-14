// Six-week plan, week 2: "Find answers close to this code" on the coding
// screen centres the similar answers on the code, beside the answer being
// read, instead of opening a list that replaces it (fresh-eyes panel 14 Dec:
// 5 of 6 readers read that list as the computer coding; 19-user walk,
// option A). An answer opened from the similar answers keeps them shown.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { routeOf } from '../src/core/route.js';

const { CodingWorkspace } = await import('../src/ui/coding/codingWorkspace.js');

function workspaceOn(methodId, kind) {
  const project = new Project();
  project.method = { id: methodId, kind, called: 'categories', tools: {}, added: [] };
  project.help = 'after';
  const steps = routeOf(project);
  const ws = Object.create(CodingWorkspace.prototype);
  const coding = steps.find((s) => s.home?.tab === 'code');
  Object.assign(ws, { project, tab: 'code', current: 0, routeNav: { steps, step: coding }, calls: [] });
  ws.answers = [{ id: 'a1', personId: 'p1' }];
  ws.studentName = () => 'Student 1';
  ws.changed = () => ws.calls.push('changed');
  ws.focusNext = (key) => ws.calls.push(`focus ${key}`);
  Object.defineProperty(ws, 'sampleBlind', { value: false });
  return ws;
}

test('on a coding step the search stays beside the answer, with short words', () => {
  for (const [method, kind] of [['dca', 'hsiehShannon'], ['gt', 'constructivist'], ['qca', 'graneheim'], ['fw', 'gale'], ['ta', 'codebook']]) {
    const ws = workspaceOn(method, kind);
    assert.equal(ws.closeSearchInPlace(), true, `${method}/${kind}`);
    assert.equal(ws.closeSearchLabel(), 'Find answers close to this code');
  }
});

test('the search centres the similar answers on the code and says so in the audit trail', () => {
  const ws = workspaceOn('gt', 'constructivist');
  ws.openSuggestions('working together');
  assert.equal(ws.similarCode, 'working together');
  assert.equal(ws.sideView, 'similar');
  assert.equal(ws.tab, 'code', 'the answer being read stays on screen');
  assert.equal(ws.openedHere, 0, 'asking for them shows them, also where similar answers wait to be asked for');
  assert.match(ws.project.history.entries.at(-1).text, /Showed answers close to “working together”/);
  ws.centreSimilarOn(null);
  assert.equal(ws.similarCode, null);
});
