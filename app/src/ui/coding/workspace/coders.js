// Two coders: coding files, disagreements, the reliability sample and its report.
// Methods of CodingWorkspace (ui/coding/codingWorkspace.js), kept in their own
// file to keep each file short; codingWorkspace.js mixes them into its prototype.
import { plural } from '../../plural.js';
import { WAYS } from '../../../core/readingWays.js';
import { RELIABILITY, addTheirs } from '../../../core/coders.js';
import { codingFileSheets, readCodingFile, sameInterviewFile, restoreOwnCoding, bringInPartner, disagreements, settle, setOverlap, setSample, recodeSample, undoRecode, compareWithFirstCoding, defaultSampleSize, sampleProgress, draftedFor, usedInEarlierRounds, setBar } from '../../../core/coders.js';
import { FINAL_TEST, atFinalTest, drawFinalSample, finalPool, testFinalAgain } from '../../../core/finalTest.js';
import { readSheets } from '../../../file/workbook.js';
import { writeSheets } from '../../../file/workbook.js';
import { inOwnWords } from '../../../core/partnerFile.js';
import { sheetsForPartner } from '../../shownText.js';
import { saveFile, datedName } from '../../saveFile.js';

const FINAL_TAB = 'finalTest';

export class WorkspaceCoders {
  // Plan 2 B3: with a second coder, or on my own (recode the sample).
  setCodingAlone(on) {
    this.testProject.coders.alone = on;
    // The final test starts with whoever made the pilot test.
    if (!this.isFinalTest && !this.project.finalCoders.sample) this.project.finalCoders.alone = on;
    this.focusNext(on ? 'codingAlone' : 'codingPartner');
    // A choice of how to check, not work on the step: Continue still goes
    // to where the last work was.
    this.save();
    this.render();
  }

  setCoderName(name) {
    this.project.coders.me = name.trim();
    this.project.finalCoders.me = name.trim();
    this.save();
  }

  async saveCodingFile() {
    const fingerprints = await this.fingerprints();
    const sample = this.testProject.coders.sample;
    const only = sample && (this.coderOnlySample ?? true) ? new Set(sample.ids) : null;
    const sheets = await sheetsForPartner(this, () => codingFileSheets(this.testProject, { fingerprints, coder: this.project.coders.me, only }), fingerprints.secret);
    const answers = sheets[0].rows.length > 1 ? new Set(sheets[0].rows.slice(1).map(([id]) => id)).size : 0;
    const name = datedName(`coding-${this.project.coders.me || 'mine'}`.replace(/[^\p{L}\p{N}-]+/gu, '-'));
    saveFile(name, writeSheets(sheets));
    this.project.history.add(`Exported my coding file for the second coder: ${answers} ${answers === 1 ? 'answer' : 'answers'} looked at`);
    this.codersReport = { saved: name };
    this.focusNext('codersClose');
    this.changed();
    this.say(`Saved ${name} to your downloads.`);
  }

  // Reads a coding file; returns it, or null after showing what went wrong.
  async readCodingFileFrom(fileName, buffer) {
    try {
      const fingerprints = await this.fingerprints();
      const file = readCodingFile(await inOwnWords(this.project, readSheets(buffer), fingerprints.secret));
      const check = sameInterviewFile(fingerprints, file);
      if (!check.same) {
        const differ = check.onlyTheirs + check.changed;
        this.codersReport = { error: `“${fileName}” was made with a different data file, or another version of it: ${plural(differ, 'answer')} ${differ === 1 ? 'differs' : 'differ'}. Open the same data file as the coder who made it, then try again.` };
        return null;
      }
      return file;
    } catch (error) {
      this.codersReport = { error: error.message };
      return null;
    }
  }

  // F2: on a computer that did not keep the work.
  async bringBackOwnCoding(fileName, buffer) {
    const file = await this.readCodingFileFrom(fileName, buffer);
    if (file) {
      const { answers, codes } = restoreOwnCoding(this.project, file, fileName, (row) => this.exampleOf(row));
      if (file.coder && !this.project.coders.me) this.project.coders.me = file.coder;
      this.codersReport = { restored: { fileName, answers, codes } };
    }
    this.focusNext('codersClose');
    this.changed();
  }

