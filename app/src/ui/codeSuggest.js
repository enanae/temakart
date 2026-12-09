// The list of codes you already have, under a code field. It replaces the
// browser's own list (datalist): that list opened over the help text as
// soon as the field had focus, and browsers mixed their own autofill, such
// as the person's name, into it.
//
// The list opens once you start typing and shows the codes that match. With
// an empty field, ↓ opens the whole list, for browsing a codebook. ↓ ↑
// choose a code, Enter (or Shift+Enter) takes it and then does what the field
// does with Enter, Esc closes the list, a click takes a code.

const MOST = 8; // codes shown at once; the list scrolls for more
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

// Turns off the browser's autofill on a text field. Browsers ignore
// autocomplete="off" when a field looks like a name, so fields also avoid
// the word "name" in their id and label.
export function noAutofill(field) {
  field.setAttribute('autocomplete', 'off');
  field.setAttribute('autocorrect', 'off');
  field.setAttribute('autocapitalize', 'off');
  field.removeAttribute('list');
}

// Adds the list to a field. names: the codes, or a function that returns
// them when the list opens.
export function attachCodeSuggest(field, names) {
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
  list.setAttribute('aria-label', 'Codes you have');
  list.hidden = true;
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
  let active = -1;
  const getNames = () => (typeof names === 'function' ? names() : names);

  const closeList = () => {
    list.hidden = true;
    shown = [];
    active = -1;
    field.setAttribute('aria-expanded', 'false');
    field.removeAttribute('aria-activedescendant');
  };
  const mark = () => {
    [...list.children].forEach((li, i) => li.setAttribute('aria-selected', String(i === active)));
    const li = list.children[active];
    if (li) { field.setAttribute('aria-activedescendant', li.id); li.scrollIntoView({ block: 'nearest' }); }
    else field.removeAttribute('aria-activedescendant');
  };
  const place = () => {
    list.style.left = `${field.offsetLeft}px`;
    list.style.width = `${field.offsetWidth}px`;
    const box = field.getBoundingClientRect();
    const below = window.innerHeight - box.bottom;
    const up = below < 180 && box.top > below; // near the bottom of the screen, as on a phone
    list.style.top = up ? '' : `${field.offsetTop + field.offsetHeight + 4}px`;
    list.style.bottom = up ? `${holder.clientHeight - field.offsetTop + 4}px` : '';
  };
  const open = (all = false) => {
    const matching = matchingCodes(getNames(), field.value, { all });
    const exact = getNames().some((n) => plain(n) === plain(field.value));
    const close = all || exact ? [] : closeCodes(getNames(), field.value, matching);
    shown = [...matching, ...close];
    if (!shown.length) { closeList(); return; }
    list.innerHTML = '';
    shown.forEach((code, i) => {
      const li = document.createElement('li');
      li.id = `${listId}-${i}`;
      li.setAttribute('role', 'option');
      li.textContent = code;
      if (i >= matching.length) {
        li.classList.add('closeName');
        li.insertAdjacentHTML('beforeend', '<span class="srOnly">, close to what you typed</span>');
      }
      li.addEventListener('mousedown', (event) => event.preventDefault()); // keeps focus in the field
      li.addEventListener('click', () => take(code));
      list.append(li);
    });
    list.style.maxHeight = `${MOST * 2.25}rem`;
    active = -1;
    mark();
    if (list.hidden) { hold(); place(); } // the field does not move while you type
    list.hidden = false;
    field.setAttribute('aria-expanded', 'true');
  };
  const take = (code) => {
    field.value = code;
    closeList();
    field.dispatchEvent(new Event('input', { bubbles: true }));
    field.focus();
  };

  field.addEventListener('input', () => { if (document.activeElement === field && !list.contains(document.activeElement)) open(); });
  field.addEventListener('blur', closeList);
  // Capture, so these keys reach the list before the field's own keys.
  field.addEventListener('keydown', (event) => {
    const isOpen = !list.hidden;
    if (event.key === 'ArrowDown' && !event.altKey) {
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
      if (active >= 0) field.value = shown[active];
      closeList(); // Enter then adds, as it does without the list
    } else if (event.key === 'Tab') closeList();
  }, true);
}
