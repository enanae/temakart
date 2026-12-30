// The list of codes you already have, under a code field. It replaces the
// browser's own list (datalist): that list opened over the help text as
// soon as the field had focus, and browsers mixed their own autofill, such
// as the person's name, into it.
//
// The list opens once you start typing and shows the codes that match. With
// an empty field, ↓ opens the whole list, for browsing a codebook, and so
// does Alt+↓, also where ↓ has other work (the coding screen). ↓ ↑
// choose a code, Enter (or Shift+Enter) takes it and then does what the field
// does with Enter, Esc closes the list, a click takes a code.

const MOST = 8; // codes shown at once; the list scrolls for more
const SHORTEST = 4; // letters typed before similar codes are looked for
const TYPING_STOPPED = 300; // ms without a key
const EDGE = 12; // px between the list and the window's edge
let next = 1; // for unique list ids

// Codes that match what is typed: those starting with it first, then those
// containing it, each in their own order. An exact match alone shows nothing.
export function matchingCodes(names, typed, { all = false } = {}) {
  const t = typed.trim().toLowerCase();
  if (!t) return all ? [...names] : [];
  const starts = names.filter((n) => n.toLowerCase().startsWith(t));
  const inside = names.filter((n) => !n.toLowerCase().startsWith(t) && n.toLowerCase().includes(t));
  const found = [...starts, ...inside];
  return found.length === 1 && found[0].toLowerCase() === t ? [] : found;
}

// Design round 65: codes within a typing slip or two of what is typed,
// so the code you already have is offered before a second spelling is
// made ("samarbied" -> "samarbeid", "cooperation" -> "co-operation"). Case, spaces and hyphens
// are ignored. They only show: Enter still makes exactly what was typed
// (Norman's constraints against slips; Levenshtein distance).
const plain = (s) => s.toLowerCase().replace(/[\s\-_]+/g, ' ').trim();

function slips(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}

export function closeCodes(names, typed, shown = []) {
  const t = plain(typed);
  if (t.length < 4) return [];
  const most = t.length >= 8 ? 2 : 1;
  const taken = new Set(shown.map(plain));
  return names
    .filter((n) => !taken.has(plain(n)) && Math.abs(plain(n).length - t.length) <= most)
    .map((n) => [n, slips(plain(n), t)])
    .filter(([n, d]) => d > 0 && d <= most && plain(n) !== t)
    .sort((x, y) => x[1] - y[1])
    .map(([n]) => n);
}

// Design round "Coming back tidy" (9 Dec; first hour measured again: 3 of
// 3 readers found no way to merge look-alike codes from coding). Pairs of
// codes you already have that the same rule calls close (case, spaces and
// hyphens ignored, or one or two typing slips), closest first, each code in
// one pair at most. The person merges; nothing is merged for them.
export function lookAlikePairs(names) {
  const squeeze = (x) => plain(x).replace(/ /g, '');
  const found = [];
  for (let i = 0; i < names.length; i += 1) {
    for (let j = i + 1; j < names.length; j += 1) {
      const a = squeeze(names[i]);
      const b = squeeze(names[j]);
      if (a === b) { found.push([names[i], names[j], 0]); continue; }
      // Not "teamwork" / "teamwork in seminars": a broader and a narrower
      // code are often a deliberate distinction (walk 9 Dec, 11 of 18 for
      // spelling and form only; GT, philosophy, variation and the sceptic
      // rejected Merge there). Group under is the move for those.
      const shorter = Math.min(a.length, b.length);
      if (shorter < 5) continue; // "time" and "tine" are two words, not a slip
      const most = shorter >= 8 ? 2 : 1;
      if (Math.abs(a.length - b.length) > most) continue;
      const d = slips(a, b);
      if (d <= most) found.push([names[i], names[j], d]);
    }
  }
  const taken = new Set();
  return found.sort((x, y) => x[2] - y[2]).filter(([a, b]) => {
    if (taken.has(a) || taken.has(b)) return false;
    taken.add(a); taken.add(b);
    return true;
  }).map(([a, b]) => [a, b]);
}

