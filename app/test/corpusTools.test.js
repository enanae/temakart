import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { trailText } from '../src/core/reportTables.js';

const corpusEntries = (project) => project.history.about('corpus').map((e) => e.text);

test('the first use of a corpus tool says how it works, once', () => {
  const project = new Project();
  assert.equal(project.useCorpusTool('keyness'), true);
  assert.equal(project.useCorpusTool('keyness'), false);
  const [entry] = corpusEntries(project);
  assert.match(entry, /log-likelihood/i);
  assert.match(entry, /3\.84/);
  assert.match(entry, /fewer than 3 students/);
});

test('word frequencies name the stop-word list and its version', () => {
  const project = new Project();
  project.leaveOutWord('fag', { named: true });
  project.useCorpusTool('counts');
  assert.match(corpusEntries(project).at(-1), /list of \d{4}-\d{2}-\d{2}, \d+ words, with 1 added and 0 taken out by you/);
});

test('settings changes go to the audit trail, and survive saving', () => {
  const project = new Project();
  project.setKeyMinStudents(5);
  project.setKeyMinStudents(5); // no change, no entry
  project.setUseStopWords(false);
  assert.deepEqual(corpusEntries(project), [
    'Keywords (keyness): words used by fewer than 5 students left out (was 3)',
    'Word frequencies: stop words counted',
  ]);
  const again = new Project(JSON.parse(JSON.stringify(project.toJSON())));
  assert.equal(again.corpusTools.keyMinStudents, 5);
  assert.equal(again.corpusTools.useStopWords, false);
});

test('a word that may identify a student is never named in the trail', () => {
  const project = new Project();
  project.leaveOutWord('Ole', { named: false });
  project.addWordForm('Ole', 'Oles', { named: false });
  project.leaveOutWord('fag', { named: true });
  const entries = corpusEntries(project).join('\n');
  assert.ok(!/ole/i.test(entries));
  assert.match(entries, /left out “fag” as a stop word/);
});

test('the audit trail document has a section for the corpus tools', () => {
  const project = new Project();
  project.useCorpusTool('concordance');
  assert.match(trailText(project, { title: 'Trail' }).text, /Corpus tools\r\n  .*concordance/);
});

test('the report names the corpus tools that were used, with their settings (C5)', async () => {
  const { corpusLine } = await import('../src/core/corpusTools.js');
  const project = new Project();
  assert.equal(corpusLine(project), '');
  project.useCorpusTool('keyness');
  project.useCorpusTool('concordance');
  project.setCountWordsAs('forms');
  assert.equal(corpusLine(project), 'The corpus tools used were the concordance (keyword in context) and keywords by keyness (log-likelihood with a cut-off of 3.84, and log ratio; words used by fewer than 3 students left out), with each word counted as written. Placeholders from de-identification were not counted.');
  project.setCountWordsAs('lemmas');
  assert.match(corpusLine(project), /with all forms of a word counted together \(lemmatisation with Norsk ordbank bokmål/, 'design round 63: the dictionary is named');
});

// Round 4, R18: spoken fillers are a second stop list, off by default,
// and switching them on is written in the audit trail and the method line.
test('spoken fillers are counted until the person leaves them out', async () => {
  const { Project } = await import('../src/core/project.js');
  const { stopWordsFor, corpusLine } = await import('../src/core/corpusTools.js');
  const project = new Project();
  assert.equal(stopWordsFor(project).has('tja'), false);
  project.setLeaveOutFillers(true);
  assert.equal(stopWordsFor(project).has('tja'), true);
  assert.match(project.history.entries.at(-1).text, /spoken fillers left out/);
  project.useCorpusTool('counts');
  assert.match(corpusLine(project), /spoken fillers/);
  assert.equal(Project.fromJSON(JSON.parse(JSON.stringify(project.toJSON()))).corpusTools.leaveOutFillers, true);
});