  // F3: the partner's coding file.
  async bringInPartnerFile(fileName, buffer) {
    const file = await this.readCodingFileFrom(fileName, buffer);
    if (file) {
      const { both, differ } = bringInPartner(this.testProject, file, fileName, Date.now(), this.answerLength);
      this.endSampleReading();
      this.coderAt = 0;
      this.coderReason = '';
      this.coderNew = false;
      this.codersReport = null;
      this.say(`Imported ${fileName}: ${plural(both, 'answer')} coded by both, ${differ} coded differently.`);
      this.focusNext(differ ? 'settleMine' : 'scores');
    } else this.focusNext('codersClose');
    this.changed();
  }

  // The length of an answer's text, or undefined when it is not in the
  // open file (design round 7: agreement on coded segments).
  answerLength = (id) => {
    const i = this.indexById.get(id);
    return i === undefined ? undefined : this.answer(i).text.length;
  };

  shownDisagreements() { return disagreements(this.testProject, this.indexById, this.answerLength); }

  // Design round 7: the share of text two coded segments must share to match.
  setOverlapShown(overlap) {
    setOverlap(this.testProject, overlap);
    this.focusNext('overlapRule');
    this.changed();
  }

  moveDisagreement(step) {
    const rows = this.shownDisagreements();
    this.coderAt = Math.max(0, Math.min(rows.length - 1, (this.coderAt ?? 0) + step));
    this.coderReason = '';
    this.coderNew = false;
    this.render();
    this.say(`Answer ${this.coderAt + 1} of ${rows.length} coded differently.`);
  }

  openNewCode() {
    this.coderNew = !this.coderNew;
    this.focusNext(this.coderNew ? 'settleCode' : 'settleNew');
    this.render();
  }

  // Design round 60: the partner's codes on the answers only they coded.
  addTheirCodes() {
    const n = addTheirs(this.testProject);
    this.focusNext('partnerFile');
    this.changed();
    this.say(n ? `Added their codes on ${plural(n, 'answer')}.` : 'No answers only they coded.');
  }

  // Returns an error message for the person, or null when settled. Moves
  // on to the next disagreement not settled yet, if there is one.
  settleShown(choice, code = '') {
    const rows = this.shownDisagreements();
    const at = Math.min(this.coderAt ?? 0, rows.length - 1);
    const row = rows[at];
    const i = this.indexById.get(row.id);
    try {
      settle(this.testProject, row, { choice, code, reason: this.coderReason ?? '', who: i === undefined ? row.id : `${this.studentName(i).toLowerCase()}'s answer` });
    } catch (error) {
      return error.message;
    }
    const next = rows.findIndex((r, k) => k > at && !this.testProject.coders.decisions[r.id]);
    const left = rows.filter((r) => !this.testProject.coders.decisions[r.id]).length;
    if (next >= 0) this.coderAt = next;
    this.coderReason = '';
    this.coderNew = false;
    this.coderNewDraft = '';
    this.focusNext({ new: 'settleNew', mine: 'settleMine', theirs: 'settleTheirs', stands: 'settleStands' }[choice]);
    this.changed();
    this.say(left ? `Settled. ${left} left to settle${next >= 0 ? `; now answer ${next + 1}` : ''}.` : 'Settled. Every answer you coded differently is settled.');
    return null;
  }

  // ---- design round 43: the reliability sample ----

  // Design round 53: the students the codes were drafted on (the first
  // sample, while open or after), or the ones a partner's codebook file
  // names, are left out of the reliability sample.
  reliabilitySkip(fromFile = null) {
    if (fromFile?.length) return [...fromFile];
    return this.project.firstSample?.students ? [...this.project.firstSample.students].map(String) : [];
  }

  reliabilityPool(fromFile = null) {
    const skip = new Set(this.reliabilitySkip(fromFile));
    const used = usedInEarlierRounds(this.project);
    return this.answers.filter((a) => !skip.has(String(a.personId)) && !used.has(a.id)).map((a) => a.id);
  }

  // The answers the codebook was drafted on, fixed when the sample is first
  // drawn: from then on, opened answers include the sample's own.
  draftedOn() {
    const { sample } = this.project.coders;
    if (sample) return sample.drafted ?? { ids: [], leftOut: false };
    return draftedFor(this.project, this.routeNav.steps.map(({ tool }) => tool), this.reliabilityPool());
  }

  // What this project's own sample is drawn from.
  samplePool() {
    const { ids, leftOut } = this.draftedOn();
    const out = new Set(leftOut ? ids : []);
    return this.reliabilityPool(this.project.coders.sample?.skip).filter((id) => !out.has(id));
  }

