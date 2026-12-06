// Finds the labels a person sees in the app (button, heading, menu and
// field names, tooltips, screen reader names) by reading the source, so a
// test can check every one against the list of approved terms
// (test/labels.tsv). Pure functions; run as a script it prints the labels.
//
// A label is written in the source as a template like
//   `<button …>Apply code “${esc(code)}”</button>`
// The value parts (${…}) become "…", so the label above is
// "Apply code “…”". Text inside a ${…} is read as its own piece, so a label
// built from a choice (`${has ? `Has code “…”` : `Apply code “…”`}`) is found too.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const HOLE = '…';
const REGEX_BEFORE = new Set(['(', ',', '=', ':', '[', '!', '&', '|', '?', '{', '}', ';', '+', '-', '*', '%', '<', '>', '~', '^', '']);
const REGEX_WORDS = new Set(['return', 'typeof', 'case', 'of', 'in', 'yield', 'await', 'void', 'else']);

// Every string and template literal in a JavaScript source, as text with
// "…" for each ${…}. Comments and regular expressions are skipped.
export function stringPieces(source) {
  const pieces = [];
  let i = 0;
  let last = '';

  const readQuoted = (quote) => {
    let text = '';
    i += 1;
    while (i < source.length && source[i] !== quote) {
      if (source[i] === '\\') { text += source[i + 1]; i += 2; } else { text += source[i]; i += 1; }
    }
    i += 1;
    return text;
  };

  const readTemplate = () => {
    let text = '';
    i += 1;
    while (i < source.length && source[i] !== '`') {
      if (source[i] === '\\') { text += source[i + 1]; i += 2; continue; }
      if (source[i] === '$' && source[i + 1] === '{') {
        i += 2;
        readCode('}');
        i += 1;
        text += HOLE;
        continue;
      }
      text += source[i];
      i += 1;
    }
    i += 1;
    pieces.push(text);
  };

  const skipRegex = () => {
    i += 1;
    let inClass = false;
    while (i < source.length) {
      const c = source[i];
      if (c === '\\') { i += 2; continue; }
      if (c === '[') inClass = true;
      else if (c === ']') inClass = false;
      else if (c === '/' && !inClass) break;
      else if (c === '\n') break;
      i += 1;
    }
    i += 1;
    while (/[a-z]/.test(source[i] || '')) i += 1;
  };

  // Reads code until the closing character at depth 0 (or the end).
  function readCode(close) {
    let depth = 0;
    while (i < source.length) {
      const c = source[i];
      const next = source[i + 1];
      if (c === '/' && next === '/') { while (i < source.length && source[i] !== '\n') i += 1; continue; }
      if (c === '/' && next === '*') { i = source.indexOf('*/', i + 2); i = i < 0 ? source.length : i + 2; continue; }
      if (c === '\'' || c === '"') { pieces.push(readQuoted(c)); last = 'str'; continue; }
      if (c === '`') { readTemplate(); last = 'str'; continue; }
      if (c === '/') {
        if (REGEX_BEFORE.has(last)) { skipRegex(); last = 're'; continue; }
      }
      if (close && depth === 0 && c === close) return;
      if (c === '{' || c === '(' || c === '[') depth += 1;
      if (c === '}' || c === ')' || c === ']') depth -= 1;
      if (/[\w$]/.test(c)) {
        const start = i;
        while (/[\w$]/.test(source[i + 1] || '')) i += 1;
        last = REGEX_WORDS.has(source.slice(start, i + 1)) ? '' : 'id';
      } else if (!/\s/.test(c)) last = c;
      i += 1;
    }
  }

  readCode(null);
  return pieces;
}

const tidy = (text) => text
  .replace(/<[^>]*>/g, ' ')
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&rarr;/g, '→').replace(/&larr;/g, '←')
  .replace(/\s+/g, ' ')
  .replace(/…(\s*…)+/g, '…')
  .trim();

const meaningful = (label) => /[A-Za-z]{2}/.test(label.replace(/…/g, ''))
  && !/^\((?:min|max|prefers|pointer|hover)[\w-]*:/.test(label); // CSS media queries

const TAGS = ['button', 'summary', 'h1', 'h2', 'h3', 'h4', 'label', 'legend', 'option', 'th', 'a'];
const ATTRIBUTES = ['title', 'aria-label', 'placeholder', 'aria-description'];

// The labels in one piece of HTML-like text.
export function labelsInPiece(piece) {
  const found = [];
  for (const tag of TAGS) {
    const re = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, 'g');
    for (const m of piece.matchAll(re)) found.push(tidy(m[1]));
  }
  for (const attr of ATTRIBUTES) {
    const re = new RegExp(`\\s${attr}="([^"]*)"`, 'g');
    for (const m of piece.matchAll(re)) found.push(tidy(m[1]));
  }
  return found.filter(meaningful);
}

// Short pieces that are a whole label on their own: the text given to a
// button or tooltip in code, or one side of a choice inside a label.
// A capital letter, at most eight words, no sentence inside.
export function bareLabel(piece) {
  if (/[<>]/.test(piece) || /^[a-z#.[]/.test(piece)) return null;
  const text = tidy(piece);
  if (!/^[A-Z“‘(]/.test(text) || !meaningful(text)) return null;
  if (text.split(' ').length > 8 || /[.!?]\s/.test(text) || /\.$/.test(text)) return null;
  if (/^[A-Z][A-Za-z]*[A-Z]/.test(text) && !text.includes(' ')) return null; // camelCase ids, ALLCAPS
  if (/^[A-Z][a-z]+$/.test(text) && text.length < 3) return null;
  return text;
}

// Where a person sees text: in the user interface, not in the tests or
// the files the app writes for other programs.
export function sourceFiles(root) {
  const files = [];
  const walk = (dir) => readdirSync(dir).forEach((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path);
    else if (name.endsWith('.js')) files.push(path);
  });
  walk(root);
  return files.sort();
}

// Every label in the app source, each with the files it is in.
export function appLabels(root) {
  const labels = new Map();
  for (const file of sourceFiles(root)) {
    const where = relative(root, file);
    for (const piece of stringPieces(readFileSync(file, 'utf8'))) {
      for (const label of [...labelsInPiece(piece), bareLabel(piece)].filter(Boolean)) {
        if (!labels.has(label)) labels.set(label, new Set());
        labels.get(label).add(where);
      }
    }
  }
  return labels;
}

// Every piece of text in the app source that a person could read: used for
// the words that must never appear, whether in a label or a sentence.
export function appText(root) {
  const text = [];
  for (const file of sourceFiles(root)) {
    const where = relative(root, file);
    for (const piece of stringPieces(readFileSync(file, 'utf8'))) text.push({ where, text: tidy(piece) });
  }
  return text;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const root = new URL('../src/', import.meta.url).pathname;
  for (const [label, files] of [...appLabels(root)].sort(([a], [b]) => a.localeCompare(b))) {
    console.log(`${label}\t${[...files].join(', ')}`);
  }
}
