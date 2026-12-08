// Design round 55: machine-assisted coding in quantitative content analysis.
import test from 'node:test';
import assert from 'node:assert/strict';
import { trainSoftmax, probabilities, bestOf, machineCheck, pointAt, weakGroups, codingPace, duration, conditionsOf, MIN_EXAMPLES, GOOD } from '../src/core/machineCoding.js';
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
  assert.match(project.history.entries.at(-1).text, /^Machine-assisted coding of “Tone” .* coded 2 of 10 answers left, where at least 90 % sure; .* alpha 0\.86; by group: Humaniora 0\.84/);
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
