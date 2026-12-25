// Plan 9: a detail carries an author's name only where a text we have read
// supports it. These were looked for and not found; the originals are kept
// with the plan, to check when the books are at hand.
import test from 'node:test';
import assert from 'node:assert/strict';
import { creditOf } from '../src/core/firstSample.js';
import { sourceOf } from './sourceText.js';

const NOT_FOUND = [
  ['core/methodDraft.js', /intracoder agreement \(Mayring/],
  ['core/reliabilityDraft.js', /intracoder agreement \(Mayring/],
  ['ui/coding/codersTab.js', /Intracoder agreement \(Mayring/],
  ['core/draftWords.js', /from the beginning \(Mayring/],
  ['core/route.js', /from the beginning \(Mayring|most inclusive level it reaches|more inclusive one\?/],
  ['ui/coding/selectionRule.js', /from the beginning \(Mayring/],
  ['ui/coding/accountsBoard.js', /most inclusive \$\{g\.one\} it reaches/],
  ['core/kindRules.js', /Åkerlind \(2012\): the categories are tested/],
];

test('no detail we did not find in a text is credited to Mayring or Åkerlind', () => {
  for (const [file, claim] of NOT_FOUND) assert.doesNotMatch(sourceOf(file), claim, file);
});

test('a sample drawn in an older version is credited in this version’s words', () => {
  const old = { source: 'trial coding on part of the material (Mayring 2014; Schreier 2012)' };
  assert.equal(creditOf({ id: 'dca', kind: 'mayringDeductive' }, old), 'trial coding on part of the material (Schreier 2012; Mayring 2019)');
  assert.equal(creditOf({ id: 'qca', kind: 'eloKyngas' }, { source: 'a pilot phase' }), 'a pilot phase');
});

test('definitions are asked for before the coding they decide, and not once coding has begun', () => {
  assert.match(sourceOf('ui/coding/codebookTab.js'), /beforeCoding = \(ws\) => startsFromCodebook\(ws\.project\.method\) && !ws\.project\.codes\.byAnswer\.size/);
});
