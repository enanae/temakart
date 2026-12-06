// Design round 10 (6 December 2026, direction B): the app asks only what
// the method does not already answer. Guards: no screen that only waits
// for the model; the method page asks only for the kind; the
// preconceptions note has one door per method; the loop note is not shown
// on steps outside every loop; the summative method's note is true.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { METHODS, FAMILIES, approachOf } from '../src/core/methods.js';
import { presetState, hasPreconceptionsStep } from '../src/ui/methodScreen.js';

const read = (path) => fs.readFileSync(new URL(path, import.meta.url), 'utf8');

test('no waiting screen between the method and step 1 (cause K4)', () => {
  assert.equal(fs.existsSync(new URL('../src/ui/readingScreen.js', import.meta.url)), false);
  assert.doesNotMatch(read('../src/main.js'), /renderReadingScreen|startNow/);
});

test('the method page asks only for the kind: nothing behind a Change button (design round 21)', () => {
  const screen = read('../src/ui/methodScreen.js');
  assert.doesNotMatch(screen, /id="changeDetails"/);
  assert.doesNotMatch(screen, /Groups of codes are called/, 'the method sets the word for groups of codes');
  assert.doesNotMatch(screen, /name="help"/, 'when the computer helps is the Method panel switch, not a second choice here');
  assert.doesNotMatch(read('../src/ui/methodPanel.js'), /Groups of codes are called/);
  for (const method of METHODS) {
    for (const kind of method.kinds) assert.equal(presetState(method.id, kind.id).details, undefined, `${method.id}/${kind.id}`);
  }
});

test('every method says which computational and corpus tools it starts with', async () => {
  const { computerHelp } = await import('../src/ui/methodScreen.js');
  const gtNelson = computerHelp(presetState('gt', 'computational'));
  assert.equal(gtNelson.on[0], 'clusters and topic models');
  assert.ok(gtNelson.on.includes('similar answers while you read'));
  const reflexive = computerHelp(presetState('ta', 'reflexive'));
  assert.ok(reflexive.on.includes('similar answers only when you open them'));
  assert.ok(!reflexive.away.includes('clusters and topic models'), 'left out by Braun and Clarke, so not offered as one switch away');
  assert.ok(computerHelp(presetState('gt', 'constructivist')).away.includes('clusters and topic models'));
});

test('methods with a preconceptions step write the note there, not also on the method screen', () => {
  const withStep = [];
  for (const method of METHODS) {
    for (const kind of method.kinds) if (hasPreconceptionsStep(presetState(method.id, kind.id))) withStep.push(`${method.id}/${kind.id}`);
  }
  assert.ok(withStep.some((k) => k.startsWith('phen/')), 'phenomenography brackets in its own step');
  assert.ok(withStep.some((k) => k.startsWith('abd/')), 'abductive analysis writes its theories in its own step');
  assert.equal(hasPreconceptionsStep(presetState('qca', null)), false);
});

// Design round 25: every choice on the method screen says what it is for,
// with its established name and source under it, so the list needs no
// separate questions screen.
test('every method choice says what it is for, and names its source', () => {
  for (const family of FAMILIES) {
    assert.ok(family.end, family.id);
    if (family.approaches.length > 1) for (const a of family.approaches) assert.ok(a.from, `${family.id}/${a.name}`);
  }
  for (const method of METHODS) {
    if (method.kinds.length < 2) continue;
    for (const kind of method.kinds) assert.ok(kind.cite && (kind.does || approachOf(method.id, kind.id)?.from), `${method.id}/${kind.id}`);
  }
  assert.doesNotMatch(read('../src/ui/methodScreen.js'), /notSure|I’m not sure/);
});

test('the summative method no longer says word tools come later', () => {
  assert.doesNotMatch(read('../src/ui/methodScreen.js'), /Word tools come in a later update/);
});

test('the loop note is left out on De-identify and the report', () => {
  const bar = read('../src/ui/loopBar.js');
  assert.match(bar, /OUTSIDE_LOOPS = \['deidentify', 'report'\]/);
});

test('the columns screen opens on one sentence when the guesses are sure', () => {
  const screen = read('../src/ui/columnsScreen.js');
  assert.match(screen, /let changing = !mapping\.person;/);
  assert.match(screen, /id="changeColumns"/);
});

test('De-identify groups words by the rule that found them, one decision per group (cause K3)', async () => {
  const { groupRows } = await import('../src/ui/deidentifyStep.js');
  const row = (word, reasons) => ({ key: word.toLowerCase(), word, reasons, uses: 1 });
  const groups = groupRows([
    row('Kari', ['name']), row('Alta', ['place']), row('NTNU', ['institution']), row('SOS1001', ['course']),
    row('Teams', ['capital']), row('Per', ['name', 'capital']), row('the only Sámi student', ['own']),
  ]);
  assert.deepEqual(groups.map((g) => [g.id, g.rows.map((r) => r.word)]), [
    ['name', ['Kari', 'Per']], ['place', ['Alta', 'NTNU']], ['course', ['SOS1001']],
    ['own', ['the only Sámi student']], ['capital', ['Teams']],
  ]);
  const step = read('../src/ui/deidentifyStep.js');
  assert.match(step, /data-group-replace=/);
  assert.match(step, /data-group-not=/);
  assert.match(step, /Decide one by one/);
});

test('the coding screen shows no explanation for tools not ready yet (cause K5)', () => {
  const tab = read('../src/ui/coding/readCodeTab.js');
  // Design round 25: a move that can't work yet is not shown at all.
  assert.match(tab, /\$\{ws\.hasMeaning \? '' : 'disabled hidden'\}/, 'Most different is hidden until the similar answers are ready');
  assert.doesNotMatch(tab, /The computer is waiting/, 'no box about computer help that is off');
  assert.doesNotMatch(tab, /shown once the similar answers are ready/);
});
