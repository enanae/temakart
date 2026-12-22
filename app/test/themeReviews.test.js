// Plan 5, week 4: each theme held against the whole dataset (Braun and
// Clarke 2006, level two): what is decided is kept, in the audit trail and
// in the methods section draft, and leaving it open is allowed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { themeReviewSentence, reviewOf } from '../src/core/themeReviews.js';

const reflexive = () => { const p = new Project(); p.chooseMethod({ id: 'ta', kind: 'reflexive', called: 'themes', help: 'after', label: 'ta' }); return p; };

test('a decision and its reason are kept over saving, and choosing it again leaves it open', () => {
  const p = reflexive();
  const theme = p.categories.create('Being between');
  p.draftThemeReview(theme, 'Two ideas in one');
  p.noteThemeReview(theme);
  p.reviewTheme(theme, 'split');
  const back = Project.fromJSON(JSON.parse(JSON.stringify(p.toJSON())));
  assert.equal(reviewOf(back, theme).choice, 'split');
  assert.equal(reviewOf(back, theme).why, 'Two ideas in one');
  assert.match(themeReviewSentence(back), /to be split: “Being between” \(Two ideas in one\)/);
  p.reviewTheme(theme, 'split');
  assert.equal(reviewOf(p, theme).choice, null);
  assert.equal(themeReviewSentence(p), '');
});

test('other methods have the view, and no decisions in their draft', () => {
  const p = reflexive();
  const theme = p.categories.create('Being between');
  p.reviewTheme(theme, 'keep');
  p.method.kind = 'codebook';
  assert.equal(themeReviewSentence(p), '');
});