// Turns off the browser's autofill on a text field. Browsers ignore
// autocomplete="off" when a field looks like a name, so fields also avoid
// the word "name" in their id and label.
export function noAutofill(field) {
  field.setAttribute('autocomplete', 'off');
  field.setAttribute('autocorrect', 'off');
  field.setAttribute('autocapitalize', 'off');
  field.removeAttribute('list');
}

// Where the list is cut off: the window's edge, or that of a column that
// scrolls on its own (29 Dec 2026: under the last similar answer the lower
// codes were out of reach).
function bottomEdge(element) {
  let edge = window.innerHeight;
  for (let el = element; el && el !== document.body; el = el.parentElement) {
    if (/auto|scroll|hidden|clip/.test(getComputedStyle(el).overflowY)) edge = Math.min(edge, el.getBoundingClientRect().bottom);
  }
  return edge;
}

// Adds the list to a field. names: the codes, or a function that returns
// them when the list opens. describe: what decides whether a code fits (its
// definition and rule), shown under the name; empty for none. similarTo(typed):
// resolves to codes like the typed one in other words, listed last under
// similarLabel once the person stops typing. ownLabel: with it, what is typed
// stands right over them as a choice, described by it. onSimilar(typed, code): a code
// like the typed one was chosen instead. pressApplies:
// a press on a code does all that Enter on it does, where that is undone with
// one press (three of three simulated users asked why a second press was needed).
export function attachCodeSuggest(field, names, { label = 'Codes you have', describe = () => '', similarTo = null, similarLabel = '', ownLabel = '', onSimilar = () => {}, pressApplies = false } = {}) {
  if (!field || field.dataset.suggest) return;
  noAutofill(field);
  const listId = `codeSuggest${next++}`;
  field.dataset.suggest = listId;
  field.setAttribute('role', 'combobox');
  field.setAttribute('aria-autocomplete', 'list');
  field.setAttribute('aria-expanded', 'false');
  field.setAttribute('aria-controls', listId);

  const list = document.createElement('ul');
  list.className = 'codeSuggest';
  list.id = listId;
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', label);
  list.hidden = true;
  // A code the list opened under the pointer is not marked as if it was chosen.
  list.addEventListener('mousemove', () => list.classList.remove('unpointed'));
  const holder = field.parentElement;
  field.after(list);
  // Round 6 (T5): nothing here reads the layout while the screen is drawn;
  // the holder is checked once, the first time the list opens.
  let held = false;
  const hold = () => {
    if (held) return;
    held = true;
    if (getComputedStyle(holder).position === 'static') holder.style.position = 'relative';
  };

  let shown = [];
  let firstSimilar = 0; // where the similar codes start in shown
  let active = -1;
  let similar = { typed: '', codes: [] }; // found for these words
  let waiting = null; // the timer until the typing has stopped
  const getNames = () => (typeof names === 'function' ? names() : names);

  const closeList = () => {
    list.hidden = true;
    shown = [];
    active = -1;
    field.setAttribute('aria-expanded', 'false');
    field.removeAttribute('aria-activedescendant');
  };
  const mark = () => {
    const options = [...list.querySelectorAll('[role="option"]')];
    options.forEach((li, i) => li.setAttribute('aria-selected', String(i === active)));
    const li = options[active];
    if (li) { field.setAttribute('aria-activedescendant', li.id); li.scrollIntoView({ block: 'nearest' }); }
    else field.removeAttribute('aria-activedescendant');
  };
  const place = () => {
    list.style.left = `${field.offsetLeft}px`;
    list.style.width = `${field.offsetWidth}px`;
    const box = field.getBoundingClientRect();
    const below = bottomEdge(holder) - box.bottom;
    const up = below < 180 && box.top > below; // near the bottom of the screen, as on a phone
    // Ends inside the window, so that no code is cut off below it.
    const room = (up ? box.top : below) - EDGE;
    list.style.maxHeight = `min(${MOST * 2.25}rem, ${Math.floor(room)}px)`;
    list.style.top = up ? '' : `${field.offsetTop + field.offsetHeight + 4}px`;
    list.style.bottom = up ? `${holder.clientHeight - field.offsetTop + 4}px` : '';
  };
  const open = (all = false) => {
    const matching = matchingCodes(getNames(), field.value, { all });
    const exact = getNames().some((n) => plain(n) === plain(field.value));
    const close = all || exact ? [] : closeCodes(getNames(), field.value, matching);
    const listed = new Set([...matching, ...close].map(plain));
    const alike = !all && !exact && similar.typed === field.value ? similar.codes.filter((code) => !listed.has(plain(code))) : [];
    const own = alike.length && ownLabel ? [field.value.trim()] : [];
    // The codes already in the list keep their place when the similar ones come:
    // a new first row slid under a press on them (30 Dec 2026, half of 20 sessions).
    shown = [...matching, ...close, ...own, ...alike];
    firstSimilar = shown.length - alike.length;
    const ownAt = own.length ? firstSimilar - 1 : -1;
    const firstClose = matching.length;
    if (!shown.length) { closeList(); return; }
    list.innerHTML = '';
    shown.forEach((code, i) => {
      if (alike.length && i === firstSimilar) {
        const head = document.createElement('li');
        head.className = 'similarHead';
        head.setAttribute('role', 'presentation');
        head.textContent = similarLabel;
        list.append(head);
      }
      const li = document.createElement('li');
      li.id = `${listId}-${i}`;
      li.setAttribute('role', 'option');
      li.textContent = code;
      const isOwn = i === ownAt;
      const meaning = isOwn ? ownLabel : describe(code);
      if (meaning) {
        const line = document.createElement('small');
        line.textContent = meaning;
        li.append(line);
      }
      if (i >= firstClose && i < firstClose + close.length) {
        li.classList.add('closeName');
        li.insertAdjacentHTML('beforeend', '<span class="srOnly">, close to what you typed</span>');
      }
      li.addEventListener('mousedown', (event) => event.preventDefault()); // keeps focus in the field
      li.addEventListener('click', () => take(i));
      list.append(li);
    });
    active = -1;
    mark();
    if (list.hidden) { // the field does not move while you type
      hold();
      place();
      list.classList.add('unpointed');
    }
    list.hidden = false;
    field.setAttribute('aria-expanded', 'true');
  };
  // Codes in other words are looked for when the typing stops, and shown only
  // if nothing happened meanwhile: a list being chosen from does not change.
  const stopLooking = () => { clearTimeout(waiting); waiting = null; };
  const lookForSimilar = () => {
    stopLooking();
    const typed = field.value;
    if (!similarTo || typed.trim().length < SHORTEST || similar.typed === typed || getNames().some((n) => plain(n) === plain(typed))) return;
    const timer = setTimeout(async () => {
      const codes = await similarTo(typed.trim()).catch(() => []);
      if (waiting !== timer) return;
      similar = { typed, codes };
      if (field.isConnected && document.activeElement === field && active < 0) open();
    }, TYPING_STOPPED);
    waiting = timer;
  };
  const choose = (i) => {
    const typed = field.value.trim();
    const code = shown[i];
    const isSimilar = i >= firstSimilar;
    field.value = code;
    field.dispatchEvent(new Event('input', { bubbles: true }));
    stopLooking();
    closeList();
    if (isSimilar) onSimilar(typed, code);
  };
  const take = (i) => {
    choose(i);
    field.focus();
    if (pressApplies) field.form.requestSubmit();
  };

  field.addEventListener('input', () => { if (document.activeElement === field && !list.contains(document.activeElement)) { open(); lookForSimilar(); } });
  field.addEventListener('blur', () => { stopLooking(); closeList(); });
  // Capture, so these keys reach the list before the field's own keys.
  field.addEventListener('keydown', (event) => {
    const isOpen = !list.hidden;
    if (['Escape', 'Enter', 'Tab'].includes(event.key)) stopLooking();
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (!isOpen) { open(true); if (!list.hidden) { active = 0; mark(); } return; }
      active = (active + 1) % shown.length;
      mark();
    } else if (event.key === 'ArrowUp' && isOpen) {
      event.preventDefault();
      active = active <= 0 ? shown.length - 1 : active - 1;
      mark();
    } else if (event.key === 'Escape' && isOpen) {
      event.preventDefault();
      event.stopImmediatePropagation();
      closeList();
    } else if (event.key === 'Enter' && isOpen) {
      if (active >= 0) choose(active);
      closeList(); // Enter then adds, as it does without the list
    } else if (event.key === 'Tab') closeList();
  }, true);
}
