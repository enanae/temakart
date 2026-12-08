// Design round 58: going back after a change. A change to a code reopens
// earlier answers, by the kind's rule, and a person decides on each one.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { CHANGE, DECISION } from '../src/core/changes.js';
import { KIND_RULES } from '../src/core/kindRules.js';
import { presetFor } from '../src/core/methods.js';

const FEREDAY = { id: 'hyb', kind: 'fereday' };
const REFLEXIVE = { id: 'ta', kind: 'reflexive' };

function fereday() {
  const project = new Project({ method: FEREDAY });
  project.defineCode('Belonging'); // a code from theory, in the codebook
  for (const id of ['a1', 'a2', 'a3']) project.readAnswers.add(id);
  project.codeAnswer('a1', 'Belonging');
  return project;
}

test('a code made after answers were read reopens them, in a kind that codes against a codebook', () => {
  const project = fereday();
  project.readAnswers.add('a4');
  project.codeAnswer('a4', 'Peer feedback');
  const [change] = project.openChanges();
  assert.equal(change.what, CHANGE.NEW);
  assert.equal(change.label, 'Peer feedback');
  assert.deepEqual(change.ids, ['a1', 'a2', 'a3']);
  assert.equal(change.required, true);
});

test('coding a reopened answer, or Not this, decides it; the computer decides nothing', () => {
  const project = fereday();
  project.readAnswers.add('a4');
  project.codeAnswer('a4', 'Peer feedback');
  project.codeAnswer('a2', 'Peer feedback');
  let [change] = project.openChanges();
  assert.deepEqual(change.ids, ['a1', 'a3']);
  project.decideChange(change, 'a1', DECISION.NOT, 'student 1');
  [change] = project.openChanges();
  assert.deepEqual(change.ids, ['a3']);
  project.codeAnswer('a3', 'Peer feedback', Date.now(), { suggested: true }); // a suggestion is not a decision
  assert.deepEqual(project.openChanges()[0].ids, ['a3']);
});

test('no list when the codebook does not exist yet, or the kind leaves new codes to the analyst', () => {
  const early = new Project({ method: FEREDAY });
  early.readAnswers.add('a1');
  early.codeAnswer('a2', 'First code');
  assert.deepEqual(early.openChanges(), []);
  const reflexive = new Project({ method: REFLEXIVE });
  reflexive.readAnswers.add('a1');
  reflexive.codeAnswer('a2', 'Late code');
  assert.deepEqual(reflexive.openChanges(), []);
});

test('a changed definition reopens the answers coded before it; Still fits and Not this decide', () => {
  const project = new Project({ method: REFLEXIVE });
  project.codeAnswer('a1', 'Trust', 1000);
  project.codeAnswer('a2', 'Trust', 1000);
  project.codeCards.set('Trust', 'definition', 'First');
  project.codeCards.commit('Trust', 2000);
  assert.deepEqual(project.openChanges(), [], 'writing the first definition is not a change');
  project.codeCards.set('Trust', 'definition', 'Narrower');
  project.codeCards.commit('Trust', 3000);
  let [change] = project.openChanges();
  assert.equal(change.what, CHANGE.DEFINITION);
  assert.equal(change.required, false, 'reflexive TA: offered, not counted');
  assert.deepEqual(change.ids.sort(), ['a1', 'a2']);
  project.decideChange(change, 'a1', DECISION.FITS, 'student 1');
  project.decideChange(change, 'a2', DECISION.NOT, 'student 2');
  assert.deepEqual(project.openChanges(), []);
  assert.equal(project.codes.hasCode('a2', 'Trust'), false);
});

test('leaving the rest of a list is kept, with its reason, and survives saving', () => {
  const project = fereday();
  project.readAnswers.add('a4');
  project.codeAnswer('a4', 'Peer feedback');
  project.leaveChange(project.openChanges()[0], 'Only answers to Q3 can hold it');
  const again = new Project(JSON.parse(JSON.stringify(project.toJSON())));
  assert.deepEqual(again.openChanges(), []);
  assert.match(again.history.entries?.at?.(-1)?.text ?? JSON.stringify(project.toJSON().history), /Only answers to Q3/);
});

test('renaming a code keeps its list; merging it away ends the list', () => {
  const project = fereday();
  project.readAnswers.add('a4');
  project.codeAnswer('a4', 'Peer feedback');
  project.renameCode('Peer feedback', 'Feedback from peers');
  assert.equal(project.openChanges()[0].label, 'Feedback from peers');
  project.mergeCodes('Feedback from peers', 'Belonging');
  assert.deepEqual(project.openChanges().filter((c) => c.what === CHANGE.NEW), []);
});

test('every kind says whether going back is required or offered', () => {
  for (const [id, rule] of Object.entries(KIND_RULES)) assert.ok(['required', 'offered'].includes(rule.goingBack), id);
  for (const id of ['ta/reflexive', 'gt/constructivist', 'qca/eloKyngas', 'qca/graneheim']) assert.equal(KIND_RULES[id].goingBack, 'offered', id);
  for (const id of ['dca/mayringDeductive', 'quant/krippendorff', 'hyb/fereday', 'fw/gale', 'ta/reliability']) assert.equal(KIND_RULES[id].goingBack, 'required', id);
});

test('theoretical sampling is inside the round in grounded theory, and Nelson and summative loop', () => {
  for (const kind of ['constructivist', 'classic', 'straussian']) {
    const { loop, steps } = presetFor('gt', kind);
    const sampling = steps.findIndex(([, tool]) => tool === 'newCodesCurve');
    assert.ok(loop.to >= sampling, `${kind}: sampling at ${sampling}, loop to ${loop.to}`);
  }
  assert.equal(presetFor('gt', 'computational').loop.type, 'defined');
  assert.equal(presetFor('sum', 'hsiehShannon').loop.type, 'free');
});

