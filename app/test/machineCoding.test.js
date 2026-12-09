// Design round 55: machine-assisted coding in quantitative content analysis.
import test from 'node:test';
import assert from 'node:assert/strict';
import { trainSoftmax, probabilities, bestOf, machineCheck, pointAt, weakGroups, codingPace, duration, conditionsOf, spotSize, spotSample, spotCheck, MIN_EXAMPLES, GOOD } from '../src/core/machineCoding.js';
import { Project } from '../src/core/project.js';
import { presetFor } from '../src/core/methods.js';
import { computerHelpLines } from '../src/core/methodDraft.js';

// Points around one centre per class, made unit length, from a fixed seed.
function data(n, classes, noise, seed = 7) {
  let s = seed;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const d = 24;
  const centres = Array.from({ length: classes }, () => Array.from({ length: d }, () => rnd() - 0.5));
  return Array.from({ length: n }, (_, i) => {
    const c = i % classes;
    const v = centres[c].map((x) => x + (rnd() - 0.5) * noise);
    const len = Math.hypot(...v);
    return { x: Float32Array.from(v.map((x) => x / len)), label: c };
  });
}

test('the classifier learns separable classes', () => {
  const rows = data(120, 3, 0.3);
  const model = trainSoftmax(rows.map((r) => r.x), rows.map((r) => r.label), 3);
  const right = rows.filter((r) => bestOf(probabilities(model, r.x)).at === r.label).length;
  assert.ok(right / rows.length > 0.95);
  const p = probabilities(model, rows[0].x);
  assert.ok(Math.abs(p.reduce((a, b) => a + b, 0) - 1) < 1e-9);
});

test('the check: surer codes fewer answers, the best threshold reaches 0.800 overall and per group', () => {
  const rows = data(240, 3, 2.5).map((r, i) => ({ ...r, group: i % 2 ? 'Group 1' : 'Group 2' }));
  const left = data(200, 3, 2.5, 11).map((r) => r.x);
  const check = machineCheck({ labelled: rows, left, classes: ['a', 'b', 'c', 'none'], codable: [true, true, true, false] });
  const low = pointAt(check, 0.5);
  const high = pointAt(check, 0.95);
  assert.ok(high.coded <= low.coded);
  assert.ok(high.n <= low.n);
  if (check.best !== null) {
    const best = pointAt(check, check.best);
    assert.ok(best.alpha >= GOOD);
    assert.deepEqual(weakGroups(best), []);
  }
  assert.equal(check.left.length, left.length);
});

test('a value it may not use is never coded', () => {
  const rows = data(90, 3, 0.3).map((r) => ({ ...r, group: null }));
  const left = data(60, 3, 0.3, 3).map((r) => r.x);
  const check = machineCheck({ labelled: rows, left, classes: ['a', 'b', 'c'], codable: [true, true, false] });
  const all = pointAt(check, 0.5);
  // About a third of the answers left are class c: the computer leaves them to the person.
  assert.ok(all.coded <= 45);
});

test('pace: the median gap between coded answers, breaks left out', () => {
  const times = {};
  for (let i = 0; i < 30; i += 1) times[`a${i}`] = { x: 1_000_000 + i * 20_000 + (i > 15 ? 3_600_000 : 0) };
  assert.equal(codingPace(times), 20);
  assert.equal(codingPace({ a: { x: 1 } }), null);
  assert.equal(duration(130), '2 h 10 min');
  assert.equal(duration(45), '45 min');
});

test('conditions: codebook unchanged since the test, alpha at least 0.800, enough examples', () => {
  const counts = [{ value: 'Positive', n: MIN_EXAMPLES }, { value: 'Negative', n: 3 }];
  assert.equal(conditionsOf({ tested: 0.85, changed: 0, counts }).ok, true);
  assert.equal(conditionsOf({ tested: 0.85, changed: 1, counts }).ok, false);
  assert.equal(conditionsOf({ tested: 0.7, changed: 0, counts }).ok, false);
  assert.equal(conditionsOf({ tested: null, changed: null, counts }).ok, false);
  assert.deepEqual(conditionsOf({ tested: 0.85, changed: 0, counts }).values.map((v) => v.enough), [true, false]);
});

test('only quantitative content analysis offers it; elsewhere it is off with a reason', () => {
  assert.equal(presetFor('quant', 'krippendorff').tools.machineCoding.state, 'away');
  const qca = presetFor('qca', presetFor('qca').kind).tools.machineCoding;
  assert.equal(qca.state, 'off');
  assert.match(qca.reason, /quantitative content analysis/);
});

