import test from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { aboutCategory, aboutLabel, isDescribed } from '../src/core/themeTexts.js';

const projectIn = (id, kind) => { const p = new Project(); p.chooseMethod({ id, kind, called: 'themes', help: 'after', label: id }); return p; };
const withTheme = (project) => ({ project, theme: project.categories.create('Language') });

test('in reflexive thematic analysis the central idea is not the definition', () => {
  const { project, theme } = withTheme(projectIn('ta', 'reflexive'));
  project.categories.setDifference(theme, 'No shared words');
  assert.equal(isDescribed(project.method, theme), false);
  assert.equal(aboutCategory(project.method, theme), 'No shared words');
  assert.equal(aboutLabel(project.method, theme), 'Central idea');
  project.categories.setDefinition(theme, 'About terms and jargon.');
  assert.equal(isDescribed(project.method, theme), true);
  assert.equal(aboutCategory(project.method, theme), 'About terms and jargon.');
  assert.equal(aboutLabel(project.method, theme), 'Definition');
});

test('in other methods the one text stands, whatever definition an earlier method left', () => {
  const { project, theme } = withTheme(projectIn('qca', 'eloKyngas'));
  project.categories.setDifference(theme, 'About words');
  project.categories.setDefinition(theme, 'Left from before');
  assert.equal(aboutCategory(project.method, theme), 'About words');
  assert.equal(aboutLabel(project.method, theme), 'What makes it different');
});

test('a project saved before keeps its one text as both, once', () => {
  const { project, theme } = withTheme(projectIn('ta', 'reflexive'));
  project.categories.setDifference(theme, 'No shared words');
  const saved = JSON.parse(JSON.stringify(project.toJSON()));
  delete saved.categories.definitionsApart;
  const opened = Project.fromJSON(saved);
  assert.equal(opened.categories.categories[0].definition, 'No shared words');
  // Written after the change: a central idea alone does not become a definition.
  const { project: later, theme: newTheme } = withTheme(projectIn('ta', 'reflexive'));
  later.categories.setDifference(newTheme, 'An idea');
  const again = Project.fromJSON(JSON.parse(JSON.stringify(later.toJSON())));
  assert.equal(again.categories.categories[0].definition, undefined);
});