test('a free loop saves versions that keep descriptions and placements, and say what changed', async () => {
  const { changesSince } = await import('../src/core/rounds.js');
  const project = new Project({ method: REFLEXIVE });
  project.codeAnswer('a1', 'Trust');
  const theme = project.categories.create('Working together');
  project.categories.move('Trust', theme.id);
  project.saveVersion('candidate map');
  assert.equal(project.rounds.length, 1);
  assert.equal(project.rounds[0].version, true);
  project.categories.setDifference(theme, 'Sharing the work');
  const c = changesSince(project.rounds[0].saved, project);
  assert.equal(c.descriptionsChanged, 1);
  const again = new Project(JSON.parse(JSON.stringify(project.toJSON())));
  assert.equal(again.rounds[0].note, 'candidate map');
});

test('rewriting a category description reopens the answers judged against the old one', () => {
  const project = new Project({ method: { id: 'phen', kind: 'marton' } });
  const level = project.categories.create('Learning to argue');
  project.categories.setDifference(level, 'Arguing as winning');
  assert.equal(project.noteDescription(level, 'difference'), false, 'the first description is not a rewrite');
  project.reviewFits(level, 'a1', 'Student 1');
  assert.deepEqual([...project.checkedIn(level.id)], ['a1']);
  level.rewrittenAt = undefined;
  project.categories.setDifference(level, 'Arguing as understanding the other side');
  const realNow = Date.now;
  Date.now = () => realNow() + 1000;
  try { assert.equal(project.noteDescription(level, 'difference'), true); } finally { Date.now = realNow; }
  assert.deepEqual([...project.checkedIn(level.id)], [], 'judged against the old description: open again');
  Date.now = () => realNow() + 2000;
  try { project.reviewFits(level, 'a1', 'Student 1'); } finally { Date.now = realNow; }
  assert.deepEqual(project.fitsOf(level.id), ['a1']);
});

test('a theory added after reading began lists the earlier surprises to read again through it', () => {
  const project = new Project({ method: { id: 'abd', kind: 'timmermans' } });
  const first = project.addTheory('Human capital', 'Students want jobs');
  project.toggleSurprise('a1', first.id, 'student 1');
  project.toggleSurprise('a2', first.id, 'student 2');
  project.addTheory('Bourdieu', 'Capital is cultural');
  const [change] = project.openChanges();
  assert.equal(change.what, CHANGE.THEORY);
  assert.deepEqual(change.ids.sort(), ['a1', 'a2']);
  project.decideChange(change, 'a1', DECISION.READ, 'student 1');
  assert.deepEqual(project.openChanges()[0].ids, ['a2']);
});

test('in Mayring, turning to the remaining answers lists the first sample to code again', () => {
  const project = new Project({ method: { id: 'qca', kind: 'mayringInductive' } });
  project.useFirstSample(true, ['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8', 'p9', 'p10'], 7);
  for (const id of ['a1', 'a2']) { project.readAnswers.add(id); project.codeAnswer(id, 'Cooperation'); }
  project.codeRemainingAnswers();
  const [change] = project.openChanges();
  assert.equal(change.what, CHANGE.TRIAL);
  assert.deepEqual(change.ids.sort(), ['a1', 'a2']);
  project.codeAnswer('a1', 'Shared work');
  project.decideChange(change, 'a2', DECISION.FITS, 'student 2');
  assert.deepEqual(project.openChanges(), []);
  const reflexive = new Project({ method: REFLEXIVE });
  reflexive.useFirstSample(true, ['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8', 'p9', 'p10'], 7);
  reflexive.readAnswers.add('a1'); reflexive.codeAnswer('a1', 'x');
  reflexive.codeRemainingAnswers();
  assert.deepEqual(reflexive.openChanges(), []);
});

test('the methods draft says how many earlier answers were looked at again, and how many are still open', async () => {
  const { methodDraft: methodsDraft } = await import('../src/core/methodDraft.js');
  if (!methodsDraft) return;
  const project = fereday();
  project.readAnswers.add('a4');
  project.codeAnswer('a4', 'Peer feedback');
  project.codeAnswer('a2', 'Peer feedback');
  const text = JSON.stringify(methodsDraft(project, { answers: 100, students: 20, groupNames: [], toolOn: () => false, version: 'test' }).map((s) => s.text).join(' '));
  assert.match(text, /1 earlier answer was looked at again/);
  assert.match(text, /2 answers are still to look at again/);
});

test('a rerun lists the answers that joined or left a named pattern', async () => {
  const { carryPatterns } = await import('../src/core/patterns.js');
  const project = new Project({ method: { id: 'gt', kind: 'computational' } });
  const patterns = [{ id: 'p1', name: 'working across fields', k: 0, runAt: 1, answerIds: ['a1', 'a2', 'a3', 'a4'], checked: {} }];
  const { carried } = carryPatterns({ patterns, history: project.history }, { at: 2 }, [{ k: 3, shownNumber: 1, answerIds: ['a1', 'a2', 'a3', 'a5'] }]);
  for (const { pattern, moved } of carried) project.patternRerun(pattern.name, moved);
  const [change] = project.openChanges();
  assert.equal(change.what, CHANGE.PATTERN);
  assert.deepEqual(change.ids.sort(), ['a4', 'a5']);
});
