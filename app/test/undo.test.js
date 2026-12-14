// Design round 69 (Lane D, mistakes and undo): one Undo for every change to
// the project, named in the change's own words, honest in the audit trail.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { WorkspaceUndo } from '../src/ui/coding/workspace/undo.js';
import { sourceOf } from './sourceText.js';

function workspace() {
  const said = { textContent: '' };
  const ws = Object.create(WorkspaceUndo.prototype);
  Object.assign(ws, {
    project: new Project(),
    container: { querySelector: () => said, isConnected: true },
    said,
    say(text) { said.textContent = text; this.lastSaid = { text, at: (this.lastSaid?.at ?? 0) + 1 }; },
    save() { this.noteSaved(); },
    render() {},
    change(fn, words) { fn(this.project); this.undoPoint(); this.save(); this.say(words); },
  });
  ws.startUndo();
  return ws;
}
const tick = () => new Promise((r) => setTimeout(r, 0));

test('a change can be undone and done again, and the audit trail says so', async () => {
  const ws = workspace();
  ws.change((p) => p.codeAnswer('a1', 'working together'), 'Code “working together” added.');
  await tick();
  assert.deepEqual(ws.project.codes.names(), ['working together']);
  assert.equal(ws.undoStack.at(-1).label, 'Code “working together” added');
  ws.undo();
  assert.deepEqual(ws.project.codes.names(), []);
  assert.equal(ws.said.textContent, 'Undone: Code “working together” added.');
  assert.match(ws.project.history.entries.at(-1).text, /^Undid: Code “working together” added$/);
  ws.redo();
  assert.deepEqual(ws.project.codes.names(), ['working together']);
  assert.match(ws.project.history.entries.at(-1).text, /^Redid:/);
});

test('moving to another answer is not a change to undo', () => {
  const ws = workspace();
  ws.change((p) => { p.currentAnswer = 'a7'; p.readAnswers.add('a7'); }, 'Answer from student 7.');
  assert.equal(ws.undoStack.length, 0);
  // Backlog 7.10: leaving an answer marks it judged; moving on in Familiarisation.
  ws.change((p) => { p.judgedAnswers.add('a7'); }, 'Answer from student 8.');
  ws.change((p) => { p.familiarisation.question = 'q2'; p.familiarisation.questionsRead?.push?.('q2'); }, 'Question q2, 2 of 2.');
  assert.equal(ws.undoStack.length, 0);
});

test('an undo keeps text typed after the change it goes back before', () => {
  const ws = workspace();
  ws.change((p) => p.codeAnswer('a1', 'time'), 'Code “time” added.');
  ws.change((p) => p.codeAnswer('a1', 'cost'), 'Code “cost” added.');
  ws.project.expectation = { text: 'typed after' }; // typed into a field: saved without a change
  ws.save();
  ws.undo();
  assert.deepEqual(ws.project.codes.names(), ['time']);
});

test('the workspace saves an undo point on every change, and keys skip text fields', () => {
  const src = sourceOf('ui/coding/codingWorkspace.js');
  assert.match(src, /this\.undoPoint\(\);[^\n]*\n\s*this\.save\(\);/);
  assert.match(src, /this\.noteSaved\(\);/);
  assert.match(sourceOf('ui/coding/workspace/undo.js'), /closest\?\.\('input, textarea, select, \[contenteditable="true"\]'\)/);
});

test('round 77: Undo belongs to the step it was made on', async () => {
  const ws = workspace();
  ws.routeNav = { step: { label: 'Coding' } };
  ws.change((p) => p.codeAnswer('a1', 'time'), 'Coded “time”.');
  await tick();
  ws.routeNav = { step: { label: 'Generating initial themes' } };
  ws.undo();
  assert.deepEqual(ws.project.codes.names(), ['time'], 'a change on another step is not taken back out of sight');
  assert.equal(ws.said.textContent, 'Nothing to undo on this step.');
  ws.routeNav = { step: { label: 'Coding' } };
  ws.undo();
  assert.deepEqual(ws.project.codes.names(), []);
  ws.redo();
  assert.deepEqual(ws.project.codes.names(), ['time']);
});

test('week 3: Undo never borrows an older message that was not the change', async () => {
  const ws = workspace();
  ws.say('Next most different is ready.'); // the computer, not the person
  ws.change((p) => p.codeAnswer('a1', 'time'), '');
  await tick();
  assert.equal(ws.undoStack.at(-1).label, 'the last change');
  ws.say('Similarity and shared words hidden.'); // a view, not work
  ws.change((p) => p.codeAnswer('a1', 'cost'), 'Code “cost” added.');
  await tick();
  assert.equal(ws.undoStack.at(-1).label, 'Code “cost” added');
});