  // The partner's codebook file names answers used in earlier rounds'
  // samples: they are kept aside here too, and a sample that holds any of
  // them is drawn again.
  leaveOutEarlier(ids) {
    const coders = this.project.coders;
    const used = usedInEarlierRounds(this.project);
    const fresh = ids.filter((id) => !used.has(id));
    if (!fresh.length) return;
    coders.earlier = [...coders.earlier, { round: null, at: Date.now(), ids: fresh }];
    if (coders.sample?.ids.some((id) => fresh.includes(id))) coders.sample = null;
  }

  // Design round 56: the smallest acceptable alpha, set before the scores.
  setBarAlpha(value) {
    try {
      if (!setBar(this.testProject, value)) return;
    } catch (error) {
      this.say(error.message);
      return;
    }
    this.focusNext('barAlpha');
    this.changed();
  }

  setSampleSize(size) {
    try {
      const skip = this.testProject.coders.sample?.skip ?? this.reliabilitySkip();
      setSample(this.testProject, this.samplePool(), size, { skip, drafted: this.draftedOn() });
    } catch (error) {
      this.say(error.message);
      return error.message;
    }
    this.focusNext('sampleSize');
    this.changed();
    return null;
  }

  // Opens the coding step on the sample's next unread answer.
  codeTheSample() {
    if (!this.testProject.coders.sample) this.setSampleSize(defaultSampleSize(this.samplePool().length));
    const [scope, words] = this.isFinalTest ? [FINAL_TEST, 'the final test’s sample'] : [RELIABILITY, 'the reliability sample'];
    const progress = sampleProgress(this.testProject);
    this.project.readPattern(scope, words);
    this.save();
    this.openStepWithTab('code');
    // Stay on the answer showing when it is in the sample and not coded
    // yet; it may already count as read, since it was opened.
    const here = this.current !== null && this.inScope(this.current) && !this.project.codes.codesOf(this.answers[this.current].id).length;
    const i = here ? this.current : this.nextInMixedOrder(null);
    if (i !== null) this.go(i, { way: WAYS.MIXED });
    window.scrollTo(0, 0);
    this.say(`${words[0].toUpperCase()}${words.slice(1)}: ${progress.done} of ${progress.size} opened for coding.`);
  }

  recodeTheSample() {
    recodeSample(this.testProject);
    this.coderAt = 0;
    this.codeTheSample();
  }

  // ---- plan 7: the final test (core/finalTest.js) ----

  // On the Final reliability step, everything here works on the final test's
  // own record; on every other step, on the pilot test's.
  get isFinalTest() { return this.tab === FINAL_TAB; }

  get testProject() { return this.isFinalTest ? atFinalTest(this.project) : this.project; }

  finalPool() {
    const students = new Set(this.reliabilitySkip());
    const draftedOn = new Set([...this.answers.filter((a) => students.has(String(a.personId))).map((a) => a.id), ...this.draftedOn().ids]);
    return finalPool(this.project, this.answers.map((a) => a.id), draftedOn);
  }

  drawTheFinalSample(size) {
    try {
      const { ids } = drawFinalSample(this.project, this.finalPool(), size);
      this.say(`Drew ${plural(ids.length, 'answer')} at random.`);
    } catch (error) {
      this.say(error.message);
      return;
    }
    this.focusNext(this.testProject.coders.alone ? 'recodeSample' : 'shareBook');
    this.changed();
  }

  testTheFinalCodingAgain() {
    testFinalAgain(this.project);
    this.focusNext('drawSample');
    this.changed();
    this.say('The results so far are kept. Draw a new sample.');
  }

  putFirstCodingBack() {
    undoRecode(this.testProject);
    this.focusNext('recodeSample');
    this.changed();
    this.say('Your first coding of the sample is back.');
  }

  compareWithFirst() {
    const { both, differ } = compareWithFirstCoding(this.testProject, this.answerLength, Date.now(), { keepFirst: this.isFinalTest });
    this.endSampleReading();
    this.coderAt = 0;
    this.coderReason = '';
    this.coderNew = false;
    this.codersReport = null;
    this.say(`Compared: ${plural(both, 'answer')} coded both times, ${differ} coded differently.`);
    this.focusNext(differ ? 'settleMine' : 'scores');
    this.changed();
  }

  // Once the two codings are compared, the coding step goes on with every
  // answer again, not the sample.
  endSampleReading() {
    if ([RELIABILITY, FINAL_TEST].includes(this.project.codingPattern)) this.project.codingPattern = null;
  }

  closeCodersReport() {
    this.codersReport = null;
    this.focusNext('saveCoding');
    this.render();
  }

  closeBookReport() {
    this.bookReport = null;
    this.focusNext('bringInBook');
    this.render();
  }
}
