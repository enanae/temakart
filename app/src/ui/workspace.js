// The working screen after a file is read: tabs for reading, growing a
// theme and unusual answers. Holds the reading state and saves themes and
// progress in this browser after every change.
import { $, $$ } from './dom.js';
import { saveSession } from '../core/session.js';
import { proposalsFor } from '../core/themes.js';
import { renderReadTab } from './readTab.js';
import { renderGrowTab } from './growTab.js';
import { renderUnusualTab } from './unusualTab.js';

const TABS = [
  ['read', 'Read', renderReadTab],
  ['grow', 'Grow a theme', renderGrowTab],
  ['unusual', 'Unusual answers', renderUnusualTab],
];

export class Workspace {
  constructor(container, { corpus, session, key, onNewFile }) {
    this.container = container;
    this.corpus = corpus;
    this.themes = session.themes;
    this.read = session.read;
    this.key = key;
    this.onNewFile = onNewFile;
    this.neighboursById = corpus.neighboursById();
    this.current = this.firstUnread() ?? 0;
    this.history = [];
    this.tab = 'read';
    this.growTheme = 0;
    this.settings = { otherQuestionsOnly: false, showSpace: true };
    this.read.add(corpus.unit(this.current).id);
    this.mount();
  }

  mount() {
    this.container.innerHTML = `<section class="work">
      <div class="tabs" role="tablist">
        ${TABS.map(([id, label]) => `<button class="tab" role="tab" data-tab="${id}">${label}</button>`).join('')}
        <span class="progress" id="progress"></span>
        <button class="btn ghost small" id="newFile">Load another file</button>
      </div>
      <div id="tabBody"></div>
    </section>`;
    for (const button of $$('.tab', this.container)) button.onclick = () => this.showTab(button.dataset.tab);
    $('#newFile', this.container).onclick = this.onNewFile;
    this.render();
  }

  showTab(tab) {
    this.tab = tab;
    this.render();
  }

  render() {
    for (const button of $$('.tab', this.container)) {
      button.setAttribute('aria-selected', String(button.dataset.tab === this.tab));
    }
    const read = this.read.size.toLocaleString('en-GB');
    $('#progress', this.container).textContent = `${read} of ${this.corpus.size.toLocaleString('en-GB')} paragraphs read`;
    const [, , renderTab] = TABS.find(([id]) => id === this.tab);
    document.onkeydown = null; // each tab sets its own keys
    renderTab($('#tabBody', this.container), this);
  }

  changed() {
    saveSession(this.key, { themes: this.themes, read: this.read });
    this.render();
  }

  // ---- reading ----
  idOf(i) { return this.corpus.unit(i).id; }

  isRead(i) { return this.read.has(this.idOf(i)); }

  go(i, { remember = true } = {}) {
    if (remember && i !== this.current) this.history.push(this.current);
    this.current = i;
    this.read.add(this.idOf(i));
    this.tab = 'read';
    this.changed();
  }

  back() {
    if (this.history.length) this.go(this.history.pop(), { remember: false });
  }

  firstUnread(from = -1) {
    const n = this.corpus.size;
    for (let k = 1; k <= n; k++) {
      const i = (from + k + n) % n;
      if (!this.isRead(i)) return i;
    }
    return null;
  }

  nextUnread() {
    const i = this.firstUnread(this.current);
    if (i !== null) this.go(i);
  }

  neighbours() {
    return this.corpus.neighboursOf(this.current, { otherQuestionsOnly: this.settings.otherQuestionsOnly });
  }

  nextSimilar() {
    const list = this.neighbours();
    if (!list.length) return;
    const [next] = list.find(([j]) => !this.isRead(j)) ?? list[0];
    this.go(next);
  }

  setting(name, value) {
    this.settings[name] = value;
    this.render();
  }

  // ---- themes ----
  createTheme(name) {
    const theme = this.themes.create(name, this.idOf(this.current));
    this.growTheme = this.themes.themes.length - 1;
    this.changed();
    return theme;
  }

  toggleTheme(theme) {
    const id = this.idOf(this.current);
    if (theme.has(id)) theme.remove(id); else theme.add(id);
    this.changed();
  }

  proposals(theme) { return proposalsFor(theme, this.neighboursById); }

  decide(theme, unitId, belongs) {
    if (belongs) theme.confirmProposal(unitId); else theme.rejectProposal(unitId);
    this.read.add(unitId);
    this.changed();
  }
}
