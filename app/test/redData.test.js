// Guards for using temakart with red data (6 December 2026): the page
// blocks other websites, the data-flow page loads nothing from elsewhere,
// and the offline copy's server listens on this computer only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (file) => fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

test('the built page tells the browser to block connections, forms and frames to other websites', () => {
  const build = read('scripts/build.mjs');
  for (const rule of ["default-src 'self'", "connect-src 'self' data: blob:", "form-action 'none'", "frame-src 'none'", "object-src 'none'"]) {
    assert.ok(build.includes(`"${rule}"`), rule);
  }
  assert.match(build, /http-equiv="Content-Security-Policy" content="\$\{CONTENT_SECURITY_POLICY\}"/);
});

test('the data-flow page runs no script and loads nothing from another website', () => {
  const page = read('public/data-flow.html');
  assert.match(page, /script-src 'none'; connect-src 'none'/);
  assert.ok(!/<script/i.test(page));
  for (const [, url] of page.matchAll(/(?:src|href)="([^"]+)"/g)) assert.ok(!/^[a-z]+:/i.test(url), url);
  assert.ok(!/quiet/i.test(page));
});

test('the offline server listens on this computer only and keeps no log', () => {
  const serve = read('offline/serve.py');
  assert.match(serve, /HOST = "127\.0\.0\.1"/);
  assert.match(serve, /def log_message\(self, \*args\):\n\s+pass/);
  assert.ok(!/0\.0\.0\.0/.test(serve));
});

test('the offline copy never asks for a newer version', () => {
  const version = read('src/ui/version.js');
  assert.match(version, /if \(BUILD\.id === 'dev' \|\| OFFLINE\) return;/);
});
