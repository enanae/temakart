// Plan 5, week 1: reads the counts off every screen of a filled project in
// the page and says where two screens disagree (lib/countClaims.mjs has the
// rules; this file only opens and reads the page).
import { claimsIn, disagreements, stepDisagreements } from './countClaims.mjs';

const SCREEN = '#routeList, #stepHead, #tabBody, .atHome, #projectOutputs';

export class OneNumber {
  constructor(page) {
    this.page = page;
    this.screens = [];
    this.marks = { list: [], overview: [], report: '' };
  }

  // The names of the project's categories or themes, as saved.
  async start() {
    this.names = await this.page.evaluate(() => {
      const key = Object.keys(localStorage).find((k) => /^temakart:/.test(k));
      const project = JSON.parse(localStorage.getItem(key))?.project;
      return (project?.categories?.categories ?? []).map((c) => c.name);
    });
  }

  async read(screen) {
    const text = await this.page.evaluate((parts) => {
      const shown = [...document.querySelectorAll(parts)].filter((el) => el.getClientRects().length);
      return shown.map((el) => el.innerText).concat(document.querySelector('#draftText')?.value ?? '').join('\n');
    }, SCREEN);
    this.screens.push({ screen, claims: claimsIn(text, this.names) });
  }

  // On the last step, the report: what the list of steps marks and what the
  // report says of the same steps.
  async readReportMarks() {
    this.marks.list = await this.page.$$eval('.routeStep.notStarted', (rows) => rows.map((row) => row.dataset.label));
    this.marks.report = await this.page.evaluate(() => document.querySelector('.reportState')?.innerText ?? '');
  }

  async readOverview() {
    await this.read('Overview');
    this.marks.overview = await this.page.$$eval('.homeRouteList .stop', (rows) => rows.filter((row) => /\bNot started\b/.test(row.innerText))
      .map((row) => [...row.querySelector('[data-home-step]').childNodes].map((n) => n.textContent.trim())
        .filter((text) => text && text !== ', added by temakart').at(-1)));
  }

  problems() { return [...disagreements(this.screens), ...stepDisagreements(this.marks)]; }
}
