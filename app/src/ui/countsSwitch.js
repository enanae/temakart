// Design round 55 (method review, causes 3 and 9): one setting for whether
// student counts show on the board of categories and in the report. The
// switch sits where the counts would be, so a hidden count is one press
// away, never something to hunt for (design guidelines 8). Compare
// groups and the exports always count. While it is on, what the counts are
// out of stands beside it (plan 5, week 1).
import { $$ } from './dom.js';
import { readBaseHtml } from './readBase.js';

export function countsSwitchHtml(ws) {
  const on = ws.project.countsShown();
  return `<label class="toggle small countsSwitch"><input type="checkbox" data-counts-switch data-focus="countsSwitch"${on ? ' checked' : ''}> Student counts</label>${on ? readBaseHtml(ws) : ''}`;
}

export function wireCountsSwitch(root, ws) {
  for (const box of $$('[data-counts-switch]', root)) {
    box.onchange = () => {
      if (!ws.project.setShowCounts(box.checked)) return;
      ws.save();
      ws.focusNext('countsSwitch');
      ws.render();
    };
  }
}
