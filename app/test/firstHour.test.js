// Design round 42 (8 Dec 2026): the first hour as one path. Guards for the
// four shared changes: the data's shape open on the column check, key
// letters only once the keyboard is in use, Replace previews its
// placeholder, Overview in the list of steps on a laptop.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { keyboardInUse } from '../src/ui/keysInUse.js';
import { Deidentification } from '../src/core/deidentify.js';

const read = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');

test('the shape of the data is open on the column check, not folded', () => {
  assert.match(read('ui/columnsScreen.js'), /shapeHtml\(dataShape\(answers\)/);
  assert.doesNotMatch(read('ui/dataShapeView.js'), /<details/);
});

test('key letters wait for the keyboard', () => {
  const page = { closest: () => null };
  globalThis.Element ??= class {};
  assert.equal(keyboardInUse({ key: 'Tab', target: page }), true);
  assert.equal(keyboardInUse({ key: 'ArrowDown', target: page }), true);
  assert.equal(keyboardInUse({ key: 'j', target: page }), true);
  assert.equal(keyboardInUse({ key: 'c', ctrlKey: true, target: page }), false, 'copy is not a key move');
  assert.match(allCss(), /body:not\(\.keysInUse\) :is\(\.keyHint,\.keyLine,\.btn kbd,\.keysOnly\)\{display:none\}/);
});

test('Replace previews the placeholder without replacing', () => {
  const deid = Deidentification.fromJSON({});
  const row = { key: 'kari', kind: 'person', word: 'Kari', reasons: ['name'], places: [] };
  assert.equal(deid.previewLabel(row, 'S1'), '[person 1]');
  assert.equal(deid.isReplaced('kari'), false);
});

test('Overview is the first project button in the list on a laptop', () => {
  assert.match(read('ui/frameRail.js'), /if \(inRail && overview\.parentElement !== buttons\) buttons\.prepend\(overview\);/);
});

import { drawSample, sampleSize, sampleSourceOf } from '../src/core/firstSample.js';
import { Project } from '../src/core/project.js';
import { allCss } from './lib/css.js';

const students = Array.from({ length: 200 }, (_, i) => `S${String(i + 1).padStart(3, '0')}`);

test('a first sample is a random tenth of the students, at least five, the same from the same seed', () => {
  const a = drawSample(students, 42);
  assert.equal(a.students.length, 20);
  assert.deepEqual(drawSample(students, 42).students, a.students);
  assert.notDeepEqual(drawSample(students, 43).students, a.students);
  assert.equal(sampleSize(30), 5);
  assert.equal(sampleSize(5), 0, 'too small to leave answers for afterwards');
});

test('only methods whose sources work on part of the material start with a first sample', () => {
  assert.match(sampleSourceOf({ id: 'qca', kind: 'mayringInductive' }), /Mayring 2014/);
  assert.equal(sampleSourceOf({ id: 'qca', kind: 'eloKyngas' }), null, 'Elo and Kyngäs prescribe no trial coding (method review, second pass)');
  assert.equal(sampleSourceOf({ id: 'qca', kind: 'graneheim' }), null);
  assert.match(sampleSourceOf({ id: 'fw', kind: 'gale' }), /Gale/);
  assert.equal(sampleSourceOf({ id: 'ta', kind: 'reflexive' }), null, 'Braun and Clarke: the whole data set');
  assert.equal(sampleSourceOf({ id: 'phen', kind: 'marton' }), null);
  assert.equal(sampleSourceOf({ id: 'gt', kind: 'computational' }), null);
});

test('the project draws its sample once, keeps it, and records it; projects with work keep the whole file', () => {
  const p = new Project();
  p.chooseMethod({ id: 'qca', kind: 'mayringInductive', called: 'categories', help: 'while', label: 'QCA' });
  assert.equal(p.ensureFirstSample(students, 7), true);
  assert.equal(p.activeSample.students.length, 20);
  assert.match(p.history.entries.at(-1).text, /First sample: 20 of 200 students drawn at random \(seed 7\)/);
  assert.equal(p.ensureFirstSample(students, 8), false, 'drawn once');
  const again = Project.fromJSON(JSON.parse(JSON.stringify(p)));
  assert.deepEqual(again.activeSample.students, p.activeSample.students, 'kept across a reload');
  again.codeRemainingAnswers();
  assert.equal(again.activeSample, null);
  assert.equal(again.firstSample.done, true);

  const old = new Project({ method: { id: 'qca', kind: 'eloKyngas' }, codes: { a1: ['x'] } });
  old.ensureFirstSample(students, 7);
  assert.equal(old.firstSample, null, 'a project saved with codes keeps working on the whole file');

  const reflexive = new Project();
  reflexive.chooseMethod({ id: 'ta', kind: 'reflexive', called: 'themes', help: 'after', label: 'TA' });
  reflexive.ensureFirstSample(students, 7);
  assert.equal(reflexive.firstSample, null);
  reflexive.useFirstSample(true, students, 9);
  assert.equal(reflexive.activeSample.students.length, 20, 'an expert can still choose one');
  reflexive.useFirstSample(false, students);
  assert.equal(reflexive.firstSample, null);
});

import { methodDraft } from '../src/core/methodDraft.js';

test('the methods draft says how the codes were first developed', () => {
  const p = new Project();
  p.chooseMethod({ id: 'qca', kind: 'eloKyngas', called: 'categories', help: 'while', label: 'QCA' });
  p.ensureFirstSample(students, 7);
  assert.equal(p.firstSample, null, 'Elo and Kyngäs start on the whole file');
  p.useFirstSample(true, students, 7);
  const text = methodDraft(p, { answers: 1195, students: 200, groupNames: [], toolOn: () => false }).map((s) => s.text ?? s).join(' ');
  assert.match(text, /random sample of 20 students of 200 \(random seed 7; the random draw is temakart’s default\), following a pilot phase on part of the material \(Schreier 2012\)/);
  assert.doesNotMatch(text, /Mayring/, "Elo and Kyngäs prescribe no trial coding of Mayring's kind (method review 8 Dec)");
});

test('routes that already code a sample as steps get no second one', () => {
  assert.equal(sampleSourceOf({ id: 'ta', kind: 'reliability' }), null);
  assert.equal(sampleSourceOf({ id: 'quant', kind: 'krippendorff' }), null);
});
