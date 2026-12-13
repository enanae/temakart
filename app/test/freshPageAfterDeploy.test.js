// Live walk 2026-12-06: right after a deploy, a browser kept the old page
// (GitHub Pages caches it for 10 minutes), the old app file it named was
// gone (404), and the app stayed on "Opening…". The page must fetch itself
// fresh, once, when the app file fails to load. The page's own script is
// run here against a stand-in browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { parseHTML } from 'linkedom';

const html = fs.readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');

function openPage(search = '') {
  const { document } = parseHTML(html);
  const store = new Map();
  const visits = [];
  const browser = {
    document,
    location: { pathname: '/temakart/', search, replace: (url) => visits.push(url) },
    history: { replaceState: (_, __, url) => visits.push(`replaced:${url}`) },
    sessionStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) },
    Date,
  };
  vm.createContext(browser);
  for (const script of document.querySelectorAll('script:not([src])')) vm.runInContext(script.textContent, browser);
  const app = document.querySelector('script[type="module"][src="app.js"]');
  const fire = (name) => vm.runInContext(app.getAttribute(name), browser);
  return { document, visits, store, fail: () => fire('onerror'), load: () => fire('onload') };
}

test('a missing app file makes the page load fresh once', () => {
  const page = openPage();
  page.fail();
  assert.equal(page.visits.length, 1);
  assert.match(page.visits[0], /^\/temakart\/\?fresh=\d+$/);
});

test('the fresh load is tried only once, then says what to do', () => {
  const page = openPage();
  page.fail();
  page.fail(); // the fresh page's app file is missing too
  assert.equal(page.visits.length, 1, 'no second reload');
  assert.match(page.document.getElementById('screen').textContent, /Reload the page/);
  const fresh = openPage('?fresh=1');
  fresh.store.set('temakartFreshPage', '1');
  fresh.load();
  assert.equal(fresh.store.has('temakartFreshPage'), false, 'a page that loads clears the mark');
  assert.deepEqual(fresh.visits, ['replaced:/temakart/'], 'and drops ?fresh from the address');
});
