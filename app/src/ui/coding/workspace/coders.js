// Two coders: coding files, disagreements, the reliability sample and its report.
// Methods of CodingWorkspace (ui/coding/codingWorkspace.js), kept in their own
// file to keep each file short; codingWorkspace.js mixes them into its prototype.
import { plural } from '../../plural.js';
import { WAYS } from '../../../core/readingWays.js';
import { RELIABILITY, addTheirs } from '../../../core/coders.js';
import { codingFileSheets, readCodingFile, sameInterviewFile, restoreOwnCoding, bringInPartner, disagreements, settle, setOverlap, setSample, recodeSample, undoRecode, compareWithFirstCoding, defaultSampleSize, sampleProgress, usedInEarlierRounds, setBar } from '../../../core/coders.js';
import { readSheets } from '../../../file/workbook.js';
import { writeSheets } from '../../../file/workbook.js';
import { inOwnWords } from '../../../core/partnerFile.js';
import { sheetsForPartner } from '../../shownText.js';
import { saveFile, datedName } from '../../saveFile.js';

export class WorkspaceCoders {
  // Plan 2 B3: with a second coder, or on my own (recode the sample).
  setCodingAlone(on) {
    this.project.coders.alone = on;
    this.focusNext(on ? 'codingAlone' : 'codingPartner');
    // A choice of how to check, not work on the step: Continue still goes
    // to where the last work was.
    this.save();
    this.render();
  }

  setCoderName(name) {
    this.project.coders.me = name.trim();
    this.save();
  }

  async saveCodingFile() {
    const fingerprints = await this.fingerprints();
    const sample = this.project.coders.sample;
    const only = sample && (this.coderOnlySample ?? true) ? new Set(sample.ids) : null;
    const sheets = await sheetsForPartner(this, () => codingFileSheets(this.project, { fingerprints, coder: this.project.coders.me, only }), fingerprints.secret);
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
      const { both, differ } = bringInPartner(this.project, file, fileName, Date.now(), this.answerLength);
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

  shownDisagreements() { return disagreements(this.project, this.indexById, this.answerLength); }

  // Design round 7: the share of text two coded segments must share to match.
  setOverlapShown(overlap) {
    setOverlap(this.project, overlap);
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
    const n = addTheirs(this.project);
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
      settle(this.project, row, { choice, code, reason: this.coderReason ?? '', who: i === undefined ? row.id : `${this.studentName(i).toLowerCase()}'s answer` });
    } catch (error) {
      return error.message;
    }
    const next = rows.findIndex((r, k) => k > at && !this.project.coders.decisions[r.id]);
    const left = rows.filter((r) => !this.project.coders.decisions[r.id]).length;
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
      if (!setBar(this.project, value)) return;
    } catch (error) {
      this.say(error.message);
      return;
    }
    this.focusNext('barAlpha');
    this.changed();
  }

  setSampleSize(size) {
    try {
      const skip = this.project.coders.sample?.skip ?? this.reliabilitySkip();
      setSample(this.project, this.reliabilityPool(skip), size, { skip });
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
    if (!this.project.coders.sample) this.setSampleSize(defaultSampleSize(this.answers.length));
    this.project.readPattern(RELIABILITY, 'the reliability sample');
    this.save();
    this.openStepWithTab('code');
    // Stay on the answer showing when it is in the sample and not coded
    // yet; it may already count as read, since it was opened.
    const here = this.current !== null && this.inScope(this.current) && !this.project.codes.codesOf(this.answers[this.current].id).length;
    const i = here ? this.current : this.nextInMixedOrder(null);
    if (i !== null) this.go(i, { way: WAYS.MIXED });
    window.scrollTo(0, 0);
    const p = sampleProgress(this.project);
    this.say(`Reliability sample: ${p.done} of ${p.size} read.`);
  }

  recodeTheSample() {
    recodeSample(this.project);
    this.coderAt = 0;
    this.codeTheSample();
  }

  putFirstCodingBack() {
    undoRecode(this.project);
    this.focusNext('recodeSample');
    this.changed();
    this.say('Your first coding of the sample is back.');
  }

  compareWithFirst() {
    const { both, differ } = compareWithFirstCoding(this.project, this.answerLength);
    this.coderAt = 0;
    this.coderReason = '';
    this.coderNew = false;
    this.codersReport = null;
    this.say(`Compared: ${plural(both, 'answer')} coded both times, ${differ} coded differently.`);
    this.focusNext(differ ? 'settleMine' : 'scores');
    this.changed();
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
