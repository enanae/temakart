// Part of the coding screen (ui/coding/readCodeTab.js), split out by
// responsibility.
import { bookChangesSinceTest } from '../../../core/coders.js';
import { atLatestTest } from '../../../core/finalTest.js';
import { agreementRule, AGREEMENT } from '../../../core/kindRules.js';
import { plural } from '../../plural.js';

// Design round 54 (expert review Q4): on a coding step after the agreement
// test, a codebook changed since the test says so beside the work, in
// counts, with the way back to the test. Before the test, or on a step of
// the loop that revises the codebook, changes are expected and nothing shows.
// Nor where the method does not report agreement: Fereday and Muir-Cochrane
// (2006) add codes from the data after their test, with no new one.
function afterTest(ws) {
  const nav = ws.routeNav;
  const test = nav?.steps?.findIndex((s) => s.home?.tab === 'coders') ?? -1;
  return test >= 0 && nav.current > test;
}

export function changedBookLine(ws) {
  if (!afterTest(ws) || agreementRule(ws.project.method).use !== AGREEMENT.ON) return '';
  const c = bookChangesSinceTest(atLatestTest(ws.project));
  if (!c || !c.total) return '';
  const parts = [c.added && plural(c.added, 'code') + ' added', c.removed && plural(c.removed, 'code') + ' removed', c.moved && plural(c.moved, 'code') + ' moved to another variable', c.defined && `${plural(c.defined, 'definition')} or ${c.defined === 1 ? 'rule' : 'rules'} changed`].filter(Boolean);
  return `<div class="changedBook" role="status"><p class="small"><b>Codebook changed since the agreement test:</b> ${parts.join(', ')}.</p>
    <p data-help="Codebook changed since the agreement test">The agreement scores describe the codebook as it was tested. Changed codes or definitions need a new test before they are applied to all answers (Krippendorff 2019; Neuendorf 2017).</p>
    <button class="btn small go" id="toTest" data-focus="toTest">Test again</button></div>`;
}