test('a run goes on dashed, is in the audit trail and the methods draft, and undoes', () => {
  const project = new Project({ method: { id: 'quant', kind: 'krippendorff', called: 'codes' } });
  const run = project.applyMachineRun({ variable: 'Tone', threshold: 0.9, codes: { a1: 'Positive', a2: 'Negative' }, alpha: 0.86, groups: [{ group: 'Humaniora', n: 40, alpha: 0.84 }], left: 10 });
  assert.equal(project.codes.hasCode('a1', 'Positive'), true);
  assert.equal(project.suggested.unseen('a1', 'Positive'), true);
  assert.deepEqual([...project.machineCoded()].sort(), ['a1', 'a2']);
  assert.match(project.history.entries.at(-1).text, /^Machine-assisted coding of “Tone” .* coded 2 of 10 answers left, where its confidence was at least 90 %; .* alpha 0\.86; by group and question: Humaniora 0\.84/);
  assert.match(computerHelpLines(project, {}).join(' '), /machine-assisted coding .* for “Tone”, the computer coded 2 answers of the 10 left/);
  // The person opened a2 and kept it: that code stays.
  project.suggested.see('a2');
  assert.equal(project.undoMachineRun(run.id), 1);
  assert.equal(project.codes.hasCode('a1', 'Positive'), false);
  assert.equal(project.codes.hasCode('a2', 'Negative'), true);
  assert.equal(project.machineCoded().size, 0);
  const back = Project.fromJSON(JSON.parse(JSON.stringify(project.toJSON())));
  assert.equal(back.machine.runs.length, 1);
});

// Part 7: the spot check of a run's own output.
test('spot check size: at least 50 or a tenth, never more than half of what it coded', () => {
  assert.equal(spotSize(640), 64);
  assert.equal(spotSize(300), 50);
  assert.equal(spotSize(60), 30);
  assert.equal(spotSize(0), 0);
  const ids = Array.from({ length: 200 }, (_, i) => `a${i}`);
  assert.equal(spotSample(ids).length, 50);
  assert.deepEqual(spotSample(ids), spotSample(ids)); // the fixed random order
});

test('spot check alpha: the computer against the person, no value counted, per group', () => {
  const computer = {}; const person = {}; const group = {};
  for (let i = 0; i < 30; i++) {
    const id = `a${i}`;
    computer[id] = i % 2 ? 'Positive' : 'Negative';
    group[id] = i < 20 ? 'Humaniora' : 'Medisin';
    person[id] = [computer[id]];
  }
  const all = spotCheck({ computer, person, values: ['Positive', 'Negative'], groupOf: (id) => group[id] });
  assert.equal(all.n, 30);
  assert.equal(all.alpha, 1);
  assert.deepEqual(all.groups.map((g) => [g.group, g.n, g.alpha]), [['Humaniora', 20, 1], ['Medisin', 10, 1]]);
  // The person left four answers without a value: they count as disagreement.
  for (const id of ['a0', 'a1', 'a2', 'a3']) person[id] = [];
  assert.ok(spotCheck({ computer, person, values: ['Positive', 'Negative'] }).alpha < 1);
  // Only answers the person looked at count; under 10 cannot be judged.
  const few = spotCheck({ computer, person: { a5: ['Positive'] }, values: ['Positive', 'Negative'] });
  assert.deepEqual([few.n, few.alpha], [1, null]);
});

test('a run holds back its spot check sample blind, records the result, and says so in the methods draft', () => {
  const project = new Project({ method: { id: 'quant', kind: 'krippendorff', called: 'codes' } });
  const run = project.applyMachineRun({ variable: 'Tone', threshold: 0.9, codes: { a1: 'Positive', a2: 'Negative', a3: 'Positive' }, alpha: 0.86, groups: [], left: 10, spot: ['a3'] });
  assert.equal(project.codes.hasCode('a3', 'Positive'), false, 'held back: no computer code to anchor on');
  assert.deepEqual([...project.machineCoded()].sort(), ['a1', 'a2']);
  assert.equal(run.share.coded, 2);
  assert.equal(project.openSpotCheck(), run);
  assert.match(project.history.entries.at(-1).text, /Held back 1 answer it coded, at random, for a blind spot check$/);
  assert.match(computerHelpLines(project, {}).join(' '), /a blind spot check of 1 answer it coded was not finished/);
  project.finishSpotCheck(run.id, { n: 12, alpha: 0.91, groups: [{ group: 'Humaniora', n: 12, alpha: 0.9 }] });
  assert.equal(project.openSpotCheck(), null);
  assert.match(project.history.entries.at(-1).text, /^Spot check of machine-assisted coding of “Tone”: coded 12 of its answers, drawn at random, without seeing the computer’s codes; Krippendorff’s alpha between you and the computer 0\.91; by group and question: Humaniora 0\.90$/);
  assert.match(computerHelpLines(project, {}).join(' '), /in a blind spot check of 12 answers it coded, drawn at random and coded by me without seeing its codes, alpha was 0\.91 \(by group and question: Humaniora 0\.90\)/);
  // Undo takes off only the computer's codes, never the person's own on the sample.
  project.codeAnswer('a3', 'Positive');
  assert.equal(project.undoMachineRun(run.id), 2);
  assert.equal(project.codes.hasCode('a3', 'Positive'), true);
  const back = Project.fromJSON(JSON.parse(JSON.stringify(project.toJSON())));
  assert.equal(back.machine.runs[0].spot.alpha, 0.91);
});

