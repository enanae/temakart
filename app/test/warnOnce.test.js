// Round 21 (14 Dec 2026): Ane chose "Warn once, never block". The first
// press of Next far from the step's rule says how far, with "Go on anyway";
// a second press goes on. And a list asked for from a code says so, with
// the way back to coding.
import test from 'node:test';
import assert from 'node:assert/strict';
import { warnWords } from '../src/ui/nextWarn.js';
import { codingScreen, madeUp, press, settle } from './lib/screen.js';

test('the words: under half the step’s count, with the method’s rule', () => {
  const count = { done: 3, of: 1195, unit: 'answer', end: 'all coded' };
  assert.equal(warnWords(count, 'Braun and Clarke 2021: code across the whole dataset'), '3 of 1,195 answers coded so far. Braun and Clarke 2021: code across the whole dataset.');
  assert.equal(warnWords({ ...count, done: 600 }, 'x'), '', 'half way is near enough');
  assert.equal(warnWords(null, 'x'), '', 'a step with no count is not asked about');
  assert.match(warnWords({ done: 1, of: 20, unit: 'student', end: 'all read once' }, ''), /^1 of 20 students read so far\.$/);
});

test('Next far from the rule asks once, and never blocks', async () => {
  const { $, ws } = await codingScreen({ method: { id: 'ta', kind: 'reflexive' }, answers: madeUp(), step: 'Coding' });
  const at = ws.routeNav.current;
  press($('#nextStep'));
  await settle();
  assert.equal(ws.routeNav.current, at, 'the first press stays');
  assert.match($('#nextWarn').textContent, /0 of 8 answers coded so far\. Braun and Clarke 2021: code across the whole dataset\./);
  assert.equal(globalThis.document.activeElement?.id, 'nextWarnStay', 'staying is the default');
  press($('#nextWarnStay'));
  assert.equal($('#nextWarn'), null);
  press($('#nextStep'));
  await settle();
  assert.equal(ws.routeNav.current, at + 1, 'asked once: the second press goes on');
});

test('Go on anyway goes on', async () => {
  const { $, ws } = await codingScreen({ method: { id: 'ta', kind: 'reflexive' }, answers: madeUp(), step: 'Coding' });
  const at = ws.routeNav.current;
  press($('#nextStep'));
  press($('#nextWarnGo'));
  await settle();
  assert.equal(ws.routeNav.current, at + 1);
});

test('a step whose count is past half goes on at the first press', async () => {
  const { $, ws } = await codingScreen({
    method: { id: 'ta', kind: 'reflexive' }, answers: madeUp(), step: 'Coding',
    setUp: (p) => ['a0', 'a1', 'a2', 'a3', 'a4'].forEach((id) => p.codes.add(id, 'samarbeid')),
  });
  const at = ws.routeNav.current;
  press($('#nextStep'));
  await settle();
  assert.equal($('#nextWarn'), null);
  assert.equal(ws.routeNav.current, at + 1);
});

test('a jump forward in the step list asks as Next does; going back never asks', async () => {
  const { $, $$, ws } = await codingScreen({ method: { id: 'ta', kind: 'reflexive' }, answers: madeUp(), step: 'Coding' });
  const at = ws.routeNav.current;
  const row = (i) => $$('.routeStep').find((b) => Number(b.dataset.step) === i);
  press(row(at + 2));
  await settle();
  assert.equal(ws.routeNav.current, at, 'the first jump stays');
  assert.ok($('#nextWarn'));
  press($('#nextWarnGo'));
  await settle();
  assert.equal(ws.routeNav.current, at + 2, 'Go on anyway goes to the pressed step');
  press(row(at - 1));
  await settle();
  assert.equal(ws.routeNav.current, at - 1, 'back is never asked');
});

test('leaving an empty codebook says so', async () => {
  const { $ } = await codingScreen({ method: { id: 'quant', kind: 'krippendorff' }, answers: madeUp(), step: 'Codebook with definitions' });
  press($('#nextStep'));
  await settle();
  assert.match($('#nextWarn')?.textContent ?? '', /^No codes in the codebook yet\./);
});

test('Mayring’s first step asks for the selection criterion, not codes', async () => {
  const { $ } = await codingScreen({ method: { id: 'qca', kind: 'mayringInductive' }, answers: madeUp(), step: 'Category definition and level of abstraction' });
  press($('#nextStep'));
  await settle();
  assert.match($('#nextWarn')?.textContent ?? '', /^No selection criterion written yet\./);
});
