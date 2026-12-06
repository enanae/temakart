// The page makes itself cross-origin isolated once, so the embedding model
// can use several processor cores (6 Dec 2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { startIsolation } from '../src/isolation.js';

function browser({ isolated = false, secure = true, controller = null, mark = null, workers = true } = {}) {
  const stored = new Map(mark ? [['temakart-isolation-reload', mark]] : []);
  const registered = [];
  return {
    registered,
    stored,
    win: {
      crossOriginIsolated: isolated,
      isSecureContext: secure,
      sessionStorage: { getItem: (k) => stored.get(k) ?? null, setItem: (k, v) => stored.set(k, v) },
      navigator: workers ? { serviceWorker: { controller, register: async (url) => { registered.push(url); }, ready: Promise.resolve() } } : {},
    },
  };
}

test('a first visit registers the service worker and reloads once', async () => {
  const b = browser();
  let reloads = 0;
  assert.equal(startIsolation({ win: b.win, reload: () => reloads++ }), 'registering');
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.deepEqual(b.registered, ['isolation-sw.js']);
  assert.equal(reloads, 1);
  assert.equal(b.stored.get('temakart-isolation-reload'), '1');
});

test('no reload once a file is open', async () => {
  const b = browser();
  let reloads = 0;
  startIsolation({ win: b.win, reload: () => reloads++, atStart: () => false });
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(reloads, 0);
});

test('no reload when isolated, controlled, insecure, without service workers, or after one try', () => {
  const never = () => assert.fail('reloaded');
  assert.equal(startIsolation({ win: browser({ isolated: true }).win, reload: never }), 'not needed');
  assert.equal(startIsolation({ win: browser({ secure: false }).win, reload: never }), 'not needed');
  assert.equal(startIsolation({ win: browser({ workers: false }).win, reload: never }), 'not needed');
  assert.equal(startIsolation({ win: browser({ controller: {} }).win, reload: never }), 'controlled');
  assert.equal(startIsolation({ win: browser({ mark: '1' }).win, reload: never }), 'gave up');
});

test('the service worker only adds the two headers, and the offline copy sends them too', () => {
  const worker = readFileSync(new URL('../public/isolation-sw.js', import.meta.url), 'utf8');
  assert.match(worker, /Cross-Origin-Embedder-Policy', 'require-corp'/);
  assert.match(worker, /Cross-Origin-Opener-Policy', 'same-origin'/);
  assert.doesNotMatch(worker, /caches\.|indexedDB|postMessage/, 'it keeps nothing and talks to no one');
  const serve = readFileSync(new URL('../offline/serve.py', import.meta.url), 'utf8');
  assert.match(serve, /Cross-Origin-Embedder-Policy", "require-corp"/);
});
