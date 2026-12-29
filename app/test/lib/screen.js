// A step of the coding screen drawn in Node, without a browser (plan 2 C6,
// 13 Dec): tests ask what a person would see and press, not how the source
// is written. linkedom gives a document; the few browser parts the screen
// reaches for (storage, layout sizes, observers, frames) are stand-ins that
// do nothing. Made-up answers only.
import { parseHTML } from 'linkedom';

const realTimeout = globalThis.setTimeout; // kept: a wait in a test must keep it running
let installed = null;
export const animations = [];
function install() {
  if (installed) return installed;
  const { window, document } = parseHTML('<!doctype html><html><body><main id="screen"></main></body></html>');
  const store = new Map();
  const g = globalThis;
  const set = (k, v) => { try { g[k] = v; } catch { Object.defineProperty(g, k, { value: v, configurable: true, writable: true }); } };
  set('window', window);
  set('document', document);
  for (const k of ['HTMLElement', 'Element', 'Node', 'Event', 'KeyboardEvent', 'MouseEvent', 'CustomEvent', 'DocumentFragment', 'HTMLInputElement', 'HTMLTextAreaElement', 'HTMLDetailsElement', 'NodeFilter']) if (window[k]) set(k, window[k]);
  set('location', { hash: '' });
  set('localStorage', { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k), key: (i) => [...store.keys()][i] ?? null, get length() { return store.size; }, clear: () => store.clear() });
  set('sessionStorage', g.localStorage);
  class Quiet { observe() {} unobserve() {} disconnect() {} }
  set('ResizeObserver', Quiet); set('IntersectionObserver', Quiet); set('MutationObserver', window.MutationObserver ?? Quiet);
  // The screen's own timers (meters, waits) must not keep a test running.
  const timeout = g.setTimeout, interval = g.setInterval;
  set('setTimeout', (...a) => { const id = timeout(...a); id?.unref?.(); return id; });
  set('setInterval', (...a) => { const id = interval(...a); id?.unref?.(); return id; });
  set('requestAnimationFrame', (f) => setTimeout(() => f(0), 0)); set('cancelAnimationFrame', clearTimeout);
  // A laptop window, 1366 x 768, with a mouse: media queries answer as it would.
  const answers = (query) => query.split(/,/).some((one) => [...one.matchAll(/\((min|max)-(width|height):\s*(\d+)px\)/g)].every(([, side, dim, px]) => {
    const size = dim === 'width' ? 1366 : 768;
    return side === 'min' ? size >= Number(px) : size <= Number(px);
  }) && !/coarse|reduce|hover:\s*none|dark/.test(one) && /\(/.test(one));
  set('matchMedia', (query) => ({ matches: answers(query), media: query, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));
  window.matchMedia = g.matchMedia;
  set('getComputedStyle', () => new Proxy({}, { get: (_, k) => (k === 'getPropertyValue' ? () => '' : '') }));
  window.getComputedStyle = g.getComputedStyle;
  set('CSS', { escape: (s) => String(s).replace(/[^\w-]/g, (c) => `\\${c}`), supports: () => true });
  set('innerWidth', 1366); set('innerHeight', 768);
  if (!g.navigator) set('navigator', { userAgent: 'node', deviceMemory: 8, hardwareConcurrency: 4 });
  const proto = window.HTMLElement.prototype;
  proto.getBoundingClientRect ??= () => ({ x: 0, y: 0, top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 });
  proto.getClientRects ??= () => [];
  window.scrollTo ??= () => {};
  for (const Field of [window.HTMLInputElement, window.HTMLTextAreaElement]) if (Field) Field.prototype.setSelectionRange ??= function (from, to) { this.selectionStart = from; this.selectionEnd = to; };
  // linkedom's select has a value to read, not to set.
  const select = Object.getPrototypeOf(document.createElement('select'));
  const { get } = Object.getOwnPropertyDescriptor(select, 'value') ?? {};
  if (get) Object.defineProperty(select, 'value', { configurable: true, get, set(value) { for (const option of this.querySelectorAll('option')) option.toggleAttribute('selected', option.getAttribute('value') === String(value)); } });
  proto.scrollIntoView ??= () => {}; proto.scrollTo ??= () => {}; let active = null;
  Object.defineProperty(document, 'activeElement', { configurable: true, get: () => (active?.isConnected ? active : document.body), set: (el) => { active = el; } });
  proto.focus = function () { active = this; };
  proto.blur = function () { if (active === this) active = null; };
  // Motion is recorded, not played: tests can ask what moved.
  proto.animate = function (frames, options) { animations.push({ element: this, frames, options }); return { finished: Promise.resolve(), cancel() {}, onfinish: null, addEventListener() {} }; };
  // No text is ever selected in these tests.
  const none = { isCollapsed: true, rangeCount: 0, toString: () => '', removeAllRanges() {}, addRange() {}, getRangeAt: () => null };
  document.getSelection = () => none; window.getSelection = () => none; set('getSelection', () => none);
  catchFirst(document, window);
  // linkedom does not call document.onkeydown (a screen's own keys); a browser does.
  for (const type of ['keydown', 'click', 'input']) document.addEventListener(type, (event) => document[`on${type}`]?.(event));
  installed = { window, document };
  return installed;
}

// linkedom calls a listener that captures last instead of first; the app hears
// of a press or a submitted form before the button's own work (typedFields.js).
const HEARD_FIRST = ['submit', 'click'];
function catchFirst(document, window) {
  const first = [];
  const listen = document.addEventListener.bind(document);
  document.addEventListener = (type, heard, options) => {
    if (options === true && HEARD_FIRST.includes(type)) first.push({ type, heard }); else listen(type, heard, options);
  };
  const dispatch = window.HTMLElement.prototype.dispatchEvent;
  window.HTMLElement.prototype.dispatchEvent = function (event) {
    for (const { type, heard } of first) if (type === event.type) heard({ type, target: this });
    return dispatch.call(this, event);
  };
}

let screens = 0;
let keysWatched = false;

// answers: [{ person, question, text, group }]; method: { id, kind }.
// key: the one the work is saved under; the same key again is a later visit.
export async function codingScreen({ method, answers, step = null, setUp = () => {}, key: savedAs = `test-${++screens}` }) {
  const { document } = install();
  const { loadSession } = await import('../../src/core/session.js');
  const { prepareCorpus } = await import('../../src/core/readFile.js');
  const { routeOf } = await import('../../src/core/route.js');
  const { CodingWorkspace } = await import('../../src/ui/coding/codingWorkspace.js');
  const session = loadSession(savedAs);
  const { project } = session;
  if (!project.method) project.chooseMethod({ called: 'categories', help: 'after', label: method.id, ...method });
  setUp(project);
  const rows = answers.map((a, i) => ({ answerId: `a${i}`, personId: String(a.person ?? i + 1), question: a.question ?? 1, background: { Faculty: a.group ?? 'HF' }, text: a.text }));
  const corpus = prepareCorpus({ answers: rows, questionTexts: new Map([1, '1'].map((q) => [q, 'What was good about it?'])), questionPrefix: 'Q' });
  const steps = routeOf(project);
  const at = step == null ? steps.findIndex((s) => s.number) : steps.findIndex((s) => s.label === step || s.tool === step);
  if (at < 0) throw new Error(`no step ${step} in ${steps.map((s) => s.label).join(', ')}`);
  project.step = at;
  if (!keysWatched) { (await import('../../src/ui/keys.js')).watchAppKeys(document); keysWatched = true; }
  const screen = document.getElementById('screen');
  screen.innerHTML = '';
  const ws = new CodingWorkspace(screen, {
    corpus, session, key: savedAs, fileName: 'made-up.csv', shown: ['Faculty'], onNewFile() {}, method: {},
    route: { steps, step: at, onOpenStep() {}, onStepChange() {}, onPlace() {}, head: '' },
  });
  await settle();
  return { ws, project, steps, screen, document, $: (s) => screen.querySelector(s), $$: (s) => [...screen.querySelectorAll(s)] };
}

// Presses a control as a person would (a click that bubbles).
export function press(element) {
  if (!element) throw new Error('nothing to press');
  element.dispatchEvent(new globalThis.window.Event('click', { bubbles: true, cancelable: true }));
}

// Made-up answers, n of them, one per student, two faculties.
export const madeUp = (n = 8) => Array.from({ length: n }, (_, i) => ({
  text: `Svar ${i + 1}: samarbeid mellom fag gir nye ideer, men det tar tid å forstå hverandre.`,
  group: i % 2 ? 'SV' : 'HF',
}));

// Presses a key where focus is (or on the page), as the keyboard would.
export function key(name, target = globalThis.document.activeElement ?? globalThis.document.body, more = {}) {
  const event = Object.assign(new globalThis.window.Event('keydown', { bubbles: true, cancelable: true }), { key: name, code: name.length === 1 ? `Key${name.toUpperCase()}` : name, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, repeat: false, ...more });
  (target?.dispatchEvent ? target : globalThis.document.body).dispatchEvent(event);
  return event;
}

// Two codes on four answers and a category for each: enough for the steps
// after coding to have something to show.
export function twoCategories(project) {
  ['a0', 'a1', 'a2', 'a3'].forEach((id, i) => project.codes.add(id, i % 2 ? 'tid' : 'samarbeid'));
  project.categories.putIn(project.categories.create('Arbeid'), 'tid');
  project.categories.putIn(project.categories.create('Lag'), 'samarbeid');
}

// Lets the screen's own frames and timers run, as a browser would between presses.
export const settle = (ms = 5) => new Promise((resolve) => { realTimeout(resolve, ms); });
