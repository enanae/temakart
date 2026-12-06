// Live walk 2026-12-06: right after a deploy, a browser kept the old page
// (GitHub Pages caches it for 10 minutes), the old app file it named was
// gone (404), and the app stayed on "Opening…". The page must fetch itself
// fresh, once, when the app file fails to load.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const page = fs.readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');

test('a missing app file makes the page load fresh once', () => {
  assert.match(page, /<script type="module" src="app\.js" onerror="freshPage\(\)" onload="appLoaded\(\)"><\/script>/);
  assert.match(page, /location\.replace\(location\.pathname \+ '\?fresh='/);
});

test('the fresh load is tried only once, then says what to do', () => {
  assert.match(page, /sessionStorage\.getItem\('temakartFreshPage'\)[\s\S]*Reload the page/);
  assert.match(page, /function appLoaded\(\) \{\s*sessionStorage\.removeItem\('temakartFreshPage'\)/);
});
