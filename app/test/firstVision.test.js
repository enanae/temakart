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
const { nearCardHtml } = await import('../src/ui/coding/readCode/similar.js');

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

// ---- plan 4, week 4: fewer presses from similar answers to a theme ----
function workspaceWithVectors(sample) {
  const ws = workspaceOn('qca', 'eloKyngas');
  ws.answers = ['p1', 'p2', 'p3', 'p4'].map((personId, k) => ({ id: `a${k}`, personId, text: `Answer ${k}. It has two sentences.` }));
  ws.indexById = new Map(ws.answers.map((a, k) => [a.id, k]));
  ws.vectors = [[1, 0], [0.9, 0.1], [0.8, 0.2], [0.7, 0.3]].map((v) => Float32Array.from(v));
  ws.variety = {};
  ws.nearInFull = new Set();
  ws.nonAnswerIndexes = () => new Set();
  Object.defineProperty(ws.project, 'activeSample', { value: sample ? { students: sample } : null });
  return ws;
}

test('similar answers come from the first sample while one is open, and from all answers after it', () => {
  const found = (ws) => ws.similarTo(0).map(([j]) => j);
  assert.deepEqual(found(workspaceWithVectors(null)), [1, 2, 3]);
  assert.deepEqual(found(workspaceWithVectors(['p1', 'p3', 'p4'])), [2, 3]);
});

test('the audit trail says when a similar answer was shown in full before its code', () => {
  const ws = workspaceWithVectors(null);
  assert.equal(ws.nearFoundAs(1, 'a similar answer'), 'a similar answer');
  ws.toggleNearInFull(1);
  assert.equal(ws.nearFoundAs(1, 'a similar answer'), 'a similar answer, shown in full');
  ws.toggleNearInFull(1);
  assert.equal(ws.nearFoundAs(1, 'a similar answer'), 'a similar answer');
});

test('where answers are read before coding, a similar answer has no buttons until it is shown in full', () => {
  const ws = workspaceWithVectors(null);
  const card = (inFull) => {
    if (inFull) ws.nearInFull.add(1);
    return nearCardHtml(ws, { j: 1, k: 0, focus: 'similar-0', match: null, meta: '', decisions: '<button data-apply="1"></button>' });
  };
  const cut = card(false);
  assert.match(cut, /aria-expanded="false"/);
  assert.doesNotMatch(cut, /data-apply|Open the answer/);
  const inFull = card(true);
  assert.match(inFull, /aria-expanded="true"/);
  assert.match(inFull, /data-apply="1".*Open the answer/s);
  assert.doesNotMatch(inFull, /class="t clip"/);
});