// Round 16 (deferred item): agreement per question as well as per group.
test('the check is judged per question too: a question it codes badly blocks the best setting', () => {
  const good = data(160, 3, 0.4).map((r, i) => ({ ...r, strata: [i % 2 ? 'Group 1' : 'Group 2', 'Q1'] }));
  // Q2: labels unrelated to the vectors, so the computer cannot learn them there.
  let s = 5;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const bad = data(160, 3, 0.4, 13).map((r, i) => ({ ...r, label: Math.floor(rnd() * 3), strata: [i % 2 ? 'Group 1' : 'Group 2', 'Q2'] }));
  const check = machineCheck({ labelled: [...good, ...bad], left: [], classes: ['a', 'b', 'c'], codable: [true, true, true] });
  const point = pointAt(check, 0.6);
  const names = point.groups.map((g) => g.group).sort();
  assert.deepEqual(names, ['Group 1', 'Group 2', 'Q1', 'Q2']);
  const q2 = point.groups.find((g) => g.group === 'Q2');
  assert.ok(q2.alpha === null || q2.alpha < GOOD);
  if (check.best !== null) assert.ok(pointAt(check, check.best).groups.every((g) => g.alpha === null || g.alpha >= GOOD));
});

test('the spot check takes strata as a list', () => {
  const computer = { a1: 'x', a2: 'y', a3: 'x', a4: 'y' };
  const person = { a1: ['x'], a2: ['y'], a3: ['x'], a4: ['y'] };
  const r = spotCheck({ computer, person, values: ['x', 'y'], groupOf: (id) => ['Humaniora', id < 'a3' ? 'Question 1' : 'Question 2'] });
  assert.deepEqual(r.groups.map((g) => g.group).sort(), ['Humaniora', 'Question 1', 'Question 2']);
});

// Two-week plan C1 (survey-export and round 59 leftovers).
import { machineInputs } from '../src/ui/coding/machineView.js';
import { groupStudents, groupsByStudent } from '../src/core/groups.js';
import { Ticks } from '../src/core/ticks.js';

function fakeWorkspace({ ticks }) {
  const answers = [];
  const students = [];
  for (let p = 0; p < 4; p += 1) {
    const id = `S${p}`;
    students.push({ id, groups: { Programme: p === 0 ? ticks : new Ticks([p % 2 ? 'Bachelor' : 'Master']) } });
    for (const q of ['fri', 'fri2']) answers.push({ id: `${id}-${q}`, personId: id, question: q, text: '' });
  }
  const codes = new Map(answers.map((a) => [a.id, ['yes']]));
  return {
    answers,
    order: answers.map((_, i) => i),
    vectors: answers.map(() => Float32Array.from([1, 0])),
    compareBy: ['Programme'],
    students: () => students,
    corpus: null,
    project: {
      machineCoded: () => new Set(),
      readAnswers: new Set(answers.map((a) => a.id)),
      codes: { byAnswer: codes, hasCode: (id, v) => (codes.get(id) ?? []).includes(v) },
    },
  };
}

test('a student ticked in two boxes is counted in both groups, never only the last', () => {
  const groups = groupStudents([{ id: 'a', groups: { P: new Ticks(['Bachelor', 'Master']) } }, { id: 'b', groups: { P: new Ticks(['Master']) } }], ['P']);
  const byStudent = groupsByStudent(groups);
  assert.deepEqual(byStudent.get('a'), ['Bachelor', 'Master']);
  assert.deepEqual(byStudent.get('b'), ['Master']);
  const ws = fakeWorkspace({ ticks: new Ticks(['Bachelor', 'Master']) });
  const { labelled } = machineInputs(ws, { name: 'v', codes: ['yes', 'no'] });
  const first = labelled.find((r) => r.id === 'S0-fri');
  assert.ok(first.strata.includes('Group 1') && first.strata.includes('Group 2'), `strata were ${first.strata}`);
});

test('the spot check counts a two-box student in each group', () => {
  const ids = Array.from({ length: 12 }, (_, i) => `a${i}`);
  const computer = Object.fromEntries(ids.map((id) => [id, 'x']));
  const person = Object.fromEntries(ids.map((id) => [id, ['x']]));
  const r = spotCheck({ computer, person, values: ['x', 'y'], groupOf: () => ['Bachelor', 'Master'] });
  assert.deepEqual(r.groups.map((g) => [g.group, g.n]), [['Bachelor', 12], ['Master', 12]]);
});

test('machine-coding alpha learns only from the questions a variable applies to', () => {
  const ws = fakeWorkspace({ ticks: new Ticks(['Bachelor']) });
  const all = machineInputs(ws, { name: 'v', codes: ['yes', 'no'] });
  const one = machineInputs(ws, { name: 'v', codes: ['yes', 'no'], questions: ['fri2'] });
  assert.equal(all.labelled.length, 8);
  assert.equal(one.labelled.length, 4);
  assert.ok(one.labelled.every((r) => r.id.endsWith('fri2')));
});
