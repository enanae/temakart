// Backlog 2.5 (9 Dec 2026): the route check, the stillness sweep and the
// door inventory share made-up returning projects at real size
// (scripts/lib/returning.mjs). Plan 4, week 1 (15 Dec): two of them, one
// done in the method's order and one that skips steps and says so, both
// with codes that fit the answers they are on (scripts/lib/madeUpCodes.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Project } from '../src/core/project.js';
import { REVISION_STATE, revisionState } from '../src/core/revision.js';
import { buildReturning, textsOf, studentsOf, RETURNING } from '../scripts/lib/returning.mjs';
import { codesFor, MADE_UP_CODES } from '../scripts/lib/madeUpCodes.mjs';

const FILE = new URL('../../test-data/studentintervjuer_tverrfaglighet.xlsx', import.meta.url).pathname;
const ids = Array.from({ length: 1195 }, (_, i) => `R${i + 2}`);
const texts = textsOf(FILE, ids);
const NOW = Date.UTC(2026, 11, 15);
const build = (kind, method = { id: 'ta', kind: 'reflexive' }) => buildReturning({ ids, texts, saved: { method, history: [{ at: 1, text: 'Chose the method: Thematic analysis', about: 'method' }] }, kind, now: NOW });

test('the returning projects are real-sized: over 600 coded answers, over 90 codes, categories, memos', () => {
  for (const kind of Object.values(RETURNING)) {
    const state = build(kind);
    const coded = Object.keys(state.codes);
    const names = new Set(Object.values(state.codes).flat());
    assert.ok(coded.length >= 600, `${kind}: ${coded.length} answers coded`);
    assert.ok(names.size >= 90, `${kind}: ${names.size} codes`);
    assert.ok(state.categories.categories.length >= 4, kind);
    assert.equal(state.memos.memos.length, 3, kind);
    assert.ok(coded.every((id) => ids.includes(id)), 'codes only answers the file has');
  }
});

test('every code on an answer is said by that answer’s own words', () => {
  const state = build(RETURNING.PLAUSIBLE);
  const cueOf = new Map(MADE_UP_CODES.map((c) => [c.code, c.cue]));
  for (const [id, list] of Object.entries(state.codes)) for (const code of list) assert.match(texts[id], cueOf.get(code), `${id} coded “${code}”`);
});

test('no code is given to the made-up file’s traps (words of a theme that do not say it)', () => {
  const traps = ['Jeg har alltid likt faget mitt veldig godt, og det har ikke endret seg.', 'Instituttet har en ny strategi, men den har jeg ikke satt meg inn i.',
    'Gruppa vår fordelte oppgavene tidlig, og det fungerte helt fint.', 'Det var mange nye begreper i starten, men det er jo sånn det er å lære noe nytt.',
    'Medisinstudentene vi samarbeidet med var veldig hyggelige og lette å jobbe med.', 'Eksamen i emnet er en muntlig presentasjon av prosjektet i desember.',
    'Timeplanen var klar i god tid, så det var lett å planlegge.', 'Jeg har sommerjobb i kommunen, men den har lite med studiet å gjøre.'];
  for (const trap of traps) assert.deepEqual(codesFor(trap).filter((c) => c.theme), [], trap);
});

test('done in order: names replaced is left to the page; every answer read, condensed where the method condenses, sample coded again where reliability comes first', () => {
  const ta = build(RETURNING.PLAUSIBLE);
  assert.equal(ta.familiarisation.seen.length, ids.length);
  assert.deepEqual(ta.workedSteps, ['De-identify', 'Familiarisation', 'Coding']);
  const graneheim = build(RETURNING.PLAUSIBLE, { id: 'qca', kind: 'graneheim' });
  assert.equal(graneheim.judgements.filter((j) => j.label === 'unit:condensed').length, Object.keys(graneheim.codes).length);
  const quant = build(RETURNING.PLAUSIBLE, { id: 'quant', kind: 'krippendorff' });
  assert.equal(quant.coders.sample.ids.length, 50);
  assert.equal(Object.keys(quant.coders.recode.answers).length, 50);
  assert.ok(quant.history.some((e) => /^Reliability sample/.test(e.text)));
  assert.ok(quant.hypotheses.describeOnly, 'the Hypotheses step holds a decision');
});

test('skipping steps: only coding holds work, a tenth read, and the student’s own memo says what was left', () => {
  const graneheim = build(RETURNING.SKIPS, { id: 'qca', kind: 'graneheim' });
  assert.deepEqual(graneheim.workedSteps, ['Meaning units and coding']);
  assert.equal(graneheim.familiarisation.seen.length, Math.ceil(ids.length / 10));
  assert.equal(graneheim.judgements.length, 0, 'nothing condensed');
  assert.match(graneheim.memos.memos[0].text, /Not done yet: De-identify, Reading for a sense of the whole/);
});

test('the returning projects are the same on every run (pictures can be compared)', () => {
  for (const kind of Object.values(RETURNING)) assert.deepEqual(build(kind), build(kind));
});

test('route check, stillness sweep and door inventory fill the project the same way', () => {
  for (const script of ['routes.mjs', 'stillness.mjs', 'doors.mjs']) {
    const text = readFileSync(new URL(`../scripts/${script}`, import.meta.url), 'utf8');
    assert.match(text, /from '\.\/lib\/returning\.mjs'/, script);
    assert.doesNotMatch(text, /reentry_state2|import\([^)]*\/mnt\//, `${script} reads nothing outside the repository`);
  }
});

// Version 1.1: the app takes the old value off when an answer gets another
// value of the same variable, so a returning project never holds two.
test('where an answer gets one value of each variable, the returning project keeps to it', () => {
  const themeOf = new Map(MADE_UP_CODES.map((c) => [c.code, c.theme]));
  const state = build(RETURNING.PLAUSIBLE, { id: 'quant', kind: 'krippendorff' });
  for (const [id, list] of Object.entries(state.codes)) {
    const variables = list.map((code) => themeOf.get(code)).filter(Boolean);
    assert.equal(new Set(variables).size, variables.length, `${id}: ${list.join(', ')}`);
  }
});

test('the first sample the method drew is kept, finished before the remaining answers were coded', () => {
  const students = studentsOf(FILE, ids);
  const people = [...new Set(Object.values(students))];
  assert.equal(people.length, 200);
  const drawn = people.filter((_, i) => i % 10 === 3);
  for (const [id, kind] of [['fw', 'gale'], ['qca', 'mayringInductive'], ['gt', 'constructivist'], ['quant', 'emergent']]) {
    const saved = { method: { id, kind }, firstSample: { students: drawn, seed: 1, of: 200, source: '', done: false } };
    const project = Project.fromJSON(buildReturning({ ids, texts, students, saved, now: NOW }));
    assert.equal(project.firstSample.done, true, id);
    assert.ok(ids.filter((answer) => drawn.includes(students[answer])).every((answer) => project.readAnswers.has(answer)), `${id}: every answer of the sample is read`);
    if (id === 'qca') assert.equal(revisionState(project), REVISION_STATE.REVISED);
    if (id === 'fw') assert.ok([...project.laterAnswers].every((answer) => !drawn.includes(students[answer])));
    if (id === 'quant') assert.ok(project.coders.sample.ids.every((answer) => !drawn.includes(students[answer])), 'agreement is not tested on answers the codebook was drafted on');
  }
});
