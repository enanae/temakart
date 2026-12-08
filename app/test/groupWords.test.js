// Design round 47: one word for each meaning. "Group" is a background
// group (faculty, year); the computer makes clusters or topics; codes go
// into the method's own word (category, theme, category of description).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inMethodWords, TOOLS } from '../src/core/methods.js';
import { MISLEADS } from '../src/core/computerHelp.js';
import { aboutOf, ABOUT_SHEET, FORMAT, ABOUT_KEYS } from '../src/core/codebookFile.js';

const ta = { id: 'ta', kind: 'reflexive', called: 'themes' };
const phen = { id: 'phen', kind: 'marton', called: 'categories of description' };
const qca = { id: 'qca', kind: 'eloKyngas', called: 'categories' };

test('shared screens say the method’s own word', () => {
  assert.equal(inMethodWords('Each category with its quotes. Codes and categories per answer.', ta), 'Each theme with its quotes. Codes and themes per answer.');
  assert.equal(inMethodWords('Category or code', ta), 'Theme or code');
  assert.equal(inMethodWords('Each category with its quotes.', phen), 'Each category of description with its quotes.');
  assert.equal(inMethodWords('Each category with its quotes.', qca), 'Each category with its quotes.');
  assert.equal(inMethodWords('the core category and categories of description', ta), 'the core category and categories of description');
});

test('the computer makes clusters or topics, never groups', () => {
  const lines = [...TOOLS.map((t) => t.note), ...Object.values(MISLEADS)].join(' ');
  assert.doesNotMatch(lines, /computer('s|’s)? groups|groups the computer|ready-made groups|number of groups/i);
  const help = readFileSync(new URL('../src/core/computerHelp.js', import.meta.url), 'utf8');
  assert.doesNotMatch(help, /the computer’s groups|number of groups/);
});

test('lists on a screen are not called groups', () => {
  assert.doesNotMatch(readFileSync(new URL('../src/ui/deidentifyStep.js', import.meta.url), 'utf8'), /in \$\{groups\.length\} groups|through the groups/);
  assert.doesNotMatch(readFileSync(new URL('../src/ui/coding/familiariseTab.js', import.meta.url), 'utf8'), /Every group of this question/);
});

test('a codebook file says “Categories are called”, and older files still read', () => {
  assert.equal(ABOUT_KEYS.called, 'Categories are called');
  const file = (key) => [{ name: ABOUT_SHEET, grid: [[ABOUT_KEYS.format, FORMAT], [key, 'themes']] }];
  assert.equal(aboutOf(file('Categories are called')).called, 'themes');
  assert.equal(aboutOf(file('Groups of codes are called')).called, 'themes');
});
