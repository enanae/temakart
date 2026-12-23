// Shows which version of the app is running, and tells people when a newer
// one is live, with a button to load it. A browser can keep an old copy of
// the page; this is how someone finds out and gets the new one.
//
// The check asks the app's own website for version.json. It sends nothing.
import { $ } from './dom.js';

/* global __BUILD__ */
const BUILD = typeof __BUILD__ === 'undefined' ? { id: 'dev', date: '' } : __BUILD__;
// "1.0" from "1.0.0": a patch number shows only when it is not 0.
const shortNumber = (number) => (number ?? '').replace(/\.0$/, '');
// How the methods section draft and the exports name the version, e.g.
// "1.0 (build 2323bc8)"; the build alone before numbered versions.
export const VERSION_NAME = BUILD.number ? `${shortNumber(BUILD.number)} (build ${BUILD.id})` : BUILD.id;
// The offline copy (scripts/offline-bundle.sh) never asks for a newer version.
export const OFFLINE = Boolean(BUILD.offline);
const CHECK_EVERY = 30 * 60 * 1000;

async function liveVersion() {
  try {
    const response = await fetch('version.json', { cache: 'no-store' });
    return response.ok ? (await response.json()).id : null;
  } catch {
    return null; // offline: keep working with this version
  }
}

export function mountVersion(container) {
  // One link, not a line and a link (22 Dec: the frame's word limit). The
  // date stands on the version page and on the pointer (23 Dec: with the date
  // the frame was two words over while the similar answers were being found).
  const date = BUILD.date ? new Date(BUILD.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
  const shown = `Version ${shortNumber(BUILD.number) || BUILD.id}`;
  container.innerHTML = `<a href="version.html" target="_blank" rel="noopener" title="What this version does (build ${BUILD.id}${date ? `, ${date}` : ''})">${shown}</a>
    <span class="update" id="update" hidden>
      <span>A newer version is live. Your work is saved; after reloading, open your file again.</span>
      <button class="btn small go" id="reload">Reload to update</button>
    </span>`;
  $('#reload', container).onclick = () => location.reload();
  if (BUILD.id === 'dev' || OFFLINE) return;

  const update = $('#update', container);
  const check = async () => {
    const live = await liveVersion();
    if (live && live !== BUILD.id) update.hidden = false;
  };
  check();
  setInterval(check, CHECK_EVERY);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
}
